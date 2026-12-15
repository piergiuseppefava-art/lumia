// @vitest-environment jsdom
/**
 * Flusso 1: caricare una bolletta. L'utente carica il file, l'AI (simulata) la legge, il
 * calcolatore mostra i valori della bolletta, i risultati e il confronto con le offerte.
 */
import { describe, it, expect, afterEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { avviaApp, chiudiApp, AZIENDA, CODICE_PROVA, fileBolletta } from './ambiente.testutil'
import { ESTRAZIONE, ESTRAZIONE_B, ESTRAZIONE_B_SENZA_PREZZO } from '../../tests/fixtures/estrazioni-bollette.js'
import { T } from '../i18n'
import { fmt } from '../utils/calc'

const t = T.it
afterEach(chiudiApp)

const campo = (etichetta) => screen.getByLabelText(etichetta)
const caricaBolletta = async (utente) => utente.upload(document.querySelector('input[type="file"]'), fileBolletta())

describe('flusso 1: caricare una bolletta', () => {
  it('bolletta senza Box: i valori della bolletta sostituiscono gli esempi, con verdetto e risparmio sulle offerte', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA })
    // primo avvio: numeri di esempio, nessun verdetto
    expect(screen.getByText(t.calc.risultatiEsempio('consumo annuo, prezzo del contratto'))).toBeTruthy()

    server.risposte['bill-extract'].push(ESTRAZIONE_B)
    await caricaBolletta(utente)

    // prezzo ricavato dalle righe di dettaglio: 4 decimali nel campo, un solo testo di fonte
    expect(await screen.findByText(t.calc.prezzoFonte.righe_dettaglio())).toBeTruthy()
    expect(campo(t.calc.prezzoAttuale).value).toBe('0.1280')
    expect(campo(t.calc.consumoAnnuo).value).toBe('38300')
    expect(campo(t.calc.quotaFissaAttuale).value).toBe('216') // 18 €/mese × 12
    expect(campo(t.calc.potenzaImpegnata).value).toBe('16.5')
    expect(campo(t.calc.tipoCliente).value).toBe('altri_usi')
    expect(screen.queryByText(t.calc.valoreEsempio)).toBeNull()

    // verdetto: 38.300 × 0,12798 = 4.901,71 € contro 38.300 × 0,23082 × 1,1 = 9.724,45 € a PUN
    expect(screen.getByText(t.calc.conveniente)).toBeTruthy()
    expect(screen.getByText('4.901,71 €')).toBeTruthy()
    // la migliore offerta costa 38.300 × 0,11 + 60 = 4.273 € contro 4.901,71 + 216 = 5.117,71 €
    expect(await screen.findByText(t.alert.notOptimal)).toBeTruthy()

    await utente.click(screen.getByRole('button', { name: t.header.compare }))
    expect(await screen.findByText('+844,71 €/anno')).toBeTruthy()
    expect(screen.getByText(t.compare.risparmioRispettoAttuale('Energia Prova S.p.A. — Fissa Conveniente', '5.117,71'))).toBeTruthy()
  })

  it('bolletta con Box e poi una bolletta senza prezzo: nessun valore della prima resta in silenzio', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA })
    server.risposte['bill-extract'].push(ESTRAZIONE, ESTRAZIONE_B_SENZA_PREZZO)

    await caricaBolletta(utente)
    expect(await screen.findByText(t.calc.prezzoFonte.box({ prezzoContratto: 0.135, perditeRete: 0.0138 }, fmt))).toBeTruthy()
    expect(campo(t.calc.prezzoAttuale).value).toBe('0.1488') // contratto 0,135 + perdite 0,0138

    await caricaBolletta(utente)
    // il prezzo della prima bolletta non sopravvive: campo vuoto, da inserire, risultati nascosti
    expect(await screen.findByText(t.calc.prezzoNonRicavato)).toBeTruthy()
    expect(campo(t.calc.prezzoAttuale).value).toBe('')
    const campoPrezzo = campo(t.calc.prezzoAttuale).closest('div[class*="field"]')
    expect(within(campoPrezzo).getByText(t.calc.daInserire)).toBeTruthy()
    expect(screen.getByText(t.calc.risultatiDaInserire)).toBeTruthy()
    expect(screen.queryByText(t.calc.costoAttualeAnno)).toBeNull()
    expect(campo(t.calc.consumoAnnuo).value).toBe('38300')

    // l'utente scrive il prezzo: i risultati tornano, con la fonte "inserito a mano"
    await utente.type(campo(t.calc.prezzoAttuale), '0.128')
    expect(screen.getByText(t.calc.prezzoFonte.utente())).toBeTruthy()
    expect(screen.queryByText(t.calc.risultatiDaInserire)).toBeNull()
    expect(screen.getByText(t.calc.costoAttualeAnno)).toBeTruthy()
    expect(within(campoPrezzo).queryByText(t.calc.daInserire)).toBeNull()
  })

  it('bolletta illeggibile: l\'utente vede l\'errore e i valori restano quelli di prima', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA })
    server.risposte['bill-extract'].push('Mi dispiace, non riesco a leggere questo documento.')
    await caricaBolletta(utente)

    expect(await screen.findByText(t.aiErrors.unreadable_bill)).toBeTruthy()
    expect(campo(t.calc.prezzoAttuale).value).toBe('0.18')
    expect(screen.getAllByText(t.calc.valoreEsempio).length).toBeGreaterThan(0)
  })
})

describe('zona di caricamento: il nome accessibile è il testo che si vede', () => {
  // WCAG 2.5.3: chi usa i comandi vocali pronuncia ciò che legge sul pulsante
  const nome = (el) => el.textContent.replace(/\s+/g, ' ').trim()
  it('prima e dopo la lettura il nome comprende tutto il testo visibile, senza aria-label', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA })
    const zona = screen.getByRole('button', { name: new RegExp(`^${t.upload.label}`) })
    expect(zona.hasAttribute('aria-label')).toBe(false)
    expect(nome(zona)).toContain(t.upload.sub)

    server.risposte['bill-extract'].push(ESTRAZIONE_B)
    await caricaBolletta(utente)
    const dopo = await screen.findByRole('button', { name: new RegExp(t.upload.another.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
    expect(dopo.hasAttribute('aria-label')).toBe(false)
    expect(nome(dopo)).toContain('F1:')
  })
})

describe('flusso 1: visitatore senza codice di accesso', () => {
  it('carica una bolletta: nessuna richiesta all\'AI, l\'invito a inserire il codice', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, codice: null })
    await caricaBolletta(utente)
    expect((await screen.findByRole('alert')).textContent).toBe(t.aiErrors.access_required)
    expect(server.richieste).toEqual([])
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toBeTruthy()
  })

  it('inserisce il codice nel campo: la bolletta viene letta', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, codice: null })
    server.risposte['bill-extract'].push(ESTRAZIONE_B)
    await utente.type(campo(t.accesso.etichetta), CODICE_PROVA)
    await caricaBolletta(utente)
    expect(await screen.findByText(t.calc.prezzoFonte.righe_dettaglio())).toBeTruthy()
    expect(server.richieste).toHaveLength(1)
  })

  it('accanto al caricamento, nelle due lingue, la nota su dove va il file', async () => {
    for (const lingua of ['it', 'en']) {
      await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, codice: null, lingua })
      const nota = screen.getByText(T[lingua].upload.privacy)
      // vicino alla zona di caricamento e al campo del codice, non in fondo alla pagina
      const zona = screen.getByRole('button', { name: new RegExp(T[lingua].upload.label) })
      expect(zona.parentElement.contains(nota)).toBe(true)
      chiudiApp()
    }
    expect(T.it.upload.privacy).toMatch(/Anthropic.*solo per essere lett.*non lo salva.*log.*restano nel tuo browser/s)
    expect(T.en.upload.privacy).toMatch(/Anthropic.*only to be read.*not store.*logs.*stays in your browser/s)
  })

  it('codice sbagliato: il server lo rifiuta e l\'utente lo vede', async () => {
    const { utente } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, codice: 'codice-sbagliato' })
    await caricaBolletta(utente)
    expect((await screen.findByRole('alert')).textContent).toBe(t.aiErrors.access_invalid)
  })
})

describe('flusso 1: bolletta di esempio (modalità demo)', () => {
  it('senza codice: dati della bolletta inventata, nessuna chiamata all\'AI, nessun verdetto, niente storico', async () => {
    const { utente, server } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, codice: null })
    await utente.click(screen.getByRole('button', { name: t.upload.provaEsempio }))

    expect(await screen.findByText(t.upload.datiEsempio)).toBeTruthy()
    expect(server.richieste).toEqual([]) // nessuna richiesta a /api/ai
    expect(campo(t.calc.consumoAnnuo).value).toBe('38300')
    expect(campo(t.calc.prezzoAttuale).value).toBe('0.1280')
    expect(campo(t.calc.quotaFissaAttuale).value).toBe('216')
    // valori di esempio: il verdetto non c'è
    expect(screen.getAllByText(t.calc.valoreEsempio).length).toBeGreaterThan(0)
    expect(screen.getByText(t.calc.risultatiEsempio('consumo annuo, prezzo del contratto'))).toBeTruthy()
    expect(screen.queryByText(t.calc.conveniente)).toBeNull()
    // la bolletta inventata non entra nei dati dell'azienda
    expect(JSON.parse(localStorage.getItem('eb_organization')).bollette ?? []).toEqual([])
  })
})
