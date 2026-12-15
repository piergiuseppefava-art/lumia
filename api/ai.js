import Anthropic from '@anthropic-ai/sdk'
import { getRateLimiter } from './_lib/rate-limit.js'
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
 * Body: { task: 'bill-extract' | 'cer-document' | 'esg-report', payload: {...} }
 * Risposta OK:     { data } | { text, truncated } | { text, score, truncated }
 * Risposta errore: { error: { code, message } }
 */

const DEFAULT_MODEL = 'claude-sonnet-4-6'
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

function clientIp(req) {
  const header = req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || ''
  return String(header).split(',')[0].trim() || req.socket?.remoteAddress || 'unknown'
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

function fail(res, traccia, status, code, message, extraHeaders) {
  send(res, traccia, status, { error: { code, message } }, extraHeaders)
}

/**
 * Una riga JSON per ogni richiesta a /api/ai, letta nei log di Vercel (vedi README).
 * Solo metadati della chiamata: mai il contenuto della richiesta o della risposta
 * (bolletta, dati dell'azienda, testo generato) e mai l'indirizzo IP.
 */
function registraChiamata(traccia, durataMs) {
  console.log(JSON.stringify({
    evento: 'ai',
    task: traccia.task,
    esito: traccia.esito ?? 'eccezione', // codice d'errore restituito al client, o 'ok'
    stato: traccia.stato ?? 500,
    durataMs,
    modello: traccia.modello,
    tokenInput: traccia.uso?.input_tokens ?? null,
    tokenOutput: traccia.uso?.output_tokens ?? null,
    stopReason: traccia.stopReason,
  }))
}

function textOf(message) {
  return message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim()
}

function parseJsonObject(text) {
  try {
    return JSON.parse(text)
  } catch {
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) return null
    try { return JSON.parse(match[0]) } catch { return null }
  }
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
    respond: (message) => ({ status: 200, body: { text: textOf(message), truncated: message.stop_reason === 'max_tokens' } }),
  },
  'esg-report': {
    validate: validateEsgPayload,
    build: buildEsgPrompt,
    respond: (message, prompt) => ({
      status: 200,
      body: { text: textOf(message), score: prompt.score, truncated: message.stop_reason === 'max_tokens' },
    }),
  },
}

export function createAiHandler({ getClient, getLimiter, env = process.env }) {
  return async function handler(req, res) {
    const inizio = Date.now()
    const traccia = { task: null, modello: null, uso: null, stopReason: null, stato: null, esito: null }
    try {
      await gestisci(req, res, traccia)
    } finally {
      registraChiamata(traccia, Date.now() - inizio)
    }
  }

  async function gestisci(req, res, traccia) {
    if (req.method !== 'POST') {
      return fail(res, traccia, 405, 'method_not_allowed', 'Metodo non consentito', { Allow: 'POST' })
    }

    // Controllo dell'origine: impedisce a ALTRI SITI di usare l'endpoint dal browser dei
    // loro visitatori (il browser imposta Origin e non lascia falsificarlo).
    //
    // LIMITE NOTO: non è un'autenticazione. Un client non-browser (curl, script) può
    // inviare qualunque header Origin, compreso quello dell'app. Contro questi client
    // restano solo il rate limiting per IP e il tetto giornaliero globale, e il tetto
    // può essere esaurito da pochi IP: con 20 richieste ogni 10 minuti un solo IP
    // arriva in teoria a 2.880 richieste al giorno, contro un tetto di 300.
    // Vedi README, "Limiti noti della protezione".
    const origin = req.headers.origin
    if (!origin || !allowedOrigins(env).has(origin)) {
      return fail(res, traccia, 403, 'forbidden_origin', 'Origine non autorizzata')
    }
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
      return fail(res, traccia, 415, 'unsupported_media_type', 'Content-Type deve essere application/json')
    }

    const body = typeof req.body === 'string' ? parseJsonObject(req.body) : req.body
    const task = TASKS[body?.task]
    if (!task) return fail(res, traccia, 400, 'invalid_request', 'Task non valido')
    traccia.task = body.task // solo dopo il controllo: nel log finiscono solo i nomi dei task noti

    let input
    try {
      input = task.validate(body.payload)
    } catch (err) {
      if (err instanceof ValidationError) return fail(res, traccia, 400, 'invalid_request', err.message)
      throw err
    }

    const rate = await getLimiter().check(clientIp(req))
    if (!rate.ok) {
      const retryAfter = Math.max(1, Math.ceil(rate.retryAfterMs / 1000))
      return fail(res, traccia, 429, 'rate_limited', 'Troppe richieste, riprova più tardi', { 'Retry-After': String(retryAfter) })
    }

    const client = getClient()
    if (!client) return fail(res, traccia, 503, 'not_configured', 'Servizio AI non configurato')

    const prompt = task.build(input)
    const model = env.ANTHROPIC_MODEL || DEFAULT_MODEL
    traccia.modello = model
    try {
      const message = await client.messages
        .stream({
          model,
          max_tokens: prompt.maxTokens,
          system: prompt.system,
          messages: prompt.messages,
          ...(prompt.tools && { tools: prompt.tools, tool_choice: task.toolChoice(model) }),
        })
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
      // I dettagli restano nei log del server: al client arriva solo un codice generico
      if (err instanceof Anthropic.RateLimitError) {
        console.warn('[ai] rate limit upstream')
        return fail(res, traccia, 503, 'upstream_busy', 'Servizio AI momentaneamente sovraccarico')
      }
      if (err instanceof Anthropic.APIError) {
        console.error('[ai] errore API', err.status, err.message)
      } else {
        console.error('[ai] errore inatteso', err)
      }
      return fail(res, traccia, 502, 'upstream_error', 'Il servizio AI non ha risposto correttamente')
    }
  }
}

let anthropic = null

export default createAiHandler({
  getClient() {
    if (!process.env.ANTHROPIC_API_KEY) return null
    anthropic ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 120_000 })
    return anthropic
  },
  getLimiter: getRateLimiter,
})
