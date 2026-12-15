/**
 * Accessibilità misurata con axe-core (regole WCAG 2.0/2.1 A e AA), a 390 e 1280 px, in
 * italiano e in inglese:
 * - tutte le schermate dell'impaginazione (e2e/casi.js), comprese la bolletta di esempio,
 *   le finestre degli esempi CER ed ESG e il campo del codice di accesso;
 * - i messaggi d'errore del codice e delle quote, dove l'utente li vede: caricamento della
 *   bolletta, documenti della CER, report ESG.
 *
 * axe viene iniettato nella pagina come script: per questo, solo in questi test, la
 * Content Security Policy (script-src 'self') è disattivata dal browser di prova.
 * Le regole che axe non sa decidere da solo ("da verificare") sono nel README.
 */
import { createRequire } from 'node:module'
import { test, expect, AZIENDA } from './ambiente.js'
import { CASI, INPUTS, apriCaso } from './casi.js'
import { calcolaScoreESG } from '../src/domain/esg.js'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const REGOLE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
// Un codice finto: il server di prova non ne ha, le risposte di /api/ai sono simulate qui
const CODICE_FINTO = 'codice-finto-dei-test'
const PDF = { name: 'bolletta.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') }

/** /api/ai risponde con l'errore indicato; il codice è già inserito (sessionStorage). */
function conErrore(code, status) {
  return async (page) => {
    await page.addInitScript((codice) => sessionStorage.setItem('lumia_codice_accesso', codice), CODICE_FINTO)
    await page.route('**/api/ai', (route) => route.fulfill({ status, json: { error: { code, message: 'simulato' } } }))
  }
}

const caricaBolletta = async (p) => p.locator('input[type="file"]').setInputFiles(PDF)
const attendiErrore = (code) => async (p, t) => { await p.getByRole('alert').filter({ hasText: t.aiErrors[code] }).waitFor() }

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

const CASI_ERRORI = [
  {
    // Nessuna richiesta: senza codice il browser non chiama /api/ai
    nome: 'calcolo, errore: serve il codice', percorso: '/consumi/calcolo',
    apri: async (p, t) => { await caricaBolletta(p); await attendiErrore('access_required')(p, t) },
  },
  ...[['access_invalid', 401], ['too_many_attempts', 429], ['quota_code_exhausted', 429], ['quota_bills_code', 429], ['quota_bills_site', 429]].map(([code, status]) => ({
    nome: `calcolo, errore: ${code}`, percorso: '/consumi/calcolo', preparaPagina: conErrore(code, status),
    apri: async (p, t) => { await caricaBolletta(p); await attendiErrore(code)(p, t) },
  })),
  {
    nome: 'CER, errore: quota_ai_code', percorso: '/cer', azienda: AZIENDA_CON_DATI, inputs: INPUTS.conBox,
    preparaPagina: conErrore('quota_ai_code', 429),
    apri: async (p, t) => {
      await p.getByRole('button', { name: new RegExp(CER.nome) }).click()
      await p.getByRole('button', { name: t.cer.generate }).first().click()
      await attendiErrore('quota_ai_code')(p, t)
    },
  },
  {
    nome: 'ESG, errore: quota_ai_site', percorso: '/esg', azienda: AZIENDA_CON_DATI, inputs: INPUTS.conBox,
    preparaPagina: conErrore('quota_ai_site', 429),
    apri: async (p, t) => {
      await p.getByRole('button', { name: `${t.esg.viewReport} →` }).click()
      await p.getByRole('button', { name: `${t.esg.generateReport} →` }).click()
      await attendiErrore('quota_ai_site')(p, t)
    },
  },
]

for (const lingua of ['it', 'en']) {
  for (const larghezza of [390, 1280]) {
    test.describe(`${lingua}, a ${larghezza} px`, () => {
      test.use({ viewport: { width: larghezza, height: 900 }, bypassCSP: true })

      for (const caso of [...CASI, ...CASI_ERRORI]) {
        test(caso.nome, async ({ page }) => {
          await apriCaso(page, caso, lingua)
          await page.addScriptTag({ path: AXE })
          const esito = await page.evaluate((regole) => window.axe.run(document, { runOnly: { type: 'tag', values: regole } }), REGOLE)
          // regola, gravità, quanti elementi, il primo elemento e la misura di axe (es. il contrasto)
          const violazioni = esito.violations.map((v) => {
            const [primo] = v.nodes
            const misura = [...primo.any, ...primo.all, ...primo.none][0]?.message ?? ''
            return `${v.id} (${v.impact}): ${v.nodes.length} × ${primo.target.join(' ')} — ${misura}`
          })
          expect(esito.passes.length, 'axe deve aver controllato qualcosa').toBeGreaterThan(5)
          expect(violazioni).toEqual([])
        })
      }
    })
  }
}
