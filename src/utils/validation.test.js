import { describe, it, expect } from 'vitest'
import { isValidPartitaIva, normalizePartitaIva } from './validation.js'

describe('isValidPartitaIva', () => {
  it('accetta Partite IVA reali con cifra di controllo corretta', () => {
    expect(isValidPartitaIva('06655971007')).toBe(true)
    expect(isValidPartitaIva('00743110157')).toBe(true)
  })

  it('accetta prefisso IT e spazi', () => {
    expect(isValidPartitaIva('IT 06655971007')).toBe(true)
    expect(isValidPartitaIva(' it06655971007 ')).toBe(true)
  })

  it('rifiuta una cifra di controllo errata', () => {
    expect(isValidPartitaIva('06655971008')).toBe(false)
    expect(isValidPartitaIva('12345678901')).toBe(false)
  })

  it('rifiuta lunghezze errate, lettere e matricola nulla', () => {
    expect(isValidPartitaIva('0665597100')).toBe(false)
    expect(isValidPartitaIva('0665597100A')).toBe(false)
    expect(isValidPartitaIva('00000000000')).toBe(false)
    expect(isValidPartitaIva('')).toBe(false)
    expect(isValidPartitaIva(null)).toBe(false)
  })
})

describe('normalizePartitaIva', () => {
  it('rimuove prefisso e spazi', () => {
    expect(normalizePartitaIva('IT 066 559 71007')).toBe('06655971007')
  })
})
