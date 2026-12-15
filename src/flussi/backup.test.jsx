// @vitest-environment jsdom
/**
 * Flusso 4: backup. L'utente esporta il backup, cancella tutto, ricomincia e reimporta il
 * file: ritrova azienda, contratto e storico. Un file non valido non tocca niente.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { avviaApp, chiudiApp, AZIENDA } from './ambiente.testutil'
import { INPUTS_INIZIALI } from '../domain/stato-calcolatore'
import { creaVoceStorico } from '../domain/storico'
import { PUN_RIFERIMENTO } from '../data/riferimenti'
import { T } from '../i18n'

const t = T.it
afterEach(chiudiApp)

const CONTRATTO = {
  ...INPUTS_INIZIALI, valoriEsempio: [], fasceAvanzate: false,
  consumoAnnuo: 38300, prezzoAttuale: 0.128, quotaFissaAttuale: 216, quotaFissaOrigine: 'utente', tipoCliente: 'altri_usi',
}
const VOCE = creaVoceStorico(CONTRATTO, PUN_RIFERIMENTO, new Date(2026, 10, 15))

async function apriProfilo(utente) {
  await utente.click(screen.getByRole('button', { name: 'Menu' }))
  await utente.click(screen.getByRole('button', { name: new RegExp(t.drawer.profile) }))
  return screen.getByRole('dialog', { name: t.profile.title })
}
const dialogo = (messaggio) => screen.getByRole('dialog', { name: messaggio })
const inputImport = () => document.querySelector('input[type="file"][accept*="json"]')

describe('flusso 4: backup', () => {
  it('esporta, cancella tutto, reimporta: azienda, contratto e storico tornano', async () => {
    const { utente, scaricati, ricarica } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, inputs: CONTRATTO, storico: [VOCE] })
    expect(screen.getByText(AZIENDA.nome)).toBeTruthy()

    // esportazione: un file JSON con la data nel nome
    const profilo = await apriProfilo(utente)
    await utente.click(within(profilo).getByRole('button', { name: t.profile.exportBtn }))
    expect(scaricati).toHaveLength(1)
    expect(scaricati[0].nome).toMatch(/^lumia-backup-\d{4}-\d{2}-\d{2}\.json$/)
    const fileBackup = new File([await scaricati[0].blob.text()], scaricati[0].nome, { type: 'application/json' })

    // cancella tutto, con conferma: si torna alla presentazione, senza azienda
    await utente.click(within(profilo).getByRole('button', { name: t.profile.resetBtn }))
    await utente.click(within(dialogo(t.profile.resetConfirm)).getByRole('button', { name: t.profile.resetBtn }))
    expect(await screen.findByRole('button', { name: t.landing.heroCta })).toBeTruthy()
    expect(document.title).toBe(t.rotte.landing)

    // l'utente ricomincia saltando il profilo e arriva al calcolatore, con i valori di esempio
    await utente.click(screen.getByRole('button', { name: t.landing.heroCta }))
    await utente.click(await screen.findByRole('button', { name: t.onboarding.skip }))
    await utente.click(await screen.findByRole('button', { name: t.hub.welcome.cta }))
    await utente.click(await screen.findByRole('button', { name: /Consumi & Offerte/ }))
    expect(screen.getByLabelText(t.calc.prezzoAttuale).value).toBe('0.18')

    // importa il file esportato, conferma; la pagina si ricarica
    await apriProfilo(utente)
    await utente.upload(inputImport(), fileBackup)
    await utente.click(within(dialogo(t.profile.importConfirm)).getByRole('button', { name: t.profile.importBtn }))
    await ricarica()

    expect(await screen.findByText(AZIENDA.nome)).toBeTruthy()
    expect(screen.getByLabelText(t.calc.consumoAnnuo).value).toBe('38300')
    expect(screen.getByLabelText(t.calc.prezzoAttuale).value).toBe('0.128')
    expect(screen.getByLabelText(t.calc.quotaFissaAttuale).value).toBe('216')
    expect(screen.queryByText(t.calc.valoreEsempio)).toBeNull()
    await utente.click(screen.getByRole('button', { name: t.header.history }))
    expect(await screen.findByText(VOCE.label)).toBeTruthy()
  })

  it('un file che non è un backup: messaggio d\'errore, nessuna richiesta di conferma, dati invariati', async () => {
    const { utente, ricarica } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, inputs: CONTRATTO })
    await apriProfilo(utente)
    await utente.upload(inputImport(), new File(['{"ciao": 1}'], 'altro.json', { type: 'application/json' }))

    expect(await screen.findByText(t.profile.importError)).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: t.profile.importConfirm })).toBeNull()
    // anche dopo aver ricaricato la pagina: niente è stato scritto
    await ricarica()
    expect(await screen.findByText(AZIENDA.nome)).toBeTruthy()
    expect(screen.getByLabelText(t.calc.prezzoAttuale).value).toBe('0.128')
  })

  it('annullare l\'import non cambia niente', async () => {
    const { utente, scaricati, ricarica } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, inputs: CONTRATTO })
    const profilo = await apriProfilo(utente)
    await utente.click(within(profilo).getByRole('button', { name: t.profile.exportBtn }))
    const backup = JSON.parse(await scaricati[0].blob.text())
    backup.eb_inputs.prezzoAttuale = 0.3
    await utente.upload(inputImport(), new File([JSON.stringify(backup)], 'modificato.json', { type: 'application/json' }))
    await utente.click(within(dialogo(t.profile.importConfirm)).getByRole('button', { name: t.profile.cancel }))
    // i dati importati si vedrebbero solo dopo il ricaricamento: si ricarica e si controlla
    await ricarica()
    expect((await screen.findByLabelText(t.calc.prezzoAttuale)).value).toBe('0.128')
  })
})
