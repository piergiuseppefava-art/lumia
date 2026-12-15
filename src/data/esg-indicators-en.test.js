import { describe, it, expect } from 'vitest'
import { ESG_INDICATORS } from './esg-indicators.js'
import { ESG_TESTI_EN, testiIndicatore } from './esg-indicators-en.js'

describe('testi inglesi del questionario ESG', () => {
  it('ogni indicatore ha la domanda in inglese, e nessun testo resta senza indicatore', () => {
    expect(Object.keys(ESG_TESTI_EN).sort()).toEqual(ESG_INDICATORS.map((i) => i.id).sort())
    for (const ind of ESG_INDICATORS) expect(ESG_TESTI_EN[ind.id].question, ind.id).not.toBe(ind.question)
  })

  it('le opzioni tradotte sono tante quante quelle italiane, e le unità in italiano hanno una traduzione', () => {
    for (const ind of ESG_INDICATORS.filter((i) => i.options)) {
      expect(ESG_TESTI_EN[ind.id].options, ind.id).toHaveLength(ind.options.length)
    }
    expect(testiIndicatore(ESG_INDICATORS.find((i) => i.id === 'S04'), 'en').unit).toBe('hours')
  })

  it('in italiano restano i testi del catalogo; il valore di un\'opzione non cambia con la lingua', () => {
    const g00 = ESG_INDICATORS.find((i) => i.id === 'G00')
    expect(testiIndicatore(g00, 'it').question).toBe(g00.question)
    expect(testiIndicatore(g00, 'it').etichettaOpzione('amministratore unico')).toBe('amministratore unico')
    expect(testiIndicatore(g00, 'en').etichettaOpzione('amministratore unico')).toBe('sole director')
  })
})
