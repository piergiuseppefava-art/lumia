// @ts-check
/**
 * Scoring ESG. Funzioni pure, usate sia dal client sia dal server
 * (api/_lib/prompts.js ricalcola lo score con la stessa funzione).
 *
 * Le soglie di ogni indicatore stanno nel catalogo (src/data/esg-indicators.js),
 * accanto alla domanda; qui c'è solo il modo di applicarle.
 */

import { ESG_INDICATORS, DOMANDA_DI_CONTESTO } from '../data/esg-indicators.js'

/** @typedef {import('../data/esg-indicators.js').Indicatore} Indicatore */
/** Risposte al questionario, per id dell'indicatore. @typedef {Record<string, unknown>} Risposte */
/**
 * @typedef {object} ScoreEsg
 * @property {number} E
 * @property {number} S
 * @property {number} G
 * @property {number} total
 * @property {string} classe da A a E
 * @property {number} scoringVersion
 */

/**
 * Versione del metodo di calcolo. Va incrementata ogni volta che cambiano
 * soglie, pesi o regole: score di versioni diverse non sono confrontabili.
 * 1 = metodo iniziale (senza versione salvata); 2 = direzioni, soglie e non applicabilità.
 */
export const SCORING_VERSION = 2

/**
 * Soglie delle classi sul punteggio totale (0-100).
 * @type {Array<[string, number]>}
 */
export const CLASSI_ESG = [['A', 85], ['B', 70], ['C', 55], ['D', 40]]

/** Quota dei punti per un dato ambientale dichiarato (metodo 'trasparenza'). */
const QUOTA_TRASPARENZA = 0.5

/** @param {unknown} v */
const isRisposta = (v) => v !== undefined && v !== null && v !== ''

/** @param {Risposte} risposte @returns {number | null} */
function numeroDipendenti(risposte) {
  const n = Number(risposte.S01)
  return Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Perché un indicatore non entra nel calcolo, oppure null se ci entra:
 * - 'contesto': non si applica all'organizzazione (es. domande sul CdA con amministratore unico);
 * - 'dipendenti_mancanti': indicatore rapportato ai dipendenti, ma S01 non è compilato.
 * @param {Indicatore} ind
 * @param {Risposte} risposte
 * @returns {'contesto' | 'dipendenti_mancanti' | null}
 */
export function motivoNonApplicabile(ind, risposte) {
  if (ind.nonApplicabileSe && Object.entries(ind.nonApplicabileSe).some(([id, v]) => risposte[id] === v)) {
    return 'contesto'
  }
  if (ind.scoring?.perDipendenti && numeroDipendenti(risposte) === null) return 'dipendenti_mancanti'
  return null
}

/**
 * Interpolazione lineare a tratti; fuori dall'intervallo vale il punto più vicino.
 * @param {Array<[number, number]>} punti
 * @param {number} x
 * @returns {number}
 */
function curva(punti, x) {
  if (x <= punti[0][0]) return punti[0][1]
  for (let i = 1; i < punti.length; i++) {
    const [x1, y1] = punti[i]
    if (x <= x1) {
      const [x0, y0] = punti[i - 1]
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0)
    }
  }
  return punti.at(-1)[1]
}

/**
 * Frazione dei punti (0-1) per una risposta data a un indicatore applicabile.
 * @param {Indicatore} ind
 * @param {unknown} valore
 * @param {Risposte} risposte
 * @returns {number}
 */
function frazione(ind, valore, risposte) {
  if (ind.type === 'boolean') {
    const si = valore === true
    return (ind.invertScore ? !si : si) ? 1 : 0
  }
  const { metodo, punti, perDipendenti } = ind.scoring
  switch (metodo) {
    case 'trasparenza':
      return Number.isFinite(Number(valore)) ? QUOTA_TRASPARENZA : 0
    case 'scala': {
      const idx = ind.options.indexOf(/** @type {string} */ (valore))
      return idx >= 0 ? idx / (ind.options.length - 1) : 0
    }
    case 'curva': {
      let x = Number(valore)
      if (!Number.isFinite(x)) return 0
      if (perDipendenti) x = (x / numeroDipendenti(risposte)) * perDipendenti
      return curva(punti, x)
    }
    default:
      return 0
  }
}

/**
 * Score ESG: { E, S, G, total, classe, scoringVersion }.
 *
 * Regola unica per ogni indicatore:
 * - non applicabile → escluso dal calcolo (non conta nel massimo);
 * - applicabile ma senza risposta → 0 punti (conta nel massimo);
 * - risposta → peso × 10 × frazione dei punti.
 * @param {Risposte} risposte
 * @returns {ScoreEsg}
 */
export function calcolaScoreESG(risposte) {
  /** @type {Record<'E' | 'S' | 'G', { punti: number, max: number }>} */
  const categorie = { E: { punti: 0, max: 0 }, S: { punti: 0, max: 0 }, G: { punti: 0, max: 0 } }

  for (const ind of ESG_INDICATORS) {
    if (ind.weight === 0 || motivoNonApplicabile(ind, risposte)) continue
    const maxPunti = ind.weight * 10
    categorie[ind.category].max += maxPunti
    const valore = risposte[ind.id]
    if (!isRisposta(valore)) continue
    const f = frazione(ind, valore, risposte)
    categorie[ind.category].punti += maxPunti * Math.min(Math.max(Number.isFinite(f) ? f : 0, 0), 1)
  }

  /** @param {{ punti: number, max: number }} categoria */
  const pct = ({ punti, max }) => (max > 0 ? Math.round((punti / max) * 100) : 0)
  const E = pct(categorie.E)
  const S = pct(categorie.S)
  const G = pct(categorie.G)
  const total = Math.round((E + S + G) / 3)
  const classe = CLASSI_ESG.find(([, soglia]) => total >= soglia)?.[0] ?? 'E'

  return { E, S, G, total, classe, scoringVersion: SCORING_VERSION }
}

/**
 * Indicatori da compilare: esclude quelli che non si applicano all'organizzazione e la
 * domanda di contesto G00 (organo amministrativo), che non è un indicatore: decide solo
 * quali altre domande si applicano. Così il conteggio è sui 40 indicatori dichiarati in home.
 * S01 (dipendenti) invece è un indicatore, anche se non dà punti.
 * @param {Indicatore} ind
 * @param {Risposte} risposte
 * @returns {boolean}
 */
function daContare(ind, risposte) {
  return ind.id !== DOMANDA_DI_CONTESTO && motivoNonApplicabile(ind, risposte) !== 'contesto'
}

/**
 * Quanti indicatori ci sono da compilare, con queste risposte (vedi daContare).
 * @param {Risposte} risposte
 * @returns {number}
 */
export function contaDomande(risposte) {
  return ESG_INDICATORS.filter((ind) => daContare(ind, risposte)).length
}

/**
 * Risposte date agli indicatori da compilare.
 * @param {Risposte} risposte
 * @returns {number}
 */
export function contaRisposte(risposte) {
  return ESG_INDICATORS.filter((ind) => isRisposta(risposte[ind.id]) && daContare(ind, risposte)).length
}

/**
 * Uno score è confrontabile con quelli attuali solo se calcolato con lo stesso metodo.
 * @param {{ scoringVersion?: number } | null | undefined} score
 * @returns {boolean}
 */
export function scoreConfrontabile(score) {
  return score?.scoringVersion === SCORING_VERSION
}
