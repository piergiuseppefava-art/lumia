import { describe, it, expect } from 'vitest'
import { calcCostoRiferimentoPun, calcCostoAttuale, fmt, fmtSign, etichettaMese, dataIt } from './calc.js'

// PUN fisso per i test: i risultati non dipendono dal valore di riferimento dell'app
const PUN = 0.1195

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

  it('dataIt: da AAAA-MM-GG a GG/MM/AAAA', () => {
    expect(dataIt('2026-12-14')).toBe('14/12/2026')
  })
})
