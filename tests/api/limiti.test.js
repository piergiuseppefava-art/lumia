import { describe, it, expect, vi } from 'vitest'
import { createLimiti, createMemoryStore, limitiDaEnv, storeUpstash, scegliArchivio, LimitiNonDisponibili } from '../../api/_lib/limiti.js'

const MIN = 60 * 1000
const ORA = 60 * MIN
const GIORNO = 24 * ORA
// 15/12/2026 alle 22:00 UTC: mancano 2 ore alla mezzanotte UTC
const SERA = Date.UTC(2026, 11, 15, 22, 0, 0)
// Una quota consumata: con la funzione che la restituisce
const OK = { ok: true, restituisci: expect.any(Function) }

function crea({ t0 = SERA, limiti = {} } = {}) {
  let t = t0
  const now = () => t
  const store = createMemoryStore({ now })
  // totaleCodice alto: questi test misurano gli altri limiti; la quota a vita ha i suoi test
  const lim = createLimiti({ store, limiti: { ...limitiDaEnv({}), totaleCodice: 1000, ...limiti }, now })
  return { lim, store, avanza: (ms) => { t += ms } }
}

describe('limitiDaEnv', () => {
  it('valori predefiniti: 2 chiamate a vita per codice, 5 bollette e 5 chiamate in tutto al giorno per il sito', () => {
    expect(limitiDaEnv({})).toMatchObject({ totaleCodice: 2, bolletteSito: 5, totaleSito: 5, tentativi: 5 })
  })

  it('nessuna quota giornaliera per codice: AI_LIMITE_BOLLETTE_CODICE e AI_LIMITE_ALTRE_CODICE non esistono più', () => {
    const l = limitiDaEnv({ AI_LIMITE_BOLLETTE_CODICE: '2', AI_LIMITE_ALTRE_CODICE: '0' })
    expect(l).toEqual(limitiDaEnv({}))
    expect(Object.keys(l)).not.toContain('bolletteCodice')
    expect(Object.keys(l)).not.toContain('altreCodice')
  })

  it('si configurano con variabili d\'ambiente; valori non validi tornano al predefinito', () => {
    const l = limitiDaEnv({ AI_LIMITE_TOTALE_CODICE: '3', AI_LIMITE_BOLLETTE_SITO: 'tanti', AI_LIMITE_TOTALE_SITO: '-3' })
    expect(l).toMatchObject({ totaleCodice: 3, bolletteSito: 5, totaleSito: 5 })
  })
})

describe('tentativi con codice sbagliato', () => {
  it('dopo 5 codici sbagliati in 10 minuti lo stesso IP è bloccato per 1 ora', async () => {
    const { lim, avanza } = crea()
    for (let i = 1; i <= 4; i++) expect(await lim.codiceSbagliato('ip-a')).toEqual({ bloccato: false })
    expect(await lim.bloccato('ip-a')).toEqual({ ok: true })
    expect(await lim.codiceSbagliato('ip-a')).toEqual({ bloccato: true })
    expect(await lim.bloccato('ip-a')).toEqual({ ok: false, retryAfterMs: ORA })
    expect(await lim.bloccato('ip-b')).toEqual({ ok: true }) // gli altri IP no
    avanza(ORA - 1)
    expect((await lim.bloccato('ip-a')).ok).toBe(false)
    avanza(1)
    expect(await lim.bloccato('ip-a')).toEqual({ ok: true })
  })

  it('errori distanti più di 10 minuti non si sommano', async () => {
    const { lim, avanza } = crea()
    for (let i = 0; i < 4; i++) await lim.codiceSbagliato('ip-a')
    avanza(10 * MIN)
    expect(await lim.codiceSbagliato('ip-a')).toEqual({ bloccato: false })
    expect(await lim.bloccato('ip-a')).toEqual({ ok: true })
  })
})

describe('quote giornaliere', () => {
  // Con 2 chiamate a vita una quota giornaliera per codice non scatterebbe mai: non c'è
  it('per codice nessuna quota giornaliera: con quota a vita e tetti del sito alti, lo stesso codice fa 6 bollette e 11 altre chiamate', async () => {
    const { lim, store } = crea({ limiti: { bolletteSito: 100, totaleSito: 100 } })
    for (let i = 0; i < 6; i++) expect(await lim.consuma('cod1', 'bill-extract')).toEqual(OK)
    for (let i = 0; i < 11; i++) expect(await lim.consuma('cod1', i % 2 ? 'esg-report' : 'cer-document')).toEqual(OK)
    // nessun contatore giornaliero del codice nell'archivio
    expect(await store.leggi('lumia:ai:2026-12-15:codice:cod1:bollette')).toBeNull()
    expect(await store.leggi('lumia:ai:2026-12-15:codice:cod1:altre')).toBeNull()
  })

  it('per il sito: dopo le 5 bollette, quota_bills_site con attesa fino alla mezzanotte UTC', async () => {
    const { lim } = crea()
    for (let i = 0; i < 5; i++) expect(await lim.consuma(`c${i}`, 'bill-extract')).toEqual(OK)
    expect(await lim.consuma('c5', 'bill-extract')).toEqual({ ok: false, code: 'quota_bills_site', retryAfterMs: 2 * ORA })
  })

  it('per il sito: 5 bollette in totale tra tutti i codici, poi quota_bills_site', async () => {
    const { lim } = crea()
    for (const cod of ['c1', 'c1', 'c2', 'c2', 'c3']) expect((await lim.consuma(cod, 'bill-extract')).ok).toBe(true)
    expect(await lim.consuma('c4', 'bill-extract')).toMatchObject({ ok: false, code: 'quota_bills_site' })
  })

  it('per il sito: 5 chiamate al giorno in tutto, bollette, documenti CER e report ESG insieme, poi quota_ai_site', async () => {
    const { lim } = crea()
    for (let i = 0; i < 2; i++) expect((await lim.consuma(`b${i}`, 'bill-extract')).ok).toBe(true)
    for (let i = 0; i < 2; i++) expect((await lim.consuma(`c${i}`, 'cer-document')).ok).toBe(true)
    expect((await lim.consuma('e0', 'esg-report')).ok).toBe(true)
    for (const task of ['bill-extract', 'cer-document', 'esg-report']) {
      expect(await lim.consuma('nuovo', task)).toMatchObject({ ok: false, code: 'quota_ai_site' })
    }
  })

  it('una richiesta rifiutata non consuma nulla: le quote restano libere per chi viene dopo', async () => {
    const { lim } = crea({ limiti: { totaleCodice: 1, bolletteSito: 2, totaleSito: 3 } })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    // c1 ha esaurito la sua quota a vita: i tentativi successivi non toccano quelle del sito
    for (let i = 0; i < 5; i++) expect((await lim.consuma('c1', 'bill-extract')).code).toBe('quota_code_exhausted')
    expect((await lim.consuma('c2', 'bill-extract')).ok).toBe(true)
    // bollette del sito esaurite (2): la chiamata di c3 non consuma la sua quota né il totale
    expect((await lim.consuma('c3', 'bill-extract')).code).toBe('quota_bills_site')
    expect((await lim.consuma('c3', 'cer-document')).ok).toBe(true) // totale: 3 di 3
    expect((await lim.consuma('c4', 'cer-document')).code).toBe('quota_ai_site')
  })

  it('le quote si azzerano alla mezzanotte UTC', async () => {
    const { lim, avanza } = crea({ limiti: { bolletteSito: 1 } })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    avanza(2 * ORA - 1) // 23:59:59.999
    expect((await lim.consuma('c2', 'bill-extract')).ok).toBe(false)
    avanza(1) // 00:00 UTC del 16/12
    expect((await lim.consuma('c2', 'bill-extract')).ok).toBe(true)
  })

  it('con limite 0 la funzione è spenta', async () => {
    const { lim } = crea({ limiti: { bolletteSito: 0 } })
    expect((await lim.consuma('c1', 'bill-extract')).code).toBe('quota_bills_site')
    expect((await lim.consuma('c1', 'cer-document')).ok).toBe(true)
  })
})

describe('quota a vita per codice', () => {
  it('predefinita: 2 chiamate per codice; si configura con AI_LIMITE_TOTALE_CODICE', () => {
    expect(limitiDaEnv({}).totaleCodice).toBe(2)
    expect(limitiDaEnv({ AI_LIMITE_TOTALE_CODICE: '1' }).totaleCodice).toBe(1)
    expect(limitiDaEnv({ AI_LIMITE_TOTALE_CODICE: 'tante' }).totaleCodice).toBe(2)
  })

  it('2 chiamate in tutto tra bolletta, documenti CER e report ESG, poi quota_code_exhausted senza Retry-After', async () => {
    const { lim } = crea({ limiti: { totaleCodice: 2 } })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    expect((await lim.consuma('c1', 'cer-document')).ok).toBe(true)
    for (const task of ['esg-report', 'bill-extract', 'cer-document']) {
      expect(await lim.consuma('c1', task)).toEqual({ ok: false, code: 'quota_code_exhausted' })
    }
    // un altro codice ha le sue 2
    expect((await lim.consuma('c2', 'esg-report')).ok).toBe(true)
  })

  it('non si azzera a mezzanotte né dopo un mese', async () => {
    const { lim, avanza } = crea({ limiti: { totaleCodice: 2 } })
    await lim.consuma('c1', 'bill-extract')
    await lim.consuma('c1', 'esg-report')
    avanza(2 * ORA) // mezzanotte UTC
    expect((await lim.consuma('c1', 'bill-extract')).code).toBe('quota_code_exhausted')
    avanza(30 * GIORNO)
    expect((await lim.consuma('c1', 'cer-document')).code).toBe('quota_code_exhausted')
  })

  it('una chiamata fermata da un limite del sito non consuma la quota a vita del codice', async () => {
    const { lim, avanza } = crea({ limiti: { totaleCodice: 2, totaleSito: 1 } })
    expect((await lim.consuma('c1', 'cer-document')).ok).toBe(true)
    expect((await lim.consuma('c2', 'cer-document')).code).toBe('quota_ai_site')
    avanza(2 * ORA) // nuovo giorno UTC: c2 ha ancora le sue 2
    expect((await lim.consuma('c2', 'cer-document')).ok).toBe(true)
    avanza(GIORNO)
    expect((await lim.consuma('c2', 'cer-document')).ok).toBe(true)
    avanza(GIORNO)
    expect((await lim.consuma('c2', 'cer-document')).code).toBe('quota_code_exhausted')
  })

  it('con limite 0 il codice non può chiamare l\'AI', async () => {
    const { lim } = crea({ limiti: { totaleCodice: 0 } })
    expect((await lim.consuma('c1', 'esg-report')).code).toBe('quota_code_exhausted')
  })
})

describe('createMemoryStore', () => {
  it('le chiavi scadono e quelle scadute si eliminano quando la mappa cresce troppo', async () => {
    let t = 0
    const store = createMemoryStore({ now: () => t, maxChiavi: 3 })
    for (const k of ['a', 'b', 'c']) await store.incr(k, 1000)
    t = 1000
    expect(await store.leggi('a')).toBeNull()
    await store.incr('d', 1000)
    await store.incr('e', 1000)
    expect(store.dimensione()).toBeLessThanOrEqual(3)
  })

  it('non elimina le chiavi ancora valide, come il blocco di un IP', async () => {
    const t = 0
    const store = createMemoryStore({ now: () => t, maxChiavi: 2 })
    await store.imposta('blocco', 99, GIORNO)
    for (let i = 0; i < 10; i++) await store.incr(`k${i}`, 1000)
    expect(await store.leggi('blocco')).toBe(99)
  })
})

describe('storeUpstash', () => {
  function redisFinto() {
    const comandi = []
    const valori = new Map()
    const multi = () => {
      const coda = []
      const p = {
        incr: (k) => { coda.push(['incr', k]); return p },
        pexpire: (k, ms, opt) => { coda.push(['pexpire', k, ms, opt]); return p },
        exec: async () => coda.map(([cmd, k]) => {
          comandi.push(cmd)
          if (cmd === 'incr') { valori.set(k, (valori.get(k) ?? 0) + 1); return valori.get(k) }
          return 1
        }),
      }
      return p
    }
    return {
      comandi,
      redis: {
        multi,
        decr: vi.fn(async (k) => valori.set(k, valori.get(k) - 1)),
        get: vi.fn(async (k) => valori.get(k) ?? null),
        set: vi.fn(async (k, v, opt) => { comandi.push(['set', opt]); valori.set(k, v) }),
        del: vi.fn(async (k) => valori.delete(k)),
      },
    }
  }

  it('incr e scadenza in un solo giro, con NX: la scadenza non si sposta a ogni richiesta', async () => {
    const finto = redisFinto()
    const store = storeUpstash(finto.redis)
    expect(await store.incr('k', 600_000)).toBe(1)
    expect(await store.incr('k', 600_000)).toBe(2)
    await store.imposta('b', 5, 3_600_000)
    expect(finto.comandi).toContainEqual(['set', { px: 3_600_000 }])
    expect(await store.leggi('b')).toBe(5)
  })

  it('la quota a vita non ha scadenza: nessun pexpire sulla sua chiave', async () => {
    const finto = redisFinto()
    const lim = createLimiti({ store: storeUpstash(finto.redis), limiti: { ...limitiDaEnv({}), totaleCodice: 2 }, now: () => SERA })
    finto.comandi.length = 0
    expect((await lim.consuma('c1', 'esg-report')).ok).toBe(true)
    // 2 contatori (codice a vita, sito oggi), 1 scadenza: solo quello del giorno
    expect(finto.comandi.filter((c) => c === 'incr')).toHaveLength(2)
    expect(finto.comandi.filter((c) => c === 'pexpire')).toHaveLength(1)
  })

  it('applica la stessa logica dei limiti', async () => {
    const { redis } = redisFinto()
    const lim = createLimiti({ store: storeUpstash(redis), limiti: { ...limitiDaEnv({}), bolletteSito: 1 }, now: () => SERA })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    expect((await lim.consuma('c2', 'bill-extract')).code).toBe('quota_bills_site')
    expect(redis.decr).toHaveBeenCalled() // il contatore superato viene riportato indietro
  })
})

describe('nomi delle variabili di Upstash: UPSTASH_REDIS_REST_* oppure KV_REST_API_*', () => {
  const UPSTASH = { UPSTASH_REDIS_REST_URL: 'https://upstash.example', UPSTASH_REDIS_REST_TOKEN: 'token-upstash' }
  // L'integrazione di Vercel può crearle con questi nomi
  const KV = { KV_REST_API_URL: 'https://kv.example', KV_REST_API_TOKEN: 'token-kv' }
  const conRedisFinto = (env) => {
    const crea = vi.fn(() => ({}))
    scegliArchivio(env, crea)
    return crea
  }

  it('in produzione con le sole KV_REST_API_*: usa Upstash con quelle (niente 503)', () => {
    const crea = conRedisFinto({ VERCEL_ENV: 'production', ...KV })
    expect(crea).toHaveBeenCalledWith({ url: 'https://kv.example', token: 'token-kv' })
  })

  it('con entrambe le coppie vince UPSTASH_REDIS_REST_*', () => {
    const crea = conRedisFinto({ VERCEL_ENV: 'production', ...UPSTASH, ...KV })
    expect(crea).toHaveBeenCalledWith({ url: 'https://upstash.example', token: 'token-upstash' })
  })

  it('le coppie non si mescolano: indirizzo di una e token dell\'altra non bastano', () => {
    const errore = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const crea = vi.fn(() => ({}))
      const env = { VERCEL_ENV: 'production', UPSTASH_REDIS_REST_URL: UPSTASH.UPSTASH_REDIS_REST_URL, KV_REST_API_TOKEN: KV.KV_REST_API_TOKEN }
      expect(() => scegliArchivio(env, crea)).toThrow(LimitiNonDisponibili)
      expect(crea).not.toHaveBeenCalled()
    } finally { errore.mockRestore() }
  })
})

describe('fail-closed: in produzione senza contatori condivisi l\'AI si spegne', () => {
  const UPSTASH = { UPSTASH_REDIS_REST_URL: 'https://upstash.example', UPSTASH_REDIS_REST_TOKEN: 'token-finto' }
  // Un Redis che non risponde: ogni comando fallisce come un fetch senza rete
  const redisGuasto = () => {
    const errore = () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }) }
    return { multi: () => ({ incr() { return this }, pexpire() { return this }, exec: async () => errore() }), decr: errore, get: async () => errore(), set: errore, del: errore }
  }
  const silenzia = () => {
    const spie = ['warn', 'error'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    return () => spie.forEach((s) => s.mockRestore())
  }

  it('produzione senza Upstash: nessun archivio, LimitiNonDisponibili (niente contatori in memoria)', () => {
    const ripristina = silenzia()
    try {
      expect(() => scegliArchivio({ VERCEL_ENV: 'production' })).toThrow(LimitiNonDisponibili)
    } finally { ripristina() }
  })

  it('produzione con Upstash che non risponde: ogni operazione fallisce con LimitiNonDisponibili, senza ripiego', async () => {
    const ripristina = silenzia()
    try {
      const store = scegliArchivio({ VERCEL_ENV: 'production', ...UPSTASH }, redisGuasto)
      const lim = createLimiti({ store, limiti: limitiDaEnv({}), now: () => SERA })
      await expect(lim.bloccato('ip-a')).rejects.toThrow(LimitiNonDisponibili)
      await expect(lim.codiceSbagliato('ip-a')).rejects.toThrow(LimitiNonDisponibili)
      // nemmeno dopo molte richieste si passa: con il ripiego in memoria la sesta sarebbe passata
      for (let i = 0; i < 6; i++) await expect(lim.consuma('c1', 'bill-extract')).rejects.toThrow(LimitiNonDisponibili)
    } finally { ripristina() }
  })

  it('sviluppo locale senza Upstash: contatori in memoria', async () => {
    for (const env of [{}, { VERCEL_ENV: 'development' }]) {
      const lim = createLimiti({ store: scegliArchivio(env), limiti: { ...limitiDaEnv({}), totaleCodice: 1 }, now: () => SERA })
      expect((await lim.consuma('c1', 'esg-report')).ok).toBe(true)
      expect((await lim.consuma('c1', 'esg-report')).code).toBe('quota_code_exhausted')
    }
  })

  it('sviluppo locale con Upstash che non risponde: ripiego sui contatori in memoria', async () => {
    const ripristina = silenzia()
    try {
      const lim = createLimiti({ store: scegliArchivio(UPSTASH, redisGuasto), limiti: { ...limitiDaEnv({}), totaleCodice: 1 }, now: () => SERA })
      expect((await lim.consuma('c1', 'esg-report')).ok).toBe(true)
      expect((await lim.consuma('c1', 'esg-report')).code).toBe('quota_code_exhausted')
    } finally { ripristina() }
  })

  it('nei log non finiscono URL e token di Upstash', async () => {
    const scritto = []
    const spie = ['log', 'warn', 'error'].map((m) => vi.spyOn(console, m).mockImplementation((...a) => scritto.push(a.map(String).join(' '))))
    try {
      const store = scegliArchivio({ VERCEL_ENV: 'production', ...UPSTASH }, redisGuasto)
      await store.incr('k', 1000).catch(() => {})
    } finally { spie.forEach((s) => s.mockRestore()) }
    expect(scritto.join('\n')).not.toMatch(/upstash\.example|token-finto/)
  })
})

describe('quota restituita', () => {
  it('restituisci riporta indietro esattamente i contatori consumati', async () => {
    const { lim } = crea({ limiti: { totaleCodice: 1, totaleSito: 1 } })
    const quota = await lim.consuma('c1', 'esg-report')
    expect((await lim.consuma('c2', 'esg-report')).code).toBe('quota_ai_site')
    await quota.restituisci()
    // il codice ha di nuovo la sua chiamata, e il sito la sua
    expect((await lim.consuma('c1', 'esg-report')).ok).toBe(true)
  })

  it('una seconda restituzione della stessa quota non restituisce nulla', async () => {
    const { lim } = crea({ limiti: { totaleCodice: 1 } })
    const quota = await lim.consuma('c1', 'cer-document')
    await quota.restituisci()
    await quota.restituisci()
    expect((await lim.consuma('c1', 'cer-document')).ok).toBe(true)
    expect((await lim.consuma('c1', 'cer-document')).code).toBe('quota_code_exhausted')
  })

  it('dopo la mezzanotte UTC si restituisce la quota del giorno in cui è stata consumata', async () => {
    const { lim, avanza } = crea({ limiti: { totaleSito: 1 } })
    const quota = await lim.consuma('c1', 'esg-report')
    avanza(2 * ORA) // nuovo giorno
    expect((await lim.consuma('c2', 'esg-report')).ok).toBe(true) // 1 di 1 del nuovo giorno
    await quota.restituisci()
    // il nuovo giorno resta pieno: la restituzione è andata al giorno prima
    expect((await lim.consuma('c3', 'esg-report')).code).toBe('quota_ai_site')
  })

  it('concorrenza: 10 richieste insieme con lo stesso codice, solo 2 passano; le restituzioni liberano esattamente quei posti', async () => {
    const { lim } = crea({ limiti: { totaleCodice: 2, totaleSito: 100 } })
    const esiti = await Promise.all(Array.from({ length: 10 }, () => lim.consuma('c1', 'cer-document')))
    const passate = esiti.filter((e) => e.ok)
    expect(passate).toHaveLength(2)
    expect(esiti.filter((e) => e.code === 'quota_code_exhausted')).toHaveLength(8)
    // una restituita, e intanto altre 10 richieste: ne passa una sola
    const [, ...seconde] = await Promise.all([passate[0].restituisci(), ...Array.from({ length: 10 }, () => lim.consuma('c1', 'esg-report'))])
    expect(seconde.filter((e) => e.ok)).toHaveLength(1)
  })
})
