/**
 * Ragione sociale dei venditori dalla Partita IVA, per le offerte del mercato libero:
 * l'XML del Portale Offerte contiene solo la P.IVA.
 *
 * Fonte: Elenco dei soggetti abilitati alla vendita di energia elettrica a clienti
 * finali (EVE), allegato al decreto MASE che lo approva. Il decreto è un PDF: il testo
 * estratto (con qualunque strumento PDF → testo) si converte con
 *   node scripts/aggiorna-venditori-eve.js testo-decreto.txt
 * in scripts/dati/venditori-eve.csv, che lo script di importazione legge.
 */

import { parseCsv } from './csv-semplice.js'

/** Decreto da cui è stato estratto scripts/dati/venditori-eve.csv. Aggiornare insieme al file. */
export const FONTE_EVE = {
  nome: 'Elenco venditori energia elettrica (EVE), MASE: allegato al decreto direttoriale n. 290 del 03/11/2026',
  aggiornatoAl: '2026-10-31',
  url: 'https://www.mase.gov.it/portale/documents/d/guest/dd_290_03-11-2026-pdf',
  sha256: '7b6665fbae8577123090e30e34cc4759242bc323d5f8e5b8bca5999c4a541bd1',
}

// Riga dell'elenco: "<ragione sociale> <P.IVA> <codice a 5 cifre>". Il nome può mancare
// se è andato a capo sulle righe precedenti. P.IVA italiana (con o senza IT) o estera.
const RIGA = /^(.*?)\s*((?:IT)?\d{11}|[A-Z]{2}[A-Z0-9]{5,14})\s+(\d{5})$/
// Intestazioni e piè di pagina ripetuti a ogni pagina del PDF
const RUMORE = /^(=== PAGINA|Tuteliamo|_{5,}|Via Sallustiana|PEC:|Pag\.\s*\d|Venditore Partita IVA Codice|Allegato \d|Elenco dei soggetti abilitati|al \d{1,2} \w+ \d{4}\.?$|Resp\. Div\.|Ufficio:|Data:|Firmato digitalmente)/

/** Dal testo dell'allegato alle righe { ragioneSociale, piva }. */
export function parseElencoEve(testo) {
  const righe = []
  const inizio = testo.indexOf('Venditore Partita IVA Codice')
  let pezziNome = []
  for (const grezza of testo.slice(inizio < 0 ? 0 : inizio).split(/\r?\n/)) {
    const riga = grezza.trim()
    if (!riga || RUMORE.test(riga)) continue
    const m = RIGA.exec(riga)
    if (m) {
      const ragioneSociale = [...pezziNome, m[1]].join(' ').replace(/\s+/g, ' ').trim()
      if (ragioneSociale) righe.push({ ragioneSociale, piva: m[2].replace(/^IT(?=\d{11}$)/, '') })
      pezziNome = []
    } else {
      pezziNome.push(riga) // ragione sociale che continua alla riga successiva
    }
  }
  return righe
}

/** CSV del repository (ragione_sociale, p_iva) → Map P.IVA → ragione sociale. */
export function leggiVenditoriEve(csv) {
  return new Map(parseCsv(csv).filter((r) => r.p_iva && r.ragione_sociale).map((r) => [r.p_iva, r.ragione_sociale]))
}

/** Righe dell'elenco → CSV con virgolette dove servono. */
export function venditoriEveCsv(righe) {
  const campo = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  return ['ragione_sociale,p_iva', ...righe.map((r) => `${campo(r.ragioneSociale)},${r.piva}`)].join('\n') + '\n'
}

/** Nomi per P.IVA: vince la prima fonte che ha il nome (prima il CSV PLACET, poi l'elenco EVE). */
export function unisciNomi(...mappe) {
  const nomi = new Map()
  for (const mappa of mappe) for (const [piva, nome] of mappa) if (!nomi.has(piva)) nomi.set(piva, nome)
  return nomi
}
