import { describe, it, expect } from 'vitest'
import { renderToString } from 'react-dom/server'
import CalcTab from './CalcTab'
import { T } from '../i18n'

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
