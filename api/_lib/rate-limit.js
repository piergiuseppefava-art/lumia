import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

/**
 * Tre limiti per proteggere la chiave API:
 *  - per IP: 10 richieste ogni 10 minuti (sliding window): frena le raffiche
 *  - per IP: 20 richieste al giorno (giorno UTC)
 *  - globale: tetto giornaliero di richieste AI, a protezione dei costi
 *
 * Con la quota giornaliera per IP servono almeno DAILY_LIMIT / PER_IP_DAILY_LIMIT
 * IP diversi (15 con i valori predefiniti) per esaurire il tetto globale.
 * Limite noto: chi dispone di molti IP può ancora farlo. Vedi README.
 *
 * Retry-After: se più limiti bloccano la richiesta, vale la scadenza più lontana,
 * così il client non riprova prima del momento in cui verrebbe accettato.
 *
 * Con Upstash configurato i contatori sono condivisi tra tutte le istanze.
 * Senza Upstash (sviluppo locale o configurazione mancante) si usa un
 * limitatore in memoria per istanza: meno preciso, ma l'endpoint non
 * resta mai privo di protezione.
 */

export const PER_IP_LIMIT = 10
const PER_IP_WINDOW_MS = 10 * 60 * 1000
export const PER_IP_DAILY_LIMIT = 20
const DAILY_LIMIT = Number.parseInt(process.env.AI_DAILY_LIMIT ?? '', 10) || 300
const GIORNO_MS = 24 * 60 * 60 * 1000

/** Richiesta bloccata da uno o più limiti: si riprova quando si libera l'ultimo. */
function bloccata(resets, t) {
  return { ok: false, retryAfterMs: Math.max(0, ...resets.map((reset) => reset - t)) }
}

/**
 * Logica sui limitatori Upstash (o oggetti con la stessa interfaccia `limit`),
 * separata dalla connessione a Redis per poterla testare.
 */
export function limitatoreUpstash({ perIp, perIpGiorno, globale, now = Date.now }) {
  return {
    async check(ip) {
      const risultatiIp = await Promise.all([perIp.limit(ip), perIpGiorno.limit(ip)])
      const t = now()
      const falliti = risultatiIp.filter((r) => !r.success)
      if (falliti.length > 0) return bloccata(falliti.map((r) => r.reset), t)
      const globalResult = await globale.limit('all')
      if (!globalResult.success) return bloccata([globalResult.reset], now())
      return { ok: true }
    },
  }
}

function createUpstashLimiter() {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  const redis = new Redis({ url, token })
  const upstash = limitatoreUpstash({
    perIp: new Ratelimit({ redis, prefix: 'lumia:ai:ip', limiter: Ratelimit.slidingWindow(PER_IP_LIMIT, '10 m') }),
    perIpGiorno: new Ratelimit({ redis, prefix: 'lumia:ai:ipday', limiter: Ratelimit.fixedWindow(PER_IP_DAILY_LIMIT, '1 d') }),
    globale: new Ratelimit({ redis, prefix: 'lumia:ai:global', limiter: Ratelimit.fixedWindow(DAILY_LIMIT, '1 d') }),
  })
  // Se Redis non risponde si ripiega sul limitatore locale invece di lasciare passare tutto
  const fallback = createMemoryLimiter()
  return {
    async check(ip) {
      try {
        return await upstash.check(ip)
      } catch (err) {
        // Solo il codice di errore: URL e token non finiscono mai nei log
        const cause = err?.cause?.code ?? err?.cause?.message ?? err?.name
        console.error('[rate-limit] Upstash non raggiungibile:', err?.message, cause ? `(${cause})` : '')
        return fallback.check(ip)
      }
    },
  }
}

/**
 * Limitatore in memoria. Per ogni IP conserva le richieste della finestra breve e il
 * conteggio del giorno UTC corrente (come la finestra fissa di Upstash).
 *
 * La mappa degli IP non può crescere senza limite: una voce nasce solo da una richiesta
 * accettata, e le richieste accettate sono al massimo dailyLimit al giorno. Oltre
 * maxIpTracciati si eliminano le voci scadute: nessuna richiesta nella finestra breve
 * e conteggio di un giorno ormai passato. Mai quelle ancora attive, altrimenti chi ha
 * esaurito un limite verrebbe sbloccato facendo girare richieste da molti IP.
 */
export function createMemoryLimiter({
  perIpLimit = PER_IP_LIMIT,
  windowMs = PER_IP_WINDOW_MS,
  perIpDailyLimit = PER_IP_DAILY_LIMIT,
  dailyLimit = DAILY_LIMIT,
  now = Date.now,
  maxIpTracciati = 10_000,
} = {}) {
  const ips = new Map() // ip → { recenti: number[], giorno: number, conteggio: number }
  let day = { start: now(), count: 0 }
  const inizioGiorno = (t) => Math.floor(t / GIORNO_MS) * GIORNO_MS

  function eliminaScaduti(t) {
    const oggi = inizioGiorno(t)
    for (const [ip, voce] of ips) {
      if (voce.giorno !== oggi && voce.recenti.every((ts) => t - ts >= windowMs)) ips.delete(ip)
    }
  }

  return {
    /** Numero di IP in memoria (diagnostica e test). */
    ipTracciati: () => ips.size,

    async check(ip) {
      const t = now()
      const oggi = inizioGiorno(t)
      const precedente = ips.get(ip)
      const voce = {
        recenti: (precedente?.recenti ?? []).filter((ts) => t - ts < windowMs),
        giorno: oggi,
        conteggio: precedente?.giorno === oggi ? precedente.conteggio : 0,
      }

      const resets = []
      if (voce.recenti.length >= perIpLimit) resets.push(voce.recenti[0] + windowMs)
      if (voce.conteggio >= perIpDailyLimit) resets.push(oggi + GIORNO_MS)
      if (resets.length > 0) {
        ips.set(ip, voce)
        return bloccata(resets, t)
      }

      if (t - day.start >= GIORNO_MS) day = { start: t, count: 0 }
      if (day.count >= dailyLimit) return bloccata([day.start + GIORNO_MS], t)

      voce.recenti.push(t)
      voce.conteggio += 1
      ips.set(ip, voce)
      day.count += 1
      if (ips.size > maxIpTracciati) eliminaScaduti(t)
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
