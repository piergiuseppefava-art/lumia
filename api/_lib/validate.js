// @ts-check
/**
 * Validazione e normalizzazione dei payload in ingresso a /api/ai.
 *
 * Il client non invia mai prompt né parametri del modello: solo dati
 * strutturati, controllati qui campo per campo (tipo, lunghezza, enum).
 * Ogni funzione restituisce un oggetto pulito oppure lancia ValidationError.
 *
 * I dati in ingresso (payload del client, JSON del modello) sono di tipo `any`: non sono
 * fidati e acquistano un tipo solo dopo i controlli di queste funzioni.
 */

import { ESG_INDICATORS } from '../../src/data/esg-indicators.js'
import { isValidPartitaIva, normalizePartitaIva } from '../../src/utils/validation.js'
import { BILL_MEDIA_TYPES, MAX_BILL_BYTES } from '../../src/utils/limiti-bolletta.js'
import { giorniPeriodo, TIPI_CONSUMO_ANNUO, TIPI_CLIENTE, prezzoEnergiaDaBolletta, quotaFissaAnnuaDaBolletta } from '../../src/domain/energia.js'

/** Un dato del client non valido: diventa una risposta 400 invalid_request. */
export class ValidationError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
  }
}

export { BILL_MEDIA_TYPES, MAX_BILL_BYTES }
const MAX_BILL_BASE64_CHARS = Math.ceil(MAX_BILL_BYTES / 3) * 4

export const CER_DOC_TYPES = ['statuto', 'regolamento', 'letteraDistributore', 'checklistGSE']
const LEGAL_FORMS = ['associazione', 'cooperativa', 'consorzio', 'altro']
const PLANT_TYPES = ['fotovoltaico', 'eolico', 'idroelettrico', 'biogas', 'misto']
const ATECO_CODES = ['C', 'G', 'I', 'F', 'M', 'H', 'J', 'altro']

const INDICATORS_BY_ID = new Map(ESG_INDICATORS.map((ind) => [ind.id, ind]))

/**
 * @param {unknown} v
 * @returns {boolean} true per un oggetto semplice (non null, non array)
 */
function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

/**
 * Testo libero dell'utente: rimuove caratteri di controllo e i delimitatori
 * usati nel prompt, comprime gli spazi e impone una lunghezza massima.
 * @param {unknown} value
 * @param {{ field: string, max: number, required?: boolean }} regole
 * @returns {string}
 */
export function cleanText(value, { field, max, required = false }) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ValidationError(`${field} è obbligatorio`)
    return ''
  }
  if (typeof value !== 'string') throw new ValidationError(`${field} deve essere una stringa`)
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (required && cleaned.length === 0) throw new ValidationError(`${field} è obbligatorio`)
  if (cleaned.length > max) throw new ValidationError(`${field} supera ${max} caratteri`)
  return cleaned
}

/**
 * Un numero (anche scritto come testo) dentro l'intervallo, altrimenti ValidationError.
 * @param {unknown} value
 * @param {{ field: string, min: number, max: number, integer?: boolean }} regole
 * @returns {number}
 */
function number(value, { field, min, max, integer = false }) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new ValidationError(`${field} deve essere un numero`)
  if (integer && !Number.isInteger(n)) throw new ValidationError(`${field} deve essere un intero`)
  if (n < min || n > max) throw new ValidationError(`${field} fuori intervallo (${min}–${max})`)
  return n
}

/**
 * Il valore, se è tra quelli ammessi, altrimenti ValidationError.
 * @template T
 * @param {any} value
 * @param {readonly T[]} allowed
 * @param {string} field
 * @returns {T}
 */
function oneOf(value, allowed, field) {
  if (!allowed.includes(value)) throw new ValidationError(`${field} non valido`)
  return value
}

/**
 * I soli campi dell'azienda che servono al prompt, ripuliti.
 * @param {any} raw
 * @returns {{ nome: string, partitaIva: string, settoreAteco: string, numeroDipendenti: number | null }}
 */
function organization(raw) {
  if (!isPlainObject(raw)) throw new ValidationError('org mancante')
  const piva = normalizePartitaIva(raw.partitaIva)
  return {
    nome: cleanText(raw.nome, { field: 'org.nome', max: 120, required: true }),
    // Una P.IVA non valida non blocca la richiesta: viene semplicemente omessa dal prompt
    partitaIva: isValidPartitaIva(piva) ? piva : '',
    settoreAteco: ATECO_CODES.includes(raw.settoreAteco) ? raw.settoreAteco : 'altro',
    numeroDipendenti: Number.isInteger(raw.numeroDipendenti) && raw.numeroDipendenti > 0
      ? Math.min(raw.numeroDipendenti, 100_000)
      : null,
  }
}

/**
 * Bolletta: tipo del file ammesso e contenuto base64 entro il limite di dimensione.
 * @param {any} payload
 * @returns {{ mediaType: string, data: string }}
 */
export function validateBillPayload(payload) {
  if (!isPlainObject(payload)) throw new ValidationError('payload mancante')
  const mediaType = oneOf(payload.mediaType, BILL_MEDIA_TYPES, 'mediaType')
  const { data } = payload
  if (typeof data !== 'string' || data.length === 0) throw new ValidationError('file mancante')
  if (data.length > MAX_BILL_BASE64_CHARS) throw new ValidationError('file troppo grande')
  if (data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
    throw new ValidationError('file non codificato correttamente')
  }
  return { mediaType, data }
}

/**
 * Documento CER: tipo di documento, dati della CER e dell'azienda.
 * @param {any} payload
 */
export function validateCerPayload(payload) {
  if (!isPlainObject(payload)) throw new ValidationError('payload mancante')
  const docType = oneOf(payload.docType, CER_DOC_TYPES, 'docType')
  const raw = payload.cer
  if (!isPlainObject(raw)) throw new ValidationError('cer mancante')

  const cap = String(raw.cap ?? '').trim()
  if (!/^\d{5}$/.test(cap)) throw new ValidationError('CAP non valido')
  const provincia = String(raw.provincia ?? '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(provincia)) throw new ValidationError('provincia non valida')

  const cer = {
    nome: cleanText(raw.nome, { field: 'cer.nome', max: 120, required: true }),
    formaGiuridica: oneOf(raw.formaGiuridica, LEGAL_FORMS, 'cer.formaGiuridica'),
    indirizzoSede: cleanText(raw.indirizzoSede, { field: 'cer.indirizzoSede', max: 200, required: true }),
    cap,
    provincia,
    cabinaPrimaria: cleanText(raw.cabinaPrimaria, { field: 'cer.cabinaPrimaria', max: 120, required: true }),
    potenzaTotaleKw: number(raw.potenzaTotaleKw, { field: 'cer.potenzaTotaleKw', min: 0.1, max: 100_000 }),
    tipologiaImpianto: oneOf(raw.tipologiaImpianto, PLANT_TYPES, 'cer.tipologiaImpianto'),
    numeroMembri: number(raw.numeroMembri, { field: 'cer.numeroMembri', min: 1, max: 100_000, integer: true }),
  }
  return { docType, cer, org: organization(payload.org) }
}

/**
 * Le risposte ESG sono accettate solo per indicatori noti e con il tipo atteso:
 * il testo delle domande nel prompt viene dal catalogo server-side, mai dal client.
 * @param {any} payload
 * @returns {{ answers: Record<string, boolean | number | string>, org: ReturnType<typeof organization> }}
 */
export function validateEsgPayload(payload) {
  if (!isPlainObject(payload)) throw new ValidationError('payload mancante')
  const rawAnswers = payload.answers
  if (!isPlainObject(rawAnswers)) throw new ValidationError('answers mancante')

  /** @type {Record<string, boolean | number | string>} */
  const answers = {}
  for (const [id, value] of Object.entries(rawAnswers)) {
    const ind = INDICATORS_BY_ID.get(id)
    if (!ind) throw new ValidationError(`indicatore sconosciuto: ${id}`)
    if (value === null || value === undefined || value === '') continue
    switch (ind.type) {
      case 'boolean':
        if (typeof value !== 'boolean') throw new ValidationError(`${id} deve essere sì/no`)
        answers[id] = value
        break
      case 'percentage':
        answers[id] = number(value, { field: id, min: 0, max: 100 })
        break
      case 'number':
        answers[id] = number(value, { field: id, min: 0, max: 1e9 })
        break
      case 'select':
        answers[id] = oneOf(value, ind.options, id)
        break
      default:
        throw new ValidationError(`${id} ha un tipo non gestito`)
    }
  }
  if (Object.keys(answers).length === 0) throw new ValidationError('nessuna risposta ESG fornita')
  return { answers, org: organization(payload.org) }
}

/**
 * Valida il JSON estratto dal modello dalla bolletta prima di restituirlo al client.
 * @param {any} raw l'input dello strumento registra_bolletta
 * @returns i dati puliti, o null se la bolletta non è leggibile
 */
export function validateBillExtraction(raw) {
  if (!isPlainObject(raw)) return null
  /** @param {unknown} v @returns {number | null} kWh plausibili */
  const kwh = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e8 ? v : null)
  const f1 = kwh(raw.f1)
  const f2 = kwh(raw.f2)
  const f3 = kwh(raw.f3)
  // Righe di prezzo in €/kWh: oltre 2 €/kWh è un errore di lettura (es. € al posto di €/kWh)
  /** @param {unknown} v @returns {number | null} */
  const euroKwh = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 2 ? v : null)
  if (f1 === null || f2 === null || f3 === null) return null
  if (f1 + f2 + f3 === 0) return null
  // Bollette business: c'è anche l'energia reattiva, in kvarh, con la stessa tabella per fasce.
  // Il modello la riporta a parte solo per questo controllo: se una fascia dei consumi coincide
  // con la reattiva, ha letto la tabella sbagliata e i consumi non sono affidabili.
  const reattiva = [raw.energiaReattivaF1, raw.energiaReattivaF2, raw.energiaReattivaF3].map(kwh)
  if ([f1, f2, f3].some((attiva, i) => reattiva[i] !== null && reattiva[i] > 0 && attiva === reattiva[i])) return null
  /** @param {unknown} v @returns {string} */
  const text = (v) => (typeof v === 'string' ? cleanText(v.slice(0, 200), { field: 'testo', max: 200 }).slice(0, 80) : '')

  // Periodo fatturato: le due date valgono solo insieme e solo se formano un periodo plausibile
  const periodoValido = giorniPeriodo(raw.dataInizio, raw.dataFine) !== null

  // Prezzo da confrontare (regola A): calcolato qui dalle righe estratte, mai letto come "prezzo medio"
  const righePrezzo = {
    prezzoContratto: euroKwh(raw.prezzoContratto),
    perditeRete: euroKwh(raw.perditeRete),
    dispacciamento: euroKwh(raw.dispacciamento),
    spesaVendita: euroKwh(raw.spesaVendita),
  }
  // Righe di dettaglio della materia energia (bollette senza Box né Scontrino): kWh e € per riga
  /** @param {unknown} v @returns {number | null} */
  const euro = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e7 ? v : null)
  const righe = Array.isArray(raw.righeEnergia) && raw.righeEnergia.length > 0 && raw.righeEnergia.length <= 6
    ? raw.righeEnergia.map((/** @type {any} */ r) => (isPlainObject(r) && kwh(r.kwh) > 0 && euro(r.euro) !== null ? { kwh: r.kwh, euro: r.euro } : null))
    : null
  const prezzo = prezzoEnergiaDaBolletta({
    ...righePrezzo,
    righeEnergia: righe && !righe.includes(null) ? righe : null,
    righeEnergiaPerditeIncluse: raw.righeEnergiaPerditeIncluse === true,
    materiaEnergiaEuro: euro(raw.materiaEnergiaEuro),
    quotaFissaPeriodoEuro: euro(raw.quotaFissaPeriodoEuro),
    dispacciamentoEuro: euro(raw.dispacciamentoEuro),
  })
  const quotaFissaAnnua = quotaFissaAnnuaDaBolletta(
    typeof raw.quotaFissaVendita === 'number' && raw.quotaFissaVendita < 10_000 ? raw.quotaFissaVendita : null,
    raw.quotaFissaVenditaUnita,
  )

  return {
    f1, f2, f3,
    ...righePrezzo,
    pc: prezzo.prezzo,
    pcFonte: prezzo.fonte,
    pcCoerente: prezzo.coerente,
    quotaFissaAnnua,
    fornitore: text(raw.fornitore),
    periodo: text(raw.periodo),
    dataInizio: periodoValido ? raw.dataInizio : null,
    dataFine: periodoValido ? raw.dataFine : null,
    // Consumo annuo stampato in bolletta: la scelta se usarlo spetta a annualizzaConsumo
    consumoAnnuo: kwh(raw.consumoAnnuo),
    consumoAnnuoF1: kwh(raw.consumoAnnuoF1),
    consumoAnnuoF2: kwh(raw.consumoAnnuoF2),
    consumoAnnuoF3: kwh(raw.consumoAnnuoF3),
    consumoAnnuoTipo: TIPI_CONSUMO_ANNUO.includes(raw.consumoAnnuoTipo) ? raw.consumoAnnuoTipo : null,
    tipoCliente: TIPI_CLIENTE.includes(raw.tipoCliente) ? raw.tipoCliente : null,
    // Potenza impegnata in kW: serve a escludere le offerte riservate ad altre potenze
    potenzaImpegnata: typeof raw.potenzaImpegnata === 'number' && Number.isFinite(raw.potenzaImpegnata)
      && raw.potenzaImpegnata > 0 && raw.potenzaImpegnata <= 1000 ? raw.potenzaImpegnata : null,
  }
}
