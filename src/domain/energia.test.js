import { describe, it, expect } from 'vitest'
import { annualizzaConsumo, campiDaInserire, conValoreInserito, giorniPeriodo, MESI_INDICABILI, migraConsumoDichiarato, aggiornaConsumoDichiarato, confrontoConPun, confrontoOfferteApplicabile, origineQuotaFissa, INPUTS_INIZIALI, CAMPI_ESEMPIO, VALORI_ESEMPIO, campiDiEsempio, senzaEsempio, fontePrezzo,
  FATTORE_PERDITE_BT, inputsDaBolletta, prezzoEnergiaDaBolletta, quotaFissaAnnuaDaBolletta, statoTipoCliente } from './energia.js'

// Bolletta tipo di una PMI: un mese di consumi, nessun dato annuo stampato
const bollettaMarzo = {
  f1: 750, f2: 312.5, f3: 187.5, // 1.250 kWh nel mese
  dataInizio: '2026-03-01', dataFine: '2026-03-31',
  consumoAnnuo: null, consumoAnnuoF1: null, consumoAnnuoF2: null, consumoAnnuoF3: null,
  consumoAnnuoTipo: null,
}

const senzaDate = { ...bollettaMarzo, dataInizio: null, dataFine: null }

describe('annualizzaConsumo — fonte 1: consumo annuo stampato in bolletta', () => {
  it('usa il consumo degli ultimi 12 mesi così com\'è, senza stimare', () => {
    const annuo = annualizzaConsumo({
      ...bollettaMarzo,
      consumoAnnuo: 16200, consumoAnnuoF1: 9700, consumoAnnuoF2: 4300, consumoAnnuoF3: 2200,
      consumoAnnuoTipo: 'ultimi_12_mesi',
    })
    expect(annuo).toMatchObject({ fonte: 'bolletta_annuo', stimato: false, totale: 16200, f1: 9700, f2: 4300, f3: 2200 })
  })

  it('ha la precedenza sulle date del periodo, anche quando ci sono entrambe', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 12000, consumoAnnuoTipo: 'ultimi_12_mesi' })
    expect(annuo.fonte).toBe('bolletta_annuo')
    expect(annuo.totale).toBe(12000)
  })

  it('senza dettaglio per fascia riporta il totale e non inventa le fasce', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 12000, consumoAnnuoTipo: 'ultimi_12_mesi' })
    expect(annuo.f1).toBeNull()
    expect(annuo.f2).toBeNull()
    expect(annuo.f3).toBeNull()
  })

  it('il "consumo da inizio fornitura" (meno di 12 mesi) non è un dato annuo: si passa alle date', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 4000, consumoAnnuoTipo: 'da_inizio_fornitura' })
    expect(annuo.fonte).toBe('periodo')
    expect(annuo.totale).not.toBe(4000)
  })

  it('il "consumo da inizio fornitura" senza date porta a chiedere i mesi all\'utente', () => {
    expect(annualizzaConsumo({ ...senzaDate, consumoAnnuo: 4000, consumoAnnuoTipo: 'da_inizio_fornitura' })).toBeNull()
  })

  it('un consumo annuo più basso dei consumi del solo periodo fatturato non è credibile e viene ignorato', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 900, consumoAnnuoTipo: 'ultimi_12_mesi' })
    expect(annuo.fonte).toBe('periodo')
  })
})

describe('annualizzaConsumo — fonte 2: periodo fatturato', () => {
  it('una bolletta mensile da 1.250 kWh corrisponde a circa 15.000 kWh/anno', () => {
    const annuo = annualizzaConsumo(bollettaMarzo)
    expect(annuo.fonte).toBe('periodo')
    expect(annuo.stimato).toBe(true)
    expect(annuo.giorni).toBe(31)
    expect(annuo.totale).toBeGreaterThan(15000 * 0.97)
    expect(annuo.totale).toBeLessThan(15000 * 1.03)
  })

  it('una bolletta bimestrale con lo stesso consumo medio dà lo stesso valore annuo', () => {
    const bimestrale = { ...bollettaMarzo, f1: 1500, f2: 625, f3: 375, dataFine: '2026-04-30' } // 2.500 kWh in 61 giorni
    const annuoBimestrale = annualizzaConsumo(bimestrale)
    const annuoMensile = annualizzaConsumo(bollettaMarzo)
    expect(annuoBimestrale.giorni).toBe(61)
    expect(annuoBimestrale.totale).toBeGreaterThan(15000 * 0.97)
    expect(annuoBimestrale.totale).toBeLessThan(15000 * 1.03)
    expect(Math.abs(annuoBimestrale.totale - annuoMensile.totale) / annuoMensile.totale).toBeLessThan(0.03)
  })

  it('il valore annuo non è mai il consumo del solo mese', () => {
    expect(annualizzaConsumo(bollettaMarzo).totale).toBeGreaterThan(10 * 1250)
  })

  it('mantiene la ripartizione tra le fasce della bolletta', () => {
    const annuo = annualizzaConsumo(bollettaMarzo)
    expect(annuo.f1 / annuo.totale).toBeCloseTo(750 / 1250, 5)
    expect(annuo.f1 + annuo.f2 + annuo.f3).toBeCloseTo(annuo.totale, 5)
  })

  it('date incoerenti (fine prima dell\'inizio) valgono come date mancanti', () => {
    expect(annualizzaConsumo({ ...bollettaMarzo, dataInizio: '2026-03-31', dataFine: '2026-03-01' })).toBeNull()
  })
})

describe('annualizzaConsumo — fonte 3: mesi indicati dall\'utente', () => {
  it('senza consumo annuo e senza date non fa ipotesi: restituisce null', () => {
    expect(annualizzaConsumo(senzaDate)).toBeNull()
  })

  it('con i mesi indicati dall\'utente stima il valore annuo', () => {
    const bimestrale = { ...senzaDate, f1: 1500, f2: 625, f3: 375 }
    const annuo = annualizzaConsumo(bimestrale, { mesiIndicati: 2 })
    expect(annuo).toMatchObject({ fonte: 'utente', stimato: true, mesi: 2 })
    expect(annuo.totale).toBeCloseTo(15000, 5)
  })

  it('accetta solo le durate proposte all\'utente', () => {
    expect(MESI_INDICABILI).toEqual([1, 2, 3, 6, 12])
    expect(annualizzaConsumo(senzaDate, { mesiIndicati: 0 })).toBeNull()
    expect(annualizzaConsumo(senzaDate, { mesiIndicati: 5 })).toBeNull()
  })

  it('i mesi indicati non scavalcano un dato più affidabile già presente in bolletta', () => {
    expect(annualizzaConsumo(bollettaMarzo, { mesiIndicati: 12 }).fonte).toBe('periodo')
  })
})

describe('giorniPeriodo', () => {
  it('conta i giorni fatturati includendo il primo e l\'ultimo', () => {
    expect(giorniPeriodo('2026-03-01', '2026-03-31')).toBe(31)
    expect(giorniPeriodo('2026-01-01', '2026-02-28')).toBe(59)
  })

  it('rifiuta date inesistenti o mancanti', () => {
    expect(giorniPeriodo('2026-02-30', '2026-03-31')).toBeNull()
    expect(giorniPeriodo(null, '2026-03-31')).toBeNull()
    expect(giorniPeriodo('marzo', '2026-03-31')).toBeNull()
  })
})

describe('consumo annuo salvato prima che esistesse la fonte del dato', () => {
  // Prima della correzione il consumo di una bolletta mensile veniva salvato come annuo:
  // un valore senza fonte può essere 12 volte più basso del reale
  const vecchioSalvataggio = { consumoAnnuoDichiarato: 1250 }

  it('un consumo salvato senza fonte va verificato', () => {
    expect(migraConsumoDichiarato(vecchioSalvataggio)).toEqual({ consumoAnnuoDichiarato: 1250, fonteConsumoAnnuo: null, consumoDaVerificare: true })
  })

  it('se non c\'è nessun consumo salvato non c\'è nulla da verificare', () => {
    expect(migraConsumoDichiarato({ consumoAnnuoDichiarato: null }).consumoDaVerificare).toBe(false)
    expect(migraConsumoDichiarato({}).consumoDaVerificare).toBe(false)
  })

  it('un consumo salvato con la sua fonte non va verificato', () => {
    const stato = { consumoAnnuoDichiarato: 15000, fonteConsumoAnnuo: 'periodo' }
    expect(migraConsumoDichiarato(stato).consumoDaVerificare).toBe(false)
  })

  it('la migrazione è idempotente: un avviso già risolto non ricompare', () => {
    const risolto = { consumoAnnuoDichiarato: 1250, fonteConsumoAnnuo: 'manuale', consumoDaVerificare: false }
    expect(migraConsumoDichiarato(migraConsumoDichiarato(risolto))).toEqual(risolto)
  })

  it('ricaricare la bolletta toglie l\'avviso', () => {
    const stato = migraConsumoDichiarato(vecchioSalvataggio)
    const dopo = aggiornaConsumoDichiarato(stato, { tipo: 'bolletta', kwh: 14718, fonte: 'periodo' })
    expect(dopo).toEqual({ consumoAnnuoDichiarato: 14718, fonteConsumoAnnuo: 'periodo', consumoDaVerificare: false })
  })

  it('confermare il valore toglie l\'avviso e lo registra come dato dell\'utente', () => {
    const stato = migraConsumoDichiarato(vecchioSalvataggio)
    const dopo = aggiornaConsumoDichiarato(stato, { tipo: 'conferma' })
    expect(dopo).toEqual({ consumoAnnuoDichiarato: 1250, fonteConsumoAnnuo: 'manuale', consumoDaVerificare: false })
  })

  it('salvare lo stesso valore senza confermarlo non toglie l\'avviso', () => {
    const stato = migraConsumoDichiarato(vecchioSalvataggio)
    const dopo = aggiornaConsumoDichiarato(stato, { tipo: 'salvataggio', kwh: 1250, fonte: null })
    expect(dopo.consumoDaVerificare).toBe(true)
  })

  it('salvare un valore corretto a mano toglie l\'avviso', () => {
    const stato = migraConsumoDichiarato(vecchioSalvataggio)
    const dopo = aggiornaConsumoDichiarato(stato, { tipo: 'salvataggio', kwh: 15000, fonte: null })
    expect(dopo).toEqual({ consumoAnnuoDichiarato: 15000, fonteConsumoAnnuo: 'manuale', consumoDaVerificare: false })
  })
})

describe('confronto tra contratto attuale e PUN', () => {
  const PUN = 0.12
  // Prezzo del contratto al lordo delle perdite (regola A) pari al PUN più le perdite di rete
  const PUN_LORDO = PUN * 1.1

  it('a parità di prezzo dell\'energia non mostra nessun risparmio, qualunque sia la quota fissa', () => {
    const confronto = confrontoConPun({ consumoAnnuo: 15000, prezzoAttuale: PUN_LORDO, quotaFissaAttuale: 180 }, PUN)
    expect(confronto.differenza).toBeCloseTo(0, 5)
  })

  it('pagare 2 centesimi al kWh sopra il PUN (perdite incluse) su 15.000 kWh vale 300 € l\'anno', () => {
    const confronto = confrontoConPun({ consumoAnnuo: 15000, prezzoAttuale: PUN_LORDO + 0.02, quotaFissaAttuale: 180 }, PUN)
    expect(confronto.differenza).toBeCloseTo(300, 5)
  })

  it('confronta due costi della stessa natura: solo energia, con la quota fissa riportata a parte', () => {
    const confronto = confrontoConPun({ consumoAnnuo: 10000, prezzoAttuale: 0.15, quotaFissaAttuale: 240 }, PUN)
    expect(confronto.costoEnergiaAttuale).toBeCloseTo(1500, 5)
    expect(confronto.costoEnergiaPun).toBeCloseTo(1320, 5)
    expect(confronto.quotaFissaEsclusa).toBe(240)
  })
})

// Valori di una bolletta reale (Iren, luglio 2025, cliente domestico residente),
// verificata a mano: il documento non è nel repository
const bollettaIrenDomestica = {
  f1: 89, f2: 77, f3: 83, dataInizio: '2025-07-01', dataFine: '2025-07-31',
  consumoAnnuo: 3002, consumoAnnuoF1: 836, consumoAnnuoF2: 946, consumoAnnuoF3: 1220,
  consumoAnnuoTipo: 'ultimi_12_mesi', tipoCliente: 'domestico',
}

describe('bolletta domestica reale (Iren, luglio 2025)', () => {
  it('usa il consumo annuo stampato in bolletta con le sue fasce', () => {
    expect(annualizzaConsumo(bollettaIrenDomestica)).toMatchObject({
      fonte: 'bolletta_annuo', stimato: false, totale: 3002, f1: 836, f2: 946, f3: 1220,
    })
  })

  it('per un cliente domestico il confronto con offerte business non è applicabile', () => {
    expect(confrontoOfferteApplicabile(bollettaIrenDomestica.tipoCliente)).toBe(false)
  })

  it('per un cliente business (altri usi) il confronto è applicabile', () => {
    expect(confrontoOfferteApplicabile('altri_usi')).toBe(true)
  })

  it('se il tipo di cliente non si legge, il confronto resta disponibile', () => {
    expect(confrontoOfferteApplicabile(null)).toBe(true)
  })
})

describe('valori di esempio', () => {
  // Bolletta Iren di luglio 2025: quota fissa 14 €/mese, ma l'app mostrava 180 €/anno
  // senza dire che era un valore di esempio. Lo stesso per prezzo 0,18 e consumo 15.000.
  it('al primo avvio consumo, prezzo e quota fissa sono valori di esempio', () => {
    expect(INPUTS_INIZIALI.valoriEsempio).toEqual(CAMPI_ESEMPIO)
    for (const campo of CAMPI_ESEMPIO) expect(INPUTS_INIZIALI[campo]).toBe(VALORI_ESEMPIO[campo])
    expect(origineQuotaFissa(INPUTS_INIZIALI)).toBe('esempio')
    expect(fontePrezzo(INPUTS_INIZIALI)).toBe('esempio')
  })

  it('una quota inserita dall\'utente non è un esempio, anche se vale 180', () => {
    const inserita = conValoreInserito(INPUTS_INIZIALI, 'quotaFissaAttuale', 180)
    expect(origineQuotaFissa(inserita)).toBe('utente')
    expect(inserita.valoriEsempio).toEqual(['consumoAnnuo', 'prezzoAttuale'])
  })

  it('un prezzo inserito dall\'utente è "inserito a mano", anche se vale 0,18', () => {
    const inserito = conValoreInserito(INPUTS_INIZIALI, 'prezzoAttuale', 0.18)
    expect(fontePrezzo(inserito)).toBe('utente')
    expect(inserito.valoriEsempio).not.toContain('prezzoAttuale')
  })

  it('il consumo scritto dall\'utente non è più un esempio', () => {
    expect(senzaEsempio(INPUTS_INIZIALI, 'consumoAnnuo').valoriEsempio).toEqual(['prezzoAttuale', 'quotaFissaAttuale'])
  })

  it('una bolletta sostituisce tutti i valori di esempio', () => {
    const dati = { f1: 100, f2: 50, f3: 50, pc: 0.12, quotaFissaAnnua: 216, potenzaImpegnata: 16.5, tipoCliente: 'altri_usi' }
    const annuo = { totale: 38300, fonte: 'bolletta_annuo', f1: null, f2: null, f3: null }
    expect(inputsDaBolletta(INPUTS_INIZIALI, dati, annuo).valoriEsempio).toEqual([])
  })

  it('quali esempi contano per ciascun risultato: il confronto col PUN esclude la quota fissa', () => {
    expect(campiDiEsempio(INPUTS_INIZIALI, 'confrontoPun')).toEqual(['consumoAnnuo', 'prezzoAttuale'])
    expect(campiDiEsempio(INPUTS_INIZIALI, 'confrontoOfferte')).toEqual(['consumoAnnuo', 'prezzoAttuale', 'quotaFissaAttuale'])
    expect(campiDiEsempio({ ...INPUTS_INIZIALI, valoriEsempio: ['quotaFissaAttuale'] }, 'confrontoPun')).toEqual([])
    expect(campiDiEsempio({ consumoAnnuo: 1 }, 'confrontoOfferte')).toEqual([]) // senza elenco: nessun esempio
  })
})

// Bolletta Iren di luglio 2025. Box dell'offerta: prezzo contratto 0,15 + perdite 0,015
// + dispacciamento 0,0344; Scontrino: "spesa per la vendita" 0,1994 €/kWh.
// Il "prezzo medio energia attiva" (0,2442) include rete e oneri (0,0449): non si confronta.
const boxIren = { prezzoContratto: 0.15, perditeRete: 0.015, dispacciamento: 0.0344, spesaVendita: 0.1994 }

describe('prezzo dell\'energia da confrontare (regola A: al lordo delle perdite, senza dispacciamento)', () => {
  it('fattore di perdita BT della Tabella 4 TIS: 10%', () => {
    expect(FATTORE_PERDITE_BT).toBe(0.10)
  })

  it('bolletta Iren: prezzo contratto + perdite = 0,165 €/kWh, coerente con la spesa per la vendita', () => {
    const r = prezzoEnergiaDaBolletta(boxIren)
    expect(r.prezzo).toBeCloseTo(0.165, 6)
    expect(r.fonte).toBe('box')
    expect(r.coerente).toBe(true)
  })

  it('senza Box dell\'offerta: spesa per la vendita meno dispacciamento', () => {
    const r = prezzoEnergiaDaBolletta({ spesaVendita: 0.1994, dispacciamento: 0.0344 })
    expect(r.prezzo).toBeCloseTo(0.165, 6)
    expect(r.fonte).toBe('vendita_meno_dispacciamento')
  })

  it('con la sola spesa per la vendita il prezzo non si ricava: va verificato dall\'utente', () => {
    expect(prezzoEnergiaDaBolletta({ spesaVendita: 0.1994 })).toEqual({ prezzo: null, fonte: null, coerente: null })
  })

  it('se le righe del Box non sommano alla spesa per la vendita, il prezzo è segnalato come incoerente', () => {
    // Errore tipico: al posto della vendita viene letto il prezzo medio totale (0,2442)
    const r = prezzoEnergiaDaBolletta({ ...boxIren, spesaVendita: 0.2442 })
    expect(r.prezzo).toBeCloseTo(0.165, 6)
    expect(r.coerente).toBe(false)
  })

  it('senza dispacciamento la coerenza non è verificabile', () => {
    const r = prezzoEnergiaDaBolletta({ prezzoContratto: 0.15, perditeRete: 0.015, spesaVendita: 0.1994 })
    expect(r.prezzo).toBeCloseTo(0.165, 6)
    expect(r.coerente).toBeNull()
  })
})

describe('confronto con il PUN sulla stessa base (perdite incluse)', () => {
  it('un contratto fisso al valore del PUN, perdite comprese, non costa né più né meno del PUN', () => {
    // prezzo netto = PUN = 0,15 → in bolletta 0,15 + 10% di perdite = 0,165
    const r = confrontoConPun({ consumoAnnuo: 3002, prezzoAttuale: 0.165, quotaFissaAttuale: 145.2 }, 0.15)
    expect(r.differenza).toBeCloseTo(0, 6)
  })

  it('bolletta Iren contro un PUN di 0,1195: il riferimento è 0,1195 × 1,10', () => {
    const r = confrontoConPun({ consumoAnnuo: 3002, prezzoAttuale: 0.165 }, 0.1195)
    expect(r.costoEnergiaPun).toBeCloseTo(3002 * 0.1195 * 1.1, 6)
    expect(r.costoEnergiaAttuale).toBeCloseTo(3002 * 0.165, 6)
  })
})

describe('quota fissa di vendita letta dalla bolletta', () => {
  it('bolletta Iren: 12,10 €/mese di vendita = 145,20 €/anno', () => {
    expect(quotaFissaAnnuaDaBolletta(12.10, 'mese')).toBeCloseTo(145.2, 6)
  })

  it('quota già annua o giornaliera', () => {
    expect(quotaFissaAnnuaDaBolletta(145.2, 'anno')).toBeCloseTo(145.2, 6)
    expect(quotaFissaAnnuaDaBolletta(0.4, 'giorno')).toBeCloseTo(146, 6)
  })

  it('valore o unità mancanti: nessuna quota dalla bolletta', () => {
    expect(quotaFissaAnnuaDaBolletta(null, 'mese')).toBeNull()
    expect(quotaFissaAnnuaDaBolletta(12.1, null)).toBeNull()
    expect(quotaFissaAnnuaDaBolletta(-3, 'mese')).toBeNull()
  })
})

describe('stato del tipo di cliente', () => {
  it('domestico, business o non verificato', () => {
    expect(statoTipoCliente('domestico')).toBe('domestico')
    expect(statoTipoCliente('altri_usi')).toBe('business')
    expect(statoTipoCliente(null)).toBe('non_verificato')
    expect(statoTipoCliente(undefined)).toBe('non_verificato')
  })
})

describe('valori del contratto da inserire', () => {
  const base = { prezzoAttuale: null, quotaFissaAttuale: 216, potenzaImpegnata: null, tipoCliente: 'altri_usi', daInserire: ['prezzoAttuale', 'potenzaImpegnata'] }

  it('il confronto col PUN dipende solo dal prezzo; il confronto con le offerte da tutti e quattro i valori', () => {
    expect(campiDaInserire(base, 'confrontoPun')).toEqual(['prezzoAttuale'])
    expect(campiDaInserire(base, 'confrontoOfferte')).toEqual(['prezzoAttuale', 'potenzaImpegnata'])
    expect(campiDaInserire({ prezzoAttuale: 0.2 }, 'confrontoOfferte')).toEqual([])
  })

  it('un valore inserito dall\'utente toglie il campo da quelli da inserire', () => {
    const r = conValoreInserito(base, 'potenzaImpegnata', 6)
    expect(r.potenzaImpegnata).toBe(6)
    expect(r.daInserire).toEqual(['prezzoAttuale'])
  })

  it('prezzo o quota fissa cancellati tornano da inserire; potenza e tipo cancellati restano solo "non noti"', () => {
    const conTutto = { ...base, prezzoAttuale: 0.2, potenzaImpegnata: 6, daInserire: [] }
    expect(conValoreInserito(conTutto, 'prezzoAttuale', null).daInserire).toEqual(['prezzoAttuale'])
    expect(conValoreInserito(conTutto, 'quotaFissaAttuale', null).daInserire).toEqual(['quotaFissaAttuale'])
    expect(conValoreInserito(conTutto, 'potenzaImpegnata', null).daInserire).toEqual([])
  })
})
