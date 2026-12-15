/**
 * GIF del README (docs/img/demo.gif): quello che vede un visitatore del sito pubblico, senza
 * codice di accesso. Bolletta di esempio → risultati → offerte, circa 14 secondi.
 *
 * Nessuna AI, né vera né simulata: il pulsante "Prova con la bolletta di esempio" carica i
 * dati della bolletta inventata senza chiamare /api/ai. Se la pagina la chiamasse, lo
 * script si ferma con un errore.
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
import { T } from '../src/i18n.js'

const BASE = process.argv[2] ?? 'http://localhost:4173'
const USCITA = 'docs/img/demo.gif'
const t = T.it

const AZIENDA = { id: 'org-esempio', nome: 'Officina Rossi S.r.l.', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 12 }

const cartellaVideo = mkdtempSync(join(tmpdir(), 'lumia-gif-'))
const browser = await chromium.launch()
const contesto = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: cartellaVideo, size: { width: 1280, height: 800 } },
  locale: 'it-IT',
})
const pagina = await contesto.newPage()
const chiamateAi = []
await pagina.route('**/api/ai', (route) => {
  chiamateAi.push(route.request().url())
  return route.abort()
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
const pulsanteEsempio = pagina.getByRole('button', { name: t.upload.provaEsempio })
await pulsanteEsempio.waitFor()
await pausa(1200)
await pulsanteEsempio.hover()
await pausa(700)
await pulsanteEsempio.click()
await pagina.getByText(t.upload.datiEsempio).waitFor()
await pausa(2000)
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
if (chiamateAi.length > 0) throw new Error(`la demo ha chiamato /api/ai ${chiamateAi.length} volte`)
const webm = await video.path()

// GIF: 10 fotogrammi al secondo, 800 px di larghezza, 64 colori calcolati sul video stesso
// (l'interfaccia scura ne usa pochi); ogni fotogramma ricodifica solo il rettangolo che cambia
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm,
  '-vf', 'fps=10,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
  USCITA])
console.log(USCITA, readdirSync(cartellaVideo).length, 'video intermedio')
rmSync(cartellaVideo, { recursive: true, force: true })
