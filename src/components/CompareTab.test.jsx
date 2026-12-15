import { describe, it, expect, vi, afterEach } from 'vitest'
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

const testo = (html) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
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

describe('PUN di pareggio nel riquadro fissa/indicizzata', () => {
  it('mostra il pareggio per il consumo dell\'utente accanto al PUN di riferimento, con una frase semplice', () => {
    // (15.000 × 0,18 + 120 − 15.000 × 0,02 − 180) / (15.000 × 1,1) = 2.340 / 16.500 = 0,1418 €/kWh
    const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.25, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }
    const scheda = testo(renderToString(<CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} />))
    expect(scheda).toContain(`${t.compare.punPareggioLabel} 0,1418 €/kWh`)
    expect(scheda).toContain(`${t.compare.punRiferimentoMese('2026-10')} 0,2308 €/kWh`)
    expect(scheda).toContain(t.compare.punPareggioFrase('0,1418', '142'))
  })

  it('se la fissa conviene a qualunque PUN lo dice', () => {
    const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.25, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }
    const economica = { ...catalogo.offerte[0], id: 'ml:c', prezzoEnergia: 0.01 }
    catalogo.offerte.push(economica)
    try {
      const scheda = testo(renderToString(<CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} />))
      expect(scheda).toContain(t.compare.punPareggioMai)
    } finally {
      catalogo.offerte.pop()
    }
  })
})

describe('offerte identiche tranne il nome nella lista', () => {
  it('una sola riga, con gli altri nomi come link al loro sito', () => {
    const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.25, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }
    const gemella = { ...catalogo.offerte[0], id: 'ml:a2', nome: 'Fissa Business Web', url: 'https://web.example.it' }
    catalogo.offerte.push(gemella)
    try {
      const html = renderToString(<CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} />)
      expect(testo(html)).toContain(`${t.compare.disponibileAncheCome}: Fissa Business Web`)
      expect(html).toContain('href="https://web.example.it"')
      expect(testo(html)).toContain(t.compare.title(2, 2))
    } finally {
      catalogo.offerte.pop()
    }
  })
})

describe('valori del contratto da inserire dopo una bolletta nuova', () => {
  const daInserire = { consumoAnnuo: 15000, prezzoAttuale: null, quotaFissaAttuale: 216, tipoCliente: 'altri_usi', potenzaImpegnata: 16.5, daInserire: ['prezzoAttuale'] }

  it('il risparmio potenziale non si mostra e dice cosa inserire', () => {
    const scheda = testo(renderToString(<CompareTab inputs={daInserire} t={t.compare} tPremium={t.premium} />))
    expect(scheda).not.toContain('passando a')
    expect(scheda).not.toContain('NaN')
    expect(scheda).toContain(t.compare.risparmioDaInserire(t.compare.nomiCampi.prezzoAttuale))
  })

  it('l\'avviso contratto non dà un verdetto e dice cosa inserire', () => {
    const avviso = testo(renderToString(<AlertContratto inputs={daInserire} t={t.alert} />))
    expect(avviso).not.toContain(t.alert.notOptimal)
    expect(avviso).not.toContain(t.alert.optimal)
    expect(avviso).not.toContain(t.alert.optimal)
    expect(avviso).toContain(t.alert.daInserire(t.alert.nomiCampi.prezzoAttuale))
  })
})

const { INPUTS_INIZIALI } = await import('../domain/stato-calcolatore')

describe('valori di esempio: nessun verdetto sul contratto', () => {
  const nomi = `${t.compare.nomiCampi.consumoAnnuo}, ${t.compare.nomiCampi.prezzoAttuale}, ${t.compare.nomiCampi.quotaFissaAttuale}`

  it('risparmio potenziale: al posto del numero, l\'invito a inserire i propri dati', () => {
    const scheda = testo(renderToString(<CompareTab inputs={INPUTS_INIZIALI} t={t.compare} tPremium={t.premium} />))
    expect(scheda).toContain(t.compare.risparmioEsempio(nomi))
    expect(scheda).not.toMatch(/\+[\d.,]+ €\/anno/)
    expect(scheda).toContain('Fissa Business') // le offerte con i loro costi restano
  })

  it('avviso contratto: nessun "non ottimale" né "già conveniente"', () => {
    const avviso = testo(renderToString(<AlertContratto inputs={INPUTS_INIZIALI} t={t.alert} />))
    expect(avviso).toContain(t.alert.esempio(`${t.alert.nomiCampi.consumoAnnuo}, ${t.alert.nomiCampi.prezzoAttuale}, ${t.alert.nomiCampi.quotaFissaAttuale}`))
    expect(avviso).not.toContain(t.alert.notOptimal)
    expect(avviso).not.toContain(t.alert.optimal)
  })
})

describe('avviso sul catalogo vecchio', () => {
  const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.25, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }
  const scheda = (lang) => testo(renderToString(<CompareTab inputs={inputs} t={T[lang].compare} tPremium={T[lang].premium} />))
  afterEach(() => vi.useRealTimers())

  it('fino a 14 giorni dalla data di importazione nessun avviso', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28, 12) })
    expect(scheda('it')).not.toContain(t.compare.catalogoVecchio('14/12/2026', 14))
    expect(scheda('it')).not.toMatch(/giorni fa/)
  })

  it('dal quindicesimo giorno l\'avviso con la data, in italiano e in inglese', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 29, 12) })
    expect(scheda('it')).toContain(t.compare.catalogoVecchio('14/12/2026', 15))
    expect(scheda('en')).toContain(T.en.compare.catalogoVecchio('14/12/2026', 15))
  })
})


describe('unità di misura nella lingua dell\'interfaccia', () => {
  const inputs = { consumoAnnuo: 15000, prezzoAttuale: 0.25, quotaFissaAttuale: 145.2, tipoCliente: 'altri_usi', potenzaImpegnata: null }

  it('in inglese costi annui e mensili non restano in italiano', () => {
    const scheda = testo(renderToString(<CompareTab inputs={inputs} t={T.en.compare} tPremium={T.en.premium} lang="en" />))
    expect(scheda).toMatch(/[\d.,]+ €\/year/)
    expect(scheda).toMatch(/[\d.,]+ €\/month/)
    expect(scheda).not.toMatch(/€\/anno|€\/mese/)
  })
})
