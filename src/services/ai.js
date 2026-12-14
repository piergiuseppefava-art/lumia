/**
 * Client delle funzioni AI.
 *
 * Il browser non conosce prompt, modello né chiave API: invia a /api/ai solo
 * il nome del task e i dati strutturati, che il server valida e trasforma
 * in prompt. Vedi api/ai.js.
 */

import { T } from '../i18n'

const ENDPOINT = '/api/ai'
export const MAX_BILL_BYTES = 3 * 1024 * 1024
export const BILL_MEDIA_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

export class AiError extends Error {
  constructor(code, status) {
    super(messageFor(code))
    this.name = 'AiError'
    this.code = code
    this.status = status
  }
}

function messageFor(code) {
  const lang = globalThis.document?.documentElement.lang === 'en' ? 'en' : 'it'
  const messages = T[lang].aiErrors
  return messages[code] ?? messages.generic
}

async function callAi(task, payload) {
  let response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, payload }),
    })
  } catch {
    throw new AiError('network', 0)
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    // 413 e 429 possono arrivare dalla piattaforma (limite body, firewall) senza il nostro JSON
    const code = response.status === 413 ? 'file_too_large'
      : body?.error?.code ?? (response.status === 429 ? 'rate_limited' : 'generic')
    throw new AiError(code, response.status)
  }
  if (!body) throw new AiError('generic', response.status)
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

export async function extractBill(file) {
  if (!BILL_MEDIA_TYPES.includes(file.type)) throw new AiError('invalid_request', 0)
  if (file.size > MAX_BILL_BYTES) throw new AiError('file_too_large', 0)
  const data = await readAsBase64(file)
  const { data: dati } = await callAi('bill-extract', { mediaType: file.type, data })
  return dati
}

export async function generateCerDocument(docType, cer, org) {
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
  })
  // truncated: il modello si è fermato al limite di lunghezza, il documento è a metà
  return { text, incompleto: truncated === true }
}

export async function generateEsgReport(org, answers) {
  const { text, truncated, score } = await callAi('esg-report', { org: orgPayload(org), answers })
  // score: quello calcolato dal server sulle risposte da cui è nato il testo
  return { text, incompleto: truncated === true, score }
}
