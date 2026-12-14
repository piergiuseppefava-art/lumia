import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import PremiumVerde from './PremiumVerde'
import { T } from '../i18n'

const testo = (html) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const inputs = { consumoAnnuo: 15000 }
const verde = (costoAnnuo) => ({ id: 'v', fornitore: 'Verde Spa', nome: 'Luce Green', verde: true, costoAnnuo })
const standard = (costoAnnuo) => ({ id: 's', fornitore: 'Std Spa', nome: 'Luce Base', verde: false, costoAnnuo })
const rendi = (valide, lang = 'it') => testo(renderToString(<PremiumVerde inputs={inputs} valide={valide} t={T[lang].premium} />))

describe('verdetto sul sovrapprezzo verde', () => {
  it('verde più cara: "costa X € in più"', () => {
    const html = rendi([standard(3000), verde(3120)])
    expect(html).toContain('costa 120,00 € in più')
    expect(html).not.toContain('in meno')
  })

  it('verde più economica: "costa X € in meno", senza segno meno', () => {
    const html = rendi([verde(2880), standard(3000)])
    expect(html).toContain('costa 120,00 € in meno')
    expect(html).not.toContain('-120,00 € in')
    expect(html).not.toContain('in più')
  })

  it('anche in inglese (numeri formattati in italiano come nel resto dell\'app)', () => {
    expect(rendi([standard(3000), verde(3120)], 'en')).toContain('costs €120,00 more')
    expect(rendi([verde(2880), standard(3000)], 'en')).toContain('costs €120,00 less')
  })
})

describe('costo per tCO₂ evitata', () => {
  it('verde più cara: costo per tonnellata (120 € / 3,495 t)', () => {
    // 15.000 kWh × 0,233 kg/kWh = 3,495 t
    expect(rendi([standard(3000), verde(3120)])).toContain('34,33 €/t')
  })

  it('verde più economica: "—" con la scritta, mai un costo negativo', () => {
    const html = rendi([verde(2880), standard(3000)])
    expect(html).toContain(`— ${T.it.premium.verdeGiaMeno}`)
    expect(html).not.toMatch(/-\d[\d.,]* €\/t/)
  })
})
