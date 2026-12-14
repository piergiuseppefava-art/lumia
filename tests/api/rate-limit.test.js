import { describe, it, expect } from 'vitest'
import { createMemoryLimiter, limitatoreUpstash, PER_IP_DAILY_LIMIT, PER_IP_LIMIT } from '../../api/_lib/rate-limit.js'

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

  it('elimina gli IP con le richieste fuori dalla finestra e la quota di un giorno passato', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 5, windowMs: 1000, dailyLimit: 1_000_000, now: () => t, maxIpTracciati: 3 })
    for (const ip of ['a', 'b', 'c']) await limiter.check(ip)
    t = 24 * 60 * 60 * 1000 + 2000 // il giorno dopo: a, b, c sono scaduti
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

const GIORNO = 24 * 60 * 60 * 1000
const MINUTO = 60 * 1000

describe('quota giornaliera per IP (oltre ai 20 ogni 10 minuti)', () => {
  it('la quota è di 20 richieste al giorno per IP', () => {
    expect(PER_IP_DAILY_LIMIT).toBe(20)
  })

  it('20 richieste distanziate di 11 minuti passano, la 21ª è bloccata fino a fine giornata', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ now: () => t })
    for (let i = 0; i < 20; i++) {
      expect((await limiter.check('a')).ok).toBe(true)
      t += 11 * MINUTO
    }
    const bloccata = await limiter.check('a')
    expect(bloccata.ok).toBe(false)
    expect(bloccata.retryAfterMs).toBe(GIORNO - t)
    // Un altro IP non è toccato dalla quota di 'a'
    expect((await limiter.check('b')).ok).toBe(true)
    // Il giorno dopo 'a' torna disponibile
    t = GIORNO
    expect((await limiter.check('a')).ok).toBe(true)
  })

  it('Retry-After indica il limite che si libera per ultimo', async () => {
    // Fine giornata tra 500 ms, finestra dei 10 minuti che si libera tra 1000 ms
    let t = GIORNO - 500
    const limiter = createMemoryLimiter({ perIpLimit: 2, windowMs: 1000, perIpDailyLimit: 2, now: () => t })
    await limiter.check('a')
    await limiter.check('a')
    expect((await limiter.check('a')).retryAfterMs).toBe(1000)
  })

  it('la pulizia della memoria non azzera la quota giornaliera di un IP', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ perIpLimit: 100, windowMs: 1000, perIpDailyLimit: 2, maxIpTracciati: 3, now: () => t })
    await limiter.check('a')
    await limiter.check('a')
    t = 5000 // le richieste di 'a' sono fuori dalla finestra breve, ma è lo stesso giorno
    for (const ip of ['b', 'c', 'd', 'e']) await limiter.check(ip)
    expect((await limiter.check('a')).ok).toBe(false)
  })
})

describe('limitatore Upstash: quota giornaliera per IP e Retry-After', () => {
  const T0 = 1_000_000
  const finto = (success, reset) => ({ limit: async () => ({ success, reset }) })

  it('blocca quando la quota giornaliera dell\'IP è esaurita, con Retry-After a fine giornata', async () => {
    const lim = limitatoreUpstash({
      perIp: finto(true, T0 + 10 * MINUTO), perIpGiorno: finto(false, T0 + 5 * 60 * MINUTO), globale: finto(true, T0 + GIORNO), now: () => T0,
    })
    expect(await lim.check('a')).toEqual({ ok: false, retryAfterMs: 5 * 60 * MINUTO })
  })

  it('se sono esauriti sia i 10 minuti sia il giorno, vale la scadenza più lontana', async () => {
    const lim = limitatoreUpstash({
      perIp: finto(false, T0 + 10 * MINUTO), perIpGiorno: finto(false, T0 + 3 * 60 * MINUTO), globale: finto(true, T0 + GIORNO), now: () => T0,
    })
    expect((await lim.check('a')).retryAfterMs).toBe(3 * 60 * MINUTO)
  })

  it('con le quote dell\'IP disponibili applica il tetto globale', async () => {
    const lim = limitatoreUpstash({
      perIp: finto(true, T0), perIpGiorno: finto(true, T0), globale: finto(false, T0 + 2 * MINUTO), now: () => T0,
    })
    expect(await lim.check('a')).toEqual({ ok: false, retryAfterMs: 2 * MINUTO })
  })

  it('tutto disponibile: richiesta accettata', async () => {
    const lim = limitatoreUpstash({ perIp: finto(true, T0), perIpGiorno: finto(true, T0), globale: finto(true, T0), now: () => T0 })
    expect(await lim.check('a')).toEqual({ ok: true })
  })
})

describe('limite breve: 10 richieste ogni 10 minuti', () => {
  it('il limite breve è di 10 richieste', () => {
    expect(PER_IP_LIMIT).toBe(10)
  })

  it('una raffica viene fermata all\'11ª richiesta, prima della quota giornaliera', async () => {
    let t = 0
    const limiter = createMemoryLimiter({ now: () => t })
    for (let i = 0; i < 10; i++) expect((await limiter.check('a')).ok).toBe(true)
    const bloccata = await limiter.check('a')
    expect(bloccata.ok).toBe(false)
    expect(bloccata.retryAfterMs).toBe(10 * MINUTO)
    t = 10 * MINUTO
    expect((await limiter.check('a')).ok).toBe(true)
  })

  it('i 4 documenti della CER, rigenerati una volta ciascuno, stanno nel limite', async () => {
    const limiter = createMemoryLimiter({ now: () => 0 })
    for (let i = 0; i < 8; i++) expect((await limiter.check('a')).ok).toBe(true)
  })
})
