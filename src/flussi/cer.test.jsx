// @vitest-environment jsdom
/**
 * Flusso 6: CER. Modulo in quattro passi → dettaglio → documenti generati con l'AI
 * (simulata solo al posto di Claude) → avanzamento di stato, possibile solo con tutti e
 * quattro i documenti completi.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { avviaApp, chiudiApp, troncata, AZIENDA } from './ambiente.testutil'
import { T } from '../i18n'

const t = T.it.cer
afterEach(chiudiApp)

const avanti = () => screen.getByRole('button', { name: `${t.next} →` })
const scrivi = async (utente, etichetta, valore) => {
  const campo = screen.getByLabelText(etichetta)
  await utente.clear(campo)
  await utente.type(campo, valore)
}
/** Ogni documento è un gruppo con il nome del documento: "Genera con AI" di quale documento */
const documento = (chiave) => screen.getByRole('group', { name: t.docs[chiave] })
const conteggioDocumenti = () => screen.getByText(t.docsGenerated).nextElementSibling.textContent
const pulsanteAvanza = () => screen.getByRole('button', { name: t.advance.advanceBtn })

async function genera(utente, server, chiave, testo, pulsante = t.generate) {
  server.risposte['cer-document'].push(testo)
  await utente.click(within(documento(chiave)).getByRole('button', { name: pulsante }))
  await within(documento(chiave)).findByRole('button', { name: t.preview })
}

describe('flusso 6: CER', () => {
  it('crea la CER, genera i documenti; con un documento incompleto non si avanza, rigenerato sì', async () => {
    const { utente, server, ricarica } = await avviaApp({ percorso: '/cer', azienda: AZIENDA })
    await utente.click(await screen.findByRole('button', { name: t.startNow }))

    // passo 1: identità
    await scrivi(utente, t.cerName, 'CER Solare Brianza')
    await utente.click(within(screen.getByRole('group', { name: t.legalForm })).getByRole('button', { name: t.legalForms.cooperativa }))
    await utente.click(avanti())
    // passo 2: sede; la provincia diventa maiuscola mentre si scrive
    expect(avanti().disabled).toBe(true)
    await scrivi(utente, t.address, 'Via Roma 12')
    await scrivi(utente, t.cap, '20900')
    await scrivi(utente, t.province, 'mb')
    expect(screen.getByLabelText(t.province).value).toBe('MB')
    await utente.click(avanti())
    // passo 3: caratteristiche tecniche
    await scrivi(utente, t.cabin, 'Monza Nord')
    await scrivi(utente, t.power, '250')
    expect(screen.getByLabelText(t.power).value).toBe('250')
    await utente.click(avanti())
    // passo 4: impianto e membri
    await utente.click(within(screen.getByRole('group', { name: t.plantType })).getByRole('button', { name: /Misto/ }))
    // il campo svuotato resta vuoto (prima tornava a 1: scrivendo 15 si otteneva 115)
    await utente.clear(screen.getByLabelText(t.members))
    expect(screen.getByRole('button', { name: t.createCER }).disabled).toBe(true)
    await utente.type(screen.getByLabelText(t.members), '15')
    expect(screen.getByLabelText(t.members).value).toBe('15')
    await utente.click(screen.getByRole('button', { name: t.createCER }))

    // dettaglio: ciò che l'utente ha inserito, stato iniziale, avanzamento bloccato
    expect(screen.getByRole('heading', { level: 1, name: 'CER Solare Brianza' })).toBeTruthy()
    expect(screen.getByText('Via Roma 12, 20900 MB')).toBeTruthy()
    expect(screen.getByText('250 kW')).toBeTruthy()
    // forma giuridica con l'etichetta della lingua, non il valore salvato
    expect(screen.getByText(t.legalForms.cooperativa)).toBeTruthy()
    expect(screen.queryByText('cooperativa')).toBeNull()
    expect(screen.getByText(`15 ${t.membersLabel}`)).toBeTruthy()
    expect(screen.getByText(t.status.in_costituzione)).toBeTruthy()
    expect(conteggioDocumenti()).toBe('0/4')
    expect(pulsanteAvanza().disabled).toBe(true)

    // statuto: generato, al server arrivano i dati della CER così come inseriti
    await genera(utente, server, 'statuto', '## Art. 1 — Costituzione\n\nÈ costituita la CER Solare Brianza.')
    expect(server.richieste.at(-1).payload).toMatchObject({
      docType: 'statuto',
      cer: {
        nome: 'CER Solare Brianza', formaGiuridica: 'cooperativa', indirizzoSede: 'Via Roma 12', cap: '20900', provincia: 'MB',
        cabinaPrimaria: 'Monza Nord', potenzaTotaleKw: 250, tipologiaImpianto: 'misto', numeroMembri: 15,
      },
    })
    await utente.click(within(documento('statuto')).getByRole('button', { name: t.preview }))
    const anteprima = screen.getByRole('dialog', { name: t.docs.statuto })
    expect(within(anteprima).getByRole('heading', { name: 'Art. 1 — Costituzione' })).toBeTruthy()
    await utente.click(within(anteprima).getByRole('button', { name: t.close }))
    expect(screen.queryByRole('dialog', { name: t.docs.statuto })).toBeNull()

    // regolamento interrotto per lunghezza: segnalato e non conteggiato
    await genera(utente, server, 'regolamento', troncata('## Regolamento\n\nArt. 1 — Ripartizione degli incen'))
    expect(within(documento('regolamento')).getByRole('alert').textContent).toBe(t.incompleteWarning)
    await genera(utente, server, 'letteraDistributore', '## Lettera\n\nSpett.le distributore…')
    await genera(utente, server, 'checklistGSE', '## Checklist\n\n- [ ] Statuto')
    expect(conteggioDocumenti()).toBe('3/4')
    expect(pulsanteAvanza().disabled).toBe(true)
    expect(screen.getByText(t.advance.advanceHint)).toBeTruthy()

    // rigenerato completo: si può avanzare
    await genera(utente, server, 'regolamento', '## Regolamento\n\nArt. 1 — Ripartizione degli incentivi.', t.regenerate)
    expect(within(documento('regolamento')).queryByRole('alert')).toBeNull()
    expect(conteggioDocumenti()).toBe('4/4')
    await utente.click(pulsanteAvanza())
    expect(screen.getByText(t.status.in_attivazione)).toBeTruthy()

    // dopo il ricaricamento la CER c'è ancora, con stato e documenti
    await ricarica()
    const scheda = await screen.findByRole('button', { name: /CER Solare Brianza/ })
    expect(scheda.textContent).toContain(t.status.in_attivazione)
    expect(scheda.textContent).toContain(`4/4 ${t.docsLabel}`)
  })
})

describe('flusso 6: documenti CER di esempio (modalità demo)', () => {
  it('senza codice e senza CER: ogni documento di esempio si apre con la sua etichetta, senza chiamare l\'AI', async () => {
    const { utente, server } = await avviaApp({ percorso: '/cer', azienda: AZIENDA, codice: null })
    const esempi = await screen.findByRole('group', { name: T.it.esempi.titoloCer })
    const titoli = { statuto: /STATUTO/, regolamento: /REGOLAMENTO/, letteraDistributore: /Lettera/, checklistGSE: /Checklist/ }
    for (const [chiave, titolo] of Object.entries(titoli)) {
      await utente.click(within(esempi).getByRole('button', { name: t.docs[chiave] }))
      const finestra = await screen.findByRole('dialog', { name: t.docs[chiave] })
      expect(within(finestra).getByText(T.it.esempi.etichetta('15/12/2026'))).toBeTruthy()
      expect(await within(finestra).findByRole('heading', { level: 1, name: titolo })).toBeTruthy()
      await utente.click(within(finestra).getByRole('button', { name: t.close }))
    }
    expect(server.esempiServiti).toHaveLength(4)
    expect(server.richieste).toEqual([])
  })

  it('il testo della finestra, che scorre, si raggiunge con Tab e ha il nome del documento', async () => {
    // Un documento senza link non ha niente di focalizzabile: senza tabIndex non si scorre da tastiera (axe)
    const { utente } = await avviaApp({ percorso: '/cer', azienda: AZIENDA, codice: null })
    const esempi = await screen.findByRole('group', { name: T.it.esempi.titoloCer })
    await utente.click(within(esempi).getByRole('button', { name: t.docs.statuto }))
    const finestra = await screen.findByRole('dialog', { name: t.docs.statuto })
    const testo = within(finestra).getByRole('region', { name: t.docs.statuto })
    expect(testo.tabIndex).toBe(0)
    expect(testo.contains(await within(finestra).findByRole('heading', { level: 1 }))).toBe(true)
  })
})

