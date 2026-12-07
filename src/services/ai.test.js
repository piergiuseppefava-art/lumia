import { afterEach, describe, expect, it, vi } from 'vitest'
import { AiError, generateEsgReport } from './ai.js'

const org = { nome: 'Acme', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 5 }

function mockFetch(status, body) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))
}

afterEach(() => vi.unstubAllGlobals())

describe('client AI: mappatura degli errori', () => {
  it('usa il codice restituito dal server', async () => {
    mockFetch(503, JSON.stringify({ error: { code: 'not_configured', message: 'x' } }))
    await expect(generateEsgReport(org, { E04: true })).rejects.toMatchObject({ code: 'not_configured', status: 503 })
  })

  it('riconosce un 429 del firewall senza corpo JSON', async () => {
    mockFetch(429, 'Too Many Requests')
    const err = await generateEsgReport(org, { E04: true }).catch((e) => e)
    expect(err).toBeInstanceOf(AiError)
    expect(err.code).toBe('rate_limited')
    expect(err.message).toMatch(/limite/i)
  })

  it('riconosce un 413 della piattaforma', async () => {
    mockFetch(413, 'Request Entity Too Large')
    await expect(generateEsgReport(org, { E04: true })).rejects.toMatchObject({ code: 'file_too_large' })
  })

  it('segnala un errore di rete', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    await expect(generateEsgReport(org, { E04: true })).rejects.toMatchObject({ code: 'network', status: 0 })
  })
})
