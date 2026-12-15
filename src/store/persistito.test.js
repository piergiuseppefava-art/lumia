import { describe, it, expect, vi } from 'vitest'
import { creaValorePersistito } from './persistito.js'
import { browserFinto } from './browser-finto.testutil.js'

describe('valore persistito in localStorage', () => {
  it('legge il valore salvato; senza valore usa una copia dell\'iniziale', () => {
    const { dati, nuovaScheda } = browserFinto()
    const iniziale = { lista: [] }
    const vuoto = creaValorePersistito('k', { iniziale, ...nuovaScheda() })
    expect(vuoto.get()).toEqual({ lista: [] })
    expect(vuoto.get()).not.toBe(iniziale)
    dati.set('k2', JSON.stringify({ lista: [1] }))
    expect(creaValorePersistito('k2', { iniziale, ...nuovaScheda() }).get()).toEqual({ lista: [1] })
  })

  it('set salva, avvisa chi ascolta e accetta una funzione di aggiornamento', () => {
    const { dati, nuovaScheda } = browserFinto()
    const v = creaValorePersistito('k', { iniziale: [], ...nuovaScheda() })
    const ascolta = vi.fn()
    v.subscribe(ascolta)
    v.set((lista) => [...lista, 'a'])
    expect(v.get()).toEqual(['a'])
    expect(JSON.parse(dati.get('k'))).toEqual(['a'])
    expect(ascolta).toHaveBeenCalledTimes(1)
  })

  it('get restituisce lo stesso oggetto finché il valore non cambia (requisito di useSyncExternalStore)', () => {
    const { nuovaScheda } = browserFinto()
    const v = creaValorePersistito('k', { iniziale: { a: 1 }, ...nuovaScheda() })
    expect(v.get()).toBe(v.get())
  })

  it('quando un\'altra scheda scrive la stessa chiave, il valore si aggiorna e chi ascolta viene avvisato', () => {
    const { nuovaScheda } = browserFinto()
    const a = creaValorePersistito('k', { iniziale: [], ...nuovaScheda() })
    const b = creaValorePersistito('k', { iniziale: [], ...nuovaScheda() })
    const ascoltaB = vi.fn()
    b.subscribe(ascoltaB)
    a.set(['dalla scheda A'])
    expect(b.get()).toEqual(['dalla scheda A'])
    expect(ascoltaB).toHaveBeenCalledTimes(1)
  })

  it('ignora le altre chiavi; se lo storage viene svuotato torna all\'iniziale', () => {
    const { nuovaScheda } = browserFinto()
    const schedaA = nuovaScheda()
    const altra = creaValorePersistito('altra', { iniziale: 0, ...schedaA })
    const b = creaValorePersistito('k', { iniziale: 0, ...nuovaScheda() })
    b.set(5)
    const ascoltaB = vi.fn()
    b.subscribe(ascoltaB)
    altra.set(1)
    expect(ascoltaB).not.toHaveBeenCalled()
    schedaA.storage.clear()
    expect(b.get()).toBe(0)
  })

  it('applica la migrazione anche ai valori che arrivano da un\'altra scheda', () => {
    const { nuovaScheda } = browserFinto()
    const leggi = (v) => ({ versioneVecchia: false, ...v })
    const a = nuovaScheda()
    const b = creaValorePersistito('k', { iniziale: {}, leggi, ...nuovaScheda() })
    a.storage.setItem('k', JSON.stringify({ nome: 'X' }))
    expect(b.get()).toEqual({ versioneVecchia: false, nome: 'X' })
  })

  it('storage non disponibile o dati corrotti: funziona in memoria, senza eccezioni', () => {
    const rotto = {
      getItem: () => { throw new Error('SecurityError') },
      setItem: () => { throw new Error('QuotaExceededError') },
      removeItem: () => { throw new Error('SecurityError') },
    }
    const avviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const v = creaValorePersistito('k', { iniziale: [], storage: rotto, finestra: new EventTarget() })
    v.set(['in memoria'])
    expect(v.get()).toEqual(['in memoria'])
    v.rimuovi()
    expect(v.get()).toEqual([])
    avviso.mockRestore()

    const { dati, nuovaScheda } = browserFinto()
    dati.set('k', '{non json')
    expect(creaValorePersistito('k', { iniziale: [], ...nuovaScheda() }).get()).toEqual([])
  })
})

describe('sola lettura', () => {
  it('in sola lettura le modifiche restano in memoria e non sovrascrivono lo storage', () => {
    const { dati, nuovaScheda } = browserFinto()
    dati.set('k', JSON.stringify(['dati della versione nuova']))
    const v = creaValorePersistito('k', { iniziale: [], solaLettura: () => true, ...nuovaScheda() })
    v.set(['modifica'])
    expect(v.get()).toEqual(['modifica'])
    expect(JSON.parse(dati.get('k'))).toEqual(['dati della versione nuova'])
    v.rimuovi()
    expect(dati.has('k')).toBe(true)
  })
})
