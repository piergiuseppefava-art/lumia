// @ts-check
/**
 * Report ESG salvato: il testo generato dal modello vale solo per le risposte
 * e il metodo di calcolo con cui è stato scritto. Se cambiano, il report è
 * "superato": resta consultabile, ma non va presentato con lo score nuovo.
 */

import { scoreConfrontabile } from './esg.js'

/** @typedef {import('./esg.js').ScoreEsg} ScoreEsg */
/** @typedef {import('./esg.js').Risposte} Risposte */
/**
 * Un report ESG salvato nel profilo dell'azienda.
 * @typedef {object} ReportSalvato
 * @property {string} content testo Markdown
 * @property {string} generatedAt data ISO
 * @property {boolean} incompleto
 * @property {ScoreEsg | null} score score calcolato dal server sulle risposte usate
 * @property {Risposte} risposte
 */
/**
 * I testi del PDF, nella lingua dell'utente (src/i18n.js).
 * @typedef {object} TestiPdf
 * @property {string} incompletePdf
 * @property {string} pdfSuperato
 * @property {(score: ScoreEsg) => string} pdfScore
 * @property {(data: string) => string} pdfGenerato
 */

/** @param {unknown} v */
const isRisposta = (v) => v !== undefined && v !== null && v !== ''

/**
 * Solo le risposte effettivamente date: una risposta vuota equivale a nessuna risposta.
 * @param {Risposte} [risposte]
 * @returns {Risposte}
 */
function risposteDate(risposte = {}) {
  return Object.fromEntries(Object.entries(risposte).filter(([, v]) => isRisposta(v)))
}

/**
 * @param {Risposte} a
 * @param {Risposte} b
 * @returns {boolean}
 */
function stesseRisposte(a, b) {
  const ra = risposteDate(a)
  const rb = risposteDate(b)
  const chiavi = Object.keys(ra)
  return chiavi.length === Object.keys(rb).length && chiavi.every((k) => Object.is(ra[k], rb[k]))
}

/**
 * Report da salvare: testo, score calcolato dal server su quelle risposte
 * (con la sua scoringVersion) e copia delle risposte usate.
 * @param {{ text: string, incompleto?: boolean, score?: ScoreEsg | null }} generato risposta del server
 * @param {Risposte} risposte
 * @param {Date} [data]
 * @returns {ReportSalvato}
 */
export function creaReportSalvato({ text, incompleto, score }, risposte, data = new Date()) {
  return {
    content: text,
    generatedAt: data.toISOString(),
    incompleto: incompleto === true,
    score: score ?? null,
    risposte: risposteDate(risposte),
  }
}

/**
 * Superato se le risposte sono cambiate dopo la generazione o se lo score è stato
 * calcolato con un metodo diverso da quello attuale. Un report salvato prima di questa
 * verifica (senza score né risposte) è superato: non sappiamo da quali dati è nato.
 * @param {Partial<ReportSalvato> | null | undefined} report
 * @param {Risposte} risposteCorrenti
 * @returns {boolean}
 */
export function reportSuperato(report, risposteCorrenti) {
  if (!report?.score || !report.risposte) return true
  if (!scoreConfrontabile(report.score)) return true
  return !stesseRisposte(report.risposte, risposteCorrenti)
}

/**
 * Righe in testa al PDF. Lo score è sempre quello del report (il testo parla di
 * quello), mai lo score attuale: un report superato lo dichiara invece di mescolare
 * dati nuovi e testo vecchio.
 * @param {ReportSalvato} report
 * @param {Risposte} risposteCorrenti
 * @param {TestiPdf} t
 * @returns {string[]}
 */
export function intestazioneReportPdf(report, risposteCorrenti, t) {
  return [
    ...(report.incompleto ? [t.incompletePdf] : []),
    ...(reportSuperato(report, risposteCorrenti) ? [t.pdfSuperato] : []),
    ...(report.score ? [t.pdfScore(report.score)] : []),
    t.pdfGenerato(new Date(report.generatedAt).toLocaleDateString('it-IT')),
  ]
}
