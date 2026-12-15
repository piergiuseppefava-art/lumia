// @vitest-environment jsdom
/**
 * Flusso 5: ESG. Questionario → score → report generato con l'AI (simulata solo al posto
 * di Claude) → risposte cambiate: il report è segnalato come superato.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { avviaApp, chiudiApp, AZIENDA } from './ambiente.testutil'
import { calcolaScoreESG, contaDomande, contaRisposte } from '../domain/esg'
import { T } from '../i18n'

const t = T.it.esg
afterEach(chiudiApp)

/** Ogni domanda è un gruppo che ha per nome la domanda stessa */
const domanda = (testo) => screen.getByRole('group', { name: testo })
const rispondi = async (utente, testo, risposta) => {
  await utente.click(within(domanda(testo)).getByRole('button', { name: risposta }))
}
const scriviPercentuale = async (utente, testo, valore) => {
  const campo = within(domanda(testo)).getByRole('spinbutton')
  await utente.clear(campo)
  await utente.type(campo, valore)
}
const scheda = (nome) => screen.getByRole('button', { name: new RegExp(nome) })

// Le risposte che l'utente dà nel test; S01 (dipendenti) arriva dal profilo
const RISPOSTE = { E03: 40, E04: true, S01: AZIENDA.numeroDipendenti, S05: true, G01: true }

describe('flusso 5: ESG', () => {
  it('questionario, score, report con l\'AI; cambiando una risposta il report risulta superato', async () => {
    const { utente, server } = await avviaApp({ percorso: '/esg', azienda: AZIENDA })
    expect(await screen.findByText(t.emptyTitle)).toBeTruthy()
    await utente.click(screen.getByRole('button', { name: `${t.start} →` }))

    // Environmental
    await scriviPercentuale(utente, 'Percentuale energia da fonti rinnovabili', '40')
    await rispondi(utente, 'Avete certificazione ISO 14001 (sistema gestione ambientale)?', t.yes)
    // Social: i dipendenti sono già compilati dal profilo
    await utente.click(scheda(t.social))
    const dipendenti = domanda('Numero totale dipendenti')
    expect(within(dipendenti).getByRole('spinbutton').value).toBe(String(AZIENDA.numeroDipendenti))
    expect(within(dipendenti).getByText(t.autoFilled)).toBeTruthy()
    await rispondi(utente, 'Avete un piano di welfare aziendale?', t.yes)
    // Governance
    await utente.click(scheda(t.governance))
    await rispondi(utente, 'Avete un Codice Etico documentato e diffuso?', t.yes)
    await utente.click(screen.getByRole('button', { name: t.saveAndContinue }))

    // Cruscotto: completamento e score delle risposte date
    const score = calcolaScoreESG(RISPOSTE)
    expect(screen.getByText(`${contaRisposte(RISPOSTE)}/${contaDomande(RISPOSTE)} ${t.indicators}`)).toBeTruthy()
    const riquadroScore = screen.getByText(t.totalScore).parentElement
    expect(riquadroScore.textContent).toContain(`${score.total}/100`)
    expect(riquadroScore.textContent).toContain(`${t.class} ${score.classe}`)

    // Report: generato dall'AI sulle risposte date
    server.risposte['esg-report'].push(`## Sintesi\n\n${AZIENDA.nome} ottiene ${score.total}/100.`)
    await utente.click(screen.getByRole('button', { name: `${t.viewReport} →` }))
    expect(screen.getByText(t.noReportYet)).toBeTruthy()
    await utente.click(screen.getByRole('button', { name: `${t.generateReport} →` }))
    expect(await screen.findByRole('heading', { name: 'Sintesi' })).toBeTruthy()
    expect(screen.getByText(`${AZIENDA.nome} ottiene ${score.total}/100.`)).toBeTruthy()
    expect(screen.getByText(new RegExp(t.generatedAt))).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    // al server arrivano esattamente le risposte dell'utente
    expect(server.richieste.at(-1).payload.answers).toEqual(RISPOSTE)

    // L'utente cambia una risposta: il report non descrive più lo score attuale
    await utente.click(screen.getByRole('button', { name: `← ${t.back}` }))
    await utente.click(screen.getByRole('button', { name: `${t.continue} →` })) // questionario non completo
    await rispondi(utente, 'Avete certificazione ISO 14001 (sistema gestione ambientale)?', t.no)
    await utente.click(screen.getByRole('button', { name: t.saveAndContinue }))
    await utente.click(screen.getByRole('button', { name: `${t.viewReport} →` }))
    const nuovoScore = calcolaScoreESG({ ...RISPOSTE, E04: false })
    expect(nuovoScore.total).toBeLessThan(score.total)
    expect(screen.getByRole('alert').textContent).toBe(t.reportSuperato(score, nuovoScore))
  })

  it('se il servizio AI non risponde: messaggio d\'errore e nessun report', async () => {
    const { utente } = await avviaApp({ percorso: '/esg', azienda: AZIENDA })
    await utente.click(await screen.findByRole('button', { name: `${t.start} →` }))
    await rispondi(utente, 'Avete certificazione ISO 14001 (sistema gestione ambientale)?', t.yes)
    await utente.click(screen.getByRole('button', { name: t.saveAndContinue }))
    await utente.click(screen.getByRole('button', { name: `${t.viewReport} →` }))
    // nessuna risposta del modello preparata: il client finto fallisce come un errore di Claude
    await utente.click(screen.getByRole('button', { name: `${t.generateReport} →` }))
    // il dettaglio dell'errore resta sul server: l'utente legge il messaggio generico
    expect((await screen.findByRole('alert')).textContent).toBe(T.it.aiErrors.generic)
    expect(screen.getByText(t.noReportYet)).toBeTruthy()
  })

  it('in inglese domande, opzioni e unità sono in inglese; le risposte salvate e lo score non cambiano', async () => {
    const en = T.en.esg
    const { utente } = await avviaApp({ percorso: '/esg', azienda: AZIENDA, lingua: 'en' })
    await utente.click(await screen.findByRole('button', { name: `${en.start} →` }))
    expect(screen.queryByText('Percentuale energia da fonti rinnovabili')).toBeNull()
    await scriviPercentuale(utente, 'Share of energy from renewable sources', '40')
    // opzione mostrata in inglese, valore salvato in italiano (lo usano score e report)
    const flotta = domanda('Do you have an electric or hybrid company fleet?')
    expect(within(flotta).queryByRole('button', { name: 'parziale' })).toBeNull()
    await utente.click(within(flotta).getByRole('button', { name: 'partial' }))
    await utente.click(scheda(en.social))
    expect(within(domanda('Average training hours per employee per year')).getByText('hours')).toBeTruthy()
    await utente.click(screen.getByRole('button', { name: en.saveAndContinue }))

    const salvate = JSON.parse(localStorage.getItem('eb_organization')).esg.risposte
    expect(salvate).toMatchObject({ E03: 40, E12: 'parziale' })
    const riquadroScore = screen.getByText(en.totalScore).parentElement
    expect(riquadroScore.textContent).toContain(`${calcolaScoreESG(salvate).total}/100`)
  })
})

describe('flusso 5: report ESG di esempio (modalità demo)', () => {
  it('senza codice e senza questionario: il report di esempio si apre con la sua etichetta, senza chiamare l\'AI', async () => {
    const { utente, server } = await avviaApp({ percorso: '/esg', azienda: AZIENDA, codice: null })
    await utente.click(await screen.findByRole('button', { name: T.it.esempi.vediReport }))
    const finestra = await screen.findByRole('dialog', { name: T.it.esempi.titoloReport })
    expect(within(finestra).getByText(T.it.esempi.etichetta('15/12/2026'))).toBeTruthy()
    expect(await within(finestra).findByRole('heading', { level: 1, name: /Report ESG — Officina Rossi/ })).toBeTruthy()
    expect(server.esempiServiti).toEqual(['/esempi/esg-report.md'])
    expect(server.richieste).toEqual([])
    // l'esempio non diventa il report dell'azienda
    expect(JSON.parse(localStorage.getItem('eb_organization')).esg?.ultimoReport ?? null).toBeNull()
  })
})

