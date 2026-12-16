// @ts-check
import { Redis } from '@upstash/redis'

/**
 * Limiti dell'AI vera, che è accessibile solo con un codice (vedi accesso.js):
 *
 *  - tentativi: 5 codici sbagliati in 10 minuti dallo stesso IP bloccano l'IP per 1 ora;
 *  - per codice, a vita: 2 chiamate in totale (bollette, documenti CER e report ESG insieme),
 *    senza azzeramento: un codice serve a provare l'AI vera una o due volte (per questo non
 *    ci sono quote giornaliere per codice: con 2 chiamate a vita non scatterebbero mai);
 *  - per il sito, al giorno: 5 chiamate in tutto (bollette, documenti CER e report ESG insieme)
 *    e, tra queste, 5 letture di bolletta.
 *
 * Il giorno è quello UTC: le quote giornaliere del sito si azzerano a mezzanotte UTC (l'1 o le 2 in Italia).
 * Le quote si consumano solo quando la richiesta sta per arrivare al modello: una richiesta
 * senza codice, con codice sbagliato o non valida non consuma nulla.
 *
 * Ogni contatore si incrementa e, se supera il limite, si riporta indietro: anche con
 * richieste contemporanee il limite non viene mai superato, e una richiesta rifiutata
 * non toglie posto a chi viene dopo.
 *
 * Con Upstash configurato i contatori sono condivisi tra tutte le istanze. In produzione
 * Upstash è obbligatorio: senza, o se non risponde, l'AI si spegne (vedi scegliArchivio).
 * Solo fuori produzione (sviluppo locale) i contatori possono stare in memoria, per istanza.
 */

const MINUTO = 60 * 1000
const GIORNO_MS = 24 * 60 * MINUTO

/**
 * L'archivio dei contatori: in memoria (createMemoryStore) o su Upstash (storeUpstash).
 * @typedef {object} Archivio
 * @property {(chiave: string, ttlMs: number | null) => Promise<number>} incr incrementa e restituisce il valore; ttlMs null: nessuna scadenza
 * @property {(chiave: string) => Promise<unknown>} decr
 * @property {(chiave: string) => Promise<unknown>} leggi il valore, o null
 * @property {(chiave: string, valore: number, ttlMs: number) => Promise<unknown>} imposta
 * @property {(chiave: string) => Promise<unknown>} elimina
 */

/** @typedef {ReturnType<typeof limitiDaEnv>} Limiti */

/**
 * Esito di consuma: la quota presa (con la funzione che la restituisce) o il limite che la blocca.
 * @typedef {{ ok: true, restituisci: () => Promise<void> } | { ok: false, code: string, retryAfterMs?: number }} EsitoQuota
 */

/**
 * Un intero non negativo da una variabile d'ambiente, altrimenti il predefinito.
 * @param {string | undefined} valore
 * @param {number} predefinito
 * @returns {number}
 */
function intero(valore, predefinito) {
  const n = Number(valore)
  return valore !== undefined && valore !== '' && Number.isInteger(n) && n >= 0 ? n : predefinito
}

/**
 * I limiti, dalle variabili d'ambiente AI_LIMITE_* (valori non validi: il predefinito).
 * @param {Record<string, string | undefined>} [env]
 */
export function limitiDaEnv(env = process.env) {
  return {
    totaleCodice: intero(env.AI_LIMITE_TOTALE_CODICE, 2),
    bolletteSito: intero(env.AI_LIMITE_BOLLETTE_SITO, 5),
    totaleSito: intero(env.AI_LIMITE_TOTALE_SITO, 5),
    tentativi: 5,
    finestraTentativiMs: 10 * MINUTO,
    bloccoMs: 60 * MINUTO,
  }
}

/**
 * La logica dei limiti, separata dall'archivio dei contatori (memoria o Upstash) per
 * poterla testare con lo stesso codice in entrambi i casi.
 * @param {{ store: Archivio, limiti?: Limiti, now?: () => number }} opzioni
 */
export function createLimiti({ store, limiti = limitiDaEnv(), now = Date.now }) {
  /** @param {number} t */
  const giorno = (t) => new Date(t).toISOString().slice(0, 10)
  /** @param {number} t */
  const finoAMezzanotte = (t) => (Math.floor(t / GIORNO_MS) + 1) * GIORNO_MS - t

  return {
    /**
     * L'IP è bloccato per troppi codici sbagliati?
     * @param {string} ip
     * @returns {Promise<{ ok: true } | { ok: false, retryAfterMs: number }>}
     */
    async bloccato(ip) {
      const t = now()
      const scade = Number(await store.leggi(`lumia:ai:blocco:${ip}`))
      return scade > t ? { ok: false, retryAfterMs: scade - t } : { ok: true }
    },

    /**
     * Registra un codice sbagliato; al quinto nella finestra blocca l'IP.
     * @param {string} ip
     * @returns {Promise<{ bloccato: boolean }>}
     */
    async codiceSbagliato(ip) {
      const chiave = `lumia:ai:errori:${ip}`
      const errori = await store.incr(chiave, limiti.finestraTentativiMs)
      if (errori < limiti.tentativi) return { bloccato: false }
      await store.imposta(`lumia:ai:blocco:${ip}`, now() + limiti.bloccoMs, limiti.bloccoMs)
      await store.elimina(chiave)
      return { bloccato: true }
    },

    /**
     * Consuma le quote per una chiamata al modello, o dice quale limite la blocca.
     * Con { ok: true } arriva restituisci(), da chiamare solo se il modello non è stato
     * chiamato davvero (vedi api/ai.js).
     * @param {string} id impronta del codice di accesso (idCodice)
     * @param {string} task 'bill-extract' | 'cer-document' | 'esg-report'
     * @returns {Promise<EsitoQuota>}
     */
    async consuma(id, task) {
      const t = now()
      const g = giorno(t)
      const bolletta = task === 'bill-extract'
      // [chiave, limite, codice d'errore, scadenza]: la quota a vita non scade mai (null)
      /** @typedef {[string, number, string, (number | null)?]} Passo */
      /** @type {Passo[]} */
      const passi = [
        [`lumia:ai:codice:${id}:totale`, limiti.totaleCodice, 'quota_code_exhausted', null],
        ...(bolletta ? /** @type {Passo[]} */ ([[`lumia:ai:${g}:sito:bollette`, limiti.bolletteSito, 'quota_bills_site']]) : []),
        [`lumia:ai:${g}:sito:totale`, limiti.totaleSito, 'quota_ai_site'],
      ]
      /** @type {string[]} */
      const presi = []
      for (const [chiave, limite, code, scadenza = 2 * GIORNO_MS] of passi) {
        presi.push(chiave)
        // scadenza di 2 giorni per le quote del giorno: la chiave contiene già la data, basta che sparisca dopo
        if (await store.incr(chiave, scadenza) > limite) {
          await Promise.all(presi.map((k) => store.decr(k)))
          // la quota a vita non si libera aspettando: nessun tempo di attesa
          return scadenza === null ? { ok: false, code } : { ok: false, code, retryAfterMs: finoAMezzanotte(t) }
        }
      }
      // restituisci: riporta indietro proprio questi contatori (anche dopo la mezzanotte
      // tocca il giorno del consumo), una volta sola
      let restituita = false
      async function restituisci() {
        if (restituita) return
        restituita = true
        await Promise.all(presi.map((k) => store.decr(k)))
      }
      return { ok: true, restituisci }
    },
  }
}

/**
 * Contatori in memoria con scadenza. La mappa non cresce senza limite: oltre maxChiavi si
 * eliminano le chiavi scadute, mai quelle ancora valide (un IP bloccato resta bloccato).
 * @param {{ now?: () => number, maxChiavi?: number }} [opzioni]
 * @returns {Archivio & { dimensione: () => number }}
 */
export function createMemoryStore({ now = Date.now, maxChiavi = 10_000 } = {}) {
  /** @type {Map<string, { valore: number, scade: number }>} */
  const voci = new Map()
  /** @param {string} chiave @param {number} t */
  const viva = (chiave, t) => {
    const voce = voci.get(chiave)
    if (voce && voce.scade <= t) { voci.delete(chiave); return undefined }
    return voce
  }
  /** @param {number} t */
  const pulisci = (t) => { if (voci.size > maxChiavi) for (const [k, v] of voci) if (v.scade <= t) voci.delete(k) }

  return {
    /** Numero di chiavi in memoria (diagnostica e test). */
    dimensione: () => voci.size,
    async incr(chiave, ttlMs) {
      const t = now()
      const voce = viva(chiave, t)
      if (voce) return ++voce.valore
      voci.set(chiave, { valore: 1, scade: ttlMs === null ? Infinity : t + ttlMs }) // null: non scade
      pulisci(t)
      return 1
    },
    async decr(chiave) {
      const voce = viva(chiave, now())
      if (voce) voce.valore -= 1
    },
    async leggi(chiave) {
      return viva(chiave, now())?.valore ?? null
    },
    async imposta(chiave, valore, ttlMs) {
      const t = now()
      voci.set(chiave, { valore, scade: t + ttlMs })
      pulisci(t)
    },
    async elimina(chiave) {
      voci.delete(chiave)
    },
  }
}

/**
 * Gli stessi contatori su Upstash Redis, condivisi tra tutte le istanze.
 * @param {Redis} redis
 * @returns {Archivio}
 */
export function storeUpstash(redis) {
  return {
    async incr(chiave, ttlMs) {
      // ttlMs null: contatore senza scadenza (quota a vita del codice)
      if (ttlMs === null) {
        const [valore] = await redis.multi().incr(chiave).exec()
        return /** @type {number} */ (valore)
      }
      // incremento e scadenza in un solo giro; NX: la scadenza si imposta solo la prima volta
      const [valore] = await redis.multi().incr(chiave).pexpire(chiave, ttlMs, 'NX').exec()
      return /** @type {number} */ (valore)
    },
    decr: (chiave) => redis.decr(chiave),
    leggi: (chiave) => redis.get(chiave),
    imposta: (chiave, valore, ttlMs) => redis.set(chiave, valore, { px: ttlMs }),
    elimina: (chiave) => redis.del(chiave),
  }
}

/**
 * I contatori non sono disponibili: in produzione senza Upstash, o con Upstash che non
 * risponde. L'endpoint risponde 503 ai_disabled e non chiama il modello (fail-closed).
 */
export class LimitiNonDisponibili extends Error {
  constructor() {
    super('Contatori dei limiti non disponibili')
    this.name = 'LimitiNonDisponibili'
  }
}

/** @type {Array<keyof Archivio>} */
const METODI = ['incr', 'decr', 'leggi', 'imposta', 'elimina']

/**
 * Nel log va solo il tipo di errore: URL e token non finiscono mai nei log.
 * @param {any} err
 */
function registraGuasto(err) {
  const causa = err?.cause?.code ?? err?.name
  console.error('[limiti] Upstash non raggiungibile', causa ? `(${causa})` : '')
}

/**
 * Sviluppo locale: se Upstash non risponde si ripiega sui contatori in memoria.
 * @param {Archivio} primario
 * @param {Archivio} ripiego
 * @returns {Archivio}
 */
function conRipiego(primario, ripiego) {
  return /** @type {Archivio} */ (Object.fromEntries(METODI.map((metodo) => [metodo, async (/** @type {any[]} */ ...args) => {
    try {
      return await /** @type {Function} */ (primario[metodo])(...args)
    } catch (err) {
      registraGuasto(err)
      return /** @type {Function} */ (ripiego[metodo])(...args)
    }
  }])))
}

/**
 * Produzione: se Upstash non risponde nessun ripiego, la chiamata si ferma.
 * @param {Archivio} primario
 * @returns {Archivio}
 */
function senzaRipiego(primario) {
  return /** @type {Archivio} */ (Object.fromEntries(METODI.map((metodo) => [metodo, async (/** @type {any[]} */ ...args) => {
    try {
      return await /** @type {Function} */ (primario[metodo])(...args)
    } catch (err) {
      registraGuasto(err)
      throw new LimitiNonDisponibili()
    }
  }])))
}

/**
 * Indirizzo e token di Upstash: UPSTASH_REDIS_REST_URL e _TOKEN oppure, se mancano,
 * KV_REST_API_URL e _TOKEN (i nomi che può usare l'integrazione di Vercel). Sempre una
 * coppia completa: indirizzo di una e token dell'altra potrebbero essere di database diversi.
 * @param {Record<string, string | undefined>} env
 * @returns {{ url: string, token: string } | null}
 */
function credenzialiUpstash(env) {
  for (const [url, token] of [
    [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN],
    [env.KV_REST_API_URL, env.KV_REST_API_TOKEN],
  ]) {
    if (url && token) return { url, token }
  }
  return null
}

/**
 * L'archivio dei contatori. In produzione (VERCEL_ENV 'production') solo Upstash, senza
 * ripiego: contatori in memoria valgono per istanza e si azzerano a ogni riavvio, quindi
 * non garantiscono i tetti di spesa. Fuori produzione Upstash se configurato, con ripiego
 * in memoria, altrimenti la memoria.
 * @param {Record<string, string | undefined>} [env]
 * @param {(opzioni: { url: string, token: string }) => Redis} [creaRedis]
 * @returns {Archivio}
 */
export function scegliArchivio(env = process.env, creaRedis = (opzioni) => new Redis(opzioni)) {
  const produzione = env.VERCEL_ENV === 'production'
  const credenziali = credenzialiUpstash(env)
  if (credenziali) {
    const upstash = storeUpstash(creaRedis(credenziali))
    return produzione ? senzaRipiego(upstash) : conRipiego(upstash, createMemoryStore())
  }
  if (produzione) {
    console.error('[limiti] Upstash non configurato: AI spenta in produzione')
    throw new LimitiNonDisponibili()
  }
  return createMemoryStore()
}

/** @type {ReturnType<typeof createLimiti> | null} */
let limitiCondivisi = null

/**
 * I limiti condivisi dall'istanza della funzione; lancia LimitiNonDisponibili in produzione
 * senza Upstash.
 * @param {Record<string, string | undefined>} [env]
 */
export function getLimiti(env = process.env) {
  limitiCondivisi ??= createLimiti({ store: scegliArchivio(env), limiti: limitiDaEnv(env) })
  return limitiCondivisi
}
