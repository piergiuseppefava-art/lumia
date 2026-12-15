/**
 * Ambiente dei test dei flussi: l'app vera in jsdom, guidata come un utente (clic e
 * digitazione con user-event), che controlla quello che l'utente vede.
 *
 * L'AI è simulata solo nell'ultimo anello: le richieste a /api/ai passano dal vero handler
 * del server (createAiHandler: controllo dell'origine, validazione dell'input, prompt,
 * validazione dell'output del modello); al posto di Claude c'è un client che restituisce
 * le risposte preparate dal test. Il catalogo offerte è un piccolo catalogo di prova.
 *
 * Ogni avvio importa l'app da zero (vi.resetModules): store, archivio, navigazione e
 * catalogo sono moduli con stato, e ogni test deve partire come un browser appena aperto.
 */
import { vi } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAiHandler } from '../../api/ai.js'

export const ORIGINE_APP = 'https://lumia-energy.vercel.app'

/** Profilo aziendale già creato (per partire da una pagina dell'app). */
export const AZIENDA = { id: 'org-prova', nome: 'Officina Rossi S.r.l.', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 12 }

/**
 * Catalogo di prova, scelto perché i conti si facciano a mano:
 * - "Fissa Conveniente": 0,11 €/kWh + 60 €/anno (la migliore per i consumi dei test);
 * - "Fissa Cara": 0,30 €/kWh + 120 €/anno;
 * - "Indicizzata Base": PUN × 1,1 + 0,02 €/kWh + 180 €/anno.
 */
export const CATALOGO_PROVA = {
  fonte: { nome: 'Catalogo di prova', dataImportazione: '2026-12-14' },
  offerte: [
    { id: 'ml:conv', fornitore: 'Energia Prova S.p.A.', nome: 'Fissa Conveniente', tipo: 'fissa', formula: 'mercato_libero', prezzoEnergia: 0.11, quotaFissaAnnua: 60, validaFino: '2099-12-31' },
    { id: 'ml:cara', fornitore: 'Altra Energia S.r.l.', nome: 'Fissa Cara', tipo: 'fissa', formula: 'mercato_libero', prezzoEnergia: 0.30, quotaFissaAnnua: 120, validaFino: '2099-12-31' },
    { id: 'ml:ind', fornitore: 'Indice Luce S.r.l.', nome: 'Indicizzata Base', tipo: 'indicizzata', formula: 'mercato_libero', prezzoEnergia: 0.02, quotaFissaAnnua: 180, validaFino: '2099-12-31' },
  ],
}

/** API del browser che jsdom non ha: comportamento neutro (animazioni ridotte, nessuna osservazione). */
function apiDelBrowser() {
  window.matchMedia = (query) => ({
    matches: query.includes('prefers-reduced-motion'), media: query,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  })
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  window.scrollTo = () => {}
}

/**
 * Server simulato: `risposte[task]` è la coda delle risposte del modello per quel task
 * (oggetto → JSON, stringa → testo così com'è); `richieste` registra ciò che il client invia.
 */
function serverSimulato() {
  const risposte = { 'bill-extract': [], 'cer-document': [], 'esg-report': [] }
  const richieste = []
  let taskCorrente = null
  const handler = createAiHandler({
    getClient: () => ({
      messages: {
        stream: () => ({
          finalMessage: async () => {
            if (!risposte[taskCorrente]?.length) throw new Error(`Nessuna risposta del modello preparata per ${taskCorrente}`)
            const r = risposte[taskCorrente].shift()
            return { content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r) }], stop_reason: 'end_turn' }
          },
        }),
      },
    }),
    getLimiter: () => ({ check: async () => ({ ok: true }) }),
    env: { VERCEL_ENV: 'production' },
  })

  async function fetchSimulato(url, init = {}) {
    const percorso = new URL(url, 'http://localhost').pathname
    if (percorso === '/data/offerte.json') {
      return new Response(JSON.stringify(CATALOGO_PROVA), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    if (percorso === '/api/ai') {
      const corpo = JSON.parse(init.body)
      taskCorrente = corpo.task
      richieste.push(corpo)
      const res = {
        status: 0, intestazioni: {}, testo: '', headersSent: false,
        writeHead(status, intestazioni = {}) { this.status = status; Object.assign(this.intestazioni, intestazioni); this.headersSent = true },
        setHeader(k, v) { this.intestazioni[k] = v },
        end(testo) { this.testo = testo ?? '' },
      }
      const headers = { origin: ORIGINE_APP, 'content-type': init.headers?.['Content-Type'] ?? '', 'x-real-ip': '203.0.113.7' }
      await handler({ method: init.method ?? 'GET', headers, body: corpo }, res)
      return new Response(res.testo, { status: res.status, headers: res.intestazioni })
    }
    throw new Error(`Richiesta non prevista nel test: ${url}`)
  }

  return { risposte, richieste, fetchSimulato }
}

/**
 * Apre l'app come un browser nuovo all'indirizzo `percorso`, con i dati già salvati indicati.
 * Restituisce l'utente (user-event) e il server simulato.
 */
export async function avviaApp({ percorso = '/', azienda = null, inputs = null, storico = null } = {}) {
  apiDelBrowser()
  localStorage.clear()
  if (azienda) localStorage.setItem('eb_organization', JSON.stringify(azienda))
  if (inputs) localStorage.setItem('eb_inputs', JSON.stringify(inputs))
  if (storico) localStorage.setItem('eb_history', JSON.stringify(storico))
  window.history.replaceState(null, '', percorso)
  const server = serverSimulato()
  vi.stubGlobal('fetch', server.fetchSimulato)
  vi.resetModules()
  const { default: App } = await import('../App.jsx')
  const utente = userEvent.setup()
  render(<App />)
  return { utente, server }
}

/** Da chiamare dopo ogni test (afterEach). */
export function chiudiApp() {
  cleanup()
  vi.unstubAllGlobals()
}

/** Un file di bolletta (il contenuto non conta: lo "legge" il modello simulato). */
export const fileBolletta = (nome = 'bolletta.pdf') => new File(['%PDF-1.4 bolletta di prova'], nome, { type: 'application/pdf' })
