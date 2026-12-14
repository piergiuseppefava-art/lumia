#!/usr/bin/env node
/**
 * Rigenera scripts/dati/venditori-eve.csv dal testo dell'allegato al decreto MASE
 * che approva l'Elenco venditori energia elettrica (EVE).
 *
 * Uso: node scripts/aggiorna-venditori-eve.js testo-decreto.txt
 * Poi aggiornare FONTE_EVE in scripts/lib/venditori-eve.js (decreto, data, URL, SHA-256 del PDF).
 */
import { readFile, writeFile } from 'node:fs/promises'
import { parseElencoEve, venditoriEveCsv } from './lib/venditori-eve.js'

const [file] = process.argv.slice(2)
if (!file) {
  console.error('Uso: node scripts/aggiorna-venditori-eve.js testo-decreto.txt')
  process.exit(1)
}
const righe = parseElencoEve(await readFile(file, 'utf8'))
if (righe.length < 100) {
  console.error(`Solo ${righe.length} venditori riconosciuti: il testo non sembra l'allegato del decreto.`)
  process.exit(1)
}
await writeFile(new URL('dati/venditori-eve.csv', import.meta.url), venditoriEveCsv(righe))
console.log(`Scritti ${righe.length} venditori in scripts/dati/venditori-eve.csv`)
