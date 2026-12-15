import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { T } from '../i18n.js'
import { CIFRE } from './cifre.js'
import sintesi from './offerte-sintesi.json'

/**
 * Un numero è un'affermazione se è una percentuale, un importo, una grandezza in milioni o
 * miliardi, o un numero con il separatore delle migliaia. Date (14/12/2026), anni da soli
 * (© 2026), nomi con un numero (Scope 2, CO₂, F1) e versioni non lo sono.
 */
const AFFERMAZIONE = /\d\s*%|[€$]\s*\d|\d\s*(?:€|euro\b|mld\b|mln\b|miliard|milion|billion|million|bn\b)|\b\d{1,3}(?:[.,]\d{3})+(?![\d/])/i

/** Tutte le stringhe di un ramo dei testi (le funzioni vengono chiamate con argomenti di esempio). */
function testi(nodo) {
  if (typeof nodo === 'string') return [nodo]
  if (typeof nodo === 'function') {
    try { return testi(nodo(1, 1, 1)) } catch { return [] }
  }
  if (nodo && typeof nodo === 'object') return Object.values(nodo).flatMap(testi)
  return []
}

describe('riconoscimento delle affermazioni numeriche', () => {
  it.each(['+24%', 'fino al 25% in più', '10.000€', '€10,000', '5,7 mld', '€5.7bn', '450 mln €', '1.692 offerte', '2.775,00 €/anno'])(
    '«%s» è un\'affermazione', (s) => expect(s).toMatch(AFFERMAZIONE))

  it.each(['14/12/2026', '© 2026 Lumia', 'Demo 2026', 'Scope 2', 'CO₂', 'F1/F2/F3', 'versione 1.61.1', 'kWh/anno', 'entro il 19/03/2027'])(
    '«%s» non lo è', (s) => expect(s).not.toMatch(AFFERMAZIONE))
})

describe('home e benvenuto: nessun numero senza fonte', () => {
  // Le cifre stanno solo in `cifre`, dove ognuna ha la sua fonte con data e indirizzo
  it.each(['it', 'en'])('nessuna affermazione numerica (%s) fuori dalle cifre con fonte', (lang) => {
    const senzaFonte = [...testi(T[lang].landing), ...testi(T[lang].hub.welcome)].filter((s) => AFFERMAZIONE.test(s))
    expect(senzaFonte).toEqual([])
  })

  it('ogni cifra ha almeno una fonte, con indirizzo https e data', () => {
    expect(CIFRE.length).toBeGreaterThan(0)
    for (const cifra of CIFRE) {
      expect(cifra.fonti.length, cifra.id).toBeGreaterThan(0)
      for (const fonte of [...cifra.fonti, ...(cifra.nota ? [cifra.nota] : [])]) {
        expect(fonte.url, `${cifra.id}/${fonte.id}`).toMatch(/^https:\/\/[^\s]+$/)
        expect(fonte.data, `${cifra.id}/${fonte.id}`).toMatch(/^\d{4}-\d{2}(-\d{2})?$/)
      }
    }
  })

  it.each(['it', 'en'])('ogni cifra e ogni fonte hanno i testi (%s)', (lang) => {
    const t = T[lang].cifre
    for (const cifra of CIFRE) {
      expect(typeof t[cifra.id]?.num, cifra.id).toBe('function')
      expect(t[cifra.id].label, cifra.id).toBeTruthy()
      expect(t[cifra.id].desc, cifra.id).toBeTruthy()
      for (const fonte of cifra.fonti) expect(t.nomiFonti[fonte.id], fonte.id).toBeTruthy()
      if (cifra.nota) {
        expect(t[cifra.id].nota, `${cifra.id}: testo della nota`).toBeTruthy()
        expect(t.nomiFonti[cifra.nota.id], cifra.nota.id).toBeTruthy()
      }
    }
  })

  it('il numero di offerte è quello del catalogo, alla sua data', () => {
    const catalogo = JSON.parse(readFileSync(new URL('../../public/data/offerte.json', import.meta.url), 'utf8'))
    expect(sintesi).toEqual({ dataImportazione: catalogo.fonte.dataImportazione, offerte: catalogo.offerte.length })
    const offerte = CIFRE.find((c) => c.id === 'offerte')
    expect(offerte.valore).toBe(catalogo.offerte.length)
    expect(offerte.fonti[0].data).toBe(catalogo.fonte.dataImportazione)
  })
})
