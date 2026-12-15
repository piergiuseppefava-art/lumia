#!/usr/bin/env node
/**
 * Controlla l'età del PUN di riferimento. Stampa una riga JSON { mesi, daAggiornare } e,
 * con --corpo <file>, scrive il testo della issue "PUN da aggiornare".
 * La issue la apre, aggiorna o chiude il workflow .github/workflows/aggiorna-offerte.yml.
 *
 * Uso: node scripts/controlla-pun.js [--corpo file.md] [--oggi AAAA-MM-GG]
 */
import { writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { PUN_MESE, PUN_FONTE, PUN_VERIFICATO } from '../src/data/riferimenti.js'
import { statoPun, corpoIssuePun } from './lib/pun.js'

const { values } = parseArgs({ options: { corpo: { type: 'string' }, oggi: { type: 'string' } } })
const oggi = values.oggi ?? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
const pun = { mese: PUN_MESE, fonte: PUN_FONTE, verificato: PUN_VERIFICATO }

if (values.corpo) await writeFile(values.corpo, corpoIssuePun(pun, oggi))
console.log(JSON.stringify({ punMese: PUN_MESE, oggi, ...statoPun(pun, oggi) }))
