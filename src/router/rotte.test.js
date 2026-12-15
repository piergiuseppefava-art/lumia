import { describe, it, expect } from 'vitest'
import { risolviRotta, percorsoDopoOnboarding, percorsoServizio, percorsoSottoScheda, ROTTE } from './rotte.js'

const conProfilo = { haProfilo: true }
const senzaProfilo = { haProfilo: false }

describe('indirizzo → schermata', () => {
  it.each([
    ['/', { schermata: 'landing' }],
    ['/inizia', { schermata: 'onboarding' }],
    ['/benvenuto', { schermata: 'welcome' }],
    ['/servizi', { schermata: 'selector' }],
    ['/consumi/calcolo', { schermata: 'app', modulo: 'consumi', subTab: 'calc' }],
    ['/consumi/offerte', { schermata: 'app', modulo: 'consumi', subTab: 'compare' }],
    ['/consumi/storico', { schermata: 'app', modulo: 'consumi', subTab: 'history' }],
    ['/cer', { schermata: 'app', modulo: 'cer' }],
    ['/esg', { schermata: 'app', modulo: 'esg' }],
  ])('%s', (percorso, atteso) => {
    expect(risolviRotta(percorso, '', percorso === '/inizia' ? senzaProfilo : conProfilo).rotta).toMatchObject(atteso)
  })

  it('la barra finale non conta: /cer/ è /cer', () => {
    expect(risolviRotta('/cer/', '', conProfilo).rotta.schermata).toBe('app')
  })

  it('ogni rotta ha una chiave di titolo per document.title', () => {
    for (const rotta of Object.values(ROTTE)) expect(typeof rotta.titolo).toBe('string')
  })
})

describe('indirizzo sconosciuto', () => {
  it.each(['/pagina-che-non-esiste', '/consumi', '/consumi/altro', '/CER', '/index.html'])('%s → pagina non trovata, non la landing', (percorso) => {
    const { rotta, reindirizza } = risolviRotta(percorso, '', conProfilo)
    expect(rotta.schermata).toBe('nonTrovata')
    expect(reindirizza).toBeUndefined()
  })

  it('vale anche senza profilo: non trovata, non l\'onboarding', () => {
    expect(risolviRotta('/xyz', '', senzaProfilo).rotta.schermata).toBe('nonTrovata')
  })
})

describe('guardia dell\'onboarding', () => {
  it('senza profilo, un link diretto a una pagina dell\'app porta all\'onboarding, ricordando la pagina', () => {
    expect(risolviRotta('/consumi/offerte', '', senzaProfilo).reindirizza).toBe('/inizia?dopo=%2Fconsumi%2Fofferte')
    expect(risolviRotta('/esg', '', senzaProfilo).reindirizza).toBe('/inizia?dopo=%2Fesg')
  })

  it('landing e onboarding non richiedono il profilo', () => {
    expect(risolviRotta('/', '', senzaProfilo).reindirizza).toBeUndefined()
    expect(risolviRotta('/inizia', '?dopo=%2Fesg', senzaProfilo).reindirizza).toBeUndefined()
  })

  it('finito l\'onboarding si va alla pagina richiesta', () => {
    expect(percorsoDopoOnboarding('?dopo=%2Fconsumi%2Fofferte')).toBe('/consumi/offerte')
  })

  it('senza pagina richiesta si segue il percorso iniziale: benvenuto', () => {
    expect(percorsoDopoOnboarding('')).toBe('/benvenuto')
  })

  it('solo pagine dell\'app: niente indirizzi esterni o sconosciuti dopo l\'onboarding', () => {
    for (const dopo of ['https://esempio.it', '//esempio.it', '/xyz', '/', '/inizia', 'javascript:alert(1)']) {
      expect(percorsoDopoOnboarding(`?dopo=${encodeURIComponent(dopo)}`)).toBe('/benvenuto')
    }
  })

  it('con il profilo già creato, l\'onboarding porta ai servizi', () => {
    expect(risolviRotta('/inizia', '', conProfilo).reindirizza).toBe('/servizi')
  })
})

describe('indirizzi dei servizi e delle sotto-schede', () => {
  it('servizi del selettore e del menu', () => {
    expect(percorsoServizio('calc')).toBe('/consumi/calcolo')
    expect(percorsoServizio('cer')).toBe('/cer')
    expect(percorsoServizio('esg')).toBe('/esg')
  })

  it('sotto-schede dei consumi', () => {
    expect(percorsoSottoScheda('calc')).toBe('/consumi/calcolo')
    expect(percorsoSottoScheda('compare')).toBe('/consumi/offerte')
    expect(percorsoSottoScheda('history')).toBe('/consumi/storico')
  })
})
