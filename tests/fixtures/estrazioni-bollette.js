/**
 * Estrazioni attese delle bollette sintetiche in tests/fixtures/bolletta-business-sintetica.txt
 * (DATI INVENTATI): il JSON che il modello deve restituire leggendo ciascuna bolletta.
 * Le usano i test del server (tests/api/bolletta-business.test.js, che verifica che ogni numero
 * sia scritto nella bolletta) e i test dei flussi come risposta del modello simulato.
 */

/** Bolletta A: BT altri usi, Box dell'offerta, consumo annuo per fascia. */
export const ESTRAZIONE = {
  f1: 2180, f2: 1020, f3: 940,
  energiaReattivaF1: 1090, energiaReattivaF2: 410, energiaReattivaF3: 300,
  prezzoContratto: 0.135, perditeRete: 0.0138, dispacciamento: 0.012, spesaVendita: 0.1608,
  quotaFissaVendita: 15, quotaFissaVenditaUnita: 'mese',
  fornitore: 'Fornitore Fittizio S.p.A.', periodo: 'Ottobre 2026', dataInizio: '2026-10-01', dataFine: '2026-10-31',
  consumoAnnuo: 48600, consumoAnnuoF1: 25400, consumoAnnuoF2: 12100, consumoAnnuoF3: 11100,
  consumoAnnuoTipo: 'ultimi_12_mesi', tipoCliente: 'altri_usi', potenzaImpegnata: 30,
}

/** Bolletta B: formato vecchio, senza Box né Scontrino (numeri della bolletta "Voltaria" dell'utente). */
export const ESTRAZIONE_B = {
  f1: 1850, f2: 820, f3: 650,
  prezzoContratto: null, perditeRete: null, dispacciamento: null, spesaVendita: null,
  quotaFissaVendita: 18, quotaFissaVenditaUnita: 'mese',
  fornitore: 'Fornitore Fittizio Due S.r.l.', periodo: 'Novembre 2026', dataInizio: '2026-11-01', dataFine: '2026-11-30',
  consumoAnnuo: 38300, consumoAnnuoF1: null, consumoAnnuoF2: null, consumoAnnuoF3: null,
  consumoAnnuoTipo: 'ultimi_12_mesi', tipoCliente: 'altri_usi', potenzaImpegnata: 16.5,
  // Dettaglio della spesa per la materia energia: unica fonte del prezzo in questa bolletta
  righeEnergia: [{ kwh: 1850, euro: 247.90 }, { kwh: 820, euro: 105.37 }, { kwh: 650, euro: 71.63 }],
  righeEnergiaPerditeIncluse: true,
  materiaEnergiaEuro: 490.04, quotaFissaPeriodoEuro: 18, dispacciamentoEuro: 47.14,
}
/** La stessa bolletta B se il modello non trovasse nemmeno le righe di dettaglio. */
export const ESTRAZIONE_B_SENZA_PREZZO = {
  ...ESTRAZIONE_B, righeEnergia: null, righeEnergiaPerditeIncluse: null, materiaEnergiaEuro: null, quotaFissaPeriodoEuro: null, dispacciamentoEuro: null,
}
