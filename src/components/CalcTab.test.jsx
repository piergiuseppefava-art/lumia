import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import CalcTab from './CalcTab'
import { T } from '../i18n'
import { fmt, monthLabel } from '../utils/calc'
import { INPUTS_INIZIALI } from '../domain/stato-calcolatore'

const testo = (html) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const t = T.it
const rendi = (inputs) => renderToString(<CalcTab inputs={inputs} setInputs={() => {}} onSave={() => {}} t={t.calc} tUpload={t.upload} lang="it" />)

const base = {
  consumoAnnuo: 38300, fasceAvanzate: false, f1: null, f2: null, f3: null,
  quotaFissaAttuale: 216, quotaFissaOrigine: 'bolletta', numeroPod: '', potenzaImpegnata: 16.5, tipoCliente: 'altri_usi',
  fonteConsumo: null, prezzoBolletta: { fonte: null, coerente: null },
}

describe('calcolatore con il prezzo da inserire', () => {
  it('niente costo attuale né differenza col PUN, il campo è vuoto e marcato "da inserire"', () => {
    const html = rendi({ ...base, prezzoAttuale: null, daInserire: ['prezzoAttuale'] })
    const visibile = testo(html)
    expect(visibile).not.toContain(t.calc.costoAttualeAnno)
    expect(visibile).not.toContain(t.calc.diffAnno)
    expect(visibile).not.toContain('NaN')
    expect(visibile).toContain(t.calc.risultatiDaInserire)
    expect(visibile).toContain(t.calc.daInserire)
    expect(html).not.toContain('value="0.2442"')
  })

  it('con il prezzo inserito i risultati tornano', () => {
    const visibile = testo(rendi({ ...base, prezzoAttuale: 0.128, daInserire: [] }))
    expect(visibile).toContain(t.calc.costoAttualeAnno)
    expect(visibile).not.toContain(t.calc.risultatiDaInserire)
  })

  it('tipo di cliente da inserire: si può scegliere nel calcolatore', () => {
    const html = rendi({ ...base, prezzoAttuale: 0.128, tipoCliente: null, daInserire: ['tipoCliente'] })
    expect(testo(html)).toContain(t.calc.tipoCliente)
    expect(html).toContain('value="altri_usi"')
    expect(html).toContain('value="domestico"')
  })
})

describe('fonte del prezzo: righe di dettaglio', () => {
  it('mostra che il prezzo è ricavato dalle righe di dettaglio', () => {
    const visibile = testo(rendi({ ...base, prezzoAttuale: 0.128, daInserire: [], prezzoBolletta: { fonte: 'righe_dettaglio', coerente: true } }))
    expect(visibile).toContain(t.calc.prezzoFonte.righe_dettaglio())
  })

  it('se non torna con il totale della materia energia, chiede di verificarlo', () => {
    const visibile = testo(rendi({ ...base, prezzoAttuale: 0.128, daInserire: [], prezzoBolletta: { fonte: 'righe_dettaglio', coerente: false } }))
    expect(visibile).toContain(t.calc.prezzoIncoerenteRighe)
  })
})

describe('prezzo mostrato nel campo', () => {
  it('dalla bolletta: 4 decimali nel campo, come gli altri prezzi', () => {
    const html = rendi({ ...base, prezzoAttuale: 0.12798192771084338, daInserire: [], prezzoBolletta: { fonte: 'righe_dettaglio', coerente: true } })
    expect(html).toContain('value="0.1280"')
    expect(html).not.toContain('0.12798192771084338')
  })

  it('il valore preciso resta nei calcoli: il costo attuale usa 0,12798…, non 0,1280', () => {
    const visibile = testo(rendi({ ...base, prezzoAttuale: 0.12798192771084338, daInserire: [], prezzoBolletta: { fonte: 'righe_dettaglio', coerente: true } }))
    expect(visibile).toContain('4.901,71 €') // 38.300 × 0,12798192771 (con 0,1280 sarebbe 4.902,40)
  })

  it('scritto dall\'utente: il campo mostra quello che ha scritto, anche con più decimali', () => {
    expect(rendi({ ...base, prezzoAttuale: 0.12345, daInserire: [], prezzoBolletta: null })).toContain('value="0.12345"')
  })
})

describe('un solo testo sotto il prezzo: quello della fonte usata', () => {
  const p = { prezzoContratto: 0.1102, perditeRete: 0.0112, spesaVendita: 0.1350, coerente: true }
  const testiFonte = [
    t.calc.prezzoFonte.box({ ...p, fonte: 'box' }, fmt),
    t.calc.prezzoFonte.vendita_meno_dispacciamento({ ...p, fonte: 'vendita_meno_dispacciamento' }, fmt),
    t.calc.prezzoFonte.righe_dettaglio(),
    t.calc.prezzoFonte.utente(),
  ]
  const presenti = (visibile) => testiFonte.filter((s) => visibile.includes(s))
  const con = (prezzoBolletta) => testo(rendi({ ...base, prezzoAttuale: 0.1214, daInserire: [], prezzoBolletta }))

  it.each([
    ['Box dell\'offerta', { ...p, fonte: 'box' }, 0],
    ['Scontrino dell\'energia', { ...p, fonte: 'vendita_meno_dispacciamento' }, 1],
    ['righe di dettaglio', { fonte: 'righe_dettaglio', coerente: true }, 2],
    ['inserito a mano', null, 3],
  ])('%s', (_nome, prezzoBolletta, indice) => {
    expect(presenti(con(prezzoBolletta))).toEqual([testiFonte[indice]])
  })

  it('i testi delle fonti dicono da dove viene il prezzo', () => {
    expect(testiFonte[0]).toContain('Box')
    expect(testiFonte[1]).toContain('Scontrino')
    expect(testiFonte[3]).toContain('a mano')
  })

  it('bolletta senza prezzo ricavabile: solo la richiesta di verifica, nessun testo di fonte', () => {
    const visibile = con({ fonte: null, coerente: null })
    expect(presenti(visibile)).toEqual([])
    expect(visibile).toContain(t.calc.prezzoNonRicavato)
  })
})

describe('valori di esempio: numeri sì, verdetti no', () => {
  const verdetti = [t.calc.risparmio, t.calc.conveniente, t.calc.tariffeSim]

  it('primo avvio: i numeri restano, nessun "paghi più/meno del PUN", invito a caricare una bolletta', () => {
    const visibile = testo(rendi(INPUTS_INIZIALI))
    expect(visibile).toContain(t.calc.costoAttualeAnno)
    expect(visibile).toContain(t.calc.risultatiEsempio(`${t.calc.nomiCampi.consumoAnnuo}, ${t.calc.nomiCampi.prezzoAttuale}`))
    for (const v of verdetti) expect(visibile).not.toContain(v)
  })

  it('niente salvataggio nello storico di numeri di esempio', () => {
    expect(testo(rendi(INPUTS_INIZIALI))).not.toContain(t.calc.salva(monthLabel()))
  })

  it('ogni valore di esempio è marcato come tale; il prezzo con un solo testo, non "inserito a mano"', () => {
    const visibile = testo(rendi(INPUTS_INIZIALI))
    expect(visibile.split(t.calc.valoreEsempio).length - 1).toBe(2) // consumo e quota fissa
    expect(visibile).toContain(t.calc.prezzoFonte.esempio())
    expect(visibile).not.toContain(t.calc.prezzoFonte.utente())
  })

  it('solo la quota fissa di esempio: il confronto col PUN non la usa e il verdetto c\'è', () => {
    const visibile = testo(rendi({ ...base, prezzoAttuale: 0.25, daInserire: [], prezzoBolletta: null, valoriEsempio: ['quotaFissaAttuale'] }))
    expect(verdetti.some((v) => visibile.includes(v))).toBe(true)
    expect(visibile).not.toContain(t.calc.risultatiEsempio(t.calc.nomiCampi.quotaFissaAttuale))
  })
})

describe('unità di misura nella lingua dell\'interfaccia', () => {
  it('in inglese l\'unità della quota fissa non resta in italiano', () => {
    const html = renderToString(<CalcTab inputs={INPUTS_INIZIALI} setInputs={() => {}} onSave={() => {}} t={T.en.calc} tUpload={T.en.upload} lang="en" />)
    expect(testo(html)).not.toMatch(/€\/anno|€\/mese|kWh\/anno/)
  })
})

describe('etichette collegate a ciò che descrivono', () => {
  const tutteLeModalita = [
    ['consumo totale', { ...base, prezzoAttuale: 0.128, daInserire: [] }],
    ['fasce F1/F2/F3', { ...base, prezzoAttuale: 0.128, daInserire: [], fasceAvanzate: true, f1: 20000, f2: 10000, f3: 8300 }],
  ]

  it.each(tutteLeModalita)('%s: ogni <label> indica il suo campo (for)', (_, inputs) => {
    const etichette = rendi(inputs).match(/<label[^>]*>/g)
    expect(etichette.length).toBeGreaterThan(0)
    expect(etichette.filter((l) => !/\sfor="[^"]+"/.test(l))).toEqual([])
  })

  // Il valore calcolato (consumo con le fasce) e il PUN non sono campi: niente <label>, ma un
  // gruppo che prende il nome dal testo sopra, così il lettore di schermo li annuncia insieme
  it.each([
    ['consumo annuo (fasce)', tutteLeModalita[1][1], t.calc.consumoAnnuo],
    ['PUN di riferimento', tutteLeModalita[0][1], t.calc.punRiferimentoLabel],
  ])('%s: valore in sola lettura in un gruppo con il nome visibile', (_, inputs, nome) => {
    const html = rendi(inputs)
    const id = [...html.matchAll(/id="([^"]+)"[^>]*>([^<]*)</g)].find(([, , txt]) => txt === nome)?.[1]
    expect(id).toBeTruthy()
    expect(html).toContain(`role="group" aria-labelledby="${id}"`)
  })
})
