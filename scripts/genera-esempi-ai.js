/**
 * Genera una volta gli esempi della modalità demo: i 4 documenti di una CER inventata e il
 * report ESG di un'azienda inventata, salvati in public/esempi/ come Markdown statici.
 * Il sito pubblico li mostra senza chiamare l'AI (vedi src/data/esempi-ai.js).
 *
 * Le richieste passano dal vero handler di /api/ai (stessa validazione, stessi prompt della
 * produzione) con un client Anthropic reale: sono 5 chiamate a pagamento. La chiave si legge
 * dall'ambiente e non viene mai stampata:
 *   node --env-file=.env scripts/genera-esempi-ai.js
 *
 * Dopo averli generati vanno riletti a mano, e la data in src/data/esempi-ai.js aggiornata.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'
import { createAiHandler } from '../api/ai.js'
import { createLimiti, createMemoryStore } from '../api/_lib/limiti.js'
import { ESEMPIO_AZIENDA, ESEMPIO_CER, ESEMPIO_RISPOSTE_ESG } from '../src/data/esempi-ai.js'

if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY mancante: avvia con node --env-file=.env')

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 180_000 })
const handler = createAiHandler({
  getClient: () => client,
  getLimiti: () => createLimiti({ store: createMemoryStore() }),
  // ambiente di sviluppo: origine locale ammessa, codici di accesso solo per questo script
  env: { ...process.env, VERCEL_ENV: 'development', AI_ATTIVA: 'true', AI_CODICI_ACCESSO: 'genera-esempi-locale' },
})

async function chiama(task, payload) {
  const res = { status: null, body: null }
  res.writeHead = (status) => { res.status = status }
  res.end = (testo) => { res.body = JSON.parse(testo) }
  const req = {
    method: 'POST',
    headers: { origin: 'http://localhost:4173', 'content-type': 'application/json', 'x-real-ip': '127.0.0.1', 'x-codice-accesso': 'genera-esempi-locale' },
    body: { task, payload },
  }
  await handler(req, res)
  if (res.status !== 200) throw new Error(`${task}: ${res.status} ${res.body?.error?.code}`)
  return res.body
}

mkdirSync('public/esempi', { recursive: true })
// Un esempio interrotto dal limite di lunghezza non si salva: si rigenera (i file già fatti si saltano)
function salva(file, { text, truncated }) {
  if (truncated) return console.log(file, 'INTERROTTO dal limite di lunghezza, non salvato:', text.length, 'caratteri')
  writeFileSync(file, text + '\n')
  console.log(file, text.length, 'caratteri')
}

for (const docType of ['statuto', 'regolamento', 'letteraDistributore', 'checklistGSE']) {
  const file = `public/esempi/cer-${docType}.md`
  if (!existsSync(file)) salva(file, await chiama('cer-document', { docType, cer: ESEMPIO_CER, org: ESEMPIO_AZIENDA }))
}
if (!existsSync('public/esempi/esg-report.md')) {
  const risposta = await chiama('esg-report', { org: ESEMPIO_AZIENDA, answers: ESEMPIO_RISPOSTE_ESG })
  salva('public/esempi/esg-report.md', risposta)
  console.log('score', risposta.score.total, risposta.score.classe)
}
