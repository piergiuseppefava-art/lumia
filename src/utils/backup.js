/**
 * Export / import dei dati locali dell'app (localStorage).
 *
 * Un backup è un file JSON scelto dall'utente, quindi non affidabile: prima di
 * scriverlo in localStorage ogni campo viene ricostruito con il tipo atteso,
 * scartando chiavi sconosciute e valori malformati.
 */

import { ESG_INDICATORS } from '../data/esg-indicators'
import { CAMPI_DA_BOLLETTA, CAMPI_ESEMPIO, FONTI_CONSUMO_DICHIARATO, ORIGINI_QUOTA_FISSA, VALORI_ESEMPIO } from '../domain/stato-calcolatore'
import { VERSIONE_DATI, CHIAVI_DATI, aggiornaDati } from '../store/archivio'

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024
// `_version` del backup = versione dei dati (src/store/archivio.js): un backup vecchio
// passa dagli stessi aggiornamenti di localStorage
export const STORAGE_KEYS = CHIAVI_DATI

const CER_STATES = ['in_costituzione', 'in_attivazione', 'attiva', 'sospesa']
const CER_DOC_KEYS = ['statuto', 'regolamento', 'letteraDistributore', 'checklistGSE']
const FONTI_CONSUMO = ['bolletta_annuo', 'periodo', 'utente']
const INDICATOR_IDS = new Set(ESG_INDICATORS.map((i) => i.id))

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const isoDate = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null)
const isoDay = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : [])

function generatedDoc(v) {
  if (!isObj(v) || typeof v.content !== 'string') return null
  return { content: v.content.slice(0, 200_000), generatedAt: isoDate(v.generatedAt), incompleto: v.incompleto === true }
}

function cer(v) {
  if (!isObj(v) || typeof v.id !== 'string' || !v.nome) return null
  const docs = isObj(v.documentiGenerati) ? v.documentiGenerati : {}
  return {
    id: str(v.id, 64),
    nome: str(v.nome, 120),
    formaGiuridica: str(v.formaGiuridica, 40),
    cabinaPrimaria: str(v.cabinaPrimaria, 120),
    indirizzoSede: str(v.indirizzoSede, 200),
    provincia: str(v.provincia, 2),
    cap: str(v.cap, 5),
    potenzaTotaleKw: num(v.potenzaTotaleKw),
    tipologiaImpianto: str(v.tipologiaImpianto, 40),
    numeroMembri: Math.max(1, Math.round(num(v.numeroMembri, 1))),
    stato: CER_STATES.includes(v.stato) ? v.stato : 'in_costituzione',
    documentiGenerati: Object.fromEntries(CER_DOC_KEYS.map((k) => [k, generatedDoc(docs[k])])),
    dataCreazione: isoDate(v.dataCreazione),
    dataCostituzione: isoDate(v.dataCostituzione),
  }
}

function esgAnswers(v) {
  if (!isObj(v)) return {}
  const out = {}
  for (const [k, val] of Object.entries(v)) {
    if (!INDICATOR_IDS.has(k)) continue
    if (typeof val === 'boolean' || (typeof val === 'number' && Number.isFinite(val))) out[k] = val
    else if (typeof val === 'string') out[k] = val.slice(0, 60)
  }
  return out
}

function esgScore(v) {
  if (!isObj(v)) return null
  const n = (x) => Math.min(100, Math.max(0, Math.round(num(x))))
  return {
    E: n(v.E), S: n(v.S), G: n(v.G), total: n(v.total),
    classe: ['A', 'B', 'C', 'D', 'E'].includes(v.classe) ? v.classe : 'E',
    // Senza versione lo score è del metodo iniziale: resta non confrontabile (vedi scoreConfrontabile)
    ...(Number.isInteger(v.scoringVersion) && v.scoringVersion > 0 ? { scoringVersion: v.scoringVersion } : {}),
  }
}

function esgReport(v) {
  const doc = generatedDoc(v)
  if (!doc) return null
  // Senza score o risposte il report risulta "superato" (vedi reportSuperato)
  return { ...doc, score: esgScore(v.score), ...(isObj(v.risposte) ? { risposte: esgAnswers(v.risposte) } : {}) }
}

function organization(v) {
  if (!isObj(v) || typeof v.id !== 'string') return null
  const esg = isObj(v.esg) ? v.esg : {}
  return {
    id: str(v.id, 64),
    nome: str(v.nome, 120),
    partitaIva: str(v.partitaIva, 16),
    settoreAteco: str(v.settoreAteco, 10),
    numeroDipendenti: numOrNull(v.numeroDipendenti),
    bollette: list(v.bollette, 24).filter(isObj).map((b) => ({
      kwh: num(b.kwh), f1: num(b.f1), f2: num(b.f2), f3: num(b.f3), pc: num(b.pc),
      fornitore: str(b.fornitore, 80), periodo: str(b.periodo, 80),
      dataInizio: isoDay(b.dataInizio), dataFine: isoDay(b.dataFine),
      consumoAnnuo: numOrNull(b.consumoAnnuo),
      fonteConsumoAnnuo: FONTI_CONSUMO.includes(b.fonteConsumoAnnuo) ? b.fonteConsumoAnnuo : null,
    })),
    contrattoAttuale: null,
    consumoAnnuoDichiarato: numOrNull(v.consumoAnnuoDichiarato),
    fonteConsumoAnnuo: FONTI_CONSUMO_DICHIARATO.includes(v.fonteConsumoAnnuo) ? v.fonteConsumoAnnuo : null,
    consumoDaVerificare: v.consumoDaVerificare === true,
    cerAssociate: list(v.cerAssociate, 50).map(cer).filter(Boolean),
    esg: {
      risposte: esgAnswers(esg.risposte),
      score: esgScore(esg.score),
      ultimoReport: esgReport(esg.ultimoReport),
      storico: list(esg.storico, 12).filter(isObj).map((s) => ({ score: esgScore(s.score), date: isoDate(s.date) })),
    },
    createdAt: isoDate(v.createdAt),
    updatedAt: isoDate(v.updatedAt),
  }
}

function inputs(v) {
  if (!isObj(v)) return null
  const pos = (x, fallback) => Math.max(0, num(x, fallback))
  // null = non noto / da inserire: resta null, non diventa un valore predefinito
  const posOrNull = (x, fallback) => (x === null ? null : pos(x, fallback))
  // Un valore mancante o non valido diventa il valore di esempio, dichiarato come tale
  const valido = (x) => typeof x === 'number' && Number.isFinite(x)
  const esempiDichiarati = Array.isArray(v.valoriEsempio) ? v.valoriEsempio : []
  // (per prezzo e quota fissa null vuol dire "da inserire", non mancante)
  const mancante = (c) => (c === 'consumoAnnuo' ? !valido(v[c]) : v[c] !== null && !valido(v[c]))
  const valoriEsempio = CAMPI_ESEMPIO.filter((c) => esempiDichiarati.includes(c) || mancante(c))
  const prezzoAttuale = posOrNull(v.prezzoAttuale, VALORI_ESEMPIO.prezzoAttuale)
  const quotaFissaAttuale = posOrNull(v.quotaFissaAttuale, VALORI_ESEMPIO.quotaFissaAttuale)
  const dichiarati = Array.isArray(v.daInserire) ? v.daInserire : []
  // prezzo e quota fissa servono sempre: se mancano sono da inserire anche se il backup non lo dice
  const daInserire = CAMPI_DA_BOLLETTA.filter((c) => dichiarati.includes(c)
    || (c === 'prezzoAttuale' && prezzoAttuale === null)
    || (c === 'quotaFissaAttuale' && quotaFissaAttuale === null))
  return {
    consumoAnnuo: pos(v.consumoAnnuo, VALORI_ESEMPIO.consumoAnnuo),
    fasceAvanzate: v.fasceAvanzate === true,
    f1: posOrNull(v.f1, 0), f2: posOrNull(v.f2, 0), f3: posOrNull(v.f3, 0),
    prezzoAttuale,
    quotaFissaAttuale,
    daInserire,
    valoriEsempio,
    numeroPod: str(v.numeroPod, 20),
    potenzaImpegnata: typeof v.potenzaImpegnata === 'number' && v.potenzaImpegnata > 0 && v.potenzaImpegnata <= 1000 ? v.potenzaImpegnata : null,
    fonteConsumo: fonteConsumo(v.fonteConsumo),
    tipoCliente: ['domestico', 'altri_usi'].includes(v.tipoCliente) ? v.tipoCliente : null,
    ...(ORIGINI_QUOTA_FISSA.includes(v.quotaFissaOrigine) ? { quotaFissaOrigine: v.quotaFissaOrigine } : {}),
  }
}

function fonteConsumo(v) {
  if (!isObj(v) || !FONTI_CONSUMO.includes(v.fonte)) return null
  const intero = (x) => (Number.isInteger(x) && x > 0 && x <= 400 ? x : null)
  return { fonte: v.fonte, giorni: intero(v.giorni), mesi: intero(v.mesi) }
}

function history(v) {
  return list(v, 24).filter(isObj).map((h) => {
    const base = { id: num(h.id, Date.now()), label: str(h.label, 20), consumoAnnuo: num(h.consumoAnnuo) }
    if (h.versioneCalcolo === 2 && typeof h.periodo === 'string' && /^\d{4}-\d{2}$/.test(h.periodo)) {
      return {
        ...base,
        periodo: h.periodo,
        costoEnergiaAttuale: num(h.costoEnergiaAttuale),
        costoEnergiaPun: num(h.costoEnergiaPun),
        differenza: num(h.differenza),
        quotaFissa: num(h.quotaFissa),
        versioneCalcolo: 2,
      }
    }
    // Voce del calcolo precedente: conservata, mostrata come non confrontabile
    return { ...base, costoAttuale: num(h.costoAttuale), costoPunRiferimento: num(h.costoPunRiferimento) }
  })
}

/**
 * Converte il testo di un file di backup in dati sicuri da salvare.
 * Ritorna null se il file non è un backup Lumia valido.
 */
export function parseBackup(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObj(raw) || !Number.isInteger(raw._version) || raw._version < 1 || raw._version > VERSIONE_DATI) return null
  // Prima gli aggiornamenti di formato (gli stessi di localStorage), poi la verifica dei tipi
  const dati = aggiornaDati({
    organization: raw.eb_organization ?? null,
    inputs: raw.eb_inputs ?? null,
    history: raw.eb_history ?? null,
  }, raw._version)
  const org = organization(dati.organization)
  if (!org) return null
  return {
    [STORAGE_KEYS.organization]: org,
    [STORAGE_KEYS.inputs]: inputs(dati.inputs),
    [STORAGE_KEYS.history]: history(dati.history),
  }
}

/** Il file è un backup di una versione più recente dell'app: non si importa, con un messaggio dedicato. */
export function backupPiuRecente(text) {
  try {
    const raw = JSON.parse(text)
    return isObj(raw) && Number.isInteger(raw._version) && raw._version > VERSIONE_DATI
  } catch {
    return false
  }
}

export function buildBackup(storage = localStorage) {
  const read = (key, fallback) => {
    try {
      return JSON.parse(storage.getItem(key)) ?? fallback
    } catch {
      return fallback
    }
  }
  return {
    _version: VERSIONE_DATI,
    _exportedAt: new Date().toISOString(),
    [STORAGE_KEYS.organization]: read(STORAGE_KEYS.organization, null),
    [STORAGE_KEYS.inputs]: read(STORAGE_KEYS.inputs, null),
    [STORAGE_KEYS.history]: read(STORAGE_KEYS.history, []),
  }
}
