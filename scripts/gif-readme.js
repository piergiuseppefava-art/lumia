/**
 * GIF del README (docs/img/demo.gif): bolletta → risultati → offerte, circa 14 secondi.
 *
 * La risposta dell'AI è SIMULATA e i dati sono inventati: il file caricato è un PDF vuoto e
 * /api/ai risponde con la lettura sintetica qui sotto, passata dal vero validateBillExtraction
 * del server, quindi nella forma esatta di una risposta reale. Nessuna chiamata a Claude.
 * La didascalia nel README lo dice.
 *
 * Uso (serve ffmpeg installato nel sistema, non è una dipendenza del progetto):
 *   npm run build && npx vite preview --mode e2e --port 4173
 *   node scripts/gif-readme.js http://localhost:4173
 */
import { mkdtempSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { chromium } from '@playwright/test'
import { VERSIONE_DATI, CHIAVI_DATI } from '../src/store/archivio.js'
import { validateBillExtraction } from '../api/_lib/validate.js'
import { ESTRAZIONE_B } from '../tests/fixtures/estrazioni-bollette.js'
import { T } from '../src/i18n.js'

const BASE = process.argv[2] ?? 'http://localhost:4173'
const USCITA = 'docs/img/demo.gif'
const t = T.it

// Bolletta sintetica B dei test, con un Box del prezzo sopra il PUN (come negli screenshot)
const LETTURA = validateBillExtraction({
  ...ESTRAZIONE_B,
  prezzoContratto: 0.2220, perditeRete: 0.0222,
  righeEnergia: null, righeEnergiaPerditeIncluse: null, materiaEnergiaEuro: null, dispacciamentoEuro: null,
})
if (!LETTURA) throw new Error('la lettura sintetica non supera la validazione del server')

const AZIENDA = { id: 'org-esempio', nome: 'Officina Rossi S.r.l.', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 12 }
const PDF_VUOTO = Buffer.from('%PDF-1.4\n%%EOF\n')

const cartellaVideo = mkdtempSync(join(tmpdir(), 'lumia-gif-'))
const browser = await chromium.launch()
const contesto = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: cartellaVideo, size: { width: 1280, height: 800 } },
  locale: 'it-IT',
})
const pagina = await contesto.newPage()
await pagina.route('**/api/ai', async (route) => {
  await new Promise((r) => setTimeout(r, 1600)) // il tempo di vedere "Analisi in corso"
  await route.fulfill({ status: 200, json: { data: LETTURA } })
})
await pagina.addInitScript(([versione, chiavi, azienda]) => {
  localStorage.setItem('eb_versione', String(versione))
  localStorage.setItem('eb_lang', JSON.stringify('it'))
  localStorage.setItem(chiavi.organization, JSON.stringify(azienda))
}, [VERSIONE_DATI, CHIAVI_DATI, AZIENDA])

const pausa = (ms) => pagina.waitForTimeout(ms)
async function scorri(pixel) {
  for (let fatto = 0; fatto < pixel; fatto += 40) {
    await pagina.mouse.wheel(0, 40)
    await pausa(25)
  }
}

await pagina.goto(BASE + '/consumi/calcolo')
await pagina.getByText(t.upload.label).waitFor()
await pausa(1200)
await pagina.getByText(t.upload.label).hover()
await pausa(500)
await pagina.locator('input[type="file"]').setInputFiles({ name: 'bolletta-sintetica.pdf', mimeType: 'application/pdf', buffer: PDF_VUOTO })
await pagina.getByText(t.upload.another).waitFor()
await pausa(1500)
await pagina.mouse.move(900, 500)
await scorri(320)
await pausa(2200)
await pagina.getByRole('button', { name: t.header.compare, exact: true }).click()
await pagina.getByText(/^Le \d+ offerte più convenienti/).waitFor()
await pausa(2000)
await pagina.mouse.move(900, 500)
await scorri(700)
await pausa(2500)

const video = pagina.video()
await contesto.close()
await browser.close()
const webm = await video.path()

// GIF: 10 fotogrammi al secondo, 800 px di larghezza, 64 colori calcolati sul video stesso
// (l'interfaccia scura ne usa pochi); ogni fotogramma ricodifica solo il rettangolo che cambia
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm,
  '-vf', 'fps=10,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
  USCITA])
console.log(USCITA, readdirSync(cartellaVideo).length, 'video intermedio')
rmSync(cartellaVideo, { recursive: true, force: true })
