/**
 * Ambiente comune dei test Playwright.
 *
 * - `test`: come quello di Playwright, ma ogni pagina ha /api/ai simulata nel browser.
 *   Nessuno di questi test usa l'AI: se una pagina la chiamasse, riceve "non configurato"
 *   e il test fallisce, così una chiamata inattesa (per esempio al caricamento) si vede.
 * - `conDati(pagina, dati)`: scrive in localStorage, prima che l'app parta, i dati di un
 *   utente che ha già usato Lumia (versione dei dati corrente) e la lingua scelta.
 *   `azienda: null` per un primo avvio, senza profilo.
 */
import { test as base, expect } from '@playwright/test'
import { VERSIONE_DATI, CHIAVI_DATI } from '../src/store/archivio.js'

export const test = base.extend({
  page: async ({ page }, use) => {
    const chiamateAi = []
    await page.route('**/api/ai', (route) => {
      chiamateAi.push(route.request().postDataJSON()?.task ?? '?')
      return route.fulfill({ status: 503, json: { error: { code: 'not_configured', message: 'AI simulata nei test' } } })
    })
    await use(page)
    expect(chiamateAi, 'chiamate a /api/ai inattese').toEqual([])
  },
})
export { expect }

export const AZIENDA = { id: 'org-prova', nome: 'Officina Rossi S.r.l.', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 12 }

export async function conDati(pagina, { azienda = AZIENDA, inputs = null, storico = null, lingua = 'it' } = {}) {
  await pagina.addInitScript(([versione, chiavi, dati, lingua]) => {
    // solo al primo caricamento: un ricaricamento della pagina non deve riscrivere i dati
    if (sessionStorage.getItem('e2e-dati-scritti')) return
    sessionStorage.setItem('e2e-dati-scritti', '1')
    localStorage.setItem('eb_versione', String(versione))
    localStorage.setItem('eb_lang', JSON.stringify(lingua))
    for (const [chiave, valore] of Object.entries(dati)) {
      if (valore !== null) localStorage.setItem(chiavi[chiave], JSON.stringify(valore))
    }
  }, [VERSIONE_DATI, CHIAVI_DATI, { organization: azienda, inputs, history: storico }, lingua])
}

/** Pagina pronta da misurare: font caricati, rete ferma, nessuna animazione CSS in corso. */
export async function paginaFerma(pagina) {
  await pagina.waitForLoadState('networkidle')
  await pagina.evaluate(() => document.fonts.ready)
  await expect.poll(() => pagina.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0)
}
