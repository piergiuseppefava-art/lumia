import { describe, it, expect } from 'vitest'
import { CAMPI_ESEMPIO, INPUTS_INIZIALI, VALORI_ESEMPIO, aggiornaConsumoDichiarato, campiDaInserire, campiDiEsempio, conValoreInserito, fontePrezzo, inputsDaBolletta, migraConsumoDichiarato, origineQuotaFissa, senzaEsempio } from './stato-calcolatore.js'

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
