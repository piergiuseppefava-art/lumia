import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { ROTTE, rispostaServer } from './rotte.js'

const leggi = (percorso) => readFileSync(new URL(`../../${percorso}`, import.meta.url), 'utf8')
const vercel = JSON.parse(leggi('vercel.json'))

describe('risposta del server per indirizzo (vite preview; vercel.json fa lo stesso)', () => {
  const file = new Set(['/data/offerte.json', '/favicon.svg', '/assets/index-abc.js'])
  const esiste = (p) => file.has(p)

  it.each(Object.keys(ROTTE))('%s → l\'app (index.html, 200)', (percorso) => {
    expect(rispostaServer(percorso, esiste)).toBe('app')
  })

  it('file statici: serviti come sono', () => {
    expect(rispostaServer('/data/offerte.json', esiste)).toBe('file')
    expect(rispostaServer('/assets/index-abc.js', esiste)).toBe('file')
  })

  it('barra finale: redirect all\'indirizzo senza barra (come trailingSlash: false su Vercel)', () => {
    expect(rispostaServer('/cer/', esiste)).toBe('barra_finale')
    expect(rispostaServer('/', esiste)).toBe('app')
  })

  it('/api/: alla funzione, mai alla pagina', () => {
    expect(rispostaServer('/api/ai', esiste)).toBe('api')
  })

  it.each(['/indirizzo-inesistente', '/consumi', '/consumi/altro', '/CER', '/assets/vecchio.js', '/data/altro.json'])('%s → pagina 404 statica', (percorso) => {
    expect(rispostaServer(percorso, esiste)).toBe('non_trovata')
  })
})

describe('vercel.json', () => {
  it('riscrive verso index.html solo gli indirizzi dell\'app, gli stessi del router', () => {
    expect(vercel.rewrites.every((r) => r.destination === '/index.html')).toBe(true)
    expect(vercel.rewrites.map((r) => r.source).sort()).toEqual(Object.keys(ROTTE).sort())
  })

  it('barra finale tolta con un redirect: /cer/ diventa /cer, non un 404', () => {
    expect(vercel.trailingSlash).toBe(false)
  })
})

describe('pagina 404 statica e sitemap', () => {
  const pagina404 = leggi('public/404.html')

  it('404.html: fuori dagli indici dei motori di ricerca, con il link alla home, senza script', () => {
    expect(pagina404).toContain('<meta name="robots" content="noindex">')
    expect(pagina404).toContain('href="/"')
    expect(pagina404).not.toContain('<script')
  })

  it('la sitemap contiene solo "/"', () => {
    const indirizzi = [...leggi('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
    expect(indirizzi).toEqual(['/'])
  })
})
