// @ts-check
/**
 * Storico del calcolatore: una stima annua per periodo (mese di salvataggio).
 *
 * Ogni voce è una stima ANNUA della differenza sull'energia rispetto al PUN:
 * sommare le voci darebbe un numero senza significato (tre salvataggi della
 * stessa situazione triplicherebbero il "risparmio"). Il riepilogo mostra quindi
 * l'ultima stima e l'andamento nel tempo.
 */

import { confrontoConPun } from './energia.js'
import { monthLabel } from '../utils/calc.js'

/**
 * Una voce dello storico. Le voci salvate con versioni precedenti possono non avere
 * periodo né versioneCalcolo.
 * @typedef {object} VoceStorico
 * @property {number} id
 * @property {string} [periodo] 'AAAA-MM'
 * @property {string} label
 * @property {number} consumoAnnuo kWh
 * @property {number} costoEnergiaAttuale €
 * @property {number} costoEnergiaPun €
 * @property {number} differenza €
 * @property {number} quotaFissa €
 * @property {number} [versioneCalcolo]
 */

/**
 * Versione del calcolo delle voci: 1 (senza campo) includeva la quota fissa nel confronto;
 * 2 confrontava con il PUN senza perdite di rete; 3 con PUN × (1 + perdite).
 */
export const VERSIONE_CALCOLO_STORICO = 3
export const MAX_PERIODI_STORICO = 24

/**
 * Periodo di una data, nel fuso dell'utente: '2026-03'.
 * @param {Date} data
 * @returns {string}
 */
export function periodoDi(data) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`
}

/**
 * La voce dello storico per gli input attuali del calcolatore.
 * @param {{ consumoAnnuo: number, prezzoAttuale: number, quotaFissaAttuale?: number }} inputs
 * @param {number} pun €/kWh
 * @param {Date} [data]
 * @returns {VoceStorico}
 */
export function creaVoceStorico({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale = 0 }, pun, data = new Date()) {
  const c = confrontoConPun({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale }, pun)
  /** @param {number} n */
  const euro = (n) => Math.round(n * 100) / 100
  return {
    id: data.getTime(),
    periodo: periodoDi(data),
    label: monthLabel(data),
    consumoAnnuo: Math.round(consumoAnnuo),
    costoEnergiaAttuale: euro(c.costoEnergiaAttuale),
    costoEnergiaPun: euro(c.costoEnergiaPun),
    differenza: euro(c.differenza),
    quotaFissa: euro(c.quotaFissaEsclusa),
    versioneCalcolo: VERSIONE_CALCOLO_STORICO,
  }
}

/**
 * Una voce è confrontabile con le altre solo se calcolata con il metodo attuale.
 * @param {Partial<VoceStorico> | null | undefined} voce
 * @returns {boolean}
 */
export function voceConfrontabile(voce) {
  return voce?.versioneCalcolo === VERSIONE_CALCOLO_STORICO
}

/** @param {VoceStorico} a @param {VoceStorico} b */
const stessoPeriodo = (a, b) => (a.periodo && b.periodo ? a.periodo === b.periodo : a.label === b.label)

/**
 * Aggiunge una voce sostituendo quella dello stesso periodo, se c'è. La più recente è la prima.
 * @param {VoceStorico[]} storico
 * @param {VoceStorico} voce
 * @returns {VoceStorico[]}
 */
export function registraNelloStorico(storico, voce) {
  return [voce, ...storico.filter((v) => !stessoPeriodo(v, voce))].slice(0, MAX_PERIODI_STORICO)
}

/**
 * - ultima: la stima più recente (null se non ce ne sono di confrontabili);
 * - andamento: le voci confrontabili in ordine cronologico;
 * - variazione: differenza tra l'ultima stima e la precedente (null con meno di due periodi);
 * - nonConfrontabili: voci salvate con il calcolo precedente, escluse da tutto il resto.
 * @param {VoceStorico[]} storico
 * @returns {{ ultima: VoceStorico | null, andamento: VoceStorico[], variazione: number | null, nonConfrontabili: number }}
 */
export function riepilogoStorico(storico) {
  const andamento = storico.filter(voceConfrontabile).sort((a, b) => a.periodo.localeCompare(b.periodo))
  const ultima = andamento.at(-1) ?? null
  const precedente = andamento.at(-2) ?? null
  return {
    ultima,
    andamento,
    variazione: ultima && precedente ? ultima.differenza - precedente.differenza : null,
    nonConfrontabili: storico.length - andamento.length,
  }
}
