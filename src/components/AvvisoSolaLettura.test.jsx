import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import AvvisoSolaLettura from './AvvisoSolaLettura'
import { T } from '../i18n'

const archivio = (stato) => ({ get: () => stato, subscribe: () => () => {} })

describe('avviso di sola lettura', () => {
  it('con dati di una versione più nuova dell\'app avvisa che le modifiche non vengono salvate', () => {
    const html = renderToString(<AvvisoSolaLettura archivio={archivio({ versione: 9, solaLettura: true })} lang="it" />)
    expect(html.replace(/&#x27;/g, "'")).toContain(T.it.archivio.solaLettura)
    expect(html).toContain('role="alert"')
  })

  it('altrimenti non mostra niente', () => {
    expect(renderToString(<AvvisoSolaLettura archivio={archivio({ versione: 6, solaLettura: false })} lang="it" />)).toBe('')
  })
})
