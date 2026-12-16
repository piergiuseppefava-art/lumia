/**
 * scripts/verifica-anteprima.sh contro un server finto, che risponde come il sito vero nelle tre
 * situazioni possibili: AI pronta, AI spenta da AI_ATTIVA, AI spenta più avanti (codici o Upstash).
 * Lo script usa bash e curl, presenti sia in locale sia sui runner di GitHub.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('../../scripts/verifica-anteprima.sh', import.meta.url))

const errore = (res, stato, code) => {
  res.writeHead(stato, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: { code, message: 'messaggio' } }))
}

/**
 * Server con le pagine del sito e /api/ai nello stato indicato:
 * 'pronta' | 'spenta' (AI_ATTIVA non è true) | 'senzaCodiciOUpstash'
 */
function avviaServer(statoAi) {
  const server = createServer((req, res) => {
    let corpo = ''
    req.on('data', (c) => { corpo += c })
    req.on('end', () => {
      if (req.url === '/' || req.url === '/esg') {
        res.writeHead(200, { 'Content-Type': 'text/html' })
        return res.end('<html><div id="root"></div></html>')
      }
      if (req.url === '/data/offerte.json') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        return res.end('{"offerte":[]}')
      }
      if (req.url === '/cer/') {
        res.writeHead(308, { Location: '/cer' })
        return res.end()
      }
      if (req.url !== '/api/ai') {
        res.writeHead(404, { 'Content-Type': 'text/html' })
        return res.end('<h1>Pagina non trovata</h1>')
      }
      // /api/ai, con lo stesso ordine dei controlli di api/ai.js
      if (statoAi === 'spenta') return errore(res, 503, 'ai_disabled')
      if (req.method !== 'POST') return errore(res, 405, 'method_not_allowed')
      if (req.headers.origin !== `http://127.0.0.1:${server.address().port}`) return errore(res, 403, 'forbidden_origin')
      const { task } = JSON.parse(corpo)
      if (task !== 'bill-extract') return errore(res, 400, 'invalid_request')
      if (statoAi === 'senzaCodiciOUpstash') return errore(res, 503, 'ai_disabled')
      return errore(res, 401, 'access_required')
    })
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)))
}

let server
afterEach(() => new Promise((ok) => (server ? server.close(ok) : ok())))

/** Esegue lo script (Invio alla richiesta del bypass) e restituisce uscita e righe stampate */
async function verifica(statoAi) {
  server = await avviaServer(statoAi)
  const indirizzo = `http://127.0.0.1:${server.address().port}`
  return new Promise((ok) => {
    const figlio = execFile('bash', [SCRIPT, indirizzo], (err, stdout) => ok({ uscita: err ? err.code : 0, testo: stdout }))
    figlio.stdin.end('\n')
  })
}
const riga = (testo, inizio) => testo.split('\n').find((r) => r.includes(inizio)) ?? ''

describe('verifica-anteprima.sh', () => {
  it('AI pronta: tutti OK, con il codice d\'errore accanto allo stato, e uscita 0', async () => {
    const { uscita, testo } = await verifica('pronta')
    expect(testo).not.toMatch(/^NO /m)
    expect(riga(testo, 'GET /api/ai')).toMatch(/ottenuto 405 method_not_allowed$/)
    expect(riga(testo, 'POST /api/ai da 127.0.0.1')).toMatch(/ottenuto 400 invalid_request$/)
    expect(riga(testo, 'POST /api/ai da sito-estraneo.example')).toMatch(/ottenuto 403 forbidden_origin$/)
    // arriva fino a codici e Upstash: 401 senza codice, nessuna chiamata al modello
    expect(riga(testo, 'AI pronta')).toMatch(/^OK .*ottenuto 401 access_required$/)
    expect(uscita).toBe(0)
  })

  it('AI_ATTIVA non è true: la diagnosi lo dice, uscita 1', async () => {
    const { uscita, testo } = await verifica('spenta')
    expect(riga(testo, 'GET /api/ai')).toMatch(/^NO .*ottenuto 503 ai_disabled$/)
    expect(testo).toContain('AI_ATTIVA')
    expect(testo).not.toContain('AI_CODICI_ACCESSO')
    expect(uscita).toBe(1)
  })

  it('AI_ATTIVA è true ma mancano i codici o Upstash: la diagnosi indica le due cause e le righe di log, uscita 1', async () => {
    const { uscita, testo } = await verifica('senzaCodiciOUpstash')
    expect(riga(testo, 'GET /api/ai')).toMatch(/^OK /)
    expect(riga(testo, 'AI pronta')).toMatch(/^NO .*ottenuto 503 ai_disabled$/)
    expect(testo).toContain('AI_CODICI_ACCESSO')
    expect(testo).toContain('UPSTASH_REDIS_REST_URL')
    expect(testo).toContain('[limiti] Upstash')
    expect(uscita).toBe(1)
  })
})
