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
