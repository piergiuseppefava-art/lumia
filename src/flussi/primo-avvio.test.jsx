// @vitest-environment jsdom
/**
 * Flusso 2: primo avvio. Profilo aziendale, pagina richiesta, valori di esempio senza
 * verdetti, poi i dati dell'utente e il verdetto.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import { avviaApp, chiudiApp } from './ambiente.testutil'
import { T } from '../i18n'
import { monthLabel } from '../utils/calc'

const t = T.it
afterEach(chiudiApp)

const titolo = (nome) => screen.findByRole('heading', { level: 1, name: nome })

async function creaProfilo(utente, nome = 'Officina Rossi S.r.l.') {
  await titolo(t.onboarding.title)
  await utente.type(screen.getByLabelText(t.onboarding.step1), nome)
  await utente.click(screen.getByRole('button', { name: t.onboarding.next }))
  await utente.click(screen.getByRole('button', { name: t.onboarding.next })) // Partita IVA facoltativa
  await utente.click(screen.getByRole('button', { name: 'Manifattura' }))
  await utente.click(screen.getByRole('button', { name: t.onboarding.next }))
  await utente.click(screen.getByRole('button', { name: '10–49' }))
  await utente.click(screen.getByRole('button', { name: t.onboarding.finish }))
}

async function scriviNelCampo(utente, etichetta, valore) {
  const campo = screen.getByLabelText(etichetta)
  await utente.clear(campo)
  await utente.type(campo, valore)
}

describe('flusso 2: primo avvio', () => {
  it('dalla presentazione: profilo, benvenuto, scelta del servizio, calcolatore con valori di esempio', async () => {
    const { utente } = await avviaApp({ percorso: '/' })
    await utente.click(screen.getByRole('button', { name: t.landing.heroCta }))
    await creaProfilo(utente)

    await titolo(t.hub.welcome.mission)
    await utente.click(screen.getByRole('button', { name: t.hub.welcome.cta }))
    await titolo(t.hub.selector.title)
    await utente.click(screen.getByRole('button', { name: /Consumi & Offerte/ }))

    await titolo(t.rotte.calc)
    expect(document.title).toBe(`${t.rotte.calc} · Lumia`)
    expect(screen.getByText(t.calc.risultatiEsempio('consumo annuo, prezzo del contratto'))).toBeTruthy()
    expect(screen.queryByText(t.calc.conveniente)).toBeNull()
    expect(screen.queryByText(t.calc.risparmio)).toBeNull()
    expect(screen.queryByRole('button', { name: t.calc.salva(monthLabel()) })).toBeNull()
  })

  it('link diretto senza profilo: prima il profilo, poi la pagina richiesta; i dati dell\'utente portano il verdetto', async () => {
    const { utente } = await avviaApp({ percorso: '/consumi/offerte' })
    await creaProfilo(utente)

    // arrivato alla pagina richiesta, con titolo e scheda attiva
    await titolo(t.rotte.compare)
    expect(document.title).toBe(`${t.rotte.compare} · Lumia`)
    expect(screen.getByRole('button', { name: t.header.compare }).getAttribute('aria-current')).toBe('page')
    expect(await screen.findByText(t.compare.risparmioEsempio('consumo annuo, prezzo del contratto, quota fissa'))).toBeTruthy()

    // l'utente inserisce i propri dati nel calcolatore
    await utente.click(screen.getByRole('button', { name: t.header.calc }))
    await titolo(t.rotte.calc)
    await scriviNelCampo(utente, t.calc.consumoAnnuo, '38300')
    await scriviNelCampo(utente, t.calc.prezzoAttuale, '0.128')
    await scriviNelCampo(utente, t.calc.quotaFissaAttuale, '216')

    expect(screen.queryByText(t.calc.valoreEsempio)).toBeNull()
    expect(screen.getByText(t.calc.prezzoFonte.utente())).toBeTruthy()
    // 38.300 × 0,128 = 4.902,40 € contro 9.724,45 € a PUN: paga meno del PUN
    expect(screen.getByText(t.calc.conveniente)).toBeTruthy()
    expect(screen.getByText('4.902,40 €')).toBeTruthy()

    // e nelle offerte il risparmio: 4.902,40 + 216 − (38.300 × 0,11 + 60) = 845,40 €
    await utente.click(screen.getByRole('button', { name: t.header.compare }))
    expect(await screen.findByText('+845,40 €/anno')).toBeTruthy()
  })
})
