import { creaValorePersistito, useValorePersistito } from '../store/persistito'

const valori = new Map()

/**
 * Come useState, ma salvato in localStorage e sincronizzato tra componenti e schede:
 * stesso meccanismo dello store dell'organizzazione (src/store/persistito.js).
 * Se lo storage non è disponibile l'app continua a funzionare in memoria.
 */
export function useStorage(key, initial) {
  if (!valori.has(key)) valori.set(key, creaValorePersistito(key, { iniziale: initial }))
  const persistito = valori.get(key)
  return [useValorePersistito(persistito), persistito.set]
}
