import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AiError, extractBill, generateCerDocument, generateEsgReport } from './ai.js'
import { salvaCodiceAccesso } from './codice-accesso.js'
import { T } from '../i18n'

const org = { nome: 'Acme', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 5 }

function mockFetch(status, body) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))
}

// Codice finto: il server dei test non c'è, conta solo che il client lo invii
beforeEach(() => salvaCodiceAccesso('codice-di-prova'))
afterEach(() => { vi.unstubAllGlobals(); salvaCodiceAccesso('') })

describe('client AI: mappatura degli errori', () => {
  it('usa il codice restituito dal server', async () => {
    mockFetch(503, JSON.stringify({ error: { code: 'not_configured', message: 'x' } }))
    await expect(generateEsgReport(org, { E04: true })).rejects.toMatchObject({ code: 'not_configured', status: 503 })
  })

  it('riconosce un 429 senza corpo JSON (dalla piattaforma)', async () => {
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

describe('client AI: documenti interrotti per lunghezza', () => {
  const cer = { nome: 'CER', formaGiuridica: 'associazione', indirizzoSede: 'Via 1', cap: '20100', provincia: 'MI', cabinaPrimaria: 'CP', potenzaTotaleKw: 10, tipologiaImpianto: 'fotovoltaico', numeroMembri: 3 }

  it('un documento CER troncato arriva al chiamante marcato come incompleto', async () => {
    mockFetch(200, JSON.stringify({ text: '# Statuto\nArt. 1', truncated: true }))
    await expect(generateCerDocument('statuto', cer, org)).resolves.toEqual({ text: '# Statuto\nArt. 1', incompleto: true })
  })

  it('un documento CER completo non è marcato incompleto', async () => {
    mockFetch(200, JSON.stringify({ text: '# Statuto', truncated: false }))
    await expect(generateCerDocument('statuto', cer, org)).resolves.toEqual({ text: '# Statuto', incompleto: false })
  })

  it('un report ESG troncato arriva marcato incompleto, con lo score calcolato dal server', async () => {
    const score = { E: 50, S: 40, G: 30, total: 40, classe: 'D', scoringVersion: 2 }
    mockFetch(200, JSON.stringify({ text: '# Report', truncated: true, score }))
    await expect(generateEsgReport(org, { E04: true })).resolves.toEqual({ text: '# Report', incompleto: true, score })
  })

  it('se il server non indica il troncamento (campo assente) il documento vale come completo', async () => {
    mockFetch(200, JSON.stringify({ text: '# Statuto' }))
    await expect(generateCerDocument('statuto', cer, org)).resolves.toMatchObject({ incompleto: false })
  })
})

describe('client AI: lingua dei messaggi di errore', () => {
  it('usa la lingua passata dal chiamante, non quella letta dal DOM', async () => {
    vi.stubGlobal('document', { documentElement: { lang: 'it' } })
    mockFetch(429, JSON.stringify({ error: { code: 'rate_limited' } }))
    const errore = await generateEsgReport(org, { E01: 10 }, { lang: 'en' }).catch((e) => e)
    expect(errore.code).toBe('rate_limited')
    expect(errore.message).toBe(T.en.aiErrors.rate_limited)
  })

  it('senza lingua indicata: italiano', async () => {
    mockFetch(429, JSON.stringify({ error: { code: 'rate_limited' } }))
    const errore = await generateCerDocument('statuto', { nome: 'CER' }, org).catch((e) => e)
    expect(errore.message).toBe(T.it.aiErrors.rate_limited)
  })
})

describe('limiti del file della bolletta', () => {
  it('client e server usano le stesse costanti, da un solo modulo', async () => {
    const server = await import('../../api/_lib/validate.js')
    const client = await import('./ai.js')
    expect(client.MAX_BILL_BYTES).toBe(server.MAX_BILL_BYTES)
    expect(client.BILL_MEDIA_TYPES).toBe(server.BILL_MEDIA_TYPES) // stesso array, non una copia
  })
})

describe('client AI: codice di accesso', () => {
  it('invia il codice nell\'header X-Codice-Accesso', async () => {
    mockFetch(200, JSON.stringify({ text: 'ok', truncated: false, score: {} }))
    await generateEsgReport(org, { E04: true })
    const [, init] = fetch.mock.calls[0]
    expect(init.headers['X-Codice-Accesso']).toBe('codice-di-prova')
    expect(init.body).not.toContain('codice-di-prova') // solo nell'header, non nei dati
  })

  it('senza codice non chiama il server: errore access_required con l\'invito a inserirlo', async () => {
    salvaCodiceAccesso('')
    mockFetch(200, '{}')
    for (const chiamata of [
      () => generateEsgReport(org, { E04: true }),
      () => generateCerDocument('statuto', {}, org),
      () => extractBill(new File(['%PDF'], 'b.pdf', { type: 'application/pdf' })),
    ]) {
      await expect(chiamata()).rejects.toMatchObject({ code: 'access_required', status: 401 })
    }
    expect(fetch).not.toHaveBeenCalled()
    const err = await generateEsgReport(org, {}, { lang: 'en' }).catch((e) => e)
    expect(err.message).toBe(T.en.aiErrors.access_required)
  })

  it('ogni errore del server legato all\'accesso ha un messaggio suo, in italiano e in inglese', () => {
    const codici = ['ai_disabled', 'access_required', 'access_invalid', 'too_many_attempts', 'quota_code_exhausted', 'quota_bills_site', 'quota_ai_site']
    for (const lang of ['it', 'en']) {
      // le quote giornaliere per codice non esistono più: nemmeno i loro messaggi
      expect(T[lang].aiErrors.quota_bills_code).toBeUndefined()
      expect(T[lang].aiErrors.quota_ai_code).toBeUndefined()
      const messaggi = codici.map((c) => T[lang].aiErrors[c])
      expect(messaggi.every(Boolean)).toBe(true)
      expect(new Set(messaggi).size).toBe(codici.length)
    }
  })
})

describe('client AI: tempo massimo e annullamento', () => {
  it('ogni richiesta ha un tempo massimo di 60 secondi', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    try {
      mockFetch(200, JSON.stringify({ text: 'Report', truncated: false, score: {} }))
      await generateEsgReport(org, { E04: true })
      expect(timeout).toHaveBeenCalledWith(60_000)
      expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
    } finally { timeout.mockRestore() }
  })

  it('scaduto il tempo: errore timeout, con un messaggio suo in italiano e in inglese', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('scaduto', 'TimeoutError') }))
    await expect(generateEsgReport(org, { E04: true })).rejects.toMatchObject({ code: 'timeout', status: 0, message: T.it.aiErrors.timeout })
    await expect(generateEsgReport(org, { E04: true }, { lang: 'en' })).rejects.toMatchObject({ code: 'timeout', message: T.en.aiErrors.timeout })
    expect(T.it.aiErrors.timeout).not.toBe(T.it.aiErrors.network)
  })

  it('annullata dal chiamante (componente smontato): la richiesta si interrompe, errore aborted', async () => {
    const segnali = []
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      segnali.push(init.signal)
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)))
    }))
    for (const chiama of [
      (signal) => generateEsgReport(org, { E04: true }, { signal }),
      (signal) => generateCerDocument('statuto', {}, org, { signal }),
    ]) {
      const controllo = new AbortController()
      const richiesta = chiama(controllo.signal)
      controllo.abort()
      await expect(richiesta).rejects.toMatchObject({ code: 'aborted' })
    }
    expect(segnali).toHaveLength(2)
    expect(segnali.every((s) => s.aborted)).toBe(true)
  })
})
