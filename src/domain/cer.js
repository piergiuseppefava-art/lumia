/**
 * Regole di dominio della CER: quando un documento è utilizzabile e quando la
 * CER può avanzare di stato.
 */

export const DOCUMENTI_CER = ['statuto', 'regolamento', 'letteraDistributore', 'checklistGSE']

/**
 * Un documento è completo se esiste e non è stato interrotto dal limite di lunghezza
 * del modello. I documenti salvati prima di questa verifica non hanno l'indicazione:
 * non avendo informazioni contrarie, restano validi come prima.
 */
export function documentoCompleto(doc) {
  return Boolean(doc) && doc.incompleto !== true
}

export function contaDocumentiCompleti(cer) {
  return DOCUMENTI_CER.filter((k) => documentoCompleto(cer.documentiGenerati?.[k])).length
}

/** Passaggio "in costituzione" → "in attivazione": servono tutti i documenti, completi. */
export function puoPassareInAttivazione(cer) {
  return cer.stato === 'in_costituzione' && contaDocumentiCompleti(cer) === DOCUMENTI_CER.length
}
