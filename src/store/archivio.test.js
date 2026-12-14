import { describe, it, expect } from 'vitest'
import {
  VERSIONE_DATI, CHIAVE_VERSIONE, AGGIORNAMENTI, aggiornaDati, preparaArchivio, creaStatoArchivio,
} from './archivio.js'
import { browserFinto } from './browser-finto.testutil.js'

describe('tabella degli aggiornamenti', () => {
  it('un passaggio per ogni versione, da 1 a VERSIONE_DATI', () => {
    expect(Object.keys(AGGIORNAMENTI).map(Number)).toEqual(Array.from({ length: VERSIONE_DATI - 1 }, (_, i) => i + 1))
  })

  it('1 → 2, consumo annuo: un valore senza fonte è da verificare', () => {
    const { organization } = AGGIORNAMENTI[1]({ organization: { consumoAnnuoDichiarato: 1250 }, inputs: null, history: null })
    expect(organization).toMatchObject({ consumoAnnuoDichiarato: 1250, fonteConsumoAnnuo: null, consumoDaVerificare: true })
  })

  it('2 → 3, score ESG: senza versione è del metodo 1, ora scritto esplicitamente', () => {
    const vecchio = { E: 50, S: 50, G: 50, total: 50, classe: 'C' }
    const { organization } = AGGIORNAMENTI[2]({
      organization: { esg: { score: vecchio, storico: [{ score: vecchio, date: '2026-01-01' }], ultimoReport: { content: 'x', score: vecchio } } },
      inputs: null, history: null,
    })
    expect(organization.esg.score.scoringVersion).toBe(1)
    expect(organization.esg.storico[0].score.scoringVersion).toBe(1)
    expect(organization.esg.ultimoReport.score.scoringVersion).toBe(1)
    const nuovo = AGGIORNAMENTI[2]({ organization: { esg: { score: { ...vecchio, scoringVersion: 2 } } } })
    expect(nuovo.organization.esg.score.scoringVersion).toBe(2)
  })

  it('3 → 4, storico: il primo formato (kWh e costi mensili per fascia) non è compatibile e si azzera', () => {
    const primoFormato = [{ id: 1, kwh: { f1: 100 }, cost: { f1: 20 } }]
    expect(AGGIORNAMENTI[3]({ history: primoFormato }).history).toEqual([])
    const conQuotaFissa = [{ id: 2, costoAttuale: 3000, costoPunRiferimento: 2500 }]
    expect(AGGIORNAMENTI[3]({ history: conQuotaFissa }).history).toEqual(conQuotaFissa)
    expect(AGGIORNAMENTI[3]({ history: [...conQuotaFissa, 'spazzatura'] }).history).toHaveLength(2)
  })

  it('4 → 5, quota fissa: 180 € senza origine è il valore predefinito, un altro valore è dell\'utente', () => {
    expect(AGGIORNAMENTI[4]({ inputs: { quotaFissaAttuale: 180 } }).inputs.quotaFissaOrigine).toBe('predefinita')
    expect(AGGIORNAMENTI[4]({ inputs: { quotaFissaAttuale: 168 } }).inputs.quotaFissaOrigine).toBe('utente')
    expect(AGGIORNAMENTI[4]({ inputs: { quotaFissaAttuale: 180, quotaFissaOrigine: 'bolletta' } }).inputs.quotaFissaOrigine).toBe('bolletta')
  })

  it('5 → 6, campi da inserire: elenco vuoto per i dati salvati prima', () => {
    expect(AGGIORNAMENTI[5]({ inputs: { prezzoAttuale: 0.2 } }).inputs.daInserire).toEqual([])
    expect(AGGIORNAMENTI[5]({ inputs: { prezzoAttuale: 0.2, daInserire: ['tipoCliente'] } }).inputs.daInserire).toEqual(['tipoCliente'])
  })

  describe('6 → 7, valori di esempio: i valori predefiniti salvati prima non sono dati dell\'azienda', () => {
    const predefiniti = { consumoAnnuo: 15000, fonteConsumo: null, prezzoAttuale: 0.18, prezzoBolletta: null, quotaFissaAttuale: 180, quotaFissaOrigine: 'predefinita', daInserire: [] }

    it('consumo 15.000, prezzo 0,18 e quota fissa predefinita diventano valori di esempio', () => {
      const { inputs } = AGGIORNAMENTI[6]({ inputs: predefiniti })
      expect(inputs.valoriEsempio).toEqual(['consumoAnnuo', 'prezzoAttuale', 'quotaFissaAttuale'])
      expect(inputs.quotaFissaOrigine).toBeNull() // l'origine "predefinita" non esiste più: è un valore di esempio
      expect(inputs).toMatchObject({ consumoAnnuo: 15000, prezzoAttuale: 0.18, quotaFissaAttuale: 180 }) // i numeri restano
    })

    it('valori dell\'utente o della bolletta non sono esempi, anche se uguali ai predefiniti', () => {
      const { inputs } = AGGIORNAMENTI[6]({ inputs: {
        ...predefiniti,
        consumoAnnuo: 15000, fonteConsumo: { fonte: 'bolletta_annuo' },
        prezzoAttuale: 0.18, prezzoBolletta: { fonte: 'box', coerente: true },
        quotaFissaOrigine: 'utente',
      } })
      expect(inputs.valoriEsempio).toEqual([])
      expect(inputs.quotaFissaOrigine).toBe('utente')
    })

    it('valori diversi dai predefiniti: nessun esempio', () => {
      const { inputs } = AGGIORNAMENTI[6]({ inputs: { ...predefiniti, consumoAnnuo: 38300, prezzoAttuale: 0.128, quotaFissaAttuale: 216, quotaFissaOrigine: 'bolletta' } })
      expect(inputs.valoriEsempio).toEqual([])
    })

    it('già aggiornati: invariati', () => {
      const aggiornati = { ...predefiniti, quotaFissaOrigine: 'utente', valoriEsempio: ['prezzoAttuale'] }
      expect(AGGIORNAMENTI[6]({ inputs: aggiornati }).inputs).toEqual(aggiornati)
    })
  })

  it('ogni passaggio tollera i dati assenti', () => {
    for (const passo of Object.values(AGGIORNAMENTI)) {
      expect(passo({ organization: null, inputs: null, history: null })).toEqual({ organization: null, inputs: null, history: null })
    }
  })

  it('aggiornaDati applica in ordine tutti i passaggi dalla versione indicata', () => {
    const v1 = { organization: { consumoAnnuoDichiarato: 1250 }, inputs: { quotaFissaAttuale: 180 }, history: [{ id: 1, kwh: {} }] }
    const r = aggiornaDati(v1, 1)
    expect(r.organization.consumoDaVerificare).toBe(true)
    expect(r.inputs).toMatchObject({ quotaFissaOrigine: null, daInserire: [], valoriEsempio: ['quotaFissaAttuale'] })
    expect(r.history).toEqual([])
    // dalla versione corrente non cambia niente
    expect(aggiornaDati(r, VERSIONE_DATI)).toEqual(r)
  })
})

describe('preparazione di localStorage all\'avvio', () => {
  const scrivi = (dati, chiavi) => Object.entries(chiavi).forEach(([k, v]) => dati.set(k, JSON.stringify(v)))

  it('dati senza versione (salvati prima): aggiornati dalla versione 1 e versione scritta', () => {
    const { dati, nuovaScheda } = browserFinto()
    scrivi(dati, { eb_organization: { id: 'o', consumoAnnuoDichiarato: 1250 }, eb_inputs: { quotaFissaAttuale: 168 } })
    const stato = preparaArchivio(nuovaScheda().storage)
    expect(stato).toEqual({ versione: VERSIONE_DATI, solaLettura: false })
    expect(JSON.parse(dati.get('eb_organization')).consumoDaVerificare).toBe(true)
    expect(JSON.parse(dati.get('eb_inputs')).quotaFissaOrigine).toBe('utente')
    expect(dati.get(CHIAVE_VERSIONE)).toBe(String(VERSIONE_DATI))
    expect(dati.has('eb_history')).toBe(false) // le chiavi assenti restano assenti
  })

  it('primo avvio, nessun dato: si scrive solo la versione', () => {
    const { dati, nuovaScheda } = browserFinto()
    expect(preparaArchivio(nuovaScheda().storage).solaLettura).toBe(false)
    expect([...dati.keys()]).toEqual([CHIAVE_VERSIONE])
  })

  it('dati di una versione più nuova: non si toccano e si lavora in sola lettura', () => {
    const { dati, nuovaScheda } = browserFinto()
    scrivi(dati, { eb_organization: { id: 'o', campoFuturo: 1 } })
    dati.set(CHIAVE_VERSIONE, String(VERSIONE_DATI + 1))
    const prima = new Map(dati)
    expect(preparaArchivio(nuovaScheda().storage)).toEqual({ versione: VERSIONE_DATI + 1, solaLettura: true })
    expect(new Map(dati)).toEqual(prima)
  })

  it('storage non disponibile: nessuna eccezione, si lavora in memoria', () => {
    const rotto = { getItem: () => { throw new Error('SecurityError') }, setItem: () => { throw new Error('SecurityError') } }
    expect(preparaArchivio(rotto).solaLettura).toBe(false)
    expect(preparaArchivio(undefined).solaLettura).toBe(false)
  })

  it('un\'altra scheda con una versione più nuova dell\'app aggiorna i dati: questa passa in sola lettura', () => {
    const { nuovaScheda } = browserFinto()
    const questa = nuovaScheda()
    const nuova = nuovaScheda()
    const stato = creaStatoArchivio(questa)
    expect(stato.get().solaLettura).toBe(false)
    nuova.storage.setItem(CHIAVE_VERSIONE, String(VERSIONE_DATI + 1))
    expect(stato.get().solaLettura).toBe(true)
  })
})
