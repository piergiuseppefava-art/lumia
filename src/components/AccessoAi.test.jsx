// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AccessoAi from './AccessoAi'
import { LINK_LINKEDIN } from '../data/autore'
import { leggiCodiceAccesso, salvaCodiceAccesso } from '../services/codice-accesso'
import { T } from '../i18n'

afterEach(() => { cleanup(); salvaCodiceAccesso('') })

describe('AccessoAi', () => {
  it('invita a chiedere il codice su LinkedIn, senza moduli né dati raccolti', () => {
    render(<AccessoAi lang="it" />)
    expect(screen.getByText(/chiedimi un codice di accesso su/)).toBeTruthy()
    const link = screen.getByRole('link', { name: 'LinkedIn' })
    expect(link.getAttribute('href')).toBe(LINK_LINKEDIN)
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(document.querySelector('form')).toBeNull()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
  })

  it('il codice inserito resta in sessionStorage, non in localStorage', async () => {
    const utente = userEvent.setup()
    render(<AccessoAi lang="it" />)
    await utente.type(screen.getByLabelText(T.it.accesso.etichetta), ' codice-di-prova ')
    expect(leggiCodiceAccesso()).toBe('codice-di-prova')
    expect(JSON.stringify({ ...localStorage })).not.toContain('codice-di-prova')
  })

  it('mostra il codice già inserito nella sessione, anche in un\'altra sezione; in inglese', () => {
    salvaCodiceAccesso('codice-di-prova')
    render(<AccessoAi lang="en" />)
    expect(screen.getByLabelText(T.en.accesso.etichetta).value).toBe('codice-di-prova')
    expect(screen.getByText(/ask me for an access code on/)).toBeTruthy()
  })
})
