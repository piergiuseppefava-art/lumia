// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeAll } from 'vitest'
import { render, screen, within, cleanup } from '@testing-library/react'
import Cifre from './Cifre'
import { CIFRE } from '../data/cifre'
import sintesi from '../data/offerte-sintesi.json'

const stili = new Proxy({}, { get: (_, nome) => String(nome) })

// Movimento ridotto: il conteggio animato mostra subito il valore finale
beforeAll(() => {
  window.matchMedia = (query) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener() {}, removeEventListener() {} })
})
afterEach(cleanup)

describe('cifre della home', () => {
  it('ogni cifra mostra fonte e data, con il link alla fonte', () => {
    const { container } = render(<Cifre lang="it" styles={stili} />)
    const fonti = [...container.querySelectorAll('.statFonte')]
    expect(fonti).toHaveLength(CIFRE.length)
    expect(fonti[0].textContent).toBe('Fonte: Osservatorio Confcommercio Energia, 24/02/2025')
    expect(fonti[2].textContent).toBe('Fonte: MEF, Documento per il dialogo di sostenibilità tra PMI e banche, dicembre 2025')
    // la CSRD sta in una riga a parte, sotto la fonte, con il suo link e la data
    const nota = container.querySelector('.statNota')
    expect(fonti[2].nextElementSibling).toBe(nota)
    expect(nota.textContent).toMatch(/^La Direttiva \(UE\) 2026\/470, da recepire entro il 19\/03\/2027, .* \(Direttiva \(UE\) 2026\/470, GU UE, 26\/02\/2026\)$/)
    for (const cifra of CIFRE) {
      for (const fonte of [...cifra.fonti, ...(cifra.nota ? [cifra.nota] : [])]) {
        const link = container.querySelector(`a[href="${fonte.url}"]`)
        expect(link, fonte.id).not.toBeNull()
        expect(link.getAttribute('rel')).toBe('noopener noreferrer')
      }
    }
  })

  it('le offerte sono quelle del catalogo, alla data del catalogo (italiano e inglese)', () => {
    const [a, m, g] = sintesi.dataImportazione.split('-')
    render(<Cifre lang="it" styles={stili} />)
    expect(screen.getByText(`offerte nel catalogo del ${g}/${m}/${a}`)).toBeTruthy()
    cleanup()
    const { container } = render(<Cifre lang="en" styles={stili} />)
    const offerte = container.querySelectorAll('.stat')[1]
    expect(within(offerte).getByText(sintesi.offerte.toLocaleString('en-GB'))).toBeTruthy()
    expect(within(offerte).getByText(`offers in the catalogue of ${g}/${m}/${a}`)).toBeTruthy()
  })
})
