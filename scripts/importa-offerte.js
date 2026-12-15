#!/usr/bin/env node
/**
 * Importa le offerte business dagli open data del Portale Offerte e genera:
 *   - public/data/offerte.json  catalogo usato dall'app (file statico, scaricato solo quando serve)
 *   - docs/import-offerte.md  report: file, SHA-256, conteggi per filtro, esclusioni
 *   - src/data/offerte-sintesi.json  data e numero di offerte, per le cifre della home
 *
 * Uso:
 *   npm run importa-offerte                    file del giorno (data di Roma)
 *   npm run importa-offerte -- --data 2026-12-14
 *   npm run importa-offerte -- --xml file.xml --csv file.csv --data 2026-12-14
 *
 * I file scaricati non vengono salvati nel repository: restano URL, data di
 * download e SHA-256, così chiunque può verificare da quali dati viene il catalogo.
 */

import { readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { parseArgs } from 'node:util'
import {
  selezionaMercatoLibero, selezionaPlacet, nomiFornitoriDaPlacet,
  costruisciCatalogo, serializzaCatalogo, serializzaSintesi, reportImportazione, sha256,
} from './lib/offerte-portale.js'
import { FONTE_EVE, leggiVenditoriEve, unisciNomi } from './lib/venditori-eve.js'

const BASE = 'https://www.ilportaleofferte.it/portaleOfferte/resources/opendata/csv'
const RADICE = new URL('../', import.meta.url)

function oggiARoma() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
}

function urlDelGiorno(data) {
  const [a, m, g] = data.split('-')
  return {
    xml: `${BASE}/offerteML/${a}_${m}/PO_Offerte_E_MLIBERO_${a}${m}${g}.xml`,
    csv: `${BASE}/offerte/${a}_${m}/PO_Offerte_E_PLACET_${a}${m}${g}.csv`,
  }
}

async function carica(origine, tipo) {
  if (/^https?:\/\//.test(origine)) {
    const risposta = await fetch(origine)
    if (!risposta.ok) throw new Error(`${tipo}: HTTP ${risposta.status} per ${origine}`)
    const contenuto = Buffer.from(await risposta.arrayBuffer())
    return { contenuto, info: { tipo, url: origine, scaricatoIl: new Date().toISOString(), sha256: sha256(contenuto) } }
  }
  const contenuto = await readFile(origine)
  return { contenuto, info: { tipo, url: `file locale: ${basename(origine)}`, scaricatoIl: new Date().toISOString(), sha256: sha256(contenuto) } }
}

async function main() {
  const { values } = parseArgs({ options: { data: { type: 'string' }, xml: { type: 'string' }, csv: { type: 'string' } } })
  const dataImportazione = values.data ?? oggiARoma()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataImportazione)) throw new Error('--data deve essere AAAA-MM-GG')
  const url = urlDelGiorno(dataImportazione)

  const [xml, csv] = await Promise.all([carica(values.xml ?? url.xml, 'mercato_libero'), carica(values.csv ?? url.csv, 'placet')])
  const testoCsv = csv.contenuto.toString('utf8')
  // Ragione sociale per P.IVA: prima il CSV PLACET dello stesso giorno, poi l'elenco EVE del MASE
  const eve = leggiVenditoriEve(await readFile(new URL('dati/venditori-eve.csv', import.meta.url), 'utf8'))
  const nomiFornitori = unisciNomi(nomiFornitoriDaPlacet(testoCsv), eve)
  const ml = selezionaMercatoLibero(xml.contenuto.toString('utf8'), { dataImportazione, nomiFornitori })
  const placet = selezionaPlacet(testoCsv, { dataImportazione })
  const catalogo = costruisciCatalogo({ ml, placet, dataImportazione, file: [xml.info, csv.info], elencoVenditori: FONTE_EVE })

  await writeFile(new URL('public/data/offerte.json', RADICE), serializzaCatalogo(catalogo))
  await writeFile(new URL('docs/import-offerte.md', RADICE), reportImportazione(catalogo, { ml, placet }))
  await writeFile(new URL('src/data/offerte-sintesi.json', RADICE), serializzaSintesi(catalogo))
  console.log(`Importate ${catalogo.offerte.length} offerte (${ml.offerte.length} mercato libero, ${placet.offerte.length} PLACET); `
    + `escluse per plausibilità: ${ml.escluse.length + placet.escluse.length}. Report: docs/import-offerte.md`)
}

main().catch((err) => {
  console.error(`[importa-offerte] ${err.message}`)
  process.exitCode = 1
})
