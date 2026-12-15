/**
 * I numeri del riassunto in cima al README devono restare veri: data del catalogo offerte,
 * numero di decisioni e peso del bundle iniziale. Se aggiorni le offerte o aggiungi una riga a docs/DECISIONI.md,
 * questo test ti ricorda di aggiornare il README (in italiano e in inglese).
 */
import { describe, it, expect } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import sintesi from '../src/data/offerte-sintesi.json'
import { AUTORE, LINK_LINKEDIN } from '../src/data/autore.js'
import { limitiDaEnv } from '../api/_lib/limiti.js'

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const decisioni = readFileSync(new URL('../docs/DECISIONI.md', import.meta.url), 'utf8')

describe('README: numeri del riassunto', () => {
  it('la data del catalogo è quella dell\'ultima importazione delle offerte', () => {
    const data = sintesi.dataImportazione.split('-').reverse().join('/')
    const citate = [...readme.matchAll(/(?:catalogo del|catalogue of) (\d{2}\/\d{2}\/\d{4})/g)].map((m) => m[1])
    expect(citate.length).toBeGreaterThanOrEqual(3) // riassunto IT, riassunto EN, tabella delle funzionalità
    expect(new Set(citate)).toEqual(new Set([data]))
  })

  it('il numero di decisioni è quello delle righe di docs/DECISIONI.md', () => {
    const righe = decisioni.match(/^\| \d+ \|/gm).length
    const citati = [...readme.matchAll(/(\d+) (?:decisioni|decisions) in \[docs\/DECISIONI\.md\]/g)].map((m) => Number(m[1]))
    expect(citati).toEqual([righe, righe])
  })
})

describe('README: peso del bundle iniziale', () => {
  it('è quello della build, con una tolleranza del 5%', async () => {
    const citati = [...readme.matchAll(/(?:circa|about) (\d+) kB (?:compressi|compressed)/g)].map((m) => Number(m[1]))
    expect(citati).toHaveLength(2) // italiano e inglese
    expect(citati[0]).toBe(citati[1])

    // Build vera in una cartella temporanea; si misura il JavaScript che index.html carica
    // all'avvio (script e modulepreload), compresso con gzip come lo serve Vercel
    // Vitest imposta NODE_ENV=test, che porterebbe nella build la versione di sviluppo di React
    const cartella = mkdtempSync(join(tmpdir(), 'lumia-bundle-'))
    const nodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      await build({ mode: 'production', logLevel: 'silent', build: { outDir: cartella, emptyOutDir: true } })
      const html = readFileSync(join(cartella, 'index.html'), 'utf8')
      const iniziali = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
      expect(iniziali.length).toBeGreaterThan(0)
      const kB = iniziali.reduce((somma, file) => somma + gzipSync(readFileSync(join(cartella, file))).length, 0) / 1000
      expect(Math.abs(kB - citati[0]) / kB, `misurati ${kB.toFixed(1)} kB, nel README ${citati[0]}`).toBeLessThanOrEqual(0.05)
    } finally {
      process.env.NODE_ENV = nodeEnv
      rmSync(cartella, { recursive: true, force: true })
    }
  }, 60_000)
})

describe('README: autore', () => {
  it('in cima, in italiano e in inglese, con lo stesso profilo LinkedIn dell\'app', () => {
    expect(readme).toContain(`Autore: ${AUTORE} · [LinkedIn](${LINK_LINKEDIN})`)
    expect(readme).toContain(`Author: ${AUTORE} · [LinkedIn](${LINK_LINKEDIN})`)
    // tutti i link LinkedIn del README sono quello dell'app (chi lo cambia ne aggiorna uno solo)
    const link = [...readme.matchAll(/\[LinkedIn\]\(([^)]+)\)/g)].map((m) => m[1])
    expect(new Set(link)).toEqual(new Set([LINK_LINKEDIN]))
  })
})

describe('README: limiti dell\'AI', () => {
  it('le quote citate sono i valori predefiniti del server', () => {
    const l = limitiDaEnv({})
    expect(readme).toContain(`Ogni codice vale ${l.totaleCodice} chiamate all'AI in tutto, tra bolletta, documenti CER e report ESG, e non si ricarica; il sito in tutto ne ammette ${l.totaleSito} al giorno.`)
    expect(readme).toContain(`Each code allows ${l.totaleCodice} AI calls in total, across bills, CER documents and ESG reports, and is not refilled; the whole site allows ${l.totaleSito} calls a day.`)
    expect(readme).toContain(`Ogni codice vale ${l.totaleCodice} chiamate all'AI in tutto (bolletta, documenti CER e report ESG insieme)`)
    expect(readme).toContain(`Per il sito: ${l.bolletteSito} letture di bolletta e ${l.totaleSito} chiamate in totale`)
    // le quote giornaliere per codice non esistono più
    expect(readme).not.toMatch(/AI_LIMITE_BOLLETTE_CODICE|AI_LIMITE_ALTRE_CODICE|quota_bills_code|quota_ai_code/)
  })
})


describe('README: costi dell\'AI', () => {
  const sezione = readme.slice(readme.indexOf('### Costi dell\'AI'), readme.indexOf('### Limiti noti della protezione'))

  it('il tetto vero è il limite di spesa mensile della Console Anthropic, impostato a mano', () => {
    expect(sezione).toContain('Settings → Limits')
    expect(sezione).toMatch(/limite di spesa mensile/)
    expect(sezione).toMatch(/passaggio manuale/i)
    expect(sezione).toMatch(/per esempio 5 \$ al mese/)
  })

  it('il riassunto, in italiano e in inglese, rimanda al limite della Console come tetto', () => {
    expect(readme).toMatch(/\*\*Perché\.\*\*[^\n]*tetto rigido[^\n]*Console Anthropic/)
    expect(readme).toMatch(/\*\*Why\.\*\*[^\n]*hard cap[^\n]*Anthropic Console/)
  })

  it('le quote citate nella sezione sono quelle del server', () => {
    const l = limitiDaEnv({})
    expect(sezione).toContain(`${l.totaleCodice} chiamate a vita per codice`)
    expect(sezione).toContain(`${l.totaleSito} chiamate al giorno per il sito`)
  })
})
