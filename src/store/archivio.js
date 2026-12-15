/**
 * Versione dei dati salvati e aggiornamenti tra versioni.
 *
 * Un solo numero di versione vale per localStorage (chiave `eb_versione`) e per il file
 * di backup (`_version`). Ogni cambio di formato dei dati salvati aggiunge un passaggio
 * alla tabella AGGIORNAMENTI: una funzione pura da versione n a n + 1, con un test.
 * All'avvio (preparaArchivio) e all'import di un backup i dati passano dagli stessi
 * passaggi, dalla loro versione a quella corrente.
 *
 * Versione 1: tutti i dati salvati prima che la versione esistesse (anche i backup con
 * `_version: 1`). Erano stati salvati in momenti diversi, quindi ogni passaggio deve
 * funzionare anche su dati che hanno già il formato nuovo (idempotente).
 * I passaggi usano i valori del formato di allora, scritti per esteso, non le costanti
 * correnti dell'app: se una costante cambia, i dati vecchi devono aggiornarsi allo stesso modo.
 *
 * Dati di una versione più nuova di quella conosciuta (un'altra scheda o un altro
 * dispositivo con un'app più recente): non si toccano, l'app lavora in sola lettura.
 */

import { migraConsumoDichiarato } from '../domain/stato-calcolatore.js'

export const VERSIONE_DATI = 7
export const CHIAVE_VERSIONE = 'eb_versione'
export const CHIAVI_DATI = { organization: 'eb_organization', inputs: 'eb_inputs', history: 'eb_history' }

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const conOrganizzazione = (dati, fn) => (isObj(dati.organization) ? { ...dati, organization: fn(dati.organization) } : dati)
const conInputs = (dati, fn) => (isObj(dati.inputs) ? { ...dati, inputs: fn(dati.inputs) } : dati)

/** Da versione n a n + 1. Dati: { organization, inputs, history }, ciascuno null se assente. */
export const AGGIORNAMENTI = {
  // Consumo annuo del profilo: prima che esistesse la fonte, il consumo di una bolletta
  // (di solito un mese) veniva salvato come annuo. Senza fonte è "da verificare" (punto 1.1)
  1: (dati) => conOrganizzazione(dati, (org) => ({ ...org, ...migraConsumoDichiarato(org) })),

  // Score ESG: senza scoringVersion è del metodo iniziale (1), non confrontabile con il 2 (punto 1.2)
  2: (dati) => conOrganizzazione(dati, (org) => {
    if (!isObj(org.esg)) return org
    const versione = (score) => (isObj(score) && !Number.isInteger(score.scoringVersion) ? { ...score, scoringVersion: 1 } : score)
    const { esg } = org
    return {
      ...org,
      esg: {
        ...esg,
        ...('score' in esg ? { score: versione(esg.score) } : {}),
        ...(Array.isArray(esg.storico) ? { storico: esg.storico.map((s) => (isObj(s) ? { ...s, score: versione(s.score) } : s)) } : {}),
        ...(isObj(esg.ultimoReport) ? { ultimoReport: { ...esg.ultimoReport, score: versione(esg.ultimoReport.score) } } : {}),
      },
    }
  }),

  // Storico: il primo formato (kWh e costi mensili per fascia) non è confrontabile e si azzera.
  // Le voci con costoAttuale (calcolo con quota fissa) restano, mostrate come non confrontabili (punto 1.4)
  3: (dati) => {
    if (!Array.isArray(dati.history)) return dati
    // Le voci che non sono oggetti sono spazzatura, scartata dalla verifica dei tipi: non azzerano lo storico
    const primoFormato = dati.history.some((h) => isObj(h) && h.costoAttuale === undefined && h.costoEnergiaAttuale === undefined)
    return primoFormato ? { ...dati, history: [] } : dati
  },

  // Quota fissa: prima che esistesse l'origine, 180 € era il valore predefinito, un altro valore dell'utente
  4: (dati) => conInputs(dati, (inputs) => (['predefinita', 'utente', 'bolletta', 'da_inserire'].includes(inputs.quotaFissaOrigine)
    ? inputs
    : { ...inputs, quotaFissaOrigine: inputs.quotaFissaAttuale === 180 ? 'predefinita' : 'utente' })),

  // Valori del contratto "da inserire" (bolletta nuova senza quel dato): elenco vuoto per i dati di prima
  5: (dati) => conInputs(dati, (inputs) => (Array.isArray(inputs.daInserire) ? inputs : { ...inputs, daInserire: [] })),

  // Valori di esempio: i valori predefiniti di allora (consumo 15.000 kWh senza fonte, prezzo
  // 0,18 non letto da una bolletta, quota fissa "predefinita") non sono dati dell'azienda.
  // Un utente che avesse scritto proprio 15.000 o 0,18 se li vede marcati come esempio:
  // meglio un verdetto in meno che un verdetto su numeri inventati
  6: (dati) => conInputs(dati, (inputs) => {
    if (Array.isArray(inputs.valoriEsempio)) return inputs
    const esempio = {
      consumoAnnuo: inputs.consumoAnnuo === 15000 && !inputs.fonteConsumo,
      prezzoAttuale: inputs.prezzoAttuale === 0.18 && !inputs.prezzoBolletta,
      quotaFissaAttuale: inputs.quotaFissaOrigine === 'predefinita',
    }
    return {
      ...inputs,
      valoriEsempio: Object.keys(esempio).filter((campo) => esempio[campo]),
      ...(esempio.quotaFissaAttuale ? { quotaFissaOrigine: null } : {}),
    }
  }),
}

/** Applica i passaggi da `versione` a VERSIONE_DATI. */
export function aggiornaDati(dati, versione) {
  let risultato = { organization: null, inputs: null, history: null, ...dati }
  for (let v = versione; v < VERSIONE_DATI; v++) risultato = AGGIORNAMENTI[v](risultato)
  return risultato
}

/** Versione dei dati in localStorage: senza numero sono dati di prima (1), o nessun dato (corrente). */
function versioneSalvata(storage) {
  const testo = storage.getItem(CHIAVE_VERSIONE)
  if (testo === null) {
    const ciSonoDati = Object.values(CHIAVI_DATI).some((k) => storage.getItem(k) !== null)
    return ciSonoDati ? 1 : VERSIONE_DATI
  }
  const n = Number(testo)
  return Number.isInteger(n) && n >= 1 ? n : 1
}

/**
 * All'avvio, prima che qualunque valore venga letto: porta i dati alla versione corrente.
 * Prima si scrivono i dati e poi la versione: se il browser si chiude a metà, al prossimo
 * avvio i passaggi si ripetono (sono idempotenti).
 */
export function preparaArchivio(storage) {
  try {
    if (!storage) return { versione: VERSIONE_DATI, solaLettura: false }
    const versione = versioneSalvata(storage)
    if (versione > VERSIONE_DATI) return { versione, solaLettura: true }
    if (versione < VERSIONE_DATI) {
      const leggi = (k) => {
        try {
          return JSON.parse(storage.getItem(k))
        } catch {
          return null // dato corrotto: lo gestisce chi lo legge (valore iniziale)
        }
      }
      const dati = aggiornaDati(Object.fromEntries(Object.entries(CHIAVI_DATI).map(([nome, k]) => [nome, leggi(k)])), versione)
      for (const [nome, k] of Object.entries(CHIAVI_DATI)) {
        if (dati[nome] !== null) storage.setItem(k, JSON.stringify(dati[nome]))
      }
    }
    storage.setItem(CHIAVE_VERSIONE, String(VERSIONE_DATI))
    return { versione: VERSIONE_DATI, solaLettura: false }
  } catch {
    // storage non disponibile: l'app lavora in memoria
    return { versione: VERSIONE_DATI, solaLettura: false }
  }
}

/**
 * Stato dell'archivio di questa scheda, come store esterno per useSyncExternalStore.
 * Se un'altra scheda con un'app più recente porta i dati a una versione più nuova,
 * questa scheda passa in sola lettura per non sovrascriverli con il formato vecchio.
 */
export function creaStatoArchivio({ storage = globalThis.localStorage, finestra = globalThis.window } = {}) {
  let stato = preparaArchivio(storage)
  const ascoltatori = new Set()
  finestra?.addEventListener('storage', (evento) => {
    if (evento.key !== CHIAVE_VERSIONE) return
    const n = Number(evento.newValue)
    if (Number.isInteger(n) && n > VERSIONE_DATI && !stato.solaLettura) {
      stato = { versione: n, solaLettura: true }
      ascoltatori.forEach((fn) => fn())
    }
  })
  return {
    get: () => stato,
    subscribe(fn) {
      ascoltatori.add(fn)
      return () => ascoltatori.delete(fn)
    },
  }
}

/** Lo stato dell'archivio dell'app, preparato una volta al caricamento del modulo. */
export const statoArchivio = creaStatoArchivio()
