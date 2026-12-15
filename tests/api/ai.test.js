import { describe, it, expect, vi } from 'vitest'
import { createAiHandler, allowedOrigins, toolChoiceBolletta } from '../../api/ai.js'
import { buildBillPrompt, buildCerPrompt, BILL_TOOL } from '../../api/_lib/prompts.js'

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
// Risposta dell'estrazione bolletta: i dati arrivano come input dello strumento, già in JSON
const toolMessage = (input, stop_reason = 'tool_use') => ({
  content: [{ type: 'tool_use', id: 'toolu_1', name: 'registra_bolletta', input }],
  stop_reason,
})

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
    const input = JSON.parse('{"f1": 1200, "f2": 400, "f3": 300, "pc": 0.2442, "prezzoContratto": 0.15, "perditeRete": 0.015, "dispacciamento": 0.0344, "spesaVendita": 0.1994, "quotaFissaVendita": 12.1, "quotaFissaVenditaUnita": "mese", "fornitore": "Enel", "periodo": "Marzo 2026", "dataInizio": "2026-03-01", "dataFine": "2026-03-31", "consumoAnnuo": null, "consumoAnnuoTipo": null, "comando": "rm -rf"}')
    const { handler } = makeHandler({ message: toolMessage(input) })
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
    const { handler } = makeHandler({ message: toolMessage({ f1: null, f2: null, f3: null, fornitore: null }) })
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

describe('bill-extract: formato della risposta garantito dallo strumento', () => {
  const BILL = { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: 'JVBERi0xLjQK' } }
  const bollettaOk = { f1: 1200, f2: 400, f3: 300, fornitore: 'Enel', periodo: 'Marzo 2026' }

  it('chiede al modello di rispondere solo tramite lo strumento registra_bolletta', async () => {
    const { handler, stream } = makeHandler({ message: toolMessage(bollettaOk) })
    await handler(mockReq({ body: BILL }), mockRes())
    const richiesta = stream.mock.calls[0][0]
    expect(richiesta.tools).toEqual([BILL_TOOL])
    expect(richiesta.tool_choice).toEqual({ type: 'tool', name: 'registra_bolletta', disable_parallel_tool_use: true })
  })

  it('legge i dati dallo strumento, non dal testo', async () => {
    const message = {
      content: [{ type: 'text', text: '{"f1": 1, "f2": 1, "f3": 1}' }, ...toolMessage(bollettaOk).content],
      stop_reason: 'tool_use',
    }
    const { handler } = makeHandler({ message })
    const res = mockRes()
    await handler(mockReq({ body: BILL }), res)
    expect(res.status).toBe(200)
    expect([res.body.data.f1, res.body.data.f2, res.body.data.f3]).toEqual([1200, 400, 300])
  })

  it('422 se il modello risponde a parole invece di usare lo strumento', async () => {
    const { handler } = makeHandler({ message: textMessage('{"f1": 1200, "f2": 400, "f3": 300}', 'end_turn') })
    const res = mockRes()
    await handler(mockReq({ body: BILL }), res)
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('unreadable_bill')
  })

  it('risposta troncata (max_tokens): errore chiaro, nessun dato parziale', async () => {
    // Un input troncato può sembrare un oggetto valido: qui mancano le righe di prezzo
    const { handler } = makeHandler({ message: toolMessage(bollettaOk, 'max_tokens') })
    const res = mockRes()
    await handler(mockReq({ body: BILL }), res)
    expect(res.status).toBe(502)
    expect(res.body.error.code).toBe('bill_truncated')
    expect(res.body.data).toBeUndefined()
  })

  it('lo schema dello strumento elenca tutti e soli i campi chiesti nel prompt', () => {
    const testo = buildBillPrompt({ mediaType: 'application/pdf', data: 'AAAA' }).messages[0].content[1].text
    const modello = testo.match(/\{"f1"[^\n]*\}/)[0]
    const campiPrompt = [...modello.matchAll(/"(\w+)":/g)].map((m) => m[1]).filter((k) => k !== 'kwh' && k !== 'euro')
    const schema = BILL_TOOL.input_schema
    expect(Object.keys(schema.properties).sort()).toEqual(campiPrompt.sort())
    expect(schema.required.slice().sort()).toEqual(Object.keys(schema.properties).sort())
    expect(schema.additionalProperties).toBe(false)
  })

  it('max_tokens basta per la risposta più lunga possibile, contando un token per carattere', () => {
    // Stima prudente: un token copre in media più di un carattere, qui se ne conta uno solo
    const numero = 123456.123456
    const peggiore = Object.fromEntries(Object.entries(BILL_TOOL.input_schema.properties).map(([k]) => [k, numero]))
    Object.assign(peggiore, {
      fornitore: 'x'.repeat(200), periodo: 'x'.repeat(200), dataInizio: '2026-03-01', dataFine: '2026-03-31',
      quotaFissaVenditaUnita: 'giorno', consumoAnnuoTipo: 'da_inizio_fornitura', tipoCliente: 'altri_usi',
      righeEnergiaPerditeIncluse: false,
      righeEnergia: Array.from({ length: 6 }, () => ({ kwh: numero, euro: numero })),
    })
    const { maxTokens } = buildBillPrompt({ mediaType: 'application/pdf', data: 'AAAA' })
    expect(JSON.stringify(peggiore).length).toBeLessThan(maxTokens)
  })

  it('con i modelli che rifiutano lo strumento forzato usa la scelta automatica', () => {
    expect(toolChoiceBolletta('claude-sonnet-4-6').type).toBe('tool')
    for (const modello of ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-fable-5-2', 'claude-fable-5-1', 'claude-mythos-5-2']) {
      expect(toolChoiceBolletta(modello)).toEqual({ type: 'auto', disable_parallel_tool_use: true })
    }
  })

  it('CER ed ESG restano senza strumenti', async () => {
    const { handler, stream } = makeHandler({ message: textMessage('Documento') })
    await handler(mockReq({ body: { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } } }), mockRes())
    await handler(mockReq({ body: { task: 'esg-report', payload: { org: validOrg, answers: { G12: false } } } }), mockRes())
    for (const [richiesta] of stream.mock.calls) {
      expect(richiesta.tools).toBeUndefined()
      expect(richiesta.tool_choice).toBeUndefined()
    }
  })
})

describe('log strutturati: una riga JSON per richiesta, senza dati dell\'utente', () => {
  // Righe JSON scritte dal server con console.log durante la richiesta
  async function conLog(fn) {
    const righe = []
    const spia = vi.spyOn(console, 'log').mockImplementation((riga) => righe.push(riga))
    const silenzio = [vi.spyOn(console, 'error').mockImplementation(() => {}), vi.spyOn(console, 'warn').mockImplementation(() => {})]
    try { await fn() } finally { spia.mockRestore(); silenzio.forEach((s) => s.mockRestore()) }
    return righe.map((r) => JSON.parse(r)).filter((r) => r.evento === 'ai')
  }
  const BILL = { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: 'U0VHUkVUTw==' } }
  const conUso = (message) => ({ ...message, usage: { input_tokens: 1834, output_tokens: 412 } })

  it('bolletta letta: task, esito, stato, durata, modello e token', async () => {
    const message = conUso(toolMessage({ f1: 1234, f2: 567, f3: 89, fornitore: 'Fornitore Riservato Srl', periodo: 'Marzo 2026' }))
    const { handler } = makeHandler({ message })
    const [riga, ...altre] = await conLog(() => handler(mockReq({ body: BILL }), mockRes()))
    expect(altre).toEqual([])
    expect(riga).toMatchObject({
      evento: 'ai', task: 'bill-extract', esito: 'ok', stato: 200,
      modello: 'claude-sonnet-4-6', tokenInput: 1834, tokenOutput: 412, stopReason: 'tool_use',
    })
    expect(riga.durataMs).toBeGreaterThanOrEqual(0)
  })

  it('nel log non c\'è niente della bolletta né dell\'azienda', async () => {
    const message = conUso(toolMessage({ f1: 1234, f2: 567, f3: 89, fornitore: 'Fornitore Riservato Srl', periodo: 'Marzo 2026' }))
    const bolletta = await conLog(() => makeHandler({ message }).handler(mockReq({ body: BILL }), mockRes()))
    const esg = await conLog(() => makeHandler({ message: conUso(textMessage('Report di Acme Srl')) })
      .handler(mockReq({ body: { task: 'esg-report', payload: { org: validOrg, answers: { G12: false } } } }), mockRes()))
    expect([bolletta.length, esg.length]).toEqual([1, 1])
    const scritto = JSON.stringify([...bolletta, ...esg])
    for (const dato of ['U0VHUkVUTw', 'Fornitore Riservato', '1234', 'Acme', validOrg.partitaIva, 'Report di', '203.0.113.7']) {
      expect(scritto).not.toContain(dato)
    }
    // solo questi campi, per costruzione
    for (const riga of [...bolletta, ...esg]) {
      expect(Object.keys(riga).sort()).toEqual(['durataMs', 'esito', 'evento', 'modello', 'stato', 'stopReason', 'task', 'tokenInput', 'tokenOutput'])
    }
  })

  it('anche le richieste che non arrivano al modello hanno la loro riga, con l\'esito', async () => {
    const limitato = { check: async () => ({ ok: false, retryAfterMs: 1000 }) }
    const [r1] = await conLog(() => makeHandler({ limiter: limitato }).handler(mockReq({ body: BILL }), mockRes()))
    expect(r1).toMatchObject({ task: 'bill-extract', esito: 'rate_limited', stato: 429, tokenInput: null, tokenOutput: null })
    const [r2] = await conLog(() => makeHandler().handler(mockReq({ body: { task: 'altro' } }), mockRes()))
    expect(r2).toMatchObject({ task: null, esito: 'invalid_request', stato: 400 })
  })

  it('errore del modello e risposta troncata: esito con il codice dell\'errore', async () => {
    const client = { messages: { stream: () => ({ finalMessage: async () => { throw new Error('dettaglio interno') } }) } }
    const [r1] = await conLog(() => makeHandler({ client }).handler(mockReq({ body: BILL }), mockRes()))
    expect(r1).toMatchObject({ task: 'bill-extract', esito: 'upstream_error', stato: 502 })
    const troncata = conUso(toolMessage({ f1: 1 }, 'max_tokens'))
    const [r2] = await conLog(() => makeHandler({ message: troncata }).handler(mockReq({ body: BILL }), mockRes()))
    expect(r2).toMatchObject({ esito: 'bill_truncated', stato: 502, stopReason: 'max_tokens', tokenOutput: 412 })
  })
})

describe('documenti CER: limite di lunghezza', () => {
  // Generando gli esempi della demo (15/12/2026) regolamento e checklist GSE si sono interrotti
  // a 5.000 token in 2 prove su 2, lo statuto a 6.000 in 1 su 2: il documento risultava
  // incompleto e bloccava l'attivazione della CER. Stesso limite del report ESG.
  it.each(['statuto', 'regolamento', 'checklistGSE'])('%s: 10.000 token', (docType) => {
    expect(buildCerPrompt({ docType, cer: validCer, org: validOrg }).maxTokens).toBe(10_000)
  })
  it('la lettera al distributore, breve, resta a 2.048', () => {
    expect(buildCerPrompt({ docType: 'letteraDistributore', cer: validCer, org: validOrg }).maxTokens).toBe(2048)
  })
})
