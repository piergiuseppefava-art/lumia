// @vitest-environment jsdom
/**
 * Lasciando la pagina mentre l'AI lavora, la richiesta a /api/ai si annulla: bolletta,
 * documenti CER e report ESG. Il server, vedendo chiusa la connessione, interrompe a sua
 * volta la chiamata al modello (tests/api/ai.test.js).
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, within, cleanup, waitFor } from '@testing-library/react'
import { avviaApp, chiudiApp, fileBolletta, AZIENDA } from './ambiente.testutil'
import { calcolaScoreESG } from '../domain/esg'
import { T } from '../i18n'

afterEach(chiudiApp)

const CER = {
  id: 'cer-prova', nome: 'CER Valle Verde', formaGiuridica: 'associazione', cabinaPrimaria: 'CP di prova',
  indirizzoSede: 'Via Roma 1', provincia: 'BG', cap: '24100', potenzaTotaleKw: 200, tipologiaImpianto: 'fotovoltaico',
  numeroMembri: 12, stato: 'in_costituzione', dataCreazione: '2026-12-01T10:00:00.000Z', dataCostituzione: null,
  documentiGenerati: { statuto: null, regolamento: null, letteraDistributore: null, checklistGSE: null },
}
const RISPOSTE_ESG = { E03: 40, E04: true, S01: AZIENDA.numeroDipendenti, S05: true, G01: true }
const AZIENDA_CON_DATI = {
  ...AZIENDA,
  cerAssociate: [CER],
  esg: { risposte: RISPOSTE_ESG, score: calcolaScoreESG(RISPOSTE_ESG), ultimoReport: null, storico: [] },
}

/** /api/ai non risponde mai: la richiesta resta in corso finché qualcuno non la annulla. */
function apiInSospeso(server) {
  const segnali = []
  vi.stubGlobal('fetch', vi.fn((url, init = {}) => {
    if (new URL(url, 'http://localhost').pathname !== '/api/ai') return server.fetchSimulato(url, init)
    segnali.push(init.signal)
    return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(init.signal.reason)))
  }))
  return segnali
}

async function siAnnullaLasciandoLaPagina(segnali) {
  await waitFor(() => expect(segnali).toHaveLength(1))
  expect(segnali[0]?.aborted).toBe(false)
  cleanup() // la pagina viene smontata
  expect(segnali[0].aborted).toBe(true)
}

describe('richieste all\'AI annullate quando il componente viene smontato', () => {
  it('lettura della bolletta', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA })
    const segnali = apiInSospeso(server)
    await utente.upload(await waitFor(() => document.querySelector('input[type="file"]')), fileBolletta())
    await siAnnullaLasciandoLaPagina(segnali)
  })

  it('documento CER', async () => {
    const t = T.it.cer
    const { utente, server } = await avviaApp({ percorso: '/cer', azienda: AZIENDA_CON_DATI })
    const segnali = apiInSospeso(server)
    await utente.click(await screen.findByRole('button', { name: new RegExp(CER.nome) }))
    await utente.click(within(screen.getByRole('group', { name: t.docs.statuto })).getByRole('button', { name: t.generate }))
    await siAnnullaLasciandoLaPagina(segnali)
  })

  it('report ESG', async () => {
    const t = T.it.esg
    const { utente, server } = await avviaApp({ percorso: '/esg', azienda: AZIENDA_CON_DATI })
    const segnali = apiInSospeso(server)
    await utente.click(await screen.findByRole('button', { name: `${t.viewReport} →` }))
    await utente.click(screen.getByRole('button', { name: `${t.generateReport} →` }))
    await siAnnullaLasciandoLaPagina(segnali)
  })
})
