import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseXml, figli, testo } from '../../scripts/lib/xml-semplice.js'
import { parseCsv } from '../../scripts/lib/csv-semplice.js'
import {
  selezionaMercatoLibero, selezionaPlacet, nomiFornitoriDaPlacet, costruisciCatalogo,
  reportImportazione, sha256, PLAUSIBILITA, CAMPI_OFFERTA,
} from '../../scripts/lib/offerte-portale.js'

// Estratti dei file open data del Portale Offerte del 14/12/2026 (dati pubblici)
const XML = readFileSync(new URL('../fixtures/po-offerte-e-mlibero-estratto.xml', import.meta.url), 'utf8')
const CSV = readFileSync(new URL('../fixtures/po-offerte-e-placet-estratto.csv', import.meta.url), 'utf8')
const DATA = '2026-12-14'

const nomiFornitori = nomiFornitoriDaPlacet(CSV)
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
  it('conteggi per filtro: 22 offerte nel file, 14 importate, 1 esclusa per plausibilità', () => {
    expect(ml.conteggi[0]).toEqual({ filtro: 0, descrizione: expect.any(String), restano: 22 })
    expect(ml.conteggi.map((c) => c.filtro)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(ml.conteggi.at(-1).restano).toBe(15)
    expect(ml.offerte).toHaveLength(14)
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

  it('indicizzata: spread, dispacciamento proprio e nome del fornitore dal dominio se manca nelle PLACET (Iren)', () => {
    expect(offertaMl('Iren Tua Azienda Luce Variabile')).toMatchObject({
      tipo: 'indicizzata', formula: 'mercato_libero', prezzoEnergia: 0.0198, quotaFissaAnnua: 180,
      dispacciamentoProprio: 0.01695, durataMesi: 18, fornitore: 'irenlucegas.it',
    })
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

  it('indicizzata senza componenti €/kWh: spread 0 (PUN puro con quota fissa)', () => {
    expect(offertaMl('Edison World Business Luce')).toMatchObject({ tipo: 'indicizzata', prezzoEnergia: 0, quotaFissaAnnua: 298.8 })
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

  it('plausibilità: esclusi i prezzi fuori intervallo, con il motivo (ForGreen 1 €/kWh, α 0,99)', () => {
    const forgreen = placet.escluse.find((s) => s.id.endsWith('AUSIFIX261X2301BK'))
    expect(forgreen.motivo).toMatch(/prezzo energia 1(,0+)? €\/kWh/)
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
  const catalogo = costruisciCatalogo({ ml, placet, dataImportazione: DATA, file })

  it('SHA-256 del file scaricato', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('il catalogo registra fonte, data, URL e SHA-256 dei due file', () => {
    expect(catalogo.fonte).toMatchObject({ nome: expect.stringContaining('Portale Offerte'), dataImportazione: DATA, file })
    expect(catalogo.offerte).toHaveLength(21)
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
    expect(md).toContain(sha256(XML))
    expect(md).toContain('https://example.test/placet.csv')
  })
})
