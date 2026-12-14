import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { T } from '../i18n'

const catalogo = {
  fonte: { dataImportazione: '2026-12-14' },
  offerte: [
    { id: 'ml:a', fornitore: 'A2A Energia', nome: 'Fissa Business', tipo: 'fissa', formula: 'mercato_libero', prezzoEnergia: 0.18, quotaFissaAnnua: 120, validaFino: '2099-12-31' },
    { id: 'ml:b', fornitore: 'Edison', nome: 'Flex', tipo: 'indicizzata', formula: 'mercato_libero', prezzoEnergia: 0.02, quotaFissaAnnua: 180, validaFino: '2099-12-31' },
  ],
}
vi.mock('../hooks/useCatalogoOfferte', () => ({ useCatalogoOfferte: () => ({ catalogo, errore: null }) }))
const { default: CompareTab } = await import('./CompareTab')
const { default: AlertContratto } = await import('./AlertContratto')

const testo = (html) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const t = T.it

describe('riquadro "Risparmio potenziale"', () => {
  it('confronta la migliore offerta con il contratto attuale, con lo stesso numero dell\'avviso contratto', () => {
    // contratto: 15.000 × 0,25 + 145,2 = 3.895,20; migliore: 15.000 × 0,18 + 120 = 2.820 → 1.075,20
    const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.25, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }
    const scheda = testo(renderToString(<CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} />))
    const avviso = testo(renderToString(<AlertContratto inputs={inputs} t={t.alert} />))
    expect(scheda).toContain('+1.075,20 €/anno')
    expect(scheda).toContain('rispetto al contratto attuale (3.895,20 €/anno)')
    expect(avviso).toContain('1.075,20')
  })

  it('contratto già più conveniente: lo dice, senza un risparmio negativo', () => {
    const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.15, quotaFissaAttuale: 100, tipoCliente: 'altri_usi', potenzaImpegnata: null }
    const scheda = testo(renderToString(<CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} />))
    expect(scheda).toContain(t.compare.nessunRisparmio('470,00'))
    expect(scheda).not.toMatch(/\+-/)
  })

  it('bolletta domestica: "non applicabile"', () => {
    const inputs = { consumoAnnuo: 3000, prezzoAttuale: 0.25, quotaFissaAttuale: 100, tipoCliente: 'domestico', potenzaImpegnata: 3 }
    const scheda = testo(renderToString(<CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} />))
    expect(scheda).toContain(t.compare.risparmioNonApplicabile)
  })
})
