import Anthropic from '@anthropic-ai/sdk'
import { getLimiti, LimitiNonDisponibili } from './_lib/limiti.js'
import { HEADER_CODICE, idCodice, leggiCodici, verificaCodice } from './_lib/accesso.js'
import {
  ValidationError,
  validateBillExtraction,
  validateBillPayload,
  validateCerPayload,
  validateEsgPayload,
} from './_lib/validate.js'
import { BILL_TOOL, buildBillPrompt, buildCerPrompt, buildEsgPrompt } from './_lib/prompts.js'

/**
 * POST /api/ai — unico punto di accesso all'AI.
 *
 * Il client indica solo il task e i dati strutturati; modello, prompt e limiti
 * di token sono decisi qui. In questo modo la chiave Anthropic non può essere
 * usata come proxy generico verso il modello.
 *
 * L'AI vera è accesa solo se AI_ATTIVA vale esattamente 'true' e richiede un codice di
 * accesso (header x-codice-accesso), verificato solo qui prima di chiamare il modello e di
 * consumare le quote. Il sito pubblico, senza
 * codice, funziona in modalità demo e non chiama questo endpoint.
 *
 * Body: { task: 'bill-extract' | 'cer-document' | 'esg-report', payload: {...} }
 * Risposta OK:     { data } | { text, truncated } | { text, score, truncated }
 * Risposta errore: { error: { code, message } }
 */

// Bolletta: il modello di prima, finché Haiku non è verificato sulle bollette di prova
// (tests/fixtures). Documenti CER e report ESG: l'Haiku più recente dell'SDK, che costa meno
const MODELLO_BOLLETTA = 'claude-sonnet-4-6'
export const MODELLO_DOCUMENTI = 'claude-haiku-5-5'

/** Il modello di un task: ANTHROPIC_MODEL_BOLLETTA (o ANTHROPIC_MODEL, la variabile di prima) e ANTHROPIC_MODEL_DOCUMENTI. */
export function modelloPer(task, env = process.env) {
  return task === 'bill-extract'
    ? env.ANTHROPIC_MODEL_BOLLETTA || env.ANTHROPIC_MODEL || MODELLO_BOLLETTA
    : env.ANTHROPIC_MODEL_DOCUMENTI || MODELLO_DOCUMENTI
}

// Modelli che accettano output_config.effort (gli altri, come Haiku 4.5, rispondono 400)
const MODELLI_CON_EFFORT = /^claude-(haiku-5-5|sonnet-4-6|sonnet-5(-5)?|opus-4-[5-8]|opus-5(-5)?|fable-5(-[12])?|mythos-5(-[12])?)$/

/**
 * Documenti: effort basso. Su Haiku 5.5 il ragionamento è attivo di serie e i suoi token
 * contano nel limite di 4.000: con effort basso ragiona poco o niente e il limite resta al testo.
 */
function opzioniDocumenti(model) {
  return MODELLI_CON_EFFORT.test(model) ? { output_config: { effort: 'low' } } : {}
}
const PRODUCTION_ORIGIN = 'https://lumia-energy.vercel.app'
const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:4173', 'http://localhost:3000']

export function allowedOrigins(env = process.env) {
  const origins = new Set([PRODUCTION_ORIGIN])
  for (const o of (env.ALLOWED_ORIGINS ?? '').split(',')) if (o.trim()) origins.add(o.trim())
  if (env.VERCEL_URL) origins.add(`https://${env.VERCEL_URL}`)
  if (env.VERCEL_BRANCH_URL) origins.add(`https://${env.VERCEL_BRANCH_URL}`)
  if (env.VERCEL_ENV !== 'production') DEV_ORIGINS.forEach((o) => origins.add(o))
  return origins
}

/**
 * L'IP del client, per il blocco dopo i codici sbagliati. In produzione solo
 * x-vercel-forwarded-for, impostato da Vercel: x-real-ip e x-forwarded-for il client li può
 * scrivere, e cambiandoli a ogni tentativo eviterebbe il blocco. Senza quell'header, tutte
 * le richieste finiscono in un solo gruppo "sconosciuto". In sviluppo locale valgono anche
 * gli altri header e l'indirizzo della connessione.
 */
export function clientIp(req, env = process.env) {
  const primo = (valore) => String(valore ?? '').split(',')[0].trim()
  if (env.VERCEL_ENV === 'production') return primo(req.headers['x-vercel-forwarded-for']) || 'sconosciuto'
  const header = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for']
  return primo(header) || req.socket?.remoteAddress || 'sconosciuto'
}

function send(res, traccia, status, body, extraHeaders = {}) {
  traccia.stato = status
  traccia.esito = body.error?.code ?? 'ok'
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  })
  res.end(JSON.stringify(body))
}

const retryAfter = ({ retryAfterMs }) => ({ 'Retry-After': String(Math.max(1, Math.ceil(retryAfterMs / 1000))) })

function fail(res, traccia, status, code, message, extraHeaders) {
  send(res, traccia, status, { error: { code, message } }, extraHeaders)
}

/**
 * Una riga JSON per ogni richiesta a /api/ai, letta nei log di Vercel (vedi README).
 * Solo metadati della chiamata: mai il contenuto della richiesta o della risposta
 * (bolletta, dati dell'azienda, testo generato), mai l'indirizzo IP e mai il codice di
 * accesso, di cui si registra solo un'impronta non reversibile.
 */
function registraChiamata(traccia, durataMs) {
  console.log(JSON.stringify({
    evento: 'ai',
    task: traccia.task,
    codice: traccia.codice, // impronta del codice valido (8 caratteri), o null
    esito: traccia.esito ?? 'eccezione', // codice d'errore restituito al client, o 'ok'
    stato: traccia.stato ?? 500,
    durataMs,
    modello: traccia.modello,
    tokenInput: traccia.uso?.input_tokens ?? null,
    tokenOutput: traccia.uso?.output_tokens ?? null,
    stopReason: traccia.stopReason,
  }))
}

/** Un errore descritto senza il suo messaggio: tipo, stato e id della richiesta, o il punto del codice. */
export function descriviErrore(err) {
  if (err instanceof Anthropic.APIError) {
    return `errore API: stato ${err.status ?? '-'}, tipo ${err.type ?? '-'}, richiesta ${err.requestID ?? '-'}`
  }
  // Solo le righe "at …" dello stack: dicono dove è nato l'errore, senza il messaggio
  const dove = String(err?.stack ?? '').split('\n').filter((r) => r.trim().startsWith('at ')).slice(0, 5).join('\n')
  return `errore inatteso: ${err?.name ?? typeof err}${dove ? `\n${dove}` : ''}`
}

/** L'errore dice con certezza che il modello non ha elaborato la richiesta? */
export function modelloNonChiamato(err) {
  if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.OverloadedError) return true
  return err instanceof Anthropic.APIConnectionError && !(err instanceof Anthropic.APIConnectionTimeoutError)
}

function textOf(message) {
  return message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim()
}

/**
 * Il corpo della richiesta come oggetto, o null se non è un oggetto JSON valido.
 * JSON.parse stretto: nessun tentativo di trovare un oggetto dentro un testo più lungo.
 * Su Vercel req.body è già letto per application/json e, se il JSON non è valido,
 * leggerlo lancia un errore; in locale (vite.config.js) e nei test arriva come testo.
 */
function leggiCorpo(req) {
  let corpo
  try {
    corpo = req.body
    if (typeof corpo === 'string' || Buffer.isBuffer(corpo)) corpo = JSON.parse(String(corpo))
  } catch {
    return null
  }
  return corpo !== null && typeof corpo === 'object' && !Array.isArray(corpo) ? corpo : null
}

// Alcuni modelli recenti rifiutano lo strumento forzato con un errore 400: con loro il modello
// sceglie da solo e, se non usa lo strumento, la risposta vale come bolletta illeggibile.
const MODELLI_SENZA_TOOL_FORZATO = /^claude-(opus-5-5|sonnet-5-5|fable-5-[12]|mythos-5-[12])\b/

export function toolChoiceBolletta(model) {
  return MODELLI_SENZA_TOOL_FORZATO.test(model)
    ? { type: 'auto', disable_parallel_tool_use: true }
    : { type: 'tool', name: BILL_TOOL.name, disable_parallel_tool_use: true }
}

const TASKS = {
  'bill-extract': {
    validate: validateBillPayload,
    build: buildBillPrompt,
    toolChoice: toolChoiceBolletta,
    respond(message) {
      // Una risposta interrotta dal limite di lunghezza può sembrare completa: non si usa
      if (message.stop_reason === 'max_tokens') {
        return { status: 502, error: { code: 'bill_truncated', message: 'La lettura della bolletta si è interrotta prima della fine' } }
      }
      const chiamata = message.content.find((block) => block.type === 'tool_use' && block.name === BILL_TOOL.name)
      const data = validateBillExtraction(chiamata?.input)
      if (!data) return { status: 422, error: { code: 'unreadable_bill', message: 'Impossibile leggere i consumi dalla bolletta' } }
      return { status: 200, body: { data } }
    },
  },
  'cer-document': {
    validate: validateCerPayload,
    build: buildCerPrompt,
    opzioni: opzioniDocumenti,
    respond: (message) => ({ status: 200, body: { text: textOf(message), truncated: message.stop_reason === 'max_tokens' } }),
  },
  'esg-report': {
    validate: validateEsgPayload,
    build: buildEsgPrompt,
    opzioni: opzioniDocumenti,
    respond: (message, prompt) => ({
      status: 200,
      body: { text: textOf(message), score: prompt.score, truncated: message.stop_reason === 'max_tokens' },
    }),
  },
}

export function createAiHandler({ getClient, getLimiti, env = process.env }) {
  return async function handler(req, res) {
    const inizio = Date.now()
    const traccia = { task: null, codice: null, modello: null, uso: null, stopReason: null, stato: null, esito: null }
    try {
      await gestisci(req, res, traccia)
    } catch (err) {
      // Contatori dei limiti non disponibili: senza tetti affidabili l'AI resta spenta
      if (!(err instanceof LimitiNonDisponibili) || res.headersSent) throw err
      fail(res, traccia, 503, 'ai_disabled', 'Funzioni AI non attive su questo sito')
    } finally {
      registraChiamata(traccia, Date.now() - inizio)
    }
  }

  async function gestisci(req, res, traccia) {
    // Interruttore generale: l'AI vera è accesa solo con AI_ATTIVA esattamente 'true'.
    // Viene prima di tutto: con l'AI spenta non si leggono nemmeno codici e contatori
    if (env.AI_ATTIVA !== 'true') return fail(res, traccia, 503, 'ai_disabled', 'Funzioni AI non attive su questo sito')

    if (req.method !== 'POST') {
      return fail(res, traccia, 405, 'method_not_allowed', 'Metodo non consentito', { Allow: 'POST' })
    }

    // Controllo dell'origine: impedisce a ALTRI SITI di usare l'endpoint dal browser dei
    // loro visitatori (il browser imposta Origin e non lascia falsificarlo).
    // Non è un'autenticazione: un client non-browser (curl, script) può inviare qualunque
    // Origin. L'autenticazione è il codice di accesso, verificato più sotto.
    const origin = req.headers.origin
    if (!origin || !allowedOrigins(env).has(origin)) {
      return fail(res, traccia, 403, 'forbidden_origin', 'Origine non autorizzata')
    }
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
      return fail(res, traccia, 415, 'unsupported_media_type', 'Content-Type deve essere application/json')
    }

    const body = leggiCorpo(req)
    if (!body) return fail(res, traccia, 400, 'invalid_request', 'Il corpo della richiesta non è un oggetto JSON valido')
    const task = TASKS[body.task]
    if (!task) return fail(res, traccia, 400, 'invalid_request', 'Task non valido')
    traccia.task = body.task // solo dopo il controllo: nel log finiscono solo i nomi dei task noti

    // Codice di accesso: tutto prima di chiamare il modello e di consumare le quote
    const codici = leggiCodici(env)
    if (codici.length === 0) return fail(res, traccia, 503, 'ai_disabled', 'Funzioni AI non attive su questo sito')
    const limiti = getLimiti()
    const ip = clientIp(req, env)
    const blocco = await limiti.bloccato(ip)
    if (!blocco.ok) {
      return fail(res, traccia, 429, 'too_many_attempts', 'Troppi codici sbagliati, riprova più tardi', retryAfter(blocco))
    }
    const candidato = req.headers[HEADER_CODICE]
    if (!candidato) return fail(res, traccia, 401, 'access_required', 'Serve un codice di accesso')
    const codice = verificaCodice(candidato, codici)
    if (!codice) {
      await limiti.codiceSbagliato(ip)
      return fail(res, traccia, 401, 'access_invalid', 'Codice di accesso non valido')
    }
    traccia.codice = idCodice(codice)

    let input
    try {
      input = task.validate(body.payload)
    } catch (err) {
      if (err instanceof ValidationError) return fail(res, traccia, 400, 'invalid_request', err.message)
      throw err
    }

    const client = getClient()
    if (!client) return fail(res, traccia, 503, 'not_configured', 'Servizio AI non configurato')

    // Quote: si consumano solo qui, quando la richiesta sta per arrivare al modello
    const quota = await limiti.consuma(traccia.codice, body.task)
    if (!quota.ok) {
      // La quota a vita del codice non si libera aspettando: niente Retry-After
      return quota.code === 'quota_code_exhausted'
        ? fail(res, traccia, 429, quota.code, 'Il codice di accesso ha esaurito le chiamate all\'AI disponibili')
        : fail(res, traccia, 429, quota.code, 'Limite giornaliero raggiunto', retryAfter(quota))
    }

    const prompt = task.build(input)
    const model = modelloPer(body.task, env)
    traccia.modello = model
    // Se il browser chiude la richiesta (pagina lasciata, tempo scaduto) prima della risposta,
    // si interrompe anche la chiamata al modello: smette di generare token
    const interrompi = new AbortController()
    const suChiusura = () => { if (!res.headersSent) interrompi.abort() }
    res.on?.('close', suChiusura)
    try {
      const message = await client.messages
        .stream({
          model,
          max_tokens: prompt.maxTokens,
          system: prompt.system,
          messages: prompt.messages,
          ...(prompt.tools && { tools: prompt.tools, tool_choice: task.toolChoice(model) }),
          ...task.opzioni?.(model),
        }, { signal: interrompi.signal })
        .finalMessage()
      traccia.uso = message.usage ?? null
      traccia.stopReason = message.stop_reason ?? null

      if (message.stop_reason === 'refusal') {
        return fail(res, traccia, 422, 'refused', 'La richiesta non può essere elaborata')
      }
      const result = task.respond(message, prompt)
      if (result.error) return fail(res, traccia, result.status, result.error.code, result.error.message)
      return send(res, traccia, result.status, result.body)
    } catch (err) {
      // Al client arriva solo un codice generico. Nei log va ciò che serve a capire l'errore,
      // mai il suo messaggio: potrebbe riportare parti della richiesta, cioè della bolletta
      // Quota restituita solo se il modello non ha lavorato: rate limit (429) o sovraccarico
      // (529) dell'API, o connessione fallita prima di arrivare. Mai dopo un timeout: la
      // richiesta può essere arrivata ed essere fatturata
      if (modelloNonChiamato(err)) await quota.restituisci()
      if (err instanceof Anthropic.APIUserAbortError) {
        return fail(res, traccia, 499, 'client_closed', 'Richiesta chiusa dal client')
      }
      if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.OverloadedError) {
        console.warn('[ai] rate limit upstream', err.status)
        return fail(res, traccia, 503, 'upstream_busy', 'Servizio AI momentaneamente sovraccarico')
      }
      console.error('[ai]', descriviErrore(err))
      return fail(res, traccia, 502, 'upstream_error', 'Il servizio AI non ha risposto correttamente')
    } finally {
      res.off?.('close', suChiusura)
    }
  }
}

/**
 * Il client di Anthropic. Il livello dei log è fissato qui: impostato da ANTHROPIC_LOG a
 * "debug", l'SDK scriverebbe nei log il corpo delle richieste, cioè la bolletta.
 */
export function nuovoClientAnthropic(apiKey) {
  // La funzione ha 60 secondi (maxDuration in vercel.json): il client si arrende a 50 e non
  // riprova, perché un secondo tentativo non finirebbe in tempo e il primo può essere già pagato
  return new Anthropic({ apiKey, maxRetries: 0, timeout: 50_000, logLevel: 'warn' })
}

let anthropic = null

export default createAiHandler({
  getClient() {
    if (!process.env.ANTHROPIC_API_KEY) return null
    anthropic ??= nuovoClientAnthropic(process.env.ANTHROPIC_API_KEY)
    return anthropic
  },
  getLimiti,
})
