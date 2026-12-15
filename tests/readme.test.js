/**
 * I numeri del riassunto in cima al README devono restare veri: data del catalogo offerte
 * e numero di decisioni. Se aggiorni le offerte o aggiungi una riga a docs/DECISIONI.md,
 * questo test ti ricorda di aggiornare il README (in italiano e in inglese).
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import sintesi from '../src/data/offerte-sintesi.json'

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
