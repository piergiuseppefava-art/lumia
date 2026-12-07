import { describe, it, expect } from 'vitest'
import { ESG_INDICATORS, calcolaScoreESG, contaRisposte } from './esg-indicators.js'

function allAnswers(pick) {
  return Object.fromEntries(ESG_INDICATORS.map((ind) => [ind.id, pick(ind)]))
}

describe('calcolaScoreESG', () => {
  it('senza risposte restituisce 0 e classe E', () => {
    expect(calcolaScoreESG({})).toEqual({ E: 0, S: 0, G: 0, total: 0, classe: 'E' })
  })

  it('con tutte le risposte migliori si ottiene la fascia alta', () => {
    const best = allAnswers((ind) => {
      if (ind.type === 'boolean') return !ind.invertScore
      if (ind.type === 'percentage') return 100
      if (ind.type === 'select') return ind.options.at(-1)
      return 1
    })
    const score = calcolaScoreESG(best)
    expect(score.S).toBeGreaterThan(80)
    expect(score.G).toBeGreaterThan(90)
    expect(['A', 'B']).toContain(score.classe)
  })

  it('le risposte con punteggio invertito premiano il "No"', () => {
    expect(calcolaScoreESG({ G12: false }).G).toBeGreaterThan(calcolaScoreESG({ G12: true }).G)
  })

  it('valori fuori intervallo non producono punteggi negativi o oltre 100', () => {
    const percentages = ESG_INDICATORS.filter((i) => i.type === 'percentage')
    const low = calcolaScoreESG(Object.fromEntries(percentages.map((i) => [i.id, -500])))
    const high = calcolaScoreESG(Object.fromEntries(percentages.map((i) => [i.id, 9999])))
    for (const s of [low, high]) {
      for (const k of ['E', 'S', 'G', 'total']) {
        expect(s[k]).toBeGreaterThanOrEqual(0)
        expect(s[k]).toBeLessThanOrEqual(100)
      }
    }
  })
})

describe('contaRisposte', () => {
  it('ignora risposte vuote', () => {
    expect(contaRisposte({ E01: '', E02: null, E03: 0, E06: false })).toBe(2)
  })
})
