import { describe, it, expect } from 'vitest'
import { createMemoryLimiter } from '../../api/_lib/rate-limit.js'

describe('createMemoryLimiter', () => {
  it('blocca un IP oltre il limite e lo sblocca dopo la finestra', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 2, windowMs: 1000, dailyLimit: 100, now: () => t })
    expect((await limiter.check('a')).ok).toBe(true)
    expect((await limiter.check('a')).ok).toBe(true)
    const blocked = await limiter.check('a')
    expect(blocked.ok).toBe(false)
    expect(blocked.retryAfterMs).toBe(1000)
    expect((await limiter.check('b')).ok).toBe(true)
    t = 1001
    expect((await limiter.check('a')).ok).toBe(true)
  })

  it('applica il tetto giornaliero globale', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 100, windowMs: 1000, dailyLimit: 3, now: () => t })
    for (const ip of ['a', 'b', 'c']) expect((await limiter.check(ip)).ok).toBe(true)
    expect((await limiter.check('d')).ok).toBe(false)
    t = 24 * 60 * 60 * 1000
    expect((await limiter.check('d')).ok).toBe(true)
  })
})

describe('createMemoryLimiter — pulizia della memoria', () => {
  it('un IP bloccato resta bloccato anche quando molti altri IP usano il servizio', async () => {
    // Prima la mappa veniva svuotata oltre 10.000 IP: bastava far girare richieste da
    // tanti indirizzi per azzerare il contatore di chi aveva già esaurito il limite
    const t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 1, windowMs: 10_000, dailyLimit: 1_000_000, now: () => t })
    expect((await limiter.check('abusivo')).ok).toBe(true)
    expect((await limiter.check('abusivo')).ok).toBe(false)
    for (let i = 0; i < 10_001; i++) await limiter.check(`10.0.${i >> 8}.${i & 255}`)
    expect((await limiter.check('abusivo')).ok).toBe(false)
  })

  it('elimina gli IP le cui richieste sono tutte fuori dalla finestra', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 5, windowMs: 1000, dailyLimit: 1_000_000, now: () => t, maxIpTracciati: 3 })
    for (const ip of ['a', 'b', 'c']) await limiter.check(ip)
    t = 2000 // a, b, c sono scaduti
    await limiter.check('d')
    await limiter.check('e')
    expect(limiter.ipTracciati()).toBe(2)
  })

  it('non elimina gli IP ancora dentro la finestra', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 1, windowMs: 1000, dailyLimit: 1_000_000, now: () => t, maxIpTracciati: 2 })
    await limiter.check('a')
    t = 500
    await limiter.check('b')
    await limiter.check('c') // supera la soglia: si pulisce, ma nessuno è scaduto
    expect(limiter.ipTracciati()).toBe(3)
    expect((await limiter.check('a')).ok).toBe(false)
  })
})
