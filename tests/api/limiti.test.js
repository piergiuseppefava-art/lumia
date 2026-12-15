import { describe, it, expect, vi } from 'vitest'
import { createLimiti, createMemoryStore, limitiDaEnv, storeUpstash } from '../../api/_lib/limiti.js'

const MIN = 60 * 1000
const ORA = 60 * MIN
const GIORNO = 24 * ORA
// 15/12/2026 alle 22:00 UTC: mancano 2 ore alla mezzanotte UTC
const SERA = Date.UTC(2026, 11, 15, 22, 0, 0)

function crea({ t0 = SERA, limiti = {} } = {}) {
  let t = t0
  const now = () => t
  const store = createMemoryStore({ now })
  const lim = createLimiti({ store, limiti: { ...limitiDaEnv({}), ...limiti }, now })
  return { lim, store, avanza: (ms) => { t += ms } }
}

describe('limitiDaEnv', () => {
  it('valori predefiniti: 5 bollette e 10 altre chiamate per codice, 5 bollette e 20 chiamate per il sito', () => {
    expect(limitiDaEnv({})).toMatchObject({ bolletteCodice: 5, altreCodice: 10, bolletteSito: 5, totaleSito: 20, tentativi: 5 })
  })

  it('si configurano con variabili d\'ambiente; valori non validi tornano al predefinito', () => {
    const l = limitiDaEnv({ AI_LIMITE_BOLLETTE_CODICE: '2', AI_LIMITE_ALTRE_CODICE: '0', AI_LIMITE_BOLLETTE_SITO: 'tanti', AI_LIMITE_TOTALE_SITO: '-3' })
    expect(l).toMatchObject({ bolletteCodice: 2, altreCodice: 0, bolletteSito: 5, totaleSito: 20 })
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
  it('per codice: 5 bollette, poi quota_bills_code con attesa fino alla mezzanotte UTC', async () => {
    const { lim } = crea({ limiti: { bolletteSito: 100, totaleSito: 100 } })
    for (let i = 0; i < 5; i++) expect(await lim.consuma('cod1', 'bill-extract')).toEqual({ ok: true })
    expect(await lim.consuma('cod1', 'bill-extract')).toEqual({ ok: false, code: 'quota_bills_code', retryAfterMs: 2 * ORA })
    // le altre chiamate del codice hanno una quota separata
    expect(await lim.consuma('cod1', 'cer-document')).toEqual({ ok: true })
    // un altro codice ha la sua quota
    expect(await lim.consuma('cod2', 'bill-extract')).toEqual({ ok: true })
  })

  it('per codice: 10 altre chiamate, poi quota_ai_code', async () => {
    const { lim } = crea({ limiti: { totaleSito: 100 } })
    for (let i = 0; i < 10; i++) expect((await lim.consuma('cod1', i % 2 ? 'esg-report' : 'cer-document')).ok).toBe(true)
    expect(await lim.consuma('cod1', 'cer-document')).toMatchObject({ ok: false, code: 'quota_ai_code' })
    expect((await lim.consuma('cod1', 'bill-extract')).ok).toBe(true)
  })

  it('per il sito: 5 bollette in totale tra tutti i codici, poi quota_bills_site', async () => {
    const { lim } = crea()
    for (const cod of ['c1', 'c1', 'c2', 'c2', 'c3']) expect((await lim.consuma(cod, 'bill-extract')).ok).toBe(true)
    expect(await lim.consuma('c4', 'bill-extract')).toMatchObject({ ok: false, code: 'quota_bills_site' })
  })

  it('per il sito: 20 chiamate in totale, bollette comprese, poi quota_ai_site', async () => {
    const { lim } = crea()
    for (let i = 0; i < 5; i++) await lim.consuma(`b${i}`, 'bill-extract')
    for (let i = 0; i < 15; i++) expect((await lim.consuma(`c${i}`, 'cer-document')).ok).toBe(true)
    expect(await lim.consuma('nuovo', 'esg-report')).toMatchObject({ ok: false, code: 'quota_ai_site' })
  })

  it('una richiesta rifiutata non consuma nulla: le quote restano libere per chi viene dopo', async () => {
    const { lim } = crea({ limiti: { bolletteCodice: 1, bolletteSito: 2, totaleSito: 3 } })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    // c1 ha esaurito la sua quota: i tentativi successivi non toccano quelle del sito
    for (let i = 0; i < 5; i++) expect((await lim.consuma('c1', 'bill-extract')).code).toBe('quota_bills_code')
    expect((await lim.consuma('c2', 'bill-extract')).ok).toBe(true)
    // bollette del sito esaurite (2): la chiamata di c3 non consuma la sua quota né il totale
    expect((await lim.consuma('c3', 'bill-extract')).code).toBe('quota_bills_site')
    expect((await lim.consuma('c3', 'cer-document')).ok).toBe(true) // totale: 3 di 3
    expect((await lim.consuma('c4', 'cer-document')).code).toBe('quota_ai_site')
  })

  it('le quote si azzerano alla mezzanotte UTC', async () => {
    const { lim, avanza } = crea({ limiti: { bolletteCodice: 1 } })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    avanza(2 * ORA - 1) // 23:59:59.999
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(false)
    avanza(1) // 00:00 UTC del 16/12
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
  })

  it('con limite 0 la funzione è spenta', async () => {
    const { lim } = crea({ limiti: { bolletteCodice: 0 } })
    expect((await lim.consuma('c1', 'bill-extract')).code).toBe('quota_bills_code')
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

  it('applica la stessa logica dei limiti', async () => {
    const { redis } = redisFinto()
    const lim = createLimiti({ store: storeUpstash(redis), limiti: { ...limitiDaEnv({}), bolletteCodice: 1 }, now: () => SERA })
    expect((await lim.consuma('c1', 'bill-extract')).ok).toBe(true)
    expect((await lim.consuma('c1', 'bill-extract')).code).toBe('quota_bills_code')
    expect(redis.decr).toHaveBeenCalled() // il contatore superato viene riportato indietro
  })
})
