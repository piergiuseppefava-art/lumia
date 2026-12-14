import { describe, it, expect } from 'vitest'
import { T } from './i18n.js'

/** Tutte le stringhe dell'interfaccia (le funzioni vengono chiamate con argomenti di esempio). */
function testi(nodo) {
  if (typeof nodo === 'string') return [nodo]
  if (typeof nodo === 'function') {
    try { return testi(nodo(1, 1, 1)) } catch { return [] }
  }
  if (nodo && typeof nodo === 'object') return Object.values(nodo).flatMap(testi)
  return []
}

describe('promesse dell\'interfaccia', () => {
  // Il calcolo usa il consumo annuo totale e un prezzo medio per offerta: non esistono
  // prezzi per fascia, quindi nessun testo deve promettere un'analisi per F1/F2/F3
  it.each(['it', 'en'])('nessun testo (%s) promette un\'analisi o un confronto per fascia oraria', (lang) => {
    const promesse = testi(T[lang]).filter((s) =>
      /F1/.test(s) && /analisi|confronto|analysis|comparison/i.test(s))
    expect(promesse).toEqual([])
  })

  it.each(['it', 'en'])('spiega (%s) che le fasce servono solo a inserire il consumo', (lang) => {
    expect(T[lang].calc.fasceToggleOn).toMatch(lang === 'it' ? /totale/ : /total/)
    expect(T[lang].calc.fasceToggleOn).toMatch(lang === 'it' ? /non i prezzi per fascia/ : /not per-band prices/)
  })
})
