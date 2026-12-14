import { describe, it, expect, vi, beforeEach } from 'vitest'
import { caricaCatalogoOfferte, URL_CATALOGO, _azzeraCatalogo } from './useCatalogoOfferte.js'

const CATALOGO = { fonte: { dataImportazione: '2026-12-14' }, offerte: [{ id: 'ml:1' }] }
const risposta = (corpo, { ok = true, status = 200 } = {}) => ({
  ok, status, json: async () => (typeof corpo === 'string' ? JSON.parse(corpo) : corpo),
})

beforeEach(() => _azzeraCatalogo())

describe('caricamento del catalogo offerte', () => {
  it('legge il file statico /data/offerte.json', async () => {
    const fetchFn = vi.fn(async () => risposta(CATALOGO))
    expect(await caricaCatalogoOfferte(fetchFn)).toEqual(CATALOGO)
    expect(fetchFn).toHaveBeenCalledWith(URL_CATALOGO)
    expect(URL_CATALOGO).toBe('/data/offerte.json')
  })

  it('lo scarica una volta sola anche se lo chiedono più componenti', async () => {
    const fetchFn = vi.fn(async () => risposta(CATALOGO))
    await Promise.all([caricaCatalogoOfferte(fetchFn), caricaCatalogoOfferte(fetchFn)])
    await caricaCatalogoOfferte(fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('errore HTTP: rifiuta con lo stato, e la volta dopo riprova', async () => {
    const guasto = vi.fn(async () => risposta('', { ok: false, status: 404 }))
    await expect(caricaCatalogoOfferte(guasto)).rejects.toThrow('404')
    const funziona = vi.fn(async () => risposta(CATALOGO))
    expect(await caricaCatalogoOfferte(funziona)).toEqual(CATALOGO)
  })

  it('rifiuta una risposta che non è il catalogo (es. la pagina HTML del rewrite)', async () => {
    const html = vi.fn(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <') } }))
    await expect(caricaCatalogoOfferte(html)).rejects.toThrow()
    _azzeraCatalogo()
    const senzaOfferte = vi.fn(async () => risposta({ fonte: {} }))
    await expect(caricaCatalogoOfferte(senzaOfferte)).rejects.toThrow('catalogo')
  })
})
