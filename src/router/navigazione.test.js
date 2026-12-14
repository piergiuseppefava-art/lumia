import { describe, it, expect, vi } from 'vitest'
import { creaNavigazione, focusTitolo } from './navigazione.js'

/** Finestra finta con cronologia: pushState/replaceState/back come nel browser. */
function finestraFinta(iniziale = '/') {
  const voci = [iniziale]
  let indice = 0
  const finestra = new EventTarget()
  finestra.location = {
    get pathname() { return new URL(voci[indice], 'http://x').pathname },
    get search() { return new URL(voci[indice], 'http://x').search },
  }
  finestra.history = {
    pushState: (_s, _t, url) => { voci.splice(indice + 1, Infinity, url); indice++ },
    replaceState: (_s, _t, url) => { voci[indice] = url },
    back: () => { indice--; finestra.dispatchEvent(new Event('popstate')) },
    forward: () => { indice++; finestra.dispatchEvent(new Event('popstate')) },
  }
  finestra.scrollTo = vi.fn()
  return { finestra, voci: () => [...voci], indice: () => indice }
}

describe('navigazione con la History API', () => {
  it('naviga aggiunge una voce alla cronologia e avvisa chi ascolta', () => {
    const { finestra, voci } = finestraFinta('/servizi')
    const nav = creaNavigazione(finestra)
    const ascolta = vi.fn()
    nav.subscribe(ascolta)
    nav.naviga('/esg')
    expect(nav.leggi()).toBe('/esg')
    expect(voci()).toEqual(['/servizi', '/esg'])
    expect(ascolta).toHaveBeenCalledTimes(1)
    expect(finestra.scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('tasto indietro e avanti: l\'indirizzo cambia e chi ascolta viene avvisato', () => {
    const { finestra } = finestraFinta('/servizi')
    const nav = creaNavigazione(finestra)
    const ascolta = vi.fn()
    nav.subscribe(ascolta)
    nav.naviga('/cer')
    finestra.history.back()
    expect(nav.leggi()).toBe('/servizi')
    finestra.history.forward()
    expect(nav.leggi()).toBe('/cer')
    expect(ascolta).toHaveBeenCalledTimes(3)
  })

  it('sostituisci (reindirizzamenti): nessuna voce in più, così indietro non riporta alla pagina reindirizzata', () => {
    const { finestra, voci } = finestraFinta('/esg')
    const nav = creaNavigazione(finestra)
    nav.naviga('/inizia?dopo=%2Fesg', { sostituisci: true })
    expect(voci()).toEqual(['/inizia?dopo=%2Fesg'])
    expect(nav.leggi()).toBe('/inizia?dopo=%2Fesg')
  })

  it('stesso indirizzo: nessuna voce doppia', () => {
    const { finestra, voci } = finestraFinta('/cer')
    creaNavigazione(finestra).naviga('/cer')
    expect(voci()).toEqual(['/cer'])
  })
})

describe('focus sul titolo della pagina', () => {
  const titolo = () => {
    const attributi = new Map()
    return {
      hasAttribute: (k) => attributi.has(k),
      setAttribute: (k, v) => attributi.set(k, v),
      getAttribute: (k) => attributi.get(k),
      focus: vi.fn(),
    }
  }

  it('sposta il focus sul titolo principale, rendendolo focalizzabile senza metterlo nel giro del tab', () => {
    const h1 = titolo()
    const documento = { querySelector: (sel) => (sel === 'main h1' ? h1 : null) }
    expect(focusTitolo(documento)).toBe(true)
    expect(h1.getAttribute('tabindex')).toBe('-1')
    expect(h1.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('senza main usa il primo titolo della pagina', () => {
    const h1 = titolo()
    const documento = { querySelector: (sel) => (sel === 'h1' ? h1 : null) }
    expect(focusTitolo(documento)).toBe(true)
  })

  it('pagina non ancora caricata (scheda caricata a parte): nessun errore', () => {
    expect(focusTitolo({ querySelector: () => null })).toBe(false)
  })
})
