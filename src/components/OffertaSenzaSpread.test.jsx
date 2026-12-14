import { describe, it, expect, vi } from 'vitest'
import { renderToString } from 'react-dom/server'
import { T } from '../i18n'

// Catalogo minimo: la migliore offerta in assoluto è un'indicizzata senza spread nella fonte
const catalogo = {
  fonte: { dataImportazione: '2026-12-14' },
  offerte: [
    { id: 'ml:edison', fornitore: 'Edison Energia S.p.A.', nome: 'Edison World Business Luce', tipo: 'indicizzata', formula: 'mercato_libero', prezzoEnergia: 0, quotaFissaAnnua: 100, validaFino: '2099-12-31', spreadNonIndicato: true },
    { id: 'ml:fissa', fornitore: 'A2A Energia', nome: 'Fissa Business', tipo: 'fissa', formula: 'mercato_libero', prezzoEnergia: 0.9, quotaFissaAnnua: 100, validaFino: '2099-12-31', verde: true },
  ],
}
vi.mock('../hooks/useCatalogoOfferte', () => ({ useCatalogoOfferte: () => ({ catalogo, errore: null }) }))
const { default: AlertContratto } = await import('./AlertContratto')
const { default: CompareTab } = await import('./CompareTab')

const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.4, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }
const testo = (html) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')

describe('offerta con spread non indicato nella fonte', () => {
  for (const lang of ['it', 'en']) {
    it(`non compare mai come migliore senza la nota (${lang})`, () => {
      const nota = T[lang].compare.spreadNonIndicato
      const html = testo(renderToString(<>
        <AlertContratto inputs={inputs} t={T[lang].alert} />
        <CompareTab inputs={inputs} t={T[lang].compare} tPremium={T[lang].premium} lang={lang} />
      </>))
      const comparse = html.split('Edison World Business Luce').length - 1
      const conNota = html.split(`Edison World Business Luce (${nota})`).length - 1
      expect(comparse).toBeGreaterThanOrEqual(4) // avviso, risparmio, strategia, lista
      expect(conNota).toBe(comparse)
    })
  }
})
