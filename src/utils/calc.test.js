import { describe, it, expect } from 'vitest'
import { calcCostoOfferta, calcCostoRiferimentoPun, calcCostoAttuale, fmt, fmtSign, etichettaMese } from './calc.js'

// Offerte di prova: i valori del catalogo cambiano con ogni importazione
const offertaFissa = { tipo: 'fissa', prezzoFisso: 0.1540, spreadPun: null, quotaFissaAnnua: 180 }
const offertaIndicizzata = { tipo: 'indicizzata', prezzoFisso: null, spreadPun: 0.0030, quotaFissaAnnua: 168 }

// PUN fisso per i test: i risultati non dipendono dal valore di riferimento dell'app
const PUN = 0.1195

describe('calcCostoOfferta', () => {
  it('offerta fissa: il prezzo del Portale include già le perdite di rete', () => {
    // 50000 * 0.1540 + 180 = 7880
    expect(calcCostoOfferta(50000, offertaFissa, PUN)).toBeCloseTo(7880, 5)
  })

  it('offerta indicizzata: PUN maggiorato delle perdite (10%) più lo spread, che le include già', () => {
    // 50000 * (0.1195 * 1.1 + 0.0030) + 168 = 6890.5
    expect(calcCostoOfferta(50000, offertaIndicizzata, PUN)).toBeCloseTo(6890.5, 5)
  })

  it('a parità di prezzo netto, una fissa e una indicizzata costano uguale', () => {
    // Prezzo netto dell'energia: PUN + 0,01. Al lordo delle perdite la fissa vale
    // PUN × 1,1 + 0,01 × 1,1; lo spread del Portale è anch'esso al lordo: 0,01 × 1,1
    const spreadLordo = 0.01 * 1.1
    const fissa = { tipo: 'fissa', prezzoFisso: PUN * 1.1 + spreadLordo, quotaFissaAnnua: 150 }
    const indicizzata = { tipo: 'indicizzata', spreadPun: spreadLordo, quotaFissaAnnua: 150 }
    expect(calcCostoOfferta(15000, indicizzata, PUN)).toBeCloseTo(calcCostoOfferta(15000, fissa, PUN), 6)
  })

  it('le perdite non si applicano due volte allo spread', () => {
    const conSpread = calcCostoOfferta(10000, { ...offertaIndicizzata, spreadPun: 0.02 }, PUN)
    const senzaSpread = calcCostoOfferta(10000, { ...offertaIndicizzata, spreadPun: 0 }, PUN)
    expect(conSpread - senzaSpread).toBeCloseTo(10000 * 0.02, 6)
  })

  it('con consumo 0 restituisce solo la quota fissa annua', () => {
    expect(calcCostoOfferta(0, offertaFissa, PUN)).toBe(offertaFissa.quotaFissaAnnua)
    expect(calcCostoOfferta(0, offertaIndicizzata, PUN)).toBe(offertaIndicizzata.quotaFissaAnnua)
  })
})

describe('calcCostoAttuale', () => {
  it('calcola il costo del contratto attuale con quota fissa', () => {
    // 50000 * 0.18 + 150 = 9150
    expect(calcCostoAttuale(50000, 0.18, 150)).toBeCloseTo(9150, 5)
  })
})

describe('calcCostoRiferimentoPun', () => {
  it('calcola il costo di riferimento al solo PUN', () => {
    // 50000 * 0.1195 = 5975
    expect(calcCostoRiferimentoPun(50000, PUN)).toBeCloseTo(5975, 5)
  })
})

describe('fmt', () => {
  it('usa il formato italiano con separatore delle migliaia', () => {
    expect(fmt(2880)).toBe('2.880,00')
    expect(fmt(1234567.891, 1)).toBe('1.234.567,9')
    expect(fmt(0.5, 0)).toBe('1')
  })

  it('gestisce valori non numerici senza mostrare NaN', () => {
    expect(fmt(NaN)).toBe('0,00')
  })

  it('fmtSign aggiunge il segno ai valori positivi', () => {
    expect(fmtSign(1087.5)).toBe('+1.087,50')
    expect(fmtSign(-12)).toBe('-12,00')
  })
})

describe('etichettaMese', () => {
  it('scrive il mese del PUN per esteso, in italiano e in inglese', () => {
    expect(etichettaMese('2026-10')).toBe('ottobre 2026')
    expect(etichettaMese('2026-10', 'en-GB')).toBe('October 2026')
  })
})
