import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { readdirSync, readFileSync } from 'node:fs'
import { inspect } from 'node:util'
import Anthropic from '@anthropic-ai/sdk'
import { createAiHandler, allowedOrigins, toolChoiceBolletta, nuovoClientAnthropic, modelloPer, MODELLO_DOCUMENTI, clientIp } from '../../api/ai.js'
import { buildBillPrompt, buildCerPrompt, buildEsgPrompt, BILL_TOOL } from '../../api/_lib/prompts.js'
import { createLimiti, createMemoryStore, limitiDaEnv, LimitiNonDisponibili } from '../../api/_lib/limiti.js'

const ORIGIN = 'https://lumia-energy.vercel.app'
// Codici finti, solo per i test: quelli veri stanno nella variabile d'ambiente su Vercel
const CODICE = 'codice-di-prova-1'
const ALTRO_CODICE = 'codice-di-prova-2'
const PROD_ENV = { VERCEL_ENV: 'production', AI_ATTIVA: 'true', AI_CODICI_ACCESSO: `${CODICE},${ALTRO_CODICE}` }

function mockRes() {
  const res = { status: null, headers: {}, body: null, headersSent: false }
  res.writeHead = (status, headers) => { res.status = status; res.headers = headers; res.headersSent = true }
  res.end = (body) => { res.body = body ? JSON.parse(body) : null }
  return res
}

function mockReq({ method = 'POST', origin = ORIGIN, contentType = 'application/json', body, codice = CODICE, ip = '203.0.113.7' } = {}) {
  // x-vercel-forwarded-for: l'header che Vercel imposta e il client non può falsificare
  const headers = { 'x-vercel-forwarded-for': ip }
  if (codice !== null) headers['x-codice-accesso'] = codice
  if (origin) headers.origin = origin
  if (contentType) headers['content-type'] = contentType
  return { method, headers, body }
}

function mockClient(message) {
  const stream = vi.fn(() => ({ finalMessage: async () => message }))
  return { client: { messages: { stream } }, stream }
}

// Limiti veri, su un archivio in memoria nuovo per ogni handler
// totaleCodice alto: i test dei singoli controlli chiamano il modello più volte con lo stesso
// codice; la quota a vita per codice ha i suoi test
const nuoviLimiti = (limiti = {}) => createLimiti({ store: createMemoryStore(), limiti: { ...limitiDaEnv({}), totaleCodice: 1000, ...limiti } })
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

function makeHandler({ message = textMessage('ok'), limiti = nuoviLimiti(), env = PROD_ENV, client } = {}) {
  const mocked = mockClient(message)
  const handler = createAiHandler({
    getClient: () => (client === undefined ? mocked.client : client),
    getLimiti: () => limiti,
    env,
  })
  return { handler, stream: mocked.stream, limiti }
}

describe('interruttore AI_ATTIVA', () => {
  const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }
  const silenzia = () => {
    const spie = ['log', 'warn', 'error'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    return () => spie.forEach((s) => s.mockRestore())
  }

  it('se AI_ATTIVA non vale esattamente "true": 503 ai_disabled prima di qualunque altro controllo', async () => {
    const valori = [undefined, '', 'false', 'TRUE', 'True', '1', 'yes', ' true', 'true ']
    for (const AI_ATTIVA of valori) {
      const env = { ...PROD_ENV, AI_ATTIVA }
      const { handler, stream, limiti } = makeHandler({ env })
      const consuma = vi.spyOn(limiti, 'consuma')
      // richiesta valida, e richieste che altrimenti darebbero 405, 403, 415, 400, 401
      const richieste = [
        {}, { method: 'GET' }, { origin: 'https://evil.example' }, { contentType: 'text/plain' },
        { body: { task: 'altro' } }, { codice: null }, { codice: 'codice-di-prova-9' },
      ]
      for (const r of richieste) {
        const res = mockRes()
        const ripristina = silenzia()
        try { await handler(mockReq({ body: CER, ...r }), res) } finally { ripristina() }
        expect([res.status, res.body.error.code], `AI_ATTIVA=${JSON.stringify(AI_ATTIVA)}`).toEqual([503, 'ai_disabled'])
      }
      expect(stream).not.toHaveBeenCalled()
      expect(consuma).not.toHaveBeenCalled()
    }
  })

  it('nessun limite viene letto o contato: un codice sbagliato con l\'AI spenta non avvicina il blocco dell\'IP', async () => {
    const { handler, limiti } = makeHandler({ env: { ...PROD_ENV, AI_ATTIVA: 'false' } })
    const sbagliato = vi.spyOn(limiti, 'codiceSbagliato')
    const bloccato = vi.spyOn(limiti, 'bloccato')
    const ripristina = silenzia()
    try { await handler(mockReq({ body: CER, codice: 'codice-di-prova-9' }), mockRes()) } finally { ripristina() }
    expect(sbagliato).not.toHaveBeenCalled()
    expect(bloccato).not.toHaveBeenCalled()
  })

  it('con AI_ATTIVA "true" la richiesta arriva al modello', async () => {
    const { handler, stream } = makeHandler()
    const res = mockRes()
    const ripristina = silenzia()
    try { await handler(mockReq({ body: CER }), res) } finally { ripristina() }
    expect(res.status).toBe(200)
    expect(stream).toHaveBeenCalledTimes(1)
  })
})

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
    expect(params.model).toBe('claude-haiku-5-5')
    expect(params.max_tokens).toBeLessThanOrEqual(4000)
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
    const { handler } = makeHandler({ client })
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
      expect(Object.keys(riga).sort()).toEqual(['codice', 'durataMs', 'esito', 'evento', 'modello', 'stato', 'stopReason', 'task', 'tokenInput', 'tokenOutput'])
    }
  })

  it('anche le richieste che non arrivano al modello hanno la loro riga, con l\'esito', async () => {
    const [r1] = await conLog(() => makeHandler({ limiti: nuoviLimiti({ bolletteCodice: 0 }) }).handler(mockReq({ body: BILL }), mockRes()))
    expect(r1).toMatchObject({ task: 'bill-extract', esito: 'quota_bills_code', stato: 429, tokenInput: null, tokenOutput: null })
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

describe('modello per task', () => {
  const BILL = { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: 'U0VHUkVUTw==' } }
  const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }
  const ESG = { task: 'esg-report', payload: { org: validOrg, answers: { G12: false } } }

  async function parametri(body, env = PROD_ENV) {
    const { handler, stream } = makeHandler({ env, message: body === BILL ? toolMessage({ f1: 100, f2: 50, f3: 25 }) : textMessage('ok') })
    const spia = vi.spyOn(console, 'log').mockImplementation(() => {})
    try { await handler(mockReq({ body }), mockRes()) } finally { spia.mockRestore() }
    return stream.mock.calls[0][0]
  }

  it('predefiniti: la bolletta resta su claude-sonnet-4-6, documenti CER e report ESG su Haiku', async () => {
    expect((await parametri(BILL)).model).toBe('claude-sonnet-4-6')
    expect((await parametri(CER)).model).toBe('claude-haiku-5-5')
    expect((await parametri(ESG)).model).toBe('claude-haiku-5-5')
  })

  it('il modello dei documenti è l\'Haiku più recente tra quelli che l\'SDK conosce', () => {
    const tipi = readFileSync(new URL('../../node_modules/@anthropic-ai/sdk/resources/messages/messages.d.ts', import.meta.url), 'utf8')
    const haiku = [...new Set(tipi.match(/'claude-haiku-\d+-\d+'/g))].map((m) => m.slice(1, -1))
    const versione = (id) => id.match(/(\d+)-(\d+)$/).slice(1).map(Number)
    haiku.sort((a, b) => versione(a)[0] - versione(b)[0] || versione(a)[1] - versione(b)[1])
    expect(MODELLO_DOCUMENTI).toBe(haiku.at(-1))
  })

  it('ANTHROPIC_MODEL_BOLLETTA e ANTHROPIC_MODEL_DOCUMENTI scelgono il modello di ogni task', async () => {
    const env = { ...PROD_ENV, ANTHROPIC_MODEL_BOLLETTA: 'claude-haiku-5-5', ANTHROPIC_MODEL_DOCUMENTI: 'claude-sonnet-4-6' }
    expect((await parametri(BILL, env)).model).toBe('claude-haiku-5-5')
    expect((await parametri(CER, env)).model).toBe('claude-sonnet-4-6')
    expect((await parametri(ESG, env)).model).toBe('claude-sonnet-4-6')
  })

  it('ANTHROPIC_MODEL (la variabile di prima) vale ancora per la bolletta, non per i documenti', () => {
    const env = { ANTHROPIC_MODEL: 'claude-opus-4-8' }
    expect(modelloPer('bill-extract', env)).toBe('claude-opus-4-8')
    expect(modelloPer('cer-document', env)).toBe('claude-haiku-5-5')
    expect(modelloPer('bill-extract', { ...env, ANTHROPIC_MODEL_BOLLETTA: 'claude-sonnet-4-6' })).toBe('claude-sonnet-4-6')
  })

  it('documenti su Haiku 5.5: effort basso, perché il ragionamento conta nei 4.000 token; la bolletta senza', async () => {
    expect((await parametri(CER)).output_config).toEqual({ effort: 'low' })
    expect((await parametri(ESG)).output_config).toEqual({ effort: 'low' })
    expect((await parametri(BILL)).output_config).toBeUndefined()
    // un modello che non accetta effort (errore 400) non lo riceve
    expect((await parametri(CER, { ...PROD_ENV, ANTHROPIC_MODEL_DOCUMENTI: 'claude-haiku-4-5' })).output_config).toBeUndefined()
  })
})

describe('limite di lunghezza delle risposte: meno token, meno spesa', () => {
  const DOCUMENTI = ['statuto', 'regolamento', 'letteraDistributore', 'checklistGSE']
  const esg = () => buildEsgPrompt({ org: validOrg, answers: { G12: false } })
  // Stima prudente per l'italiano in Markdown: 2,5 token per parola
  const TOKEN_PER_PAROLA = 2.5
  const testoRichiesta = (prompt) => JSON.stringify(prompt.messages)

  it('report ESG e documenti CER: al massimo 4.000 token', () => {
    expect(esg().maxTokens).toBe(4000)
    for (const docType of ['statuto', 'regolamento', 'checklistGSE']) {
      expect(buildCerPrompt({ docType, cer: validCer, org: validOrg }).maxTokens, docType).toBe(4000)
    }
  })

  it('la lettera al distributore, breve, resta a 2.048; la bolletta resta a 2.048', () => {
    expect(buildCerPrompt({ docType: 'letteraDistributore', cer: validCer, org: validOrg }).maxTokens).toBe(2048)
    expect(buildBillPrompt({ mediaType: 'application/pdf', data: 'AAAA' }).maxTokens).toBe(2048)
  })

  it('ogni testo chiede una lunghezza massima che sta nel limite (con 10.000 token si chiedeva "almeno")', () => {
    const prompts = [...DOCUMENTI.map((docType) => [docType, buildCerPrompt({ docType, cer: validCer, org: validOrg })]), ['esg', esg()]]
    for (const [nome, prompt] of prompts) {
      const testo = testoRichiesta(prompt)
      expect(testo, nome).not.toMatch(/almeno \d/i)
      const intervallo = testo.match(/(?:tra )?(\d+)(?: e |-)(\d+) parole/)
      expect(intervallo, nome).not.toBeNull()
      expect(Number(intervallo[2]) * TOKEN_PER_PAROLA, nome).toBeLessThanOrEqual(prompt.maxTokens)
    }
  })

  it('il server invia al modello quei limiti, qualunque cosa chieda il client', async () => {
    const casi = [
      [{ task: 'esg-report', payload: { org: validOrg, answers: { G12: false }, maxTokens: 99_999 } }, 4000],
      ...DOCUMENTI.map((docType) => [{ task: 'cer-document', payload: { docType, cer: validCer, org: validOrg, maxTokens: 99_999 } }, docType === 'letteraDistributore' ? 2048 : 4000]),
    ]
    for (const [body, atteso] of casi) {
      const { handler, stream } = makeHandler()
      const ripristina = ['log'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
      try { await handler(mockReq({ body }), mockRes()) } finally { ripristina.forEach((s) => s.mockRestore()) }
      expect(stream.mock.calls[0][0].max_tokens).toBe(atteso)
    }
  })
})

describe('codice di accesso: l\'AI vera solo su richiesta', () => {
  const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }
  const BILL = { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: 'U0VHUkVUTw==' } }
  const silenzia = () => {
    const spie = ['log', 'warn', 'error'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    return () => spie.forEach((s) => s.mockRestore())
  }

  async function chiama(handler, opzioni) {
    const res = mockRes()
    const ripristina = silenzia()
    try { await handler(mockReq(opzioni), res) } finally { ripristina() }
    return res
  }

  it('senza AI_CODICI_ACCESSO l\'AI è spenta per tutti: 503 ai_disabled, nessuna chiamata al modello', async () => {
    const { handler, stream } = makeHandler({ env: { VERCEL_ENV: 'production', AI_ATTIVA: 'true' } })
    const res = await chiama(handler, { body: CER })
    expect([res.status, res.body.error.code]).toEqual([503, 'ai_disabled'])
    expect(stream).not.toHaveBeenCalled()
  })

  it('senza codice: 401 access_required, nessuna chiamata al modello, nessuna quota consumata, nessun tentativo contato', async () => {
    const { handler, stream, limiti } = makeHandler()
    const consuma = vi.spyOn(limiti, 'consuma')
    for (let i = 0; i < 6; i++) {
      const res = await chiama(handler, { body: CER, codice: null })
      expect([res.status, res.body.error.code]).toEqual([401, 'access_required'])
    }
    expect(stream).not.toHaveBeenCalled()
    expect(consuma).not.toHaveBeenCalled()
    expect((await chiama(handler, { body: CER })).status).toBe(200) // nessun blocco dopo 6 richieste senza codice
  })

  it('codice sbagliato: 401 access_invalid, nessuna chiamata al modello, il tentativo viene contato', async () => {
    const { handler, stream, limiti } = makeHandler()
    const consuma = vi.spyOn(limiti, 'consuma')
    const sbagliato = vi.spyOn(limiti, 'codiceSbagliato')
    const res = await chiama(handler, { body: CER, codice: 'codice-di-prova-9' })
    expect([res.status, res.body.error.code]).toEqual([401, 'access_invalid'])
    expect(sbagliato).toHaveBeenCalledWith('203.0.113.7')
    expect(stream).not.toHaveBeenCalled()
    expect(consuma).not.toHaveBeenCalled()
  })

  it('dopo 5 codici sbagliati lo stesso IP è bloccato per 1 ora (429), anche con il codice giusto', async () => {
    const { handler, stream } = makeHandler()
    for (let i = 0; i < 5; i++) expect((await chiama(handler, { body: CER, codice: `sbagliato-${i}` })).status).toBe(401)
    const res = await chiama(handler, { body: CER })
    expect([res.status, res.body.error.code]).toEqual([429, 'too_many_attempts'])
    expect(res.headers['Retry-After']).toBe('3600')
    expect(stream).not.toHaveBeenCalled()
    // un altro IP non è bloccato
    expect((await chiama(handler, { body: CER, ip: '198.51.100.4' })).status).toBe(200)
  })

  it('codice valido: la richiesta arriva al modello; entrambi i codici configurati funzionano', async () => {
    const { handler, stream } = makeHandler()
    expect((await chiama(handler, { body: CER })).status).toBe(200)
    expect((await chiama(handler, { body: CER, codice: ALTRO_CODICE })).status).toBe(200)
    expect(stream).toHaveBeenCalledTimes(2)
  })

  it('quote: ogni superamento ha il suo codice d\'errore e un Retry-After fino alla mezzanotte UTC', async () => {
    const message = toolMessage({ f1: 100, f2: 50, f3: 25 })
    const casi = [
      [{ bolletteCodice: 1 }, BILL, 'quota_bills_code'],
      [{ altreCodice: 1 }, CER, 'quota_ai_code'],
      [{ bolletteSito: 1 }, BILL, 'quota_bills_site'],
      [{ totaleSito: 1 }, CER, 'quota_ai_site'],
    ]
    for (const [limite, body, codice] of casi) {
      const { handler, stream } = makeHandler({ message, limiti: nuoviLimiti(limite) })
      expect((await chiama(handler, { body })).status).toBe(200)
      // quota del codice: stesso codice; quota del sito: un altro codice, che ha ancora la sua
      const res = await chiama(handler, { body, codice: codice.endsWith('_site') ? ALTRO_CODICE : CODICE })
      expect([res.status, res.body.error.code]).toEqual([429, codice])
      const secondi = Number(res.headers['Retry-After'])
      expect(secondi).toBeGreaterThan(0)
      expect(secondi).toBeLessThanOrEqual(24 * 60 * 60)
      expect(stream).toHaveBeenCalledTimes(1)
    }
  })

  it('quota a vita del codice esaurita: 429 quota_code_exhausted, senza Retry-After, il modello non viene chiamato', async () => {
    const { handler, stream } = makeHandler({ message: toolMessage({ f1: 100, f2: 50, f3: 25 }), limiti: nuoviLimiti({ totaleCodice: 2 }) })
    expect((await chiama(handler, { body: BILL })).status).toBe(200)
    expect((await chiama(handler, { body: CER })).status).toBe(200)
    const res = await chiama(handler, { body: { task: 'esg-report', payload: { org: validOrg, answers: { G12: false } } } })
    expect([res.status, res.body.error.code]).toEqual([429, 'quota_code_exhausted'])
    expect(res.headers['Retry-After']).toBeUndefined()
    expect(stream).toHaveBeenCalledTimes(2)
    // l'altro codice ha ancora le sue
    expect((await chiama(handler, { body: CER, codice: ALTRO_CODICE })).status).toBe(200)
  })

  it('contatori non disponibili (produzione senza Upstash, o Upstash che non risponde): 503 ai_disabled, il modello non viene chiamato', async () => {
    const nonDisponibili = () => { throw new LimitiNonDisponibili() }
    const guasti = { bloccato: nonDisponibili, codiceSbagliato: nonDisponibili, consuma: nonDisponibili }
    const casi = [
      createAiHandler({ getClient: () => mockClient(textMessage('ok')).client, getLimiti: nonDisponibili, env: PROD_ENV }),
      createAiHandler({ getClient: () => mockClient(textMessage('ok')).client, getLimiti: () => guasti, env: PROD_ENV }),
      createAiHandler({ getClient: () => mockClient(textMessage('ok')).client, getLimiti: () => ({ ...nuoviLimiti(), consuma: async () => nonDisponibili() }), env: PROD_ENV }),
    ]
    for (const handler of casi) {
      const res = await chiama(handler, { body: CER })
      expect([res.status, res.body.error.code]).toEqual([503, 'ai_disabled'])
    }
    // un codice sbagliato con i contatori guasti: 503 anche qui, non un 500
    const res = await chiama(casi[1], { body: CER, codice: 'codice-di-prova-9' })
    expect([res.status, res.body.error.code]).toEqual([503, 'ai_disabled'])
  })

  it('una richiesta non valida o senza chiave API non consuma quote', async () => {
    const { handler, limiti } = makeHandler({ client: null })
    const consuma = vi.spyOn(limiti, 'consuma')
    expect((await chiama(handler, { body: { task: 'cer-document', payload: {} } })).status).toBe(400)
    expect((await chiama(handler, { body: CER })).status).toBe(503)
    expect(consuma).not.toHaveBeenCalled()
  })

  it('nei log c\'è solo un\'impronta del codice, mai il codice', async () => {
    const scritto = []
    const spie = ['log', 'warn', 'error'].map((m) => vi.spyOn(console, m).mockImplementation((...a) => scritto.push(a.map(String).join(' '))))
    try {
      const { handler } = makeHandler()
      await handler(mockReq({ body: CER }), mockRes())
      await handler(mockReq({ body: CER, codice: ALTRO_CODICE }), mockRes())
      await handler(mockReq({ body: CER, codice: 'codice-sbagliato-segreto' }), mockRes())
      await handler(mockReq({ body: CER, codice: null }), mockRes())
    } finally { spie.forEach((s) => s.mockRestore()) }
    const righe = scritto.map((r) => JSON.parse(r))
    expect(righe.map((r) => r.esito)).toEqual(['ok', 'ok', 'access_invalid', 'access_required'])
    expect(righe[0].codice).toMatch(/^[0-9a-f]{8}$/)
    expect(righe[1].codice).toMatch(/^[0-9a-f]{8}$/)
    expect(righe[0].codice).not.toBe(righe[1].codice)
    expect([righe[2].codice, righe[3].codice]).toEqual([null, null])
    const tutto = scritto.join('\n')
    for (const segreto of [CODICE, ALTRO_CODICE, 'codice-sbagliato-segreto', 'codice-di-prova']) expect(tutto).not.toContain(segreto)
  })
})

describe('privacy: la bolletta va ad Anthropic solo per essere letta, il server non la conserva', () => {
  // La bolletta dei test contiene un segno riconoscibile, per cercarlo in tutto ciò che il server scrive
  const SEGNO = 'BOLLETTA-RISERVATA'
  const BILL = { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: Buffer.from(SEGNO).toString('base64') } }
  const BASE64 = BILL.payload.data

  // Tutto ciò che finisce nella console (quindi nei log di Vercel), oggetti compresi
  async function scrittoNeiLog(fn) {
    const scritto = []
    const spie = ['log', 'info', 'warn', 'error', 'debug'].map((m) =>
      vi.spyOn(console, m).mockImplementation((...a) => scritto.push(a.map((x) => (typeof x === 'string' ? x : inspect(x, { depth: 6 }))).join(' '))))
    try { await fn() } finally { spie.forEach((s) => s.mockRestore()) }
    return scritto.join('\n')
  }
  const clienteCheFallisce = (errore) => ({ messages: { stream: () => ({ finalMessage: async () => { throw errore } }) } })

  it('errore dell\'API di Anthropic: nei log stato, tipo e id della richiesta, niente del contenuto', async () => {
    // Un messaggio d'errore dell'API può riportare parti della richiesta
    const errore = new Anthropic.BadRequestError(400,
      { type: 'error', error: { type: 'invalid_request_error', message: `documento non valido: ${BASE64}` } },
      undefined, new Headers({ 'request-id': 'req_prova_123' }))
    const log = await scrittoNeiLog(() => makeHandler({ client: clienteCheFallisce(errore) }).handler(mockReq({ body: BILL }), mockRes()))
    expect(log).not.toContain(BASE64)
    expect(log).toContain('invalid_request_error')
    expect(log).toContain('req_prova_123')
  })

  it('errore inatteso: nei log il tipo di errore e dove è nato, non il messaggio', async () => {
    const log = await scrittoNeiLog(() => makeHandler({ client: clienteCheFallisce(new TypeError(`dati: ${BASE64} ${SEGNO}`)) })
      .handler(mockReq({ body: BILL }), mockRes()))
    expect(log).not.toContain(BASE64)
    expect(log).not.toContain(SEGNO)
    expect(log).toContain('TypeError')
  })

  it('il client Anthropic non registra le richieste, anche se ANTHROPIC_LOG chiede il livello debug', () => {
    // A livello debug l'SDK scriverebbe nei log il corpo delle richieste, cioè la bolletta
    vi.stubEnv('ANTHROPIC_LOG', 'debug')
    try {
      expect(nuovoClientAnthropic('chiave-finta-dei-test').logLevel).toBe('warn')
    } finally { vi.unstubAllEnvs() }
  })

  it('il codice del server non scrive file: nessun file in api/ usa il filesystem', () => {
    const cartella = new URL('../../api/', import.meta.url)
    const file = readdirSync(cartella, { recursive: true }).filter((f) => String(f).endsWith('.js'))
    expect(file.length).toBeGreaterThan(3)
    for (const f of file) {
      const testo = readFileSync(new URL(String(f), cartella), 'utf8')
      expect(testo, f).not.toMatch(/from ['"](node:)?fs(\/promises)?['"]|require\(['"](node:)?fs/)
    }
  })
})


/** Come mockRes, con gli eventi di una risposta Node ('close'). */
function mockResConEventi() {
  const res = mockRes()
  const eventi = new EventEmitter()
  Object.assign(res, { on: eventi.on.bind(eventi), off: eventi.off.bind(eventi), emit: eventi.emit.bind(eventi) })
  return res
}

describe('durata massima: 60 secondi', () => {
  const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'))
  const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }

  it('vercel.json: maxDuration di /api/ai a 60 secondi', () => {
    expect(vercel.functions['api/ai.js'].maxDuration).toBe(60)
  })

  it('il client di Anthropic si arrende prima della funzione e non riprova', () => {
    const client = nuovoClientAnthropic('chiave-finta')
    expect(client.timeout).toBeLessThan(vercel.functions['api/ai.js'].maxDuration * 1000)
    // un nuovo tentativo dopo un timeout non finirebbe in tempo, e il primo può essere già pagato
    expect(client.maxRetries).toBe(0)
  })

  it('se il browser chiude la richiesta, anche la chiamata al modello si interrompe', async () => {
    let opzioni
    const client = {
      messages: {
        stream: (params, opts) => {
          opzioni = opts
          return { finalMessage: () => new Promise((_, reject) => opts.signal.addEventListener('abort', () => reject(new Anthropic.APIUserAbortError()))) }
        },
      },
    }
    const righe = []
    const spia = vi.spyOn(console, 'log').mockImplementation((r) => righe.push(JSON.parse(r)))
    try {
      const res = mockResConEventi()
      const fatto = makeHandler({ client }).handler(mockReq({ body: CER }), res)
      await vi.waitFor(() => expect(opzioni).toBeDefined())
      expect(opzioni.signal.aborted).toBe(false)
      res.emit('close')
      await fatto
      expect(opzioni.signal.aborted).toBe(true)
    } finally { spia.mockRestore() }
    expect(righe[0]).toMatchObject({ esito: 'client_closed', stato: 499 })
  })

  it('una risposta già inviata non viene interrotta dalla chiusura della connessione', async () => {
    let opzioni
    const { client } = mockClient(textMessage('ok'))
    const stream = client.messages.stream
    client.messages.stream = (params, opts) => { opzioni = opts; return stream(params, opts) }
    const res = mockResConEventi()
    const spia = vi.spyOn(console, 'log').mockImplementation(() => {})
    try { await makeHandler({ client }).handler(mockReq({ body: CER }), res) } finally { spia.mockRestore() }
    res.emit('close')
    expect(res.status).toBe(200)
    expect(opzioni.signal.aborted).toBe(false)
  })
})

describe('quota restituita solo se il modello non è stato chiamato davvero', () => {
  const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }
  const headers = new Headers()
  const errori = {
    rateLimit: () => new Anthropic.RateLimitError(429, { type: 'error', error: { type: 'rate_limit_error' } }, 'limite', headers),
    sovraccarico: () => new Anthropic.OverloadedError(529, { type: 'error', error: { type: 'overloaded_error' } }, 'sovraccarico', headers),
    connessione: () => new Anthropic.APIConnectionError({ message: 'connessione rifiutata' }),
    timeout: () => new Anthropic.APIConnectionTimeoutError(),
    interno: () => new Anthropic.InternalServerError(500, { type: 'error', error: { type: 'api_error' } }, 'interno', headers),
    chiusa: () => new Anthropic.APIUserAbortError(),
    inatteso: () => new TypeError('inatteso'),
  }
  const fallisce = (errore) => ({ messages: { stream: () => ({ finalMessage: async () => { throw errore() } }) } })
  const silenzia = () => {
    const spie = ['log', 'warn', 'error'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    return () => spie.forEach((sp) => sp.mockRestore())
  }
  async function chiama(handler) {
    const res = mockRes()
    const ripristina = silenzia()
    try { await handler(mockReq({ body: CER }), res) } finally { ripristina() }
    return res
  }

  // Con 1 sola chiamata a vita: dopo un errore, la seconda passa solo se la quota è stata restituita
  it.each([
    ['rate limit dell\'API (429)', 'rateLimit', 503, 'upstream_busy', true],
    ['API sovraccarica (529)', 'sovraccarico', 503, 'upstream_busy', true],
    ['connessione fallita prima della risposta', 'connessione', 502, 'upstream_error', true],
    ['tempo scaduto (la richiesta può essere arrivata)', 'timeout', 502, 'upstream_error', false],
    ['errore interno dell\'API (500)', 'interno', 502, 'upstream_error', false],
    ['connessione chiusa dal browser', 'chiusa', 499, 'client_closed', false],
    ['errore inatteso', 'inatteso', 502, 'upstream_error', false],
  ])('%s', async (_, errore, stato, codice, restituita) => {
    const limiti = nuoviLimiti({ totaleCodice: 1 })
    const primo = await chiama(makeHandler({ client: fallisce(errori[errore]), limiti }).handler)
    expect([primo.status, primo.body.error.code]).toEqual([stato, codice])
    const secondo = await chiama(makeHandler({ limiti }).handler)
    expect(secondo.status).toBe(restituita ? 200 : 429)
  })

  it('risposta arrivata ma inutilizzabile (rifiuto, testo troncato, bolletta illeggibile): nessuna restituzione', async () => {
    const BILL = { task: 'bill-extract', payload: { mediaType: 'application/pdf', data: 'U0VHUkVUTw==' } }
    for (const [message, body] of [
      [{ content: [], stop_reason: 'refusal' }, CER],
      [toolMessage({ f1: 1 }, 'max_tokens'), BILL],
      [toolMessage({ f1: 'illeggibile' }), BILL],
    ]) {
      const limiti = nuoviLimiti({ totaleCodice: 1 })
      const res = mockRes()
      const ripristina = silenzia()
      try { await makeHandler({ message, limiti }).handler(mockReq({ body }), res) } finally { ripristina() }
      expect(res.status).toBeGreaterThanOrEqual(400)
      expect((await chiama(makeHandler({ limiti }).handler)).body.error.code).toBe('quota_code_exhausted')
    }
  })

  it('concorrenza: con 2 chiamate a vita e richieste contemporanee, al modello non arrivano mai più di 2 chiamate pagate', async () => {
    const limiti = nuoviLimiti({ totaleCodice: 2 })
    // Le prime 3 chiamate al modello trovano il rate limit, le altre riescono
    let chiamate = 0
    const client = {
      messages: {
        stream: () => {
          const n = ++chiamate
          return { finalMessage: async () => { await new Promise((r) => setTimeout(r, 1)); if (n <= 3) throw errori.rateLimit(); return textMessage('ok') } }
        },
      },
    }
    const { handler } = makeHandler({ client, limiti })
    const esiti = []
    for (let giro = 0; giro < 4; giro++) {
      const risposte = await Promise.all(Array.from({ length: 6 }, () => chiama(handler)))
      esiti.push(...risposte.map((r) => r.status))
    }
    // riuscite: esattamente 2, il massimo del codice; tutte le altre rifiutate o restituite
    expect(esiti.filter((s) => s === 200)).toHaveLength(2)
    expect(esiti.filter((s) => s === 503)).toHaveLength(3)
    expect(esiti.filter((s) => s === 429)).toHaveLength(esiti.length - 5)
    // e la quota non è andata sotto zero: un'altra chiamata resta rifiutata
    expect((await chiama(handler)).status).toBe(429)
  })
})

describe('corpo della richiesta: JSON stretto', () => {
  const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }
  async function chiama(req) {
    const { handler, stream } = makeHandler()
    const res = mockRes()
    const spie = ['log', 'error'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
    try { await handler(req, res) } finally { spie.forEach((sp) => sp.mockRestore()) }
    return { res, stream }
  }

  it('un corpo in testo con JSON valido viene letto', async () => {
    const { res, stream } = await chiama(mockReq({ body: JSON.stringify(CER) }))
    expect(res.status).toBe(200)
    expect(stream).toHaveBeenCalledTimes(1)
  })

  it('JSON con testo intorno: 400, non si va a cercare un oggetto dentro il testo', async () => {
    for (const body of [`ecco: ${JSON.stringify(CER)}`, `${JSON.stringify(CER)} fine`, `x${JSON.stringify(CER)}{}`]) {
      const { res, stream } = await chiama(mockReq({ body }))
      expect([res.status, res.body.error.code]).toEqual([400, 'invalid_request'])
      expect(res.body.error.message).toMatch(/JSON/)
      expect(stream).not.toHaveBeenCalled()
    }
  })

  it('JSON non valido, vuoto o che non è un oggetto: 400', async () => {
    for (const body of ['{task:', '', 'null', '[]', '42', '"cer-document"', Buffer.from('{rotto')]) {
      const { res } = await chiama(mockReq({ body }))
      expect([res.status, res.body.error.code], String(body)).toEqual([400, 'invalid_request'])
      expect(res.body.error.message, String(body)).toMatch(/JSON/)
    }
  })

  it('Vercel: se il JSON non è valido, leggere req.body lancia un errore; la risposta è 400, non 500', async () => {
    const req = mockReq({ body: undefined })
    Object.defineProperty(req, 'body', { get() { throw new SyntaxError('Invalid JSON') } })
    const { res } = await chiama(req)
    expect([res.status, res.body.error.code]).toEqual([400, 'invalid_request'])
    expect(res.body.error.message).toMatch(/JSON/)
  })
})

describe('IP del client', () => {
  const PROD = { VERCEL_ENV: 'production' }
  const req = (headers, remoteAddress = '10.0.0.1') => ({ headers, socket: { remoteAddress } })

  it('in produzione solo x-vercel-forwarded-for: x-real-ip e x-forwarded-for, che il client può scrivere, non contano', () => {
    expect(clientIp(req({ 'x-vercel-forwarded-for': '203.0.113.7', 'x-real-ip': '198.51.100.1', 'x-forwarded-for': '198.51.100.2' }), PROD)).toBe('203.0.113.7')
    expect(clientIp(req({ 'x-vercel-forwarded-for': '203.0.113.7, 10.1.1.1' }), PROD)).toBe('203.0.113.7')
    // senza l'header di Vercel: un solo gruppo "sconosciuto", mai l'IP scelto dal client
    expect(clientIp(req({ 'x-real-ip': '198.51.100.1', 'x-forwarded-for': '198.51.100.2' }), PROD)).toBe('sconosciuto')
  })

  it('fuori produzione (sviluppo locale) valgono anche gli altri header e l\'indirizzo della connessione', () => {
    expect(clientIp(req({ 'x-real-ip': '198.51.100.1' }), {})).toBe('198.51.100.1')
    expect(clientIp(req({ 'x-forwarded-for': '198.51.100.2, 10.0.0.9' }), {})).toBe('198.51.100.2')
    expect(clientIp(req({}), {})).toBe('10.0.0.1')
  })

  it('in produzione, cambiare x-forwarded-for a ogni tentativo non evita il blocco dopo 5 codici sbagliati', async () => {
    const CER = { task: 'cer-document', payload: { docType: 'statuto', cer: validCer, org: validOrg } }
    const { handler, stream } = makeHandler()
    const spia = vi.spyOn(console, 'log').mockImplementation(() => {})
    const stati = []
    try {
      for (let i = 0; i < 6; i++) {
        const r = mockReq({ body: CER, codice: `sbagliato-${i}` })
        r.headers['x-forwarded-for'] = `198.51.100.${i}`
        r.headers['x-real-ip'] = `198.51.100.${i}`
        const res = mockRes()
        await handler(r, res)
        stati.push(res.status)
      }
    } finally { spia.mockRestore() }
    expect(stati).toEqual([401, 401, 401, 401, 401, 429])
    expect(stream).not.toHaveBeenCalled()
  })
})
