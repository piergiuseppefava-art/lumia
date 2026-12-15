/**
 * Client delle funzioni AI.
 *
 * Il browser non conosce prompt, modello né chiave API: invia a /api/ai solo
 * il nome del task e i dati strutturati, che il server valida e trasforma
 * in prompt. Vedi api/ai.js.
 *
 * Ogni richiesta porta il codice di accesso (header X-Codice-Accesso). Senza codice
 * non si chiama il server: il sito pubblico funziona in modalità demo.
 */

import { T } from '../i18n'
import { BILL_MEDIA_TYPES, MAX_BILL_BYTES } from '../utils/limiti-bolletta'
import { leggiCodiceAccesso } from './codice-accesso'

export { BILL_MEDIA_TYPES, MAX_BILL_BYTES }

const ENDPOINT = '/api/ai'
// Come maxDuration della funzione (vercel.json): oltre, il server ha già rinunciato
const TIMEOUT_MS = 60_000

/** Un segnale che si annulla quando si annulla uno qualunque dei segnali dati. */
function unisciSegnali(segnali) {
  if (typeof AbortSignal.any === 'function') return AbortSignal.any(segnali)
  // browser senza AbortSignal.any (Safari prima della 17.4)
  const controllo = new AbortController()
  for (const s of segnali) {
    if (s.aborted) { controllo.abort(s.reason); break }
    s.addEventListener('abort', () => controllo.abort(s.reason), { once: true })
  }
  return controllo.signal
}

/** La lingua del messaggio arriva dal chiamante (prop `lang` dei componenti), non dal DOM. */
export class AiError extends Error {
  constructor(code, status, lang = 'it') {
    super(messageFor(code, lang))
    this.name = 'AiError'
    this.code = code
    this.status = status
  }
}

function messageFor(code, lang) {
  const messages = (T[lang] ?? T.it).aiErrors
  return messages[code] ?? messages.generic
}

/**
 * `signal`: il chiamante annulla la richiesta (per esempio un componente smontato).
 * Errori: 'aborted' (annullata dal chiamante, da non mostrare), 'timeout' (60 secondi).
 */
async function callAi(task, payload, lang, signal) {
  const codice = leggiCodiceAccesso()
  if (!codice) throw new AiError('access_required', 401, lang)
  const scadenza = AbortSignal.timeout(TIMEOUT_MS)
  const segnale = unisciSegnali(signal ? [signal, scadenza] : [scadenza])
  const interrotta = () => new AiError(signal?.aborted ? 'aborted' : 'timeout', 0, lang)
  let response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Codice-Accesso': codice },
      body: JSON.stringify({ task, payload }),
      signal: segnale,
    })
  } catch (e) {
    if (segnale.aborted || e?.name === 'TimeoutError') throw interrotta()
    throw new AiError('network', 0, lang)
  }

  const body = await response.json().catch(() => null)
  if (segnale.aborted) throw interrotta() // il tempo è scaduto mentre arrivava la risposta
  if (!response.ok) {
    // 413 e 429 possono arrivare dalla piattaforma (limite del body, protezioni della piattaforma) senza il nostro JSON
    const code = response.status === 413 ? 'file_too_large'
      : body?.error?.code ?? (response.status === 429 ? 'rate_limited' : 'generic')
    throw new AiError(code, response.status, lang)
  }
  if (!body) throw new AiError('generic', response.status, lang)
  return body
}

function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/** Solo i campi che servono al server, nient'altro dallo store locale. */
function orgPayload(org) {
  return {
    nome: org.nome,
    partitaIva: org.partitaIva,
    settoreAteco: org.settoreAteco,
    numeroDipendenti: org.numeroDipendenti,
  }
}

export async function extractBill(file, { lang = 'it', signal } = {}) {
  if (!BILL_MEDIA_TYPES.includes(file.type)) throw new AiError('invalid_request', 0, lang)
  if (file.size > MAX_BILL_BYTES) throw new AiError('file_too_large', 0, lang)
  // Senza codice non serve leggere il file: la richiesta non partirebbe comunque
  if (!leggiCodiceAccesso()) throw new AiError('access_required', 401, lang)
  const data = await readAsBase64(file)
  const { data: dati } = await callAi('bill-extract', { mediaType: file.type, data }, lang, signal)
  return dati
}

export async function generateCerDocument(docType, cer, org, { lang = 'it', signal } = {}) {
  const { text, truncated } = await callAi('cer-document', {
    docType,
    cer: {
      nome: cer.nome,
      formaGiuridica: cer.formaGiuridica,
      indirizzoSede: cer.indirizzoSede,
      cap: cer.cap,
      provincia: cer.provincia,
      cabinaPrimaria: cer.cabinaPrimaria,
      potenzaTotaleKw: cer.potenzaTotaleKw,
      tipologiaImpianto: cer.tipologiaImpianto,
      numeroMembri: cer.numeroMembri,
    },
    org: orgPayload(org),
  }, lang, signal)
  // truncated: il modello si è fermato al limite di lunghezza, il documento è a metà
  return { text, incompleto: truncated === true }
}

export async function generateEsgReport(org, answers, { lang = 'it', signal } = {}) {
  const { text, truncated, score } = await callAi('esg-report', { org: orgPayload(org), answers }, lang, signal)
  // score: quello calcolato dal server sulle risposte da cui è nato il testo
  return { text, incompleto: truncated === true, score }
}
