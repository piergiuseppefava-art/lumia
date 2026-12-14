import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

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
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'AI_DAILY_LIMIT']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }

  return {
    plugins: [localApi()],
    preview: {
      headers: productionHeaders(),
    },
    test: {
      environment: 'node',
    },
  }
})
