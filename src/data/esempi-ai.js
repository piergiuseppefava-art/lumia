/**
 * Esempi della modalità demo per CER ed ESG: quello che un visitatore vede senza codice di
 * accesso, senza chiamare l'AI. Tutti i dati sono inventati.
 *
 * I 4 documenti della CER e il report ESG dell'azienda qui sotto sono stati generati una
 * volta dall'AI con scripts/genera-esempi-ai.js (stessa validazione e stessi prompt della
 * produzione), salvati in public/esempi/ e riletti a mano. tests/data/esempi-ai.test.js
 * controlla che ci siano tutti e che non contengano dati di contatto.
 * La bolletta di esempio è in bolletta-esempio.js.
 */

/** Giorno in cui sono stati generati i documenti di esempio (AAAA-MM-GG). */
export const DATA_ESEMPI = '2026-12-15'

export const ESEMPIO_AZIENDA = { nome: 'Officina Rossi S.r.l.', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 12 }

export const ESEMPIO_CER = {
  nome: 'CER Valle Verde',
  formaGiuridica: 'associazione',
  indirizzoSede: 'Via Roma 1',
  cap: '24100',
  provincia: 'BG',
  cabinaPrimaria: 'Cabina primaria di esempio',
  potenzaTotaleKw: 200,
  tipologiaImpianto: 'fotovoltaico',
  numeroMembri: 25,
}

// Profilo coerente di una piccola officina: 12 dipendenti, amministratore unico (G04 e G08,
// domande sul CdA, non si applicano), consumo di 38,3 MWh come la bolletta di esempio.
export const ESEMPIO_RISPOSTE_ESG = {
  E01: 8.9, E02: 38.3, E03: 30, E04: false, E05: false, E06: true, E07: 12, E08: true, E09: 65, E10: 420, E11: true, E12: 'parziale', E13: true, E14: false, E15: 25000,
  S01: 12, S02: 25, S03: 8, S04: 16, S05: true, S06: false, S07: false, S08: 0, S09: 6, S10: true, S11: '1-2 attività', S12: false, S13: 4000,
  G00: 'amministratore unico', G01: true, G02: false, G03: false, G05: false, G06: true, G07: true, G09: false, G10: false, G11: false, G12: false,
}

/** Percorsi dei Markdown in public/esempi/, caricati con fetch solo quando servono. */
export const esempioDocumentoCer = (docKey) => `/esempi/cer-${docKey}.md`
export const ESEMPIO_REPORT_ESG = '/esempi/esg-report.md'
