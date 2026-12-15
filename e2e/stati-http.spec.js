/**
 * Stati HTTP del server di produzione: `vite preview` sulla build, con le stesse regole di
 * vercel.json (rotte dell'app, 404 vera, barra finale, header di sicurezza). Che
 * vercel.json e le rotte dell'app coincidano lo verifica src/router/server.test.js; qui si
 * verifica cosa risponde davvero un server, richiesta per richiesta.
 *
 * Le richieste a /api/ai si fermano tutte prima di Claude (metodo, origine, tipo, task, codici):
 * in più il server di prova gira senza chiavi (modalità e2e).
 */
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const HEADER_SICUREZZA = vercel.headers.find((h) => h.source === '/(.*)').headers.map((h) => h.key.toLowerCase())
const ORIGINE_APP = 'http://localhost:4173'

/** Senza seguire i redirect: si vuole vedere lo stato vero */
const leggi = (request, percorso) => request.get(percorso, { maxRedirects: 0, headers: { Accept: 'text/html' } })

function conHeaderSicurezza(risposta) {
  const presenti = Object.keys(risposta.headers())
  for (const h of HEADER_SICUREZZA) expect(presenti, `header ${h}`).toContain(h)
}

test.describe('pagine', () => {
  for (const percorso of ['/', '/esg', '/cer', '/consumi/offerte', '/inizia']) {
    test(`${percorso}: 200 con l'app e gli header di sicurezza`, async ({ request }) => {
      const r = await leggi(request, percorso)
      expect(r.status()).toBe(200)
      expect(r.headers()['content-type']).toContain('text/html')
      expect(await r.text()).toContain('<div id="root">')
      conHeaderSicurezza(r)
    })
  }

  for (const percorso of ['/indirizzo-inesistente', '/consumi', '/esg/report', '/assets/vecchio.js']) {
    test(`${percorso}: 404 vera, con la pagina statica e gli header di sicurezza`, async ({ request }) => {
      const r = await leggi(request, percorso)
      expect(r.status()).toBe(404)
      const corpo = await r.text()
      expect(corpo).toContain('Pagina non trovata')
      expect(corpo).toContain('<meta name="robots" content="noindex"')
      expect(corpo).not.toContain('<div id="root">')
      conHeaderSicurezza(r)
    })
  }

  test('barra finale: 308 verso l\'indirizzo senza barra, conservando la query', async ({ request }) => {
    for (const [da, a] of [['/cer/', '/cer'], ['/esg/?da=menu', '/esg?da=menu']]) {
      const r = await leggi(request, da)
      expect(r.status(), da).toBe(308)
      expect(r.headers().location, da).toBe(a)
    }
  })
})

test.describe('file', () => {
  test('/data/offerte.json: 200, JSON con il catalogo', async ({ request }) => {
    const r = await request.get('/data/offerte.json')
    expect(r.status()).toBe(200)
    expect(r.headers()['content-type']).toContain('application/json')
    const catalogo = await r.json()
    expect(catalogo.fonte.nome).toContain('Portale Offerte')
  })

  test('/robots.txt e /sitemap.xml: 200; la sitemap elenca solo la home', async ({ request }) => {
    expect((await request.get('/robots.txt')).status()).toBe(200)
    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.status()).toBe(200)
    expect((await sitemap.text()).match(/<loc>/g)).toHaveLength(1)
  })
})

test.describe('/api/ai', () => {
  const invia = (request, { origine = ORIGINE_APP, tipo = 'application/json', corpo = { task: 'task-inesistente' } } = {}) =>
    request.post('/api/ai', { headers: { Origin: origine, 'Content-Type': tipo }, data: JSON.stringify(corpo) })

  test('GET: 405, con Allow: POST', async ({ request }) => {
    const r = await request.get('/api/ai')
    expect(r.status()).toBe(405)
    expect(r.headers().allow).toBe('POST')
  })

  test('origine dell\'app accettata: un task inesistente arriva alla validazione (400)', async ({ request }) => {
    const r = await invia(request)
    expect(r.status()).toBe(400)
    expect((await r.json()).error.code).toBe('invalid_request')
  })

  test('altra origine o nessuna: 403', async ({ request }) => {
    expect((await invia(request, { origine: 'https://sito-estraneo.example' })).status()).toBe(403)
    const senza = await request.post('/api/ai', { headers: { 'Content-Type': 'application/json' }, data: '{}' })
    expect(senza.status()).toBe(403)
  })

  test('JSON non valido o con testo intorno: 400, nessun oggetto cercato dentro il testo', async ({ request }) => {
    for (const data of ['{"task":', 'ecco: {"task":"esg-report"}']) {
      const r = await request.post('/api/ai', { headers: { Origin: ORIGINE_APP, 'Content-Type': 'application/json' }, data })
      expect(r.status()).toBe(400)
      expect((await r.json()).error.code).toBe('invalid_request')
    }
  })

  test('corpo non JSON: 415', async ({ request }) => {
    expect((await invia(request, { tipo: 'text/plain' })).status()).toBe(415)
  })

  test('senza AI_CODICI_ACCESSO l\'AI è spenta: un task valido, anche con un codice, riceve 503 ai_disabled', async ({ request }) => {
    const corpo = { task: 'esg-report', payload: { org: { nome: 'Prova' }, answers: {} } }
    for (const headers of [{}, { 'X-Codice-Accesso': 'qualunque-codice' }]) {
      const r = await request.post('/api/ai', { headers: { Origin: ORIGINE_APP, 'Content-Type': 'application/json', ...headers }, data: JSON.stringify(corpo) })
      expect(r.status()).toBe(503)
      expect((await r.json()).error.code).toBe('ai_disabled')
    }
  })
})
