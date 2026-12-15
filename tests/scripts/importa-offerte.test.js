import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseXml, figli, testo } from '../../scripts/lib/xml-semplice.js'
import { parseCsv } from '../../scripts/lib/csv-semplice.js'
import { parseElencoEve, leggiVenditoriEve, unisciNomi, FONTE_EVE } from '../../scripts/lib/venditori-eve.js'
import {
  selezionaMercatoLibero, selezionaPlacet, nomiFornitoriDaPlacet, costruisciCatalogo,
  reportImportazione, sintesiCatalogo, serializzaSintesi, sha256, PLAUSIBILITA, CAMPI_OFFERTA,
} from '../../scripts/lib/offerte-portale.js'

// Estratti dei file open data del Portale Offerte del 14/12/2026 (dati pubblici)
const EVE_TESTO = readFileSync(new URL('../fixtures/elenco-venditori-eve-estratto.txt', import.meta.url), 'utf8')
const XML = readFileSync(new URL('../fixtures/po-offerte-e-mlibero-estratto.xml', import.meta.url), 'utf8')
const CSV = readFileSync(new URL('../fixtures/po-offerte-e-placet-estratto.csv', import.meta.url), 'utf8')
const DATA = '2026-12-14'

// Elenco EVE (MASE) ridotto a due P.IVA del fixture che non hanno PLACET
const EVE = new Map([['01178580997', 'Iren Mercato S.p.A.'], ['09615761211', 'GAS ENERGIA AMBIENTE SPA']])
const nomiFornitori = unisciNomi(nomiFornitoriDaPlacet(CSV), EVE)
const ml = selezionaMercatoLibero(XML, { dataImportazione: DATA, nomiFornitori })
const placet = selezionaPlacet(CSV, { dataImportazione: DATA })

const offertaMl = (nome) => ml.offerte.find((o) => o.nome === nome)
const scartataMl = (codice) => ml.scartate.find((s) => s.id.endsWith(codice))
const esclusaMl = (codice) => ml.escluse.find((s) => s.id.endsWith(codice))
const offertaPlacet = (codice) => placet.offerte.find((o) => o.id.endsWith(codice))

describe('parser XML minimo', () => {
  it('legge elementi annidati, elementi vuoti, commenti ed entità', () => {
    const radice = parseXml('<?xml version="1.0"?><!-- nota --><a xmlns="x"><b>1 &amp; 2</b><c/><b>&lt;3&gt;</b></a>')
    expect(radice.nome).toBe('a')
    expect(figli(radice, 'b').map((b) => b.testo)).toEqual(['1 & 2', '<3>'])
    expect(figli(radice, 'c')).toHaveLength(1)
    expect(testo(radice, 'b')).toBe('1 & 2')
    expect(testo(radice, 'manca')).toBeNull()
  })

  it('rifiuta un XML con tag non chiusi', () => {
    expect(() => parseXml('<a><b></a>')).toThrow()
  })
})

describe('parser CSV minimo', () => {
  it('gestisce virgolette, virgole e virgolette raddoppiate nei campi', () => {
    expect(parseCsv('a,b\n"x, y","di ""lui"""\n')).toEqual([{ a: 'x, y', b: 'di "lui"' }])
  })

  it('ignora il BOM iniziale e le righe vuote; accetta fine riga Windows', () => {
    expect(parseCsv('\uFEFFa,b\r\n1,2\r\n\r\n')).toEqual([{ a: '1', b: '2' }])
  })
})

describe('mercato libero: filtri di selezione', () => {
  it('filtro 1: scarta le offerte vendibili solo in abbinamento al gas (dual fuel)', () => {
    expect(scartataMl('FUTURADUALEEAUS01').filtro).toBe(1)
  })
  it('filtro 2: scarta le offerte per clienti domestici', () => {
    expect(scartataMl('PC1026DO000000000').filtro).toBe(2)
  })
  it('filtro 3: scarta le offerte non valide alla data di importazione', () => {
    // L'offerta Iren è valida fino al 14/12/2026: il giorno dopo non c'è più
    const dopo = selezionaMercatoLibero(XML, { dataImportazione: '2026-12-15', nomiFornitori })
    expect(dopo.scartate.find((s) => s.id.endsWith('IEAUOTAV261214')).filtro).toBe(3)
    expect(offertaMl('Iren Tua Azienda Luce Variabile')).toBeDefined()
  })
  it('filtro 4: scarta le offerte FLAT', () => {
    expect(ml.scartate.find((s) => s.id.includes('FLAT')).filtro).toBe(4)
  })
  it('filtro 6: scarta le offerte biorarie (F1/F23)', () => {
    expect(scartataMl('CONLUCEALTRIUS426').filtro).toBe(6)
  })
  it('filtro 7: scarta le offerte limitate a regioni, province o comuni', () => {
    expect(scartataMl('EExPUNxCASAUFFxMx').filtro).toBe(7)
  })
  it('filtro 7: una sezione ZoneOfferta vuota vale come offerta nazionale', () => {
    expect(offertaMl('Alperia Power Index Caldaro')).toBeDefined()
  })
  it('filtro 8: scarta le offerte con componenti in €/kW', () => {
    expect(scartataMl('00EVOBUSINESSLUCE').filtro).toBe(8)
  })
  it('filtro 9: scarta le offerte con prezzi a scaglioni o a tempo', () => {
    expect(scartataMl('DINAMI16520241101').filtro).toBe(9)
  })
  it('conteggi per filtro: 23 offerte nel file, 15 importate, 1 esclusa per plausibilità', () => {
    expect(ml.conteggi[0]).toEqual({ filtro: 0, descrizione: expect.any(String), restano: 23 })
    expect(ml.conteggi.map((c) => c.filtro)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(ml.conteggi.at(-1).restano).toBe(16)
    expect(ml.offerte).toHaveLength(15)
    expect(ml.escluse).toHaveLength(1)
  })
})

describe('mercato libero: prezzi e campi', () => {
  it('fissa: prezzo energia dalle componenti standard e quota fissa sommata (E.ON)', () => {
    const o = offertaMl('E.ON EnergiaChiara Easy - ECO')
    expect(o).toMatchObject({
      tipo: 'fissa', formula: 'mercato_libero', fasce: 'monoraria', prezzoEnergia: 0.21857,
      quotaFissaAnnua: 192.71, durataMesi: 12, verde: true, validaFino: '2026-12-16',
      fornitore: 'E.ON Energia S.p.A.',
    })
    expect(o.url).toMatch(/^https:\/\/www\.eon-energia\.com\//)
  })

  it('indicizzata: spread, dispacciamento proprio e ragione sociale dall\'elenco EVE se manca nelle PLACET (Iren)', () => {
    expect(offertaMl('Iren Tua Azienda Luce Variabile')).toMatchObject({
      tipo: 'indicizzata', formula: 'mercato_libero', prezzoEnergia: 0.0198, quotaFissaAnnua: 180,
      dispacciamentoProprio: 0.01695, durataMesi: 18, fornitore: 'Iren Mercato S.p.A.',
    })
  })

  it('nome del fornitore: PLACET, poi elenco EVE, e il dominio del sito solo come ultima risorsa', () => {
    expect(offertaMl('E.ON EnergiaChiara Easy - ECO').fornitore).toBe('E.ON Energia S.p.A.') // PLACET
    expect(offertaMl('GEA PUN MIDA').fornitore).toBe('GAS ENERGIA AMBIENTE SPA') // EVE
    expect(offertaMl('FXALTRIUSI175SWIN').fornitore).toBe('camergasepower.com') // né PLACET né EVE (in questo test)
  })

  it('prezzi diversi per fascia: media semplice di F1, F2 e F3', () => {
    const o = offertaMl('GEA PUN MIDA')
    expect(o.prezzoEnergia).toBeCloseTo((0.0044 + 0.0044 + 0.044) / 3, 6)
    expect(o.componentiEnergia).toBeUndefined() // una sola componente: il dettaglio coincide con il prezzo
  })

  it('l\'"Opzione Verde" opzionale non entra nel prezzo; limiti di consumo conservati', () => {
    expect(offertaMl('Edison Flex Business Luce')).toMatchObject({
      prezzoEnergia: 0.02, quotaFissaAnnua: 216, consumoMin: 10000, consumoMax: 30000,
    })
    expect(offertaMl('Edison Flex Business Luce').verde).toBeUndefined()
    expect(offertaMl('Edison Flex Business Luce').url).toMatch(/^https:\/\/www\.edisonenergia\.it\//)
  })

  it('limiti di potenza: conservati se indicati, assenti se valgono 0', () => {
    expect(offertaMl('ELECTRICITY_PLAN_PUN_BT_SMART_MONORARIA')).toMatchObject({ potenzaMin: 4.5, potenzaMax: 50 })
    const senzaLimiti = offertaMl('ECO EE INDEX AU 20 ON')
    expect(senzaLimiti.potenzaMin).toBeUndefined()
    expect(senzaLimiti.potenzaMax).toBeUndefined()
  })

  it('offerte con sconti: incluse e marcate', () => {
    expect(offertaMl('IMPRESA P.O. LUCE VARIABILE').conSconti).toBe(true)
  })

  it('un\'offerta chiamata "PLACET" nel file del mercato libero usa la formula del mercato libero', () => {
    expect(offertaMl('PLACET NON DOMESTICO VAR EE')).toMatchObject({ formula: 'mercato_libero', prezzoEnergia: 0.025 })
  })

  it('un prezzo energia marcato "opzionale" fuori dal verde entra comunque nel prezzo (specifica SII §12)', () => {
    expect(offertaMl('FXALTRIUSI175SWIN')).toMatchObject({ tipo: 'fissa', prezzoEnergia: 0.175, quotaFissaAnnua: 150 })
    expect(offertaMl('MY LITTLE BUSINESS FLEX CONTROL MONORARIA 0-15 KW- DICE')).toMatchObject({ prezzoEnergia: 0.012, conSconti: true })
  })

  it('indicizzata senza alcuna componente €/kWh: resta, con spread 0 e il segnale "spread non indicato" (Edison World)', () => {
    expect(offertaMl('Edison World Business Luce')).toMatchObject({
      tipo: 'indicizzata', prezzoEnergia: 0, quotaFissaAnnua: 298.8, spreadNonIndicato: true,
    })
  })

  it('indicizzata con componente SPREAD dichiarata pari a 0: spread zero, senza il segnale (Arcadia)', () => {
    const o = offertaMl('COSTI MINORI IMPRESA LUCE')
    expect(o).toMatchObject({ tipo: 'indicizzata', prezzoEnergia: 0, quotaFissaAnnua: 216 })
    expect(o.spreadNonIndicato).toBeUndefined()
  })

  it('statistiche per il report: componenti "opzionali" contate e indicizzate a spread zero', () => {
    // Opzionali non verdi contate nel prezzo: FXALTRIUSI175SWIN, MY LITTLE BUSINESS, ENERCOM, SAC
    expect(ml.statistiche.opzionaliContate).toBe(4)
    // Senza componenti €/kWh "standard" (prezzo mancante con la regola "solo standard"):
    // FXALTRIUSI175SWIN, MY LITTLE BUSINESS, SAC ed Edison World; ENERCOM ha la verde standard
    expect(ml.statistiche.senzaPrezzoStandard).toBe(4)
    expect(ml.statistiche.spreadZero).toEqual([
      expect.objectContaining({ nome: 'COSTI MINORI IMPRESA LUCE', esito: 'dichiarato_zero' }),
      expect.objectContaining({ nome: 'Edison World Business Luce', esito: 'non_indicato' }),
    ])
  })

  it('verde standard a 0,000001 €/kWh sommata al prezzo energia (ENERCOM)', () => {
    expect(offertaMl('FIX LUCE BUSINESS 36')).toMatchObject({
      prezzoEnergia: 0.166003, verde: true, quotaFissaAnnua: 144,
      componentiEnergia: [
        { nome: 'Corrispettivo Mercato Capacita', prezzo: 0.010002 },
        { nome: 'Corrispettivo per il consumo', prezzo: 0.156 },
        { nome: 'Energia Verde', prezzo: 0.000001 },
      ],
    })
  })

  it('plausibilità: esclusa la "PREZZO FIX" trasmessa come variabile con spread 0,22 €/kWh, con il motivo', () => {
    expect(esclusaMl('SACPREZZOFIXRSAEE').motivo).toBe('spread 0,22 €/kWh fuori dall\'intervallo -0,02–0,15')
  })
})

describe('PLACET', () => {
  it('fissa: media dei PVOL per fascia, quota P_FIX_F, formula PLACET', () => {
    expect(offertaPlacet('PlacetFBX20261126')).toMatchObject({
      tipo: 'fissa', formula: 'placet', fasce: 'trioraria', quotaFissaAnnua: 192, durataMesi: 12,
      prezzoEnergia: expect.closeTo((0.262 + 0.268 + 0.258) / 3, 6), fornitore: 'A2A ENERGIA SPA',
    })
  })

  it('variabile: α come spread al netto delle perdite, formula PLACET', () => {
    expect(offertaPlacet('PLACLVARNDO260812')).toMatchObject({
      tipo: 'indicizzata', formula: 'placet', prezzoEnergia: 0.065, quotaFissaAnnua: 420,
    })
  })

  it('filtri P1 e P3: escluse le PLACET domestiche e quelle con limitazione geografica', () => {
    expect(placet.scartate.find((s) => s.id.endsWith('PLACLVARDOM260812')).filtro).toBe(1)
    expect(placet.scartate.find((s) => s.id.endsWith('PLCTINDEXAU000001')).filtro).toBe(3)
  })

  it('plausibilità: PLACET fisse oltre il limite escluse come "prezzo dissuasivo"; la verifica sui documenti solo dove fatta', () => {
    const forgreen = placet.escluse.find((s) => s.id.endsWith('AUSIFIX261X2301BK'))
    expect(forgreen.motivo).toBe('prezzo dissuasivo 1 €/kWh, oltre il limite di 0,5 (verificato sui documenti del venditore)')
    const proenergy = placet.escluse.find((s) => s.id.endsWith('PLACETEEFISSOBUS2'))
    expect(proenergy.motivo).toBe('prezzo dissuasivo 1,041333 €/kWh, oltre il limite di 0,5')
    expect(placet.escluse.find((s) => s.id.endsWith('PLACETXIMPRESAVAR')).motivo).toMatch(/spread/)
    expect(placet.escluse).toHaveLength(5)
    expect(placet.offerte).toHaveLength(7)
  })

  it('id unici anche quando due venditori usano lo stesso codice offerta', () => {
    const [intestazione, riga] = CSV.split('\n')
    const altroVenditore = riga.replace('A2A ENERGIA SPA', 'ALTRO MARCHIO SRL')
    const doppio = selezionaPlacet([intestazione, riga, altroVenditore].join('\n'), { dataImportazione: DATA })
    expect(doppio.offerte.map((o) => o.id)).toEqual(['placet:000294ESFFP01XXPlacetFBX20261126', 'placet:000294ESFFP01XXPlacetFBX20261126~2'])
    expect(doppio.offerte[1].fornitore).toBe('ALTRO MARCHIO SRL')
  })

  it('i limiti di plausibilità sono costanti dichiarate', () => {
    expect(PLAUSIBILITA).toEqual({
      prezzoFisso: { min: 0.05, max: 0.5 },
      spread: { min: -0.02, max: 0.15 },
      quotaFissaAnnua: { min: 0, max: 1500 },
    })
  })
})

describe('catalogo e report', () => {
  const file = [
    { tipo: 'mercato_libero', url: 'https://example.test/ml.xml', scaricatoIl: '2026-12-14T09:00:00.000Z', sha256: sha256(XML) },
    { tipo: 'placet', url: 'https://example.test/placet.csv', scaricatoIl: '2026-12-14T09:00:01.000Z', sha256: sha256(CSV) },
  ]
  const catalogo = costruisciCatalogo({ ml, placet, dataImportazione: DATA, file, elencoVenditori: FONTE_EVE })

  it('SHA-256 del file scaricato', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  // La home mostra "N offerte nel catalogo del GG/MM/AAAA" senza scaricare il catalogo intero
  it('la sintesi per la home: data di importazione e numero di offerte', () => {
    expect(sintesiCatalogo(catalogo)).toEqual({ dataImportazione: DATA, offerte: 22 })
    expect(JSON.parse(serializzaSintesi(catalogo))).toEqual({ dataImportazione: DATA, offerte: 22 })
  })

  it('il catalogo registra fonte, data, URL e SHA-256 dei due file', () => {
    expect(catalogo.fonte).toMatchObject({ nome: expect.stringContaining('Portale Offerte'), dataImportazione: DATA, file })
    expect(catalogo.offerte).toHaveLength(22)
  })

  it('ogni offerta contiene solo i campi usati dall\'interfaccia, senza null', () => {
    for (const o of catalogo.offerte) {
      for (const [k, v] of Object.entries(o)) {
        expect(CAMPI_OFFERTA).toContain(k)
        expect(v).not.toBeNull()
      }
    }
  })

  it('gli URL delle offerte sono solo http(s)', () => {
    for (const o of catalogo.offerte) if (o.url) expect(o.url).toMatch(/^https?:\/\//)
  })

  it('il report riporta conteggi per filtro, esclusioni con motivo, URL e SHA-256', () => {
    const md = reportImportazione(catalogo, { ml, placet })
    expect(md).toContain('| 9 |')
    expect(md).toContain('SACPREZZOFIXRSAEE')
    expect(md).toMatch(/opzionale[^\n]*\| 4 \|/)
    expect(md).toContain('spread non indicato nella fonte')
    expect(md).toContain('## Offerte identiche tranne il nome')
    expect(md).toContain(FONTE_EVE.sha256)
    expect(md).toContain(sha256(XML))
    expect(md).toContain('https://example.test/placet.csv')
  })

  it('il report elenca le offerte identiche tranne il nome (caso reale START/Recenergy)', () => {
    const start = (codice, url) => ({
      id: `ml:036052ESVFL01XX${codice}`, fornitore: 'START SRL - SB UNIPERSONALE', nome: codice, tipo: 'indicizzata',
      formula: 'mercato_libero', fasce: 'trioraria', prezzoEnergia: 0, quotaFissaAnnua: 240, validaFino: '2026-12-31', url,
    })
    const conStart = { ...catalogo, offerte: [...catalogo.offerte, start('P32202607PLUGBUSN', 'https://www.plugenergy.it'), start('PEEBUSINESSCAF032', 'https://www.caflucegas.it')] }
    const md = reportImportazione(conStart, { ml, placet })
    expect(md).toContain('| START SRL - SB UNIPERSONALE | P32202607PLUGBUSN / PEEBUSINESSCAF032 | 2 |')
  })
})

describe('elenco venditori EVE (MASE)', () => {
  const righe = parseElencoEve(EVE_TESTO)

  it('legge ragione sociale e P.IVA, anche con il nome su più righe e le interruzioni di pagina', () => {
    expect(righe).toContainEqual({ ragioneSociale: '+energia S.p.A.', piva: '01244170526' })
    expect(righe).toContainEqual({ ragioneSociale: "AZIENDA ELETTRICA KALMTAL SOCIETA' COOPERATIVA", piva: '01544360215' })
    expect(righe).toContainEqual({ ragioneSociale: "BLUVOLT ENERGIA SOCIETA' A RESPONSABILITA' LIMITATA", piva: '07552140480' })
    expect(righe.some((r) => /Tuteliamo|Sallustiana|Pag\.|PAGINA/.test(r.ragioneSociale))).toBe(false)
  })

  it('dal CSV salvato nel repository a una mappa P.IVA → ragione sociale', () => {
    const mappa = leggiVenditoriEve('ragione_sociale,p_iva\nIren Mercato S.p.A.,01178580997\n"Rossi, Bianchi & C. S.r.l.",01234567890\n')
    expect(mappa.get('01178580997')).toBe('Iren Mercato S.p.A.')
    expect(mappa.get('01234567890')).toBe('Rossi, Bianchi & C. S.r.l.')
  })

  it('il CSV nel repository contiene l\'elenco completo', () => {
    const mappa = leggiVenditoriEve(readFileSync(new URL('../../scripts/dati/venditori-eve.csv', import.meta.url), 'utf8'))
    expect(mappa.size).toBeGreaterThan(800)
    expect(mappa.get('01178580997')).toBe('Iren Mercato S.p.A.')
    expect(mappa.get('10980471212')).toBe('AG Communication Group Srl') // senza il prefisso IT
  })
})
