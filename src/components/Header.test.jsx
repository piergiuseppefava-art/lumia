// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import Header from './Header'

afterEach(cleanup)

describe('pulsanti della lingua', () => {
  // WCAG 2.5.3 (etichetta nel nome): chi usa i comandi vocali dice ciò che vede, "EN"
  it('il nome accessibile comincia con il testo visibile e dice la lingua per esteso', () => {
    render(<Header lang="it" setLang={() => {}} onMenuOpen={() => {}} />)
    const it = screen.getByRole('button', { name: /^IT\b/ })
    const en = screen.getByRole('button', { name: /^EN\b/ })
    expect(it.getAttribute('aria-label')).toBe('IT Italiano')
    expect(en.getAttribute('aria-label')).toBe('EN English')
    expect(it.getAttribute('aria-pressed')).toBe('true')
    expect(en.getAttribute('lang')).toBe('en')
  })
})
