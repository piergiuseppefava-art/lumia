import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { validateBillExtraction } from '../../api/_lib/validate.js'
import { buildBillPrompt } from '../../api/_lib/prompts.js'
import {
  statoTipoCliente, annualizzaConsumo, inputsDaBolletta, campiDaInserire, conValoreInserito,
} from '../../src/domain/energia.js'

/**
 * Bolletta business SINTETICA (dati inventati): tests/fixtures/bolletta-business-sintetica.txt.
 * Cliente BT altri usi, IVA 22%, tabella dell'energia reattiva in kvarh, Box dell'offerta,
 * potenza impegnata 30 kW (disponibile 33), consumo annuo per fascia.
 *
 * ESTRAZIONE è il JSON che il modello deve restituire leggendo quella bolletta. Il primo
 * test controlla che ogni numero sia davvero scritto nella bolletta, così fixture e test
 * non possono divergere. La prova del modello sul PDF resta manuale (in locale).
 */
const FIXTURE = readFileSync(new URL('../fixtures/bolletta-business-sintetica.txt', import.meta.url), 'utf8')
const BOLLETTA = FIXTURE.slice(FIXTURE.indexOf('##### BOLLETTA A #####'), FIXTURE.indexOf('##### BOLLETTA B #####'))
const BOLLETTA_B = FIXTURE.slice(FIXTURE.indexOf('##### BOLLETTA B #####'))

const ESTRAZIONE = {
  f1: 2180, f2: 1020, f3: 940,
  energiaReattivaF1: 1090, energiaReattivaF2: 410, energiaReattivaF3: 300,
  prezzoContratto: 0.135, perditeRete: 0.0138, dispacciamento: 0.012, spesaVendita: 0.1608,
  quotaFissaVendita: 15, quotaFissaVenditaUnita: 'mese',
  fornitore: 'Fornitore Fittizio S.p.A.', periodo: 'Ottobre 2026', dataInizio: '2026-10-01', dataFine: '2026-10-31',
  consumoAnnuo: 48600, consumoAnnuoF1: 25400, consumoAnnuoF2: 12100, consumoAnnuoF3: 11100,
  consumoAnnuoTipo: 'ultimi_12_mesi', tipoCliente: 'altri_usi', potenzaImpegnata: 30,
}

/** Bolletta B: formato vecchio, senza Box né Scontrino (numeri della bolletta "Voltaria" dell'utente). */
const ESTRAZIONE_B = {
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
const ESTRAZIONE_B_SENZA_PREZZO = {
  ...ESTRAZIONE_B, righeEnergia: null, righeEnergiaPerditeIncluse: null, materiaEnergiaEuro: null, quotaFissaPeriodoEuro: null, dispacciamentoEuro: null,
}

const it2 = (n, decimali = 0) => new Intl.NumberFormat('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali, useGrouping: 'always' }).format(n)

describe('bolletta business sintetica', () => {
  it('è marcata come dati inventati', () => {
    expect(FIXTURE).toMatch(/^=+\nDATI INVENTATI/)
  })

  it('bolletta B: i numeri dell\'estrazione attesa sono scritti nella bolletta, e non c\'è né Box né Scontrino', () => {
    for (const campo of ['f1', 'f2', 'f3', 'consumoAnnuo']) {
      expect(BOLLETTA_B, campo).toContain(`${it2(ESTRAZIONE_B[campo])} kWh`)
    }
    expect(BOLLETTA_B).toContain('Potenza impegnata: 16,5 kW')
    expect(BOLLETTA_B).toContain('18,00 €/mese')
    expect(BOLLETTA_B).toContain('BTA ALTRI USI')
    expect(BOLLETTA_B).not.toMatch(/BOX DELL'OFFERTA|SCONTRINO/)
    for (const { kwh, euro } of ESTRAZIONE_B.righeEnergia) {
      expect(BOLLETTA_B).toMatch(new RegExp(`${it2(kwh)} kWh x [0-9,]+ €/kWh +${it2(euro, 2)} €`))
    }
    expect(BOLLETTA_B).toContain('(perdite incluse)')
    for (const euro of [490.04, 18, 47.14]) expect(BOLLETTA_B).toContain(`${it2(euro, 2)} €`)
    expect(BOLLETTA_B).toContain('0,2653 €/kWh')
  })

  it('ogni numero dell\'estrazione attesa è scritto nella bolletta', () => {
    for (const campo of ['f1', 'f2', 'f3', 'consumoAnnuo', 'consumoAnnuoF1', 'consumoAnnuoF2', 'consumoAnnuoF3']) {
      expect(BOLLETTA, campo).toContain(`${it2(ESTRAZIONE[campo])} kWh`)
    }
    for (const fascia of ['F1', 'F2', 'F3']) {
      expect(BOLLETTA).toContain(`${it2(ESTRAZIONE[`energiaReattiva${fascia}`])} kvarh`)
    }
    for (const campo of ['prezzoContratto', 'perditeRete', 'dispacciamento', 'spesaVendita']) {
      expect(BOLLETTA, campo).toContain(`${it2(ESTRAZIONE[campo], 4)} €/kWh`)
    }
    expect(BOLLETTA).toContain('15,00 €/mese')
    expect(BOLLETTA).toContain('Potenza impegnata: 30,0 kW')
    expect(BOLLETTA).toContain('BT ALTRI USI')
    expect(BOLLETTA).toContain('IVA 22%')
  })
})

describe('validatore sulla bolletta business sintetica', () => {
  const r = validateBillExtraction(ESTRAZIONE)

  it('tipo di cliente: business (BT altri usi)', () => {
    expect(r.tipoCliente).toBe('altri_usi')
    expect(statoTipoCliente(r.tipoCliente)).toBe('business')
  })

  it('prezzo da confrontare = prezzo del contratto + perdite (0,1350 + 0,0138), coerente con lo Scontrino', () => {
    expect(r.pc).toBeCloseTo(0.1488, 6)
    expect(r.pcFonte).toBe('box')
    expect(r.pcCoerente).toBe(true) // 0,1488 + 0,0120 di dispacciamento = 0,1608
    expect(r.pc).not.toBeCloseTo(0.241, 3) // non il prezzo medio con rete e oneri
  })

  it('consumi in kWh dell\'energia attiva; i kvarh non entrano nei consumi', () => {
    expect([r.f1, r.f2, r.f3]).toEqual([2180, 1020, 940])
    expect(r.f1 + r.f2 + r.f3).toBe(4140)
    expect(r).not.toHaveProperty('energiaReattivaF1')
  })

  it('kvarh scambiati per kWh: se una fascia dei consumi coincide con la reattiva, la lettura è rifiutata', () => {
    const scambiata = { ...ESTRAZIONE, f1: 1090, f2: 410, f3: 300 }
    expect(validateBillExtraction(scambiata)).toBeNull()
    const unaFascia = { ...ESTRAZIONE, f1: 1090 }
    expect(validateBillExtraction(unaFascia)).toBeNull()
  })

  it('senza tabella della reattiva (bollette domestiche) la lettura resta valida', () => {
    const { energiaReattivaF1, energiaReattivaF2, energiaReattivaF3, ...senza } = ESTRAZIONE
    expect([energiaReattivaF1, energiaReattivaF2, energiaReattivaF3]).toEqual([1090, 410, 300])
    expect(validateBillExtraction(senza)).not.toBeNull()
    expect(validateBillExtraction({ ...ESTRAZIONE, energiaReattivaF3: 0, f3: 0 })).not.toBeNull()
  })

  it('potenza impegnata (30 kW), non quella disponibile; quota fissa di vendita in €/anno', () => {
    expect(r.potenzaImpegnata).toBe(30)
    expect(r.quotaFissaAnnua).toBeCloseTo(180, 6)
  })

  it('consumo annuo per fascia, ultimi 12 mesi', () => {
    expect([r.consumoAnnuo, r.consumoAnnuoF1, r.consumoAnnuoF2, r.consumoAnnuoF3]).toEqual([48600, 25400, 12100, 11100])
    expect(r.consumoAnnuoTipo).toBe('ultimi_12_mesi')
  })

  it('il prompt distingue energia attiva (kWh) e reattiva (kvarh)', () => {
    const text = buildBillPrompt({ mediaType: 'application/pdf', data: 'AAAA' }).messages[0].content[1].text
    expect(text).toContain('kvarh')
    expect(text).toContain('energiaReattivaF1')
    expect(text).toMatch(/energia attiva/i)
  })
})

describe('una bolletta nuova non eredita i valori della precedente', () => {
  const carica = (precedenti, estrazione) => {
    const dati = validateBillExtraction(estrazione)
    return inputsDaBolletta(precedenti, dati, annualizzaConsumo(dati))
  }
  const INIZIALI = { consumoAnnuo: 15000, fasceAvanzate: false, f1: 9000, f2: 4000, f3: 2000, prezzoAttuale: 0.18, quotaFissaAttuale: 180, quotaFissaOrigine: 'predefinita', potenzaImpegnata: null, tipoCliente: null }
  const dopoA = carica(INIZIALI, ESTRAZIONE)

  it('bolletta A (con Box): prezzo, quota fissa, potenza, tipo cliente e fasce annue dalla bolletta', () => {
    expect(dopoA.prezzoAttuale).toBeCloseTo(0.1488, 6)
    expect(dopoA.quotaFissaAttuale).toBe(180)
    expect(dopoA.quotaFissaOrigine).toBe('bolletta')
    expect(dopoA.potenzaImpegnata).toBe(30)
    expect(dopoA.tipoCliente).toBe('altri_usi')
    expect([dopoA.f1, dopoA.f2, dopoA.f3]).toEqual([25400, 12100, 11100])
    expect(dopoA.daInserire).toEqual([])
  })

  it('poi bolletta B senza Box: il prezzo è quello di B (righe di dettaglio), non quello di A', () => {
    const dopoB = carica(dopoA, ESTRAZIONE_B)
    expect(dopoB.prezzoAttuale).toBeCloseTo(0.1280, 4)
    expect(dopoB.prezzoBolletta.fonte).toBe('righe_dettaglio')
    expect(dopoB.daInserire).toEqual([])
  })

  it('poi bolletta B senza nessuna riga di prezzo leggibile: il prezzo di A non sopravvive, resta da inserire', () => {
    const dopoB = carica(dopoA, ESTRAZIONE_B_SENZA_PREZZO)
    expect(dopoB.prezzoAttuale).toBeNull()
    expect(dopoB.daInserire).toEqual(['prezzoAttuale'])
    // gli altri valori sono quelli di B, non di A
    expect(dopoB.quotaFissaAttuale).toBe(216)
    expect(dopoB.potenzaImpegnata).toBe(16.5)
    expect(dopoB.consumoAnnuo).toBe(38300)
    // B non ha il consumo annuo per fascia: le fasce di A non restano
    expect([dopoB.f1, dopoB.f2, dopoB.f3]).toEqual([null, null, null])
  })

  it('bolletta B senza nessun dato del contratto: nessun valore di A sopravvive', () => {
    const spoglia = { ...ESTRAZIONE_B_SENZA_PREZZO, quotaFissaVendita: null, quotaFissaVenditaUnita: null, potenzaImpegnata: null, tipoCliente: null }
    const dopoB = carica(dopoA, spoglia)
    for (const campo of ['prezzoAttuale', 'quotaFissaAttuale', 'potenzaImpegnata', 'tipoCliente']) {
      expect(dopoB[campo], campo).toBeNull()
    }
    expect(dopoB.quotaFissaOrigine).toBe('da_inserire')
    expect(dopoB.daInserire).toEqual(['prezzoAttuale', 'quotaFissaAttuale', 'potenzaImpegnata', 'tipoCliente'])
  })

  it('i risultati che dipendono da un valore da inserire non si calcolano finché l\'utente non lo inserisce', () => {
    const dopoB = carica(dopoA, ESTRAZIONE_B_SENZA_PREZZO)
    expect(campiDaInserire(dopoB, 'confrontoPun')).toEqual(['prezzoAttuale'])
    expect(campiDaInserire(dopoB, 'confrontoOfferte')).toEqual(['prezzoAttuale'])
    const inserito = conValoreInserito(dopoB, 'prezzoAttuale', 0.128)
    expect(inserito.prezzoAttuale).toBe(0.128)
    expect(campiDaInserire(inserito, 'confrontoPun')).toEqual([])
    expect(campiDaInserire(inserito, 'confrontoOfferte')).toEqual([])
  })
})

describe('prezzo dalle righe di dettaglio (bolletta B: niente Box né Scontrino)', () => {
  it('media pesata sui kWh delle quote energia con perdite incluse: (247,90 + 105,37 + 71,63) / 3.320 = 0,1280', () => {
    const r = validateBillExtraction(ESTRAZIONE_B)
    expect(r.pc).toBeCloseTo((247.90 + 105.37 + 71.63) / 3320, 10)
    expect(r.pc).toBeCloseTo(0.1280, 4)
    expect(r.pcFonte).toBe('righe_dettaglio')
  })

  it('coerente con il totale: (materia energia 490,04 − quota fissa 18 − dispacciamento 47,14) / 3.320', () => {
    expect(validateBillExtraction(ESTRAZIONE_B).pcCoerente).toBe(true)
    const incoerente = validateBillExtraction({ ...ESTRAZIONE_B, materiaEnergiaEuro: 520.04 })
    expect(incoerente.pcFonte).toBe('righe_dettaglio')
    expect(incoerente.pcCoerente).toBe(false)
    const senzaTotali = validateBillExtraction({ ...ESTRAZIONE_B, materiaEnergiaEuro: null })
    expect(senzaTotali.pcCoerente).toBeNull()
  })

  it('righe senza perdite incluse (o non indicato): non si usano, il prezzo resta da inserire', () => {
    expect(validateBillExtraction({ ...ESTRAZIONE_B, righeEnergiaPerditeIncluse: false }).pc).toBeNull()
    expect(validateBillExtraction({ ...ESTRAZIONE_B, righeEnergiaPerditeIncluse: null }).pc).toBeNull()
  })

  it('il costo medio con IVA (0,2653) non si usa mai', () => {
    expect(validateBillExtraction(ESTRAZIONE_B).pc).not.toBeCloseTo(0.2653, 3)
  })

  it('righe malformate vengono scartate', () => {
    expect(validateBillExtraction({ ...ESTRAZIONE_B, righeEnergia: [{ kwh: 0, euro: 10 }] }).pc).toBeNull()
    expect(validateBillExtraction({ ...ESTRAZIONE_B, righeEnergia: 'tante' }).pc).toBeNull()
    expect(validateBillExtraction({ ...ESTRAZIONE_B, righeEnergia: [{ kwh: 1850, euro: -1 }] }).pc).toBeNull()
  })

  it('il Box, se c\'è, ha la precedenza sulle righe di dettaglio', () => {
    const conBox = validateBillExtraction({ ...ESTRAZIONE_B, prezzoContratto: 0.12, perditeRete: 0.012 })
    expect(conBox.pcFonte).toBe('box')
  })

  it('il prompt chiede le righe della quota energia, le perdite incluse e i totali per il controllo', () => {
    const text = buildBillPrompt({ mediaType: 'application/pdf', data: 'AAAA' }).messages[0].content[1].text
    for (const campo of ['righeEnergia', 'righeEnergiaPerditeIncluse', 'materiaEnergiaEuro', 'quotaFissaPeriodoEuro', 'dispacciamentoEuro']) {
      expect(text).toContain(campo)
    }
  })
})
