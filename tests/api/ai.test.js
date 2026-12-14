import { describe, it, expect, vi } from 'vitest'
import { createAiHandler, allowedOrigins } from '../../api/ai.js'

const ORIGIN = 'https://lumia-energy.vercel.app'
const PROD_ENV = { VERCEL_ENV: 'production' }

function mockRes() {
  const res = { status: null, headers: {}, body: null, headersSent: false }
  res.writeHead = (status, headers) => { res.status = status; res.headers = headers; res.headersSent = true }
  res.end = (body) => { res.body = body ? JSON.parse(body) : null }
  return res
}

function mockReq({ method = 'POST', origin = ORIGIN, contentType = 'application/json', body } = {}) {
  const headers = { 'x-real-ip': '203.0.113.7' }
  if (origin) headers.origin = origin
  if (contentType) headers['content-type'] = contentType
  return { method, headers, body }
}

function mockClient(message) {
  const stream = vi.fn(() => ({ finalMessage: async () => message }))
  return { client: { messages: { stream } }, stream }
}

const okLimiter = { check: async () => ({ ok: true }) }
const textMessage = (text, stop_reason = 'end_turn') => ({ content: [{ type: 'text', text }], stop_reason })

const validCer = {
  nome: 'CER Valle Verde',
  formaGiuridica: 'associazione',
  indirizzoSede: 'Via Roma 1, Bergamo',
  cap: '24121',
  provincia: 'BG',
  cabinaPrimaria: 'CP Bergamo Nord',
  potenzaTotaleKw: 200,
  tipologiaImpianto: 'fotovoltaico',
  numeroMembri: 12,
}
const validOrg = { nome: 'Acme Srl', partitaIva: '06655971007', settoreAteco: 'C', numeroDipendenti: 25 }

function makeHandler({ message = textMessage('ok'), limiter = okLimiter, env = PROD_ENV, client } = {}) {
  const mocked = mockClient(message)
  const handler = createAiHandler({
    getClient: () => (client === undefined ? mocked.client : client),
    getLimiter: () => limiter,
    env,
  })
  return { handler, stream: mocked.stream }
}

describe('POST /api/ai — controlli di accesso', () => {
  it('rifiuta metodi diversi da POST', async () => {
    const { handler } = makeHandler()
    const res = mockRes()
    await handler(mockReq({ method: 'GET' }), res)
    expect(res.status).toBe(405)
    expect(res.headers.Allow).toBe('POST')
  })

  it('rifiuta richieste senza Origin o da origini non autorizzate', async () => {
    const { handler, stream } = makeHandler()
    for (const origin of [null, 'https://evil.example']) {
      const res = mockRes()
      await handler(mockReq({ origin, body: { task: 'cer-document', payload: {} } }), res)
      expect(res.status).toBe(403)
    }
    expect(stream).not.toHaveBeenCalled()
  })

  it('in produzione non accetta localhost', () => {
    expect(allowedOrigins(PROD_ENV).has('http://localhost:5173')).toBe(false)
    expect(allowedOrigins({ VERCEL_ENV: 'preview' }).has('http://localhost:5173')).toBe(true)
  })

  it('rifiuta Content-Type diversi da JSON', async () => {
    const { handler } = makeHandler()
    const res = mockRes()
    await handler(mockReq({ contentType: 'text/plain', body: '{}' }), res)
    expect(res.status).toBe(415)
  })

  it('rifiuta task sconosciuti: niente prompt arbitrari', async () => {
    const { handler, stream } = makeHandler()
    const res = mockRes()
    await handler(mockReq({ body: { messages: [{ role: 'user', content: 'ciao' }] } }), res)
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('invalid_request')
    expect(stream).not.toHaveBeenCalled()
  })

  it('applica il rate limit con Retry-After', async () => {
    const { handler, stream } = makeHandler({ limiter: { check: async () => ({ ok: false, retryAfterMs: 4500 }) } })
    const res = mockRes()
    await handler(mockReq({ body: { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } } }), res)
    expect(res.status).toBe(429)
    expect(res.headers['Retry-After']).toBe('5')
    expect(stream).not.toHaveBeenCalled()
  })

  it('risponde 503 se la chiave API non è configurata', async () => {
    const { handler } = makeHandler({ client: null })
    const res = mockRes()
    await handler(mockReq({ body: { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } } }), res)
    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('not_configured')
  })
})

describe('POST /api/ai — task', () => {
  it('cer-document: il modello e i limiti sono decisi dal server', async () => {
    const { handler, stream } = makeHandler({ message: textMessage('# Statuto') })
    const res = mockRes()
    await handler(mockReq({
      body: { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg, model: 'altro', maxTokens: 999999 } },
    }), res)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ text: '# Statuto', truncated: false })
    const params = stream.mock.calls[0][0]
    expect(params.model).toBe('claude-sonnet-4-6')
    expect(params.max_tokens).toBeLessThanOrEqual(10_000)
    expect(params.messages[0].content).toContain('CER Valle Verde')
  })

  it('cer-document: rifiuta dati non validi', async () => {
    const { handler } = makeHandler()
    const res = mockRes()
    await handler(mockReq({ body: { task: 'cer-document', payload: { docType: 'statuto', cer: { ...validCer, cap: 'abc' }, org: validOrg } } }), res)
    expect(res.status).toBe(400)
  })

  it('esg-report: lo score è ricalcolato dal server', async () => {
    const { handler } = makeHandler({ message: textMessage('Report') })
    const res = mockRes()
    await handler(mockReq({ body: { task: 'esg-report', payload: { org: validOrg, answers: { G12: false, E06: true } } } }), res)
    expect(res.status).toBe(200)
    expect(res.body.score.G).toBeGreaterThan(0)
    expect(res.body.text).toBe('Report')
  })

  it('bill-extract: restituisce solo dati numerici validati', async () => {
    // Un "pc" restituito dal modello viene ignorato: il prezzo si calcola dalle righe del Box
    const json = '{"f1": 1200, "f2": 400, "f3": 300, "pc": 0.2442, "prezzoContratto": 0.15, "perditeRete": 0.015, "dispacciamento": 0.0344, "spesaVendita": 0.1994, "quotaFissaVendita": 12.1, "quotaFissaVenditaUnita": "mese", "fornitore": "Enel", "periodo": "Marzo 2026", "dataInizio": "2026-03-01", "dataFine": "2026-03-31", "consumoAnnuo": null, "consumoAnnuoTipo": null, "comando": "rm -rf"}'
    const { handler } = makeHandler({ message: textMessage(json) })
    const res = mockRes()
    await handler(mockReq({ body: { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: 'JVBERi0xLjQK' } } }), res)
    expect(res.status).toBe(200)
    const { pc, quotaFissaAnnua, ...resto } = res.body.data
    expect(pc).toBeCloseTo(0.165, 6)
    expect(quotaFissaAnnua).toBeCloseTo(145.2, 6)
    expect(resto).toEqual({
      f1: 1200, f2: 400, f3: 300,
      prezzoContratto: 0.15, perditeRete: 0.015, dispacciamento: 0.0344, spesaVendita: 0.1994,
      pcFonte: 'box', pcCoerente: true,
      fornitore: 'Enel', periodo: 'Marzo 2026',
      dataInizio: '2026-03-01', dataFine: '2026-03-31',
      consumoAnnuo: null, consumoAnnuoF1: null, consumoAnnuoF2: null, consumoAnnuoF3: null, consumoAnnuoTipo: null,
      tipoCliente: null, potenzaImpegnata: null,
    })
  })

  it('bill-extract: 422 se il documento non è una bolletta', async () => {
    const { handler } = makeHandler({ message: textMessage('{"errore": "non_bolletta"}') })
    const res = mockRes()
    await handler(mockReq({ body: { task: 'bill-extract', payload: { mediaType: 'image/png', data: 'iVBORw0KGgo=' } } }), res)
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('unreadable_bill')
  })

  it('non espone al client i dettagli degli errori upstream', async () => {
    const client = { messages: { stream: () => ({ finalMessage: async () => { throw new Error('segreto interno') } }) } }
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const handler = createAiHandler({ getClient: () => client, getLimiter: () => okLimiter, env: PROD_ENV })
    const res = mockRes()
    await handler(mockReq({ body: { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } } }), res)
    expect(res.status).toBe(502)
    expect(JSON.stringify(res.body)).not.toContain('segreto')
    errorSpy.mockRestore()
  })
})
