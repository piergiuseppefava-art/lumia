/**
 * Screenshot del README (docs/img/), da rifare quando l'interfaccia cambia.
 *
 * Solo dati sintetici: l'azienda "Officina Rossi S.r.l." è inventata, i valori della
 * bolletta sono quelli dei test di impaginazione, il POD è di soli zeri. Nessuna
 * bolletta reale passa da qui, e /api/ai è bloccata: le immagini non chiamano l'AI.
 *
 * Uso, con la build servita come nei test nel browser:
 *   npm run build && npx vite preview --mode e2e --port 4173
 *   node scripts/immagini-readme.js http://localhost:4173
 */
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { VERSIONE_DATI, CHIAVI_DATI } from '../src/store/archivio.js'
import { ESG_INDICATORS } from '../src/data/esg-indicators.js'
import { FATTORE_EMISSIONI } from '../src/data/riferimenti.js'
import { T } from '../src/i18n.js'

const BASE = process.argv[2] ?? 'http://localhost:4173'
const CARTELLA = 'docs/img'

const AZIENDA = { id: 'org-esempio', nome: 'Officina Rossi S.r.l.', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 12 }

// Bolletta sintetica con Box "Prezzo energia": consumi di e2e/impaginazione.spec.js, con un
// prezzo sopra il PUN (0,2442 €/kWh, già usato nello storico di quei test) perché ci sia un risparmio da mostrare
const INPUTS = {
  consumoAnnuo: 38300, fasceAvanzate: true, f1: 20000, f2: 10000, f3: 8300, numeroPod: 'IT001E00000000',
  fonteConsumo: { fonte: 'bolletta_annuo' }, valoriEsempio: [],
  prezzoAttuale: 0.2442, quotaFissaAttuale: 216, quotaFissaOrigine: 'bolletta', potenzaImpegnata: 16.5, tipoCliente: 'altri_usi',
  daInserire: [], prezzoBolletta: { fonte: 'box', prezzoContratto: 0.2220, perditeRete: 0.0222, coerente: true },
}

// Risposte ESG inventate, varie quanto basta per avere tre punteggi diversi. E01, E02 e S01
// come li compila l'app dal consumo annuo e dal profilo dell'azienda
function risposteEsg() {
  const risposte = {}
  ESG_INDICATORS.forEach((ind, i) => {
    if (ind.type === 'boolean') risposte[ind.id] = i % 3 !== 0
    else if (ind.type === 'percentage') risposte[ind.id] = 25 + (i * 7) % 50
    else if (ind.type === 'select') risposte[ind.id] = ind.options[Math.min(1, ind.options.length - 1)]
    else if (ind.type === 'number') risposte[ind.id] = 10 + (i * 3) % 20
  })
  return { ...risposte, E02: 38.3, E01: Math.round(38300 * FATTORE_EMISSIONI / 10) / 100, S01: AZIENDA.numeroDipendenti }
}

const SCHERMATE = [
  { nome: 'home', percorso: '/', azienda: null },
  // sul telefono la parte alta è il caricamento e i filtri: si scorre fino ai risultati e alla classifica
  { nome: 'calcolatore', percorso: '/consumi/calcolo', ancoraTelefono: T.it.calc.costoAttualeAnno },
  { nome: 'offerte', percorso: '/consumi/offerte', ancoraTelefono: /^Le \d+ offerte più convenienti/ },
  { nome: 'esg', percorso: '/esg', esg: true },
]
const FORMATI = [
  { nome: 'desktop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 },
  { nome: 'telefono', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
]

mkdirSync(CARTELLA, { recursive: true })
const browser = await chromium.launch()
for (const formato of FORMATI) {
  for (const s of SCHERMATE) {
    const contesto = await browser.newContext({ ...formato, nome: undefined, reducedMotion: 'reduce', locale: 'it-IT' })
    const pagina = await contesto.newPage()
    await pagina.route('**/api/ai', (route) => route.fulfill({ status: 503, json: { error: { code: 'not_configured' } } }))
    const azienda = s.azienda === null ? null : { ...AZIENDA, ...(s.esg && { esg: { risposte: risposteEsg() } }) }
    await pagina.addInitScript(([versione, chiavi, dati]) => {
      localStorage.setItem('eb_versione', String(versione))
      localStorage.setItem('eb_lang', JSON.stringify('it'))
      for (const [chiave, valore] of Object.entries(dati)) {
        if (valore !== null) localStorage.setItem(chiavi[chiave], JSON.stringify(valore))
      }
    }, [VERSIONE_DATI, CHIAVI_DATI, { organization: azienda, inputs: s.azienda === null ? null : INPUTS }])
    await pagina.goto(BASE + s.percorso)
    await pagina.locator('main h1').first().waitFor()
    await pagina.waitForLoadState('networkidle')
    await pagina.evaluate('document.fonts.ready') // stringa: il codice gira nel browser
    if (formato.isMobile && s.ancoraTelefono) {
      const ancora = pagina.getByText(s.ancoraTelefono).first()
      await ancora.evaluate((el) => {
        // sotto l'intestazione e la barra delle schede, entrambe fisse in alto
        const intestazione = Math.max(0, ...[...el.ownerDocument.querySelectorAll('header, nav')].map((n) => n.getBoundingClientRect().bottom))
        el.ownerDocument.defaultView.scrollTo(0, el.getBoundingClientRect().top + el.ownerDocument.defaultView.scrollY - intestazione - 24)
      })
    }
    const file = `${CARTELLA}/${s.nome}-${formato.nome}.jpg`
    await pagina.screenshot({ path: file, type: 'jpeg', quality: 82 })
    console.log(file)
    await contesto.close()
  }
}
await browser.close()
