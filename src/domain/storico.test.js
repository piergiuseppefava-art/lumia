import { describe, it, expect } from 'vitest'
import { registraNelloStorico, riepilogoStorico, creaVoceStorico, VERSIONE_CALCOLO_STORICO } from './storico.js'

// PUN scelto in modo che, con il 10% di perdite di rete, il riferimento sia 0,12 €/kWh
const PUN = 0.12 / 1.1
const voce = (periodo, prezzoAttuale = 0.14, consumoAnnuo = 15000) =>
  creaVoceStorico({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale: 180 }, PUN, new Date(`${periodo}-15T12:00:00Z`))

describe('un solo salvataggio per periodo', () => {
  it('salvare due volte nello stesso mese lascia una sola voce, la più recente', () => {
    let storico = registraNelloStorico([], voce('2026-03', 0.14))
    storico = registraNelloStorico(storico, voce('2026-03', 0.16))
    expect(storico).toHaveLength(1)
    expect(storico[0].differenza).toBeCloseTo(15000 * 0.04, 5)
  })

  it('mesi diversi restano voci distinte, la più recente per prima', () => {
    const storico = registraNelloStorico(registraNelloStorico([], voce('2026-03')), voce('2026-04'))
    expect(storico.map((v) => v.periodo)).toEqual(['2026-04', '2026-03'])
  })

  it('una voce del vecchio formato con la stessa etichetta viene sostituita', () => {
    const nuova = voce('2026-03')
    const vecchia = { id: 1, label: nuova.label, consumoAnnuo: 1250, costoAttuale: 405, costoPunRiferimento: 150 }
    expect(registraNelloStorico([vecchia], nuova)).toEqual([nuova])
  })

  it('conserva al massimo 24 periodi', () => {
    let storico = []
    for (let i = 0; i < 30; i++) {
      const d = new Date(Date.UTC(2024, i, 15))
      storico = registraNelloStorico(storico, creaVoceStorico({ consumoAnnuo: 15000, prezzoAttuale: 0.14 }, PUN, d))
    }
    expect(storico).toHaveLength(24)
  })
})

describe('riepilogo dello storico', () => {
  it('mostra l\'ultima stima annua, non la somma delle stime dei periodi salvati', () => {
    // Tre salvataggi della stessa situazione: la differenza annua resta 300 €, non 900 €
    const storico = ['2026-01', '2026-02', '2026-03'].reduce((s, p) => registraNelloStorico(s, voce(p, 0.14)), [])
    const { ultima } = riepilogoStorico(storico)
    expect(ultima.periodo).toBe('2026-03')
    expect(ultima.differenza).toBeCloseTo(300, 5)
  })

  it('l\'andamento è in ordine cronologico e la variazione confronta con il periodo precedente', () => {
    const storico = [voce('2026-01', 0.16), voce('2026-03', 0.13), voce('2026-02', 0.14)]
    const { andamento, variazione } = riepilogoStorico(storico)
    expect(andamento.map((v) => v.periodo)).toEqual(['2026-01', '2026-02', '2026-03'])
    expect(variazione).toBeCloseTo(15000 * 0.01 - 15000 * 0.02, 5) // da +300 a +150 €
  })

  it('con un solo periodo non c\'è variazione', () => {
    expect(riepilogoStorico([voce('2026-03')]).variazione).toBeNull()
  })

  it('le voci del calcolo precedente (con quota fissa nel confronto) non entrano in stima e andamento', () => {
    const vecchia = { id: 1, label: 'gen 2026', consumoAnnuo: 15000, costoAttuale: 2280, costoPunRiferimento: 1800 }
    const riepilogo = riepilogoStorico([voce('2026-03'), vecchia])
    expect(riepilogo.andamento).toHaveLength(1)
    expect(riepilogo.nonConfrontabili).toBe(1)
    expect(riepilogo.ultima.periodo).toBe('2026-03')
  })

  it('le voci calcolate con il PUN senza perdite (versione 2) non sono confrontabili con le nuove', () => {
    const v2 = { ...voce('2026-02'), versioneCalcolo: 2 }
    const riepilogo = riepilogoStorico([voce('2026-03'), v2])
    expect(riepilogo.andamento).toHaveLength(1)
    expect(riepilogo.nonConfrontabili).toBe(1)
  })

  it('una voce registra la versione del calcolo e il confronto sulla sola energia', () => {
    const v = voce('2026-03', 0.12)
    expect(v.versioneCalcolo).toBe(VERSIONE_CALCOLO_STORICO)
    expect(v.differenza).toBeCloseTo(0, 5)
    expect(v.quotaFissa).toBe(180)
  })
})
