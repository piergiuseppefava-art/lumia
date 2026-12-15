import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import { configDefaults } from 'vitest/config'
import { rispostaServer } from './src/router/rotte.js'

/**
 * Monta la funzione serverless /api/ai dentro il server di Vite, così `npm run dev` e
 * `npm run preview` offrono anche le funzioni AI senza Vercel CLI (basta ANTHROPIC_API_KEY
 * in .env.local). In preview la funzione si carica con Node com'è, come su Vercel; il
 * middleware è registrato prima del fallback delle pagine (index.html), quindi /api/ai
 * non viene mai scambiato per un indirizzo dell'app, come con la riscrittura di vercel.json.
 */
function localApi() {
  const monta = (server, carica) => {
    server.middlewares.use('/api/ai', async (req, res) => {
      try {
        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const raw = Buffer.concat(chunks).toString('utf8')
        try {
          req.body = raw ? JSON.parse(raw) : undefined
        } catch {
          req.body = undefined
        }
        const { default: handler } = await carica()
        await handler(req, res)
      } catch (err) {
        server.config.logger.error(`[api/ai] ${err.stack ?? err}`)
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: { code: 'generic', message: 'Errore interno' } }))
      }
    })
  }
  return {
    name: 'lumia-local-api',
    configureServer(server) {
      monta(server, () => server.ssrLoadModule('/api/ai.js'))
    },
    configurePreviewServer(server) {
      monta(server, () => import('./api/ai.js'))
    },
  }
}

/**
 * In `vite preview`, le stesse risposte di Vercel (vercel.json): gli indirizzi dell'app
 * ricevono index.html, i file e /api/ passano, la barra finale fa redirect, tutto il resto
 * riceve 404.html con stato 404. Senza, Vite risponderebbe index.html (200) a ogni indirizzo.
 */
function instradamentoProduzione() {
  return {
    name: 'lumia-instradamento-produzione',
    configurePreviewServer(server) {
      const dist = server.config.build.outDir
      const esisteFile = (percorso) => {
        try {
          return statSync(join(dist, decodeURIComponent(percorso))).isFile()
        } catch {
          return false
        }
      }
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next()
        const { pathname, search } = new URL(req.url, 'http://lumia.local')
        const risposta = rispostaServer(pathname, esisteFile)
        if (risposta === 'barra_finale') {
          res.writeHead(308, { ...server.config.preview.headers, Location: pathname.replace(/\/+$/, '') + search })
          return res.end()
        }
        if (risposta !== 'non_trovata') return next()
        // stessi header di sicurezza delle altre risposte (Vite li aggiunge solo dopo questo middleware)
        res.writeHead(404, { ...server.config.preview.headers, 'Content-Type': 'text/html; charset=utf-8' })
        res.end(readFileSync(join(dist, '404.html')))
      })
    },
  }
}

/** Header di sicurezza di produzione (vercel.json), riusati da `vite preview`. */
function productionHeaders() {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
  const global = config.headers.find((h) => h.source === '/(.*)')
  return Object.fromEntries(global.headers.map(({ key, value }) => [key, value]))
}

export default defineConfig(({ mode }) => {
  // Rende disponibili le variabili di .env.local (anche senza prefisso VITE_)
  // solo al codice server-side caricato dal middleware, mai al bundle client
  const env = loadEnv(mode, process.cwd(), '')
  const CHIAVI_SERVER = ['AI_ATTIVA', 'ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'ANTHROPIC_MODEL_BOLLETTA', 'ANTHROPIC_MODEL_DOCUMENTI', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN',
    'AI_CODICI_ACCESSO', 'AI_LIMITE_TOTALE_CODICE', 'AI_LIMITE_BOLLETTE_CODICE', 'AI_LIMITE_ALTRE_CODICE', 'AI_LIMITE_BOLLETTE_SITO', 'AI_LIMITE_TOTALE_SITO']
  for (const key of CHIAVI_SERVER) {
    // Modalità e2e (test Playwright): il server non riceve chiavi, nemmeno dalla shell.
    // /api/ai risponde "non configurato" e nessun test può chiamare Claude o Upstash
    if (mode === 'e2e') delete process.env[key]
    else if (env[key] && !process.env[key]) process.env[key] = env[key]
  }
  // In e2e l'interruttore è acceso, così i test misurano i controlli dell'endpoint (405, 403,
  // 415, 400) e la risposta senza codici configurati (503 ai_disabled). Senza chiave API
  // né codici di accesso, il modello resta comunque irraggiungibile
  if (mode === 'e2e') process.env.AI_ATTIVA = 'true'

  return {
    plugins: [localApi(), instradamentoProduzione()],
    preview: {
      headers: productionHeaders(),
    },
    test: {
      environment: 'node',
      // e2e/ contiene i test Playwright (npm run e2e), che girano in un browser vero
      exclude: [...configDefaults.exclude, 'e2e/**'],
    },
  }
})
