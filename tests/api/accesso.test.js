import { describe, it, expect } from 'vitest'
import { idCodice, leggiCodici, verificaCodice } from '../../api/_lib/accesso.js'

// Codici finti, solo per i test: quelli veri stanno nella variabile d'ambiente su Vercel
const CODICI = ['prova-uno-AAAA', 'prova-due-BBBB']

describe('leggiCodici', () => {
  it('legge i codici separati da virgola, senza spazi e voci vuote', () => {
    expect(leggiCodici({ AI_CODICI_ACCESSO: ' prova-uno-AAAA , ,prova-due-BBBB,' })).toEqual(CODICI)
  })

  it('senza variabile, nessun codice: l\'AI è spenta per tutti', () => {
    expect(leggiCodici({})).toEqual([])
    expect(leggiCodici({ AI_CODICI_ACCESSO: ' , ' })).toEqual([])
  })
})

describe('verificaCodice', () => {
  it('riconosce ogni codice valido e restituisce quale', () => {
    expect(verificaCodice('prova-uno-AAAA', CODICI)).toBe('prova-uno-AAAA')
    expect(verificaCodice('prova-due-BBBB', CODICI)).toBe('prova-due-BBBB')
  })

  it('rifiuta codici sbagliati, prefissi, maiuscole diverse e valori non stringa', () => {
    for (const candidato of ['prova-uno', 'prova-uno-AAAA ', 'PROVA-UNO-AAAA', '', null, undefined, 42, ['prova-uno-AAAA']]) {
      expect(verificaCodice(candidato, CODICI)).toBeNull()
    }
  })

  it('senza codici configurati non accetta nulla', () => {
    expect(verificaCodice('prova-uno-AAAA', [])).toBeNull()
  })

  it('rifiuta un candidato troppo lungo senza calcolarne l\'impronta', () => {
    expect(verificaCodice('x'.repeat(201), ['x'.repeat(201)])).toBeNull()
  })
})

describe('idCodice', () => {
  it('è un\'impronta corta e stabile, diversa per ogni codice, che non contiene il codice', () => {
    const id = idCodice('prova-uno-AAAA')
    expect(id).toMatch(/^[0-9a-f]{8}$/)
    expect(idCodice('prova-uno-AAAA')).toBe(id)
    expect(idCodice('prova-due-BBBB')).not.toBe(id)
    expect(id).not.toContain('AAAA')
  })
})
