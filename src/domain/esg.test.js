import { describe, it, expect } from 'vitest'
import { ESG_INDICATORS } from '../data/esg-indicators.js'
import { calcolaScoreESG, contaRisposte, contaDomande, motivoNonApplicabile, scoreConfrontabile, SCORING_VERSION } from './esg.js'

const byId = (id) => ESG_INDICATORS.find((i) => i.id === id)

// Tutte le pratiche di governance "sì" (G12 = sanzioni subite: "no" è la risposta virtuosa)
const governanceVirtuosa = Object.fromEntries(
  ESG_INDICATORS.filter((i) => i.category === 'G' && i.type === 'boolean').map((i) => [i.id, !i.invertScore]),
)

describe('regola unica: non applicabile vs non risposto', () => {
  it('senza risposte il punteggio è 0 e la classe E', () => {
    expect(calcolaScoreESG({})).toEqual({ E: 0, S: 0, G: 0, total: 0, classe: 'E', scoringVersion: SCORING_VERSION })
  })

  it('un\'azienda con amministratore unico non è penalizzata su donne nel CdA e consiglieri indipendenti', () => {
    const amministratoreUnico = calcolaScoreESG({ ...governanceVirtuosa, G00: 'amministratore unico' })
    const cdaEsemplare = calcolaScoreESG({ ...governanceVirtuosa, G00: 'consiglio di amministrazione', G04: 50, G08: 2 })
    expect(amministratoreUnico.G).toBe(100)
    expect(amministratoreUnico.G).toBe(cdaEsemplare.G)
  })

  it('con amministratore unico G04 e G08 non sono applicabili, anche se compilati per errore', () => {
    const risposte = { ...governanceVirtuosa, G00: 'amministratore unico', G04: 0, G08: 0 }
    expect(motivoNonApplicabile(byId('G04'), risposte)).toBe('contesto')
    expect(motivoNonApplicabile(byId('G08'), risposte)).toBe('contesto')
    expect(calcolaScoreESG(risposte).G).toBe(100)
  })

  it('una domanda applicabile ma senza risposta vale 0 punti', () => {
    const cda = { ...governanceVirtuosa, G00: 'consiglio di amministrazione' }
    expect(calcolaScoreESG(cda).G).toBeLessThan(calcolaScoreESG({ ...cda, G04: 50, G08: 2 }).G)
  })

  it('senza numero di dipendenti gli indicatori per dipendente sono esclusi, non azzerati', () => {
    // Stesse risposte, con e senza infortuni: senza S01 gli infortuni non entrano nel calcolo
    const senzaDipendenti = calcolaScoreESG({ S05: true, S08: 3 })
    expect(senzaDipendenti.S).toBe(calcolaScoreESG({ S05: true }).S)
    expect(motivoNonApplicabile(byId('S08'), { S08: 3 })).toBe('dipendenti_mancanti')
    expect(motivoNonApplicabile(byId('S13'), {})).toBe('dipendenti_mancanti')
    expect(motivoNonApplicabile(byId('E15'), {})).toBe('dipendenti_mancanti')
    // Se fossero azzerati, peserebbero nel massimo come una risposta pessima
    const azzerati = calcolaScoreESG({ S01: 10, S05: true, S08: 100, S13: 0 })
    expect(senzaDipendenti.S).toBeGreaterThan(azzerati.S)
  })
})

describe('direzione degli indicatori sociali', () => {
  it('0 infortuni vale più di 2 infortuni ogni 100 dipendenti', () => {
    expect(calcolaScoreESG({ S01: 50, S08: 0 }).S).toBeGreaterThan(calcolaScoreESG({ S01: 50, S08: 1 }).S)
  })

  it('lo stesso numero di infortuni pesa di più in un\'azienda piccola', () => {
    expect(calcolaScoreESG({ S01: 500, S08: 1 }).S).toBeGreaterThan(calcolaScoreESG({ S01: 10, S08: 1 }).S)
  })

  it('un turnover del 10% vale più di uno del 25%', () => {
    expect(calcolaScoreESG({ S03: 10 }).S).toBeGreaterThan(calcolaScoreESG({ S03: 25 }).S)
  })

  it('un gender pay gap più basso vale di più, e il 100% non è mai la risposta migliore', () => {
    expect(calcolaScoreESG({ S09: 3 }).S).toBeGreaterThan(calcolaScoreESG({ S09: 15 }).S)
    expect(calcolaScoreESG({ S09: 0 }).S).toBeGreaterThan(calcolaScoreESG({ S09: 100 }).S)
  })

  it('per donne nel management la parità (50%) vale più degli squilibri in entrambe le direzioni', () => {
    const parita = calcolaScoreESG({ S02: 50 }).S
    expect(parita).toBeGreaterThan(calcolaScoreESG({ S02: 10 }).S)
    expect(parita).toBeGreaterThan(calcolaScoreESG({ S02: 90 }).S)
    expect(calcolaScoreESG({ S02: 10 }).S).toBe(calcolaScoreESG({ S02: 90 }).S)
  })

  it('più ore di formazione valgono di più, fino a 24 ore per dipendente', () => {
    expect(calcolaScoreESG({ S04: 24 }).S).toBeGreaterThan(calcolaScoreESG({ S04: 8 }).S)
    expect(calcolaScoreESG({ S04: 40 }).S).toBe(calcolaScoreESG({ S04: 24 }).S)
  })

  it('il numero di dipendenti non è una prestazione: non cambia il punteggio', () => {
    expect(calcolaScoreESG({ S01: 5 }).S).toBe(calcolaScoreESG({ S01: 5000 }).S)
  })
})

describe('indicatori ambientali', () => {
  it('emissioni, consumi e acqua premiano la trasparenza, non il valore dichiarato', () => {
    expect(calcolaScoreESG({ E01: 5 }).E).toBe(calcolaScoreESG({ E01: 500 }).E)
    expect(calcolaScoreESG({ E01: 500 }).E).toBeGreaterThan(calcolaScoreESG({}).E)
    expect(calcolaScoreESG({ E02: 20, E10: 100 }).E).toBe(calcolaScoreESG({ E02: 2000, E10: 9000 }).E)
  })

  it('le emissioni dichiarate non valgono più della quota di rinnovabili', () => {
    expect(byId('E01').weight).toBe(2)
    expect(byId('E02').weight).toBe(2)
    expect(byId('E10').weight).toBe(2)
  })

  it('una riduzione dei consumi del 20% in tre anni vale già il massimo', () => {
    expect(calcolaScoreESG({ E07: 20 }).E).toBe(calcolaScoreESG({ E07: 60 }).E)
    expect(calcolaScoreESG({ E07: 20 }).E).toBeGreaterThan(calcolaScoreESG({ E07: 5 }).E)
  })

  it('gli investimenti green si confrontano per dipendente', () => {
    // 50.000 € valgono molto in una ditta di 10 persone, poco in una di 1.000
    expect(calcolaScoreESG({ S01: 10, E15: 50000 }).E).toBeGreaterThan(calcolaScoreESG({ S01: 1000, E15: 50000 }).E)
  })
})

describe('governance', () => {
  it('con un CdA, più consiglieri indipendenti valgono di più fino a 2', () => {
    const cda = (n) => calcolaScoreESG({ G00: 'consiglio di amministrazione', G08: n }).G
    expect(cda(1)).toBeGreaterThan(cda(0))
    expect(cda(2)).toBeGreaterThan(cda(1))
    expect(cda(3)).toBe(cda(2))
  })

  it('le risposte con punteggio invertito premiano il "No"', () => {
    expect(calcolaScoreESG({ G12: false }).G).toBeGreaterThan(calcolaScoreESG({ G12: true }).G)
  })
})

describe('azienda modello', () => {
  it('un\'azienda con pratiche e risultati eccellenti ottiene la classe A', () => {
    const risposte = {
      ...Object.fromEntries(ESG_INDICATORS.filter((i) => i.type === 'boolean').map((i) => [i.id, !i.invertScore])),
      G00: 'consiglio di amministrazione', S01: 40,
      E01: 30, E02: 130, E03: 100, E07: 25, E09: 90, E10: 400, E12: 'totale', E15: 60000,
      S02: 50, S03: 8, S04: 30, S08: 0, S09: 2, S11: 'oltre 5', S13: 25000,
      G04: 40, G08: 2,
    }
    expect(calcolaScoreESG(risposte).classe).toBe('A')
  })
})

describe('robustezza', () => {
  it('valori fuori intervallo non producono punteggi negativi o oltre 100', () => {
    const numeric = ESG_INDICATORS.filter((i) => i.type === 'percentage' || i.type === 'number')
    const low = calcolaScoreESG({ S01: 10, ...Object.fromEntries(numeric.filter((i) => i.id !== 'S01').map((i) => [i.id, -500])) })
    const high = calcolaScoreESG({ S01: 10, ...Object.fromEntries(numeric.filter((i) => i.id !== 'S01').map((i) => [i.id, 9999])) })
    for (const s of [low, high]) {
      for (const k of ['E', 'S', 'G', 'total']) {
        expect(s[k]).toBeGreaterThanOrEqual(0)
        expect(s[k]).toBeLessThanOrEqual(100)
      }
    }
  })

  it('ogni indicatore non booleano dichiara una direzione coerente con le sue soglie', () => {
    for (const ind of ESG_INDICATORS.filter((i) => i.type !== 'boolean')) {
      expect(['higher', 'lower', 'target', 'none'], ind.id).toContain(ind.direction)
      const punti = ind.scoring?.punti
      if (!punti) continue
      const y = punti.map(([, v]) => v)
      if (ind.direction === 'higher') expect(y, ind.id).toEqual([...y].sort((a, b) => a - b))
      if (ind.direction === 'lower') expect(y, ind.id).toEqual([...y].sort((a, b) => b - a))
      if (ind.direction === 'target') expect(Math.max(...y), ind.id).toBeGreaterThan(Math.max(y[0], y.at(-1)))
    }
  })

  it('le soglie di ogni curva sono in ordine crescente, altrimenti la direzione si rovescia', () => {
    // [[30, 1], [10, 0]] supera il controllo sui punteggi come 'lower', ma premia il valore peggiore
    for (const ind of ESG_INDICATORS.filter((i) => i.scoring?.punti)) {
      const x = ind.scoring.punti.map(([v]) => v)
      expect(x, ind.id).toEqual([...x].sort((a, b) => a - b))
      expect(new Set(x).size, ind.id).toBe(x.length)
    }
  })
})

describe('conteggio delle risposte', () => {
  it('ignora risposte vuote', () => {
    expect(contaRisposte({ E01: '', E02: null, E03: 0, E06: false })).toBe(2)
  })

  it('con amministratore unico le domande sul CdA non contano tra quelle da compilare', () => {
    expect(contaDomande({ G00: 'amministratore unico' })).toBe(contaDomande({}) - 2)
    // G00 è la domanda di contesto e non conta (vedi sotto); G04 sul CdA non si applica
    expect(contaRisposte({ G00: 'amministratore unico', G04: 30 })).toBe(0)
  })

  it('si contano i 40 indicatori, non la domanda di contesto sull\'organo amministrativo', () => {
    // la home dice "40 indicatori ESG": lo schermo deve contare gli stessi
    expect(contaDomande({})).toBe(40)
    expect(contaRisposte({ G00: 'consiglio di amministrazione' })).toBe(0)
    expect(contaDomande({ G00: 'consiglio di amministrazione' })).toBe(40)
  })
})

describe('versione del metodo di calcolo', () => {
  it('ogni score riporta la versione del metodo', () => {
    expect(calcolaScoreESG({ E03: 50 }).scoringVersion).toBe(SCORING_VERSION)
  })

  it('uno score calcolato con il metodo precedente non è confrontabile', () => {
    expect(scoreConfrontabile({ E: 70, S: 60, G: 80, total: 70, classe: 'B' })).toBe(false)
    expect(scoreConfrontabile(calcolaScoreESG({ E03: 50 }))).toBe(true)
  })
})
