import { describe, it, expect } from 'vitest'
import { calcCostoOfferta, calcCostoRiferimentoPun, calcCostoAttuale, fmt, fmtSign } from './calc.js'
import { OFFERTE, PUN_RIFERIMENTO } from '../data/offerte.js'

const offertaFissa = OFFERTE.find((o) => o.id === 'sorgenia-next-ebusiness')
const offertaIndicizzata = OFFERTE.find((o) => o.id === 'hera-prezzo-netto-impresa')

describe('calcCostoOfferta', () => {
  it('calcola il costo di un\'offerta fissa (Sorgenia Next E-Business)', () => {
    // 50000 * 0.1540 + 180 = 7880
    expect(calcCostoOfferta(50000, offertaFissa, PUN_RIFERIMENTO)).toBeCloseTo(7880, 5)
  })

  it('calcola il costo di un\'offerta indicizzata (Hera Prezzo Netto Impresa)', () => {
    // 50000 * (0.1195 + 0.0030) + 168 = 6293
    expect(calcCostoOfferta(50000, offertaIndicizzata, PUN_RIFERIMENTO)).toBeCloseTo(6293, 5)
  })

  it('scala correttamente con un consumo diverso (15000 kWh)', () => {
    // 15000 * 0.1540 + 180 = 2490
    expect(calcCostoOfferta(15000, offertaFissa, PUN_RIFERIMENTO)).toBeCloseTo(2490, 5)
  })

  it('con consumo 0 restituisce solo la quota fissa annua', () => {
    expect(calcCostoOfferta(0, offertaFissa, PUN_RIFERIMENTO)).toBe(offertaFissa.quotaFissaAnnua)
    expect(calcCostoOfferta(0, offertaIndicizzata, PUN_RIFERIMENTO)).toBe(offertaIndicizzata.quotaFissaAnnua)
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
    expect(calcCostoRiferimentoPun(50000, PUN_RIFERIMENTO)).toBeCloseTo(5975, 5)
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
