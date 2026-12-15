// @ts-check
/**
 * Regole di dominio della CER: quando un documento è utilizzabile e quando la
 * CER può avanzare di stato.
 */

export const DOCUMENTI_CER = ['statuto', 'regolamento', 'letteraDistributore', 'checklistGSE']

/**
 * @typedef {object} DocumentoCer
 * @property {string} [testo] testo Markdown generato
 * @property {boolean} [incompleto] true se il modello si è fermato al limite di lunghezza
 */
/**
 * @typedef {object} Cer
 * @property {string} stato 'in_costituzione' | 'in_attivazione' | 'attiva'
 * @property {Record<string, DocumentoCer | null | undefined>} [documentiGenerati]
 */

/**
 * Un documento è completo se esiste e non è stato interrotto dal limite di lunghezza
 * del modello. I documenti salvati prima di questa verifica non hanno l'indicazione:
 * non avendo informazioni contrarie, restano validi come prima.
 */
/**
 * @param {DocumentoCer | null | undefined} doc
 * @returns {boolean}
 */
export function documentoCompleto(doc) {
  return Boolean(doc) && doc.incompleto !== true
}

/**
 * Quanti dei quattro documenti della CER sono completi.
 * @param {Cer} cer
 * @returns {number}
 */
export function contaDocumentiCompleti(cer) {
  return DOCUMENTI_CER.filter((k) => documentoCompleto(cer.documentiGenerati?.[k])).length
}

/**
 * Passaggio "in costituzione" → "in attivazione": servono tutti i documenti, completi.
 * @param {Cer} cer
 * @returns {boolean}
 */
export function puoPassareInAttivazione(cer) {
  return cer.stato === 'in_costituzione' && contaDocumentiCompleti(cer) === DOCUMENTI_CER.length
}
