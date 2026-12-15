/**
 * Bolletta di esempio della modalità demo: chi visita il sito senza codice di accesso la
 * carica con un clic, senza chiamare l'AI.
 *
 * Sono i dati della bolletta sintetica B dei test (tests/fixtures/estrazioni-bollette.js:
 * stessi numeri di una bolletta business provata dall'autore, fornitore di fantasia),
 * nella forma in cui li restituirebbe il server dopo la validazione.
 * tests/data/bolletta-esempio.test.js verifica che coincidano con validateBillExtraction.
 */
export const BOLLETTA_ESEMPIO = Object.freeze({
  f1: 1850,
  f2: 820,
  f3: 650,
  prezzoContratto: null,
  perditeRete: null,
  dispacciamento: null,
  spesaVendita: null,
  pc: 0.12798192771084338,
  pcFonte: 'righe_dettaglio',
  pcCoerente: true,
  quotaFissaAnnua: 216,
  fornitore: 'Fornitore Fittizio Due S.r.l.',
  periodo: 'Novembre 2026',
  dataInizio: '2026-11-01',
  dataFine: '2026-11-30',
  consumoAnnuo: 38300,
  consumoAnnuoF1: null,
  consumoAnnuoF2: null,
  consumoAnnuoF3: null,
  consumoAnnuoTipo: 'ultimi_12_mesi',
  tipoCliente: 'altri_usi',
  potenzaImpegnata: 16.5,
})
