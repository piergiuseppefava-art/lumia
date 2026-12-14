import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

/**
 * Due livelli di limitazione per proteggere la chiave API:
 *  - per IP: 20 richieste ogni 10 minuti (sliding window)
 *  - globale: tetto giornaliero di richieste AI, a protezione dei costi
 *
 * Limite noto: non esiste un tetto giornaliero per IP. Il tetto globale protegge
 * i costi ma può essere esaurito da pochi IP (uno solo, in circa due ore e mezza),
 * rendendo l'AI indisponibile a tutti fino al giorno dopo. Vedi README.
 *
 * Con Upstash configurato i contatori sono condivisi tra tutte le istanze.
 * Senza Upstash (sviluppo locale o configurazione mancante) si usa un
 * limitatore in memoria per istanza: meno preciso, ma l'endpoint non
 * resta mai privo di protezione.
 */

const PER_IP_LIMIT = 20
const PER_IP_WINDOW_MS = 10 * 60 * 1000
const DAILY_LIMIT = Number.parseInt(process.env.AI_DAILY_LIMIT ?? '', 10) || 300

function createUpstashLimiter() {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  const redis = new Redis({ url, token })
  const perIp = new Ratelimit({
    redis,
    prefix: 'lumia:ai:ip',
    limiter: Ratelimit.slidingWindow(PER_IP_LIMIT, '10 m'),
  })
  const global = new Ratelimit({
    redis,
    prefix: 'lumia:ai:global',
    limiter: Ratelimit.fixedWindow(DAILY_LIMIT, '1 d'),
  })
  // Se Redis non risponde si ripiega sul limitatore locale invece di lasciare passare tutto
  const fallback = createMemoryLimiter()
  return {
    async check(ip) {
      try {
        return await checkUpstash(ip)
      } catch (err) {
        // Solo il codice di errore: URL e token non finiscono mai nei log
        const cause = err?.cause?.code ?? err?.cause?.message ?? err?.name
        console.error('[rate-limit] Upstash non raggiungibile:', err?.message, cause ? `(${cause})` : '')
        return fallback.check(ip)
      }
    },
  }

  async function checkUpstash(ip) {
    const ipResult = await perIp.limit(ip)
    if (!ipResult.success) return { ok: false, retryAfterMs: Math.max(0, ipResult.reset - Date.now()) }
    const globalResult = await global.limit('all')
    if (!globalResult.success) return { ok: false, retryAfterMs: Math.max(0, globalResult.reset - Date.now()) }
    return { ok: true }
  }
}

/**
 * Limitatore in memoria. La mappa degli IP non può crescere senza limite: una voce
 * nasce solo da una richiesta accettata, e le richieste accettate sono al massimo
 * dailyLimit al giorno. Oltre maxIpTracciati si eliminano comunque le voci scadute
 * (tutte le richieste fuori dalla finestra): mai quelle ancora attive, altrimenti chi
 * ha esaurito il limite verrebbe sbloccato facendo girare richieste da molti IP.
 */
export function createMemoryLimiter({
  perIpLimit = PER_IP_LIMIT,
  windowMs = PER_IP_WINDOW_MS,
  dailyLimit = DAILY_LIMIT,
  now = Date.now,
  maxIpTracciati = 10_000,
} = {}) {
  const hits = new Map()
  let day = { start: now(), count: 0 }

  function eliminaScaduti(t) {
    for (const [ip, timestamps] of hits) {
      if (timestamps.every((ts) => t - ts >= windowMs)) hits.delete(ip)
    }
  }

  return {
    /** Numero di IP in memoria (diagnostica e test). */
    ipTracciati: () => hits.size,

    async check(ip) {
      const t = now()
      const recent = (hits.get(ip) ?? []).filter((ts) => t - ts < windowMs)
      if (recent.length >= perIpLimit) {
        hits.set(ip, recent)
        return { ok: false, retryAfterMs: windowMs - (t - recent[0]) }
      }
      if (t - day.start >= 24 * 60 * 60 * 1000) day = { start: t, count: 0 }
      if (day.count >= dailyLimit) {
        return { ok: false, retryAfterMs: 24 * 60 * 60 * 1000 - (t - day.start) }
      }
      recent.push(t)
      hits.set(ip, recent)
      day.count += 1
      if (hits.size > maxIpTracciati) eliminaScaduti(t)
      return { ok: true }
    },
  }
}

let limiter = null

export function getRateLimiter() {
  if (!limiter) {
    limiter = createUpstashLimiter()
    if (!limiter) {
      if (process.env.VERCEL_ENV === 'production') {
        console.warn('[rate-limit] Upstash non configurato: uso il limitatore in memoria')
      }
      limiter = createMemoryLimiter()
    }
  }
  return limiter
}
