import { describe, it, expect } from 'vitest'
import { mesiDalPun, statoPun, corpoIssuePun, MESI_PUN_MASSIMI, TITOLO_ISSUE_PUN } from '../../scripts/lib/pun.js'

const PUN = { mese: '2026-10', fonte: 'GME, Newsletter n. 208 del 16/11/2026', verificato: '2026-12-14' }

describe('età del PUN di riferimento', () => {
  it('mesi interi tra il mese del PUN e il mese di oggi, anche a cavallo d\'anno', () => {
    expect(mesiDalPun('2026-10', '2026-12-15')).toBe(2)
    expect(mesiDalPun('2026-10', '2027-01-01')).toBe(3)
    expect(mesiDalPun('2026-12', '2026-12-31')).toBe(0)
  })

  // La media di un mese esce a metà del mese dopo: con 2 mesi di distanza il PUN è ancora
  // l'ultimo pubblicato o quasi; oltre, va aggiornato (e un mese dopo fallirebbe il test
  // riferimenti.test.js, che blocca il catalogo nuovo)
  it('da aggiornare solo con più di 2 mesi rispetto a oggi', () => {
    expect(MESI_PUN_MASSIMI).toBe(2)
    expect(statoPun(PUN, '2026-12-31')).toEqual({ mesi: 2, daAggiornare: false })
    expect(statoPun(PUN, '2027-01-01')).toEqual({ mesi: 3, daAggiornare: true })
  })

  it('il testo della issue dice quale PUN c\'è, da quanto, dove aggiornarlo e come chiuderla', () => {
    expect(TITOLO_ISSUE_PUN).toBe('PUN da aggiornare')
    const corpo = corpoIssuePun(PUN, '2027-01-05')
    expect(corpo).toContain('ottobre 2026')
    expect(corpo).toContain('3 mesi')
    expect(corpo).toContain(PUN.fonte)
    expect(corpo).toContain('src/data/riferimenti.js')
    expect(corpo).toContain('05/01/2027')
    expect(corpo).toMatch(/si chiude da sola/)
  })
})
