/**
 * Codice di accesso all'AI inserito dal visitatore. Resta solo in sessionStorage: sparisce
 * chiudendo la scheda, non finisce in localStorage, nei backup o nello storico. Il server
 * lo verifica a ogni richiesta (api/_lib/accesso.js): il browser non sa se è valido.
 */
const CHIAVE = 'lumia_codice_accesso'
let inMemoria = '' // se sessionStorage non è disponibile (es. alcune modalità private)

export function leggiCodiceAccesso() {
  try {
    return sessionStorage.getItem(CHIAVE) ?? ''
  } catch {
    return inMemoria
  }
}

export function salvaCodiceAccesso(codice) {
  const pulito = String(codice ?? '').trim()
  inMemoria = pulito
  try {
    if (pulito) sessionStorage.setItem(CHIAVE, pulito)
    else sessionStorage.removeItem(CHIAVE)
  } catch {
    // resta il valore in memoria, valido finché la pagina è aperta
  }
}
