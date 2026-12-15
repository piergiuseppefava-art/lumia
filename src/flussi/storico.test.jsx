// @vitest-environment jsdom
/**
 * Flusso 3: storico. L'utente salva il mese, lo ritrova nello storico; salvare di nuovo
 * nello stesso mese aggiorna la voce invece di aggiungerne una; cancellare lo storico.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { avviaApp, chiudiApp, AZIENDA } from './ambiente.testutil'
import { FATTORE_PERDITE_BT } from '../domain/energia'
import { INPUTS_INIZIALI } from '../domain/stato-calcolatore'
import { creaVoceStorico } from '../domain/storico'
import { PUN_RIFERIMENTO } from '../data/riferimenti'
import { monthLabel, fmt, fmtSign } from '../utils/calc'
import { T } from '../i18n'

const t = T.it
afterEach(() => { chiudiApp(); vi.restoreAllMocks() })

// Contratto dell'utente (valori suoi, non di esempio): 38.300 kWh, 0,128 €/kWh, 216 €/anno
const CONTRATTO = {
  ...INPUTS_INIZIALI, valoriEsempio: [], fasceAvanzate: false,
  consumoAnnuo: 38300, prezzoAttuale: 0.128, quotaFissaAttuale: 216, quotaFissaOrigine: 'utente', tipoCliente: 'altri_usi',
}
const meseScorso = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d }

const vaiA = async (utente, scheda) => utente.click(screen.getByRole('button', { name: scheda }))
/**
 * La scheda Storico si carica a parte (import dinamico): con il computer sotto carico ci mette
 * più del secondo che findBy aspetta di default, quindi la si attende fino a 5 secondi
 */
const ATTESA_SCHEDA = { timeout: 5000 }
/** La scheda Storico si carica a parte: si attende la tabella */
const attendiStorico = () => screen.findByText(t.history.tableTitle, {}, ATTESA_SCHEDA)
const righeDellaTabella = () => {
  const tabella = screen.getByText(t.history.tableTitle).parentElement
  return within(tabella).getAllByText(/^\w{3} \d{4}$/).map((cella) => cella.parentElement)
}
const testoRiga = (riga) => riga.textContent.replace(/\s+/g, ' ')

describe('flusso 3: storico', () => {
  it('salvare il mese: compare nello storico con costo attuale, costo a PUN e differenza', async () => {
    const { utente } = await avviaApp({ percorso: '/consumi/storico', azienda: AZIENDA, inputs: CONTRATTO })
    expect(await screen.findByText(t.history.empty, {}, ATTESA_SCHEDA)).toBeTruthy() // la scheda si carica a parte

    await vaiA(utente, t.header.calc)
    await utente.click(screen.getByRole('button', { name: t.calc.salva(monthLabel()) }))
    expect(screen.getByRole('status').textContent).toBe(t.saved)

    await vaiA(utente, t.header.history)
    await attendiStorico()
    const [riga] = righeDellaTabella()
    // 38.300 × 0,128 = 4.902,40 €; a PUN 38.300 × 0,23082 × 1,1 = 9.724,45 €; differenza −4.822,05 €
    const aPun = 38300 * PUN_RIFERIMENTO * (1 + FATTORE_PERDITE_BT)
    expect(testoRiga(riga)).toBe(`${monthLabel()}38.3004.902,40 €${fmt(aPun)} €${fmtSign(4902.4 - aPun)} €`)
    expect(screen.getByText(t.history.ultimaSub(monthLabel()))).toBeTruthy()
    expect(screen.getByText(t.history.variazioneNd)).toBeTruthy()
    // la tabella scorre in orizzontale sul telefono: si raggiunge con il tasto Tab per farla scorrere
    expect(screen.getByRole('region', { name: t.history.tableTitle }).tabIndex).toBe(0)
  })

  it('salvare di nuovo nello stesso mese aggiorna la voce, e la variazione è rispetto al mese prima', async () => {
    const precedente = creaVoceStorico({ consumoAnnuo: 38300, prezzoAttuale: 0.2442, quotaFissaAttuale: 216 }, PUN_RIFERIMENTO, meseScorso())
    const { utente } = await avviaApp({ percorso: '/consumi/calcolo', azienda: AZIENDA, inputs: CONTRATTO, storico: [precedente] })

    await utente.click(screen.getByRole('button', { name: t.calc.salva(monthLabel()) }))
    const prezzo = screen.getByLabelText(t.calc.prezzoAttuale)
    await utente.clear(prezzo)
    await utente.type(prezzo, '0.15')
    await utente.click(screen.getByRole('button', { name: t.calc.salva(monthLabel()) }))

    await vaiA(utente, t.header.history)
    await attendiStorico()
    const righe = righeDellaTabella()
    expect(righe).toHaveLength(2) // mese scorso + questo mese, una sola volta
    const rigaDelMese = righe.find((r) => testoRiga(r).startsWith(monthLabel()))
    expect(testoRiga(rigaDelMese)).toContain('5.745,00 €') // 38.300 × 0,15: il secondo salvataggio
    // variazione: (5.745,00 − costo a PUN) − (38.300 × 0,2442 − costo a PUN) = 5.745,00 − 9.352,86 = −3.607,86 €
    expect(screen.getByText(`${fmtSign(-3607.86)} €`)).toBeTruthy()
    expect(screen.getByText(t.history.variazioneSub)).toBeTruthy()
  })

  it('cancellare lo storico chiede conferma; annullando resta, confermando si svuota', async () => {
    const precedente = creaVoceStorico({ consumoAnnuo: 38300, prezzoAttuale: 0.2442, quotaFissaAttuale: 216 }, PUN_RIFERIMENTO, meseScorso())
    const { utente } = await avviaApp({ percorso: '/consumi/storico', azienda: AZIENDA, inputs: CONTRATTO, storico: [precedente] })
    await attendiStorico()

    await utente.click(screen.getByRole('button', { name: t.history.cancella }))
    const conferma = () => screen.getByRole('dialog', { name: t.history.conferma })
    await utente.click(within(conferma()).getByRole('button', { name: t.history.annulla }))
    expect(righeDellaTabella()).toHaveLength(1)

    await utente.click(screen.getByRole('button', { name: t.history.cancella }))
    await utente.click(within(conferma()).getByRole('button', { name: t.history.cancella }))
    expect(screen.getByText(t.history.empty)).toBeTruthy()
  })
})

describe('messaggio "Salvato": il timer che lo nasconde', () => {
  /** Salva il mese e restituisce l'id del timer da 2 secondi che nasconde il messaggio */
  const salvaERestituisciTimer = async (utente, timer) => {
    const prima = timer.mock.calls.length
    await utente.click(screen.getByRole('button', { name: t.calc.salva(monthLabel()) }))
    const indice = timer.mock.calls.findIndex(([, ms], i) => i >= prima && ms === 2000)
    expect(indice).toBeGreaterThanOrEqual(0)
    return timer.mock.results[indice].value
  }

  it('chiudendo l\'app prima dei 2 secondi il timer viene annullato', async () => {
    const { utente } = await avviaApp({ percorso: '/consumi/storico', azienda: AZIENDA, inputs: CONTRATTO })
    await vaiA(utente, t.header.calc)
    const timer = vi.spyOn(globalThis, 'setTimeout')
    const annulla = vi.spyOn(globalThis, 'clearTimeout')
    const id = await salvaERestituisciTimer(utente, timer)
    chiudiApp()
    expect(annulla).toHaveBeenCalledWith(id)
  })

  it('un secondo salvataggio annulla il timer del primo: il messaggio resta 2 secondi dall\'ultimo', async () => {
    const { utente } = await avviaApp({ percorso: '/consumi/storico', azienda: AZIENDA, inputs: CONTRATTO })
    await vaiA(utente, t.header.calc)
    const timer = vi.spyOn(globalThis, 'setTimeout')
    const annulla = vi.spyOn(globalThis, 'clearTimeout')
    const primo = await salvaERestituisciTimer(utente, timer)
    await salvaERestituisciTimer(utente, timer)
    expect(annulla).toHaveBeenCalledWith(primo)
  })
})
