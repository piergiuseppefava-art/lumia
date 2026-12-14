import { readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'

/**
 * In sviluppo monta la funzione serverless /api/ai dentro il dev server di Vite,
 * così `npm run dev` offre anche le funzioni AI senza Vercel CLI
 * (basta ANTHROPIC_API_KEY in .env.local).
 */
function localApi() {
  return {
    name: 'lumia-local-api',
    configureServer(server) {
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
          const { default: handler } = await server.ssrLoadModule('/api/ai.js')
          await handler(req, res)
        } catch (err) {
          server.config.logger.error(`[api/ai] ${err.stack ?? err}`)
          if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: { code: 'generic', message: 'Errore interno' } }))
        }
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
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'AI_DAILY_LIMIT']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }

  return {
    plugins: [localApi()],
    preview: {
      headers: productionHeaders(),
    },
    build: {
      // L'unico chunk sopra i 500 kB predefiniti è il catalogo offerte (src/data/offerte.json,
      // circa 570 kB, 60 kB compresso): dati caricati con import() solo dalla scheda Offerte e
      // dall'avviso contratto, non codice. La soglia resta bassa per accorgersi del codice che cresce.
      chunkSizeWarningLimit: 600,
    },
    test: {
      environment: 'node',
    },
  }
})
