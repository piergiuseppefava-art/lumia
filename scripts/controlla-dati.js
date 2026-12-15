#!/usr/bin/env node
/**
 * Età dei dati aggiornati a mano: PUN di riferimento e catalogo delle offerte.
 * Stampa una riga JSON e, con --cartella <dir>, scrive i testi delle issue (pun.md, offerte.md).
 * Le issue le apre, aggiorna o chiude il workflow .github/workflows/controlla-dati.yml.
 *
 * Uso: node scripts/controlla-dati.js [--cartella dir] [--oggi AAAA-MM-GG]
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { PUN_MESE, PUN_FONTE, PUN_VERIFICATO } from '../src/data/riferimenti.js'
import { statoPun, corpoIssuePun } from './lib/pun.js'
import { statoOfferte, corpoIssueOfferte } from './lib/eta-offerte.js'

const { values } = parseArgs({ options: { cartella: { type: 'string' }, oggi: { type: 'string' } } })
const oggi = values.oggi ?? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
const pun = { mese: PUN_MESE, fonte: PUN_FONTE, verificato: PUN_VERIFICATO }
const sintesi = JSON.parse(await readFile(new URL('../src/data/offerte-sintesi.json', import.meta.url), 'utf8'))

if (values.cartella) {
  await writeFile(join(values.cartella, 'pun.md'), corpoIssuePun(pun, oggi))
  await writeFile(join(values.cartella, 'offerte.md'), corpoIssueOfferte(sintesi, oggi))
}
console.log(JSON.stringify({
  oggi,
  pun: { mese: PUN_MESE, ...statoPun(pun, oggi) },
  offerte: { data: sintesi.dataImportazione, ...statoOfferte(sintesi, oggi) },
}))
