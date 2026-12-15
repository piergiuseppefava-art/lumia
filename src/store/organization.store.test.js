import { describe, it, expect } from 'vitest'
import { creaOrganizationStore } from './organization.store.js'
import { browserFinto } from './browser-finto.testutil.js'

describe('store dell\'organizzazione con più schede aperte', () => {
  it('una scheda che scrive dopo un\'altra non cancella le sue modifiche', () => {
    // Prima: ogni scheda teneva in memoria la propria copia e salvava tutto l'oggetto,
    // quindi la seconda scrittura cancellava la CER aggiunta nell'altra scheda.
    const { dati, nuovaScheda } = browserFinto()
    const schedaA = creaOrganizationStore(nuovaScheda())
    const schedaB = creaOrganizationStore(nuovaScheda())
    schedaA.addCER({ nome: 'CER Valle' })
    schedaB.addBolletta({ id: 'b1', f1: 100, f2: 50, f3: 50 })
    const salvato = JSON.parse(dati.get('eb_organization'))
    expect(salvato.cerAssociate.map((c) => c.nome)).toEqual(['CER Valle'])
    expect(salvato.bollette.map((b) => b.id)).toEqual(['b1'])
    expect(schedaA.get().bollette.map((b) => b.id)).toEqual(['b1'])
  })

  it('i dati di un\'altra scheda passano dalla stessa migrazione del caricamento', () => {
    const { nuovaScheda } = browserFinto()
    const altra = nuovaScheda()
    const store = creaOrganizationStore(nuovaScheda())
    altra.storage.setItem('eb_organization', JSON.stringify({ nome: 'Vecchio salvataggio' }))
    expect(store.get().nome).toBe('Vecchio salvataggio')
    expect(store.get().esg).toEqual({ risposte: {}, score: null, ultimoReport: null, storico: [] })
    expect(store.get().cerAssociate).toEqual([])
  })

  it('reset in una scheda azzera anche le altre', () => {
    const { nuovaScheda } = browserFinto()
    const schedaA = creaOrganizationStore(nuovaScheda())
    const schedaB = creaOrganizationStore(nuovaScheda())
    schedaA.setIdentita({ nome: 'Officina', partitaIva: '', settoreAteco: 'C', numeroDipendenti: 5 })
    expect(schedaB.get().nome).toBe('Officina')
    schedaA.reset()
    expect(schedaB.get().nome).toBe('')
  })

  it('subscribe e get sono funzioni stabili, utilizzabili direttamente da useSyncExternalStore', () => {
    const { nuovaScheda } = browserFinto()
    const store = creaOrganizationStore(nuovaScheda())
    const { subscribe, get } = store
    expect(get()).toBe(store.get())
    const stop = subscribe(() => {})
    expect(typeof stop).toBe('function')
  })
})
