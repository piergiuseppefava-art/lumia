import { useSyncExternalStore } from 'react'
import { statoArchivio } from './archivio'

/**
 * Un valore salvato in localStorage, unico meccanismo di persistenza dell'app
 * (store dell'organizzazione e useStorage).
 *
 * - Una sola copia in memoria per chiave, condivisa da tutti i componenti: React la legge
 *   con useSyncExternalStore, quindi ogni componente vede sempre lo stesso valore.
 * - Più schede: il browser avvisa le ALTRE schede con l'evento `storage` quando una
 *   scrive; qui si rilegge il valore (passando dalla stessa migrazione `leggi`), così
 *   una scheda non sovrascrive con dati vecchi le modifiche fatte in un'altra.
 * - Se localStorage non è disponibile (navigazione privata, quota piena) o contiene dati
 *   corrotti, l'app continua a funzionare in memoria.
 *
 * - Sola lettura (dati di una versione più nuova dell'app, vedi archivio.js): le modifiche
 *   restano in memoria e non sovrascrivono lo storage.
 *
 * `storage`, `finestra` e `solaLettura` si possono sostituire nei test (vedi browser-finto.testutil.js).
 */
export function creaValorePersistito(chiave, {
  iniziale,
  leggi = (v) => v,
  storage = globalThis.localStorage,
  finestra = globalThis.window,
  solaLettura = () => statoArchivio.get().solaLettura,
} = {}) {
  const valoreIniziale = () => structuredClone(iniziale)
  const ascoltatori = new Set()

  const daStorage = () => {
    try {
      const testo = storage?.getItem(chiave)
      return testo == null ? valoreIniziale() : leggi(JSON.parse(testo))
    } catch {
      return valoreIniziale()
    }
  }

  let valore = daStorage()
  const avvisa = () => ascoltatori.forEach((fn) => fn())

  // key null: un'altra scheda ha svuotato tutto lo storage
  finestra?.addEventListener('storage', (evento) => {
    if (evento.key !== chiave && evento.key !== null) return
    valore = daStorage()
    avvisa()
  })

  return {
    get: () => valore,
    set(nuovo) {
      valore = typeof nuovo === 'function' ? nuovo(valore) : nuovo
      try {
        if (!solaLettura()) storage?.setItem(chiave, JSON.stringify(valore))
      } catch (err) {
        console.warn(`[storage] impossibile salvare "${chiave}"`, err)
      }
      avvisa()
    },
    rimuovi() {
      try {
        if (!solaLettura()) storage?.removeItem(chiave)
      } catch {
        // storage non disponibile: il valore in memoria viene comunque azzerato
      }
      valore = valoreIniziale()
      avvisa()
    },
    subscribe(fn) {
      ascoltatori.add(fn)
      return () => ascoltatori.delete(fn)
    },
  }
}

/** Il valore corrente, con ri-render quando cambia (in questa scheda o in un'altra). */
export function useValorePersistito(persistito) {
  return useSyncExternalStore(persistito.subscribe, persistito.get, persistito.get)
}
