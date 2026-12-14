import { describe, it, expect } from 'vitest'
import { annualizzaConsumo, giorniPeriodo, MESI_INDICABILI } from './energia.js'

// Bolletta tipo di una PMI: un mese di consumi, nessun dato annuo stampato
const bollettaMarzo = {
  f1: 750, f2: 312.5, f3: 187.5, // 1.250 kWh nel mese
  dataInizio: '2026-03-01', dataFine: '2026-03-31',
  consumoAnnuo: null, consumoAnnuoF1: null, consumoAnnuoF2: null, consumoAnnuoF3: null,
  consumoAnnuoTipo: null,
}

const senzaDate = { ...bollettaMarzo, dataInizio: null, dataFine: null }

describe('annualizzaConsumo — fonte 1: consumo annuo stampato in bolletta', () => {
  it('usa il consumo degli ultimi 12 mesi così com\'è, senza stimare', () => {
    const annuo = annualizzaConsumo({
      ...bollettaMarzo,
      consumoAnnuo: 16200, consumoAnnuoF1: 9700, consumoAnnuoF2: 4300, consumoAnnuoF3: 2200,
      consumoAnnuoTipo: 'ultimi_12_mesi',
    })
    expect(annuo).toMatchObject({ fonte: 'bolletta_annuo', stimato: false, totale: 16200, f1: 9700, f2: 4300, f3: 2200 })
  })

  it('ha la precedenza sulle date del periodo, anche quando ci sono entrambe', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 12000, consumoAnnuoTipo: 'ultimi_12_mesi' })
    expect(annuo.fonte).toBe('bolletta_annuo')
    expect(annuo.totale).toBe(12000)
  })

  it('senza dettaglio per fascia riporta il totale e non inventa le fasce', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 12000, consumoAnnuoTipo: 'ultimi_12_mesi' })
    expect(annuo.f1).toBeNull()
    expect(annuo.f2).toBeNull()
    expect(annuo.f3).toBeNull()
  })

  it('il "consumo da inizio fornitura" (meno di 12 mesi) non è un dato annuo: si passa alle date', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 4000, consumoAnnuoTipo: 'da_inizio_fornitura' })
    expect(annuo.fonte).toBe('periodo')
    expect(annuo.totale).not.toBe(4000)
  })

  it('il "consumo da inizio fornitura" senza date porta a chiedere i mesi all\'utente', () => {
    expect(annualizzaConsumo({ ...senzaDate, consumoAnnuo: 4000, consumoAnnuoTipo: 'da_inizio_fornitura' })).toBeNull()
  })

  it('un consumo annuo più basso dei consumi del solo periodo fatturato non è credibile e viene ignorato', () => {
    const annuo = annualizzaConsumo({ ...bollettaMarzo, consumoAnnuo: 900, consumoAnnuoTipo: 'ultimi_12_mesi' })
    expect(annuo.fonte).toBe('periodo')
  })
})

describe('annualizzaConsumo — fonte 2: periodo fatturato', () => {
  it('una bolletta mensile da 1.250 kWh corrisponde a circa 15.000 kWh/anno', () => {
    const annuo = annualizzaConsumo(bollettaMarzo)
    expect(annuo.fonte).toBe('periodo')
    expect(annuo.stimato).toBe(true)
    expect(annuo.giorni).toBe(31)
    expect(annuo.totale).toBeGreaterThan(15000 * 0.97)
    expect(annuo.totale).toBeLessThan(15000 * 1.03)
  })

  it('una bolletta bimestrale con lo stesso consumo medio dà lo stesso valore annuo', () => {
    const bimestrale = { ...bollettaMarzo, f1: 1500, f2: 625, f3: 375, dataFine: '2026-04-30' } // 2.500 kWh in 61 giorni
    const annuoBimestrale = annualizzaConsumo(bimestrale)
    const annuoMensile = annualizzaConsumo(bollettaMarzo)
    expect(annuoBimestrale.giorni).toBe(61)
    expect(annuoBimestrale.totale).toBeGreaterThan(15000 * 0.97)
    expect(annuoBimestrale.totale).toBeLessThan(15000 * 1.03)
    expect(Math.abs(annuoBimestrale.totale - annuoMensile.totale) / annuoMensile.totale).toBeLessThan(0.03)
  })

  it('il valore annuo non è mai il consumo del solo mese', () => {
    expect(annualizzaConsumo(bollettaMarzo).totale).toBeGreaterThan(10 * 1250)
  })

  it('mantiene la ripartizione tra le fasce della bolletta', () => {
    const annuo = annualizzaConsumo(bollettaMarzo)
    expect(annuo.f1 / annuo.totale).toBeCloseTo(750 / 1250, 5)
    expect(annuo.f1 + annuo.f2 + annuo.f3).toBeCloseTo(annuo.totale, 5)
  })

  it('date incoerenti (fine prima dell\'inizio) valgono come date mancanti', () => {
    expect(annualizzaConsumo({ ...bollettaMarzo, dataInizio: '2026-03-31', dataFine: '2026-03-01' })).toBeNull()
  })
})

describe('annualizzaConsumo — fonte 3: mesi indicati dall\'utente', () => {
  it('senza consumo annuo e senza date non fa ipotesi: restituisce null', () => {
    expect(annualizzaConsumo(senzaDate)).toBeNull()
  })

  it('con i mesi indicati dall\'utente stima il valore annuo', () => {
    const bimestrale = { ...senzaDate, f1: 1500, f2: 625, f3: 375 }
    const annuo = annualizzaConsumo(bimestrale, { mesiIndicati: 2 })
    expect(annuo).toMatchObject({ fonte: 'utente', stimato: true, mesi: 2 })
    expect(annuo.totale).toBeCloseTo(15000, 5)
  })

  it('accetta solo le durate proposte all\'utente', () => {
    expect(MESI_INDICABILI).toEqual([1, 2, 3, 6, 12])
    expect(annualizzaConsumo(senzaDate, { mesiIndicati: 0 })).toBeNull()
    expect(annualizzaConsumo(senzaDate, { mesiIndicati: 5 })).toBeNull()
  })

  it('i mesi indicati non scavalcano un dato più affidabile già presente in bolletta', () => {
    expect(annualizzaConsumo(bollettaMarzo, { mesiIndicati: 12 }).fonte).toBe('periodo')
  })
})

describe('giorniPeriodo', () => {
  it('conta i giorni fatturati includendo il primo e l\'ultimo', () => {
    expect(giorniPeriodo('2026-03-01', '2026-03-31')).toBe(31)
    expect(giorniPeriodo('2026-01-01', '2026-02-28')).toBe(59)
  })

  it('rifiuta date inesistenti o mancanti', () => {
    expect(giorniPeriodo('2026-02-30', '2026-03-31')).toBeNull()
    expect(giorniPeriodo(null, '2026-03-31')).toBeNull()
    expect(giorniPeriodo('marzo', '2026-03-31')).toBeNull()
  })
})
