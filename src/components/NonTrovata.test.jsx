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
