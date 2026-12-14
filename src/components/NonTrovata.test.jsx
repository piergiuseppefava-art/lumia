import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import NonTrovata from './NonTrovata'
import { T } from '../i18n'

describe('pagina non trovata', () => {
  it('titolo principale e link alla home; con il profilo anche ai servizi', () => {
    const html = renderToString(<NonTrovata haProfilo t={T.it.nonTrovata} />)
    expect(html).toMatch(new RegExp(`<h1[^>]*>${T.it.nonTrovata.titolo}</h1>`))
    expect(html).toContain('href="/"')
    expect(html).toContain('href="/servizi"')
    expect(renderToString(<NonTrovata haProfilo={false} t={T.it.nonTrovata} />)).not.toContain('href="/servizi"')
  })
})

describe('pagina non trovata: fuori dagli indici dei motori di ricerca', () => {
  it('aggiunge il meta robots noindex mentre è mostrata e lo toglie dopo', async () => {
    const { metaNoindex } = await import('../router/navigazione')
    const head = new Map()
    const documento = {
      createElement: () => ({ setAttribute(k, v) { this[k] = v } }),
      head: { appendChild: (el) => head.set(el, true), removeChild: (el) => head.delete(el) },
    }
    const togli = metaNoindex(documento)
    const [meta] = [...head.keys()]
    expect(meta).toMatchObject({ name: 'robots', content: 'noindex' })
    togli()
    expect(head.size).toBe(0)
  })
})
