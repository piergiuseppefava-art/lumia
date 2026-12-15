import { describe, it, expect } from 'vitest'
import catalogo from '../../public/data/offerte.json'
import { PUN_RIFERIMENTO, PUN_MESE, PUN_FONTE, PUN_FONTE_URL } from './riferimenti.js'

/** Mesi interi tra il mese del PUN ('2026-10') e la data delle offerte ('2026-12-14'). */
function mesiTra(mese, data) {
  const [a1, m1] = mese.split('-').map(Number)
  const [a2, m2] = data.split('-').map(Number)
  return (a2 - a1) * 12 + (m2 - m1)
}

describe('PUN di riferimento', () => {
  it('non è più vecchio di 3 mesi rispetto alle offerte: il confronto fisse/indicizzate dipende da questo', () => {
    const distanza = mesiTra(PUN_MESE, catalogo.fonte.dataImportazione)
    expect(distanza).toBeGreaterThanOrEqual(1) // media mensile: il mese delle offerte non è ancora chiuso
    expect(distanza).toBeLessThanOrEqual(3)
  })

  it('ha fonte e link dichiarati, ed è in €/kWh (non €/MWh)', () => {
    expect(PUN_FONTE).toMatch(/GME/)
    expect(PUN_FONTE_URL).toMatch(/^https:\/\/www\.mercatoelettrico\.org\//)
    expect(PUN_RIFERIMENTO).toBeGreaterThan(0.03)
    expect(PUN_RIFERIMENTO).toBeLessThan(0.6)
  })
})
