// @ts-check
/**
 * Confronto con le offerte del catalogo (public/data/offerte.json, generato da
 * scripts/importa-offerte.js dai dati aperti del Portale Offerte).
 *
 * Tutti i costi sono sulla stessa base del prezzo dell'utente (regola A):
 * energia al lordo delle perdite di rete, senza dispacciamento.
 */

import { FATTORE_PERDITE_BT } from './energia.js'

/**
 * Un'offerta del catalogo (public/data/offerte.json).
 * @typedef {object} Offerta
 * @property {string} id
 * @property {string} fornitore
 * @property {string} nome
 * @property {'fissa' | 'indicizzata'} tipo
 * @property {'mercato_libero' | 'placet'} [formula] solo per le indicizzate
 * @property {string} [fasce]
 * @property {number} prezzoEnergia €/kWh; per le indicizzate lo spread (o α per le PLACET)
 * @property {Array<{ nome: string, prezzo: number }>} [componentiEnergia]
 * @property {number} quotaFissaAnnua €/anno
 * @property {number} [durataMesi]
 * @property {string} [validaFino] AAAA-MM-GG
 * @property {string} [url]
 * @property {boolean} [verde]
 * @property {boolean} [dispacciamentoProprio]
 * @property {number} [potenzaMin] kW
 * @property {number} [potenzaMax] kW
 * @property {boolean} [conSconti]
 * @property {number} [consumoMin] kWh/anno
 * @property {number} [consumoMax] kWh/anno
 * @property {boolean} [spreadNonIndicato]
 */
/** Un'offerta valida con il suo costo annuo (€). @typedef {Offerta & { costoAnnuo: number }} OffertaConCosto */
/**
 * Una riga della classifica: l'offerta più economica, le altre con lo stesso nome e gli
 * altri nomi con le stesse condizioni (vedi raggruppaVarianti).
 * @typedef {OffertaConCosto & { varianti: OffertaConCosto[], altriNomi: Array<{ id: string, nome: string, url?: string }> }} RigaOfferta
 */
/**
 * I dati dell'utente che decidono se un'offerta è sottoscrivibile.
 * @typedef {{ consumoAnnuo: number, potenzaImpegnata?: number | null, oggi: string }} ContestoOfferte
 */

/**
 * "Fornitore — Nome", con la nota se lo spread non è indicato nella fonte: un'offerta
 * così non deve mai comparire (tanto meno come "migliore") senza l'avvertenza.
 * @param {Offerta} offerta
 * @param {string} notaSpreadNonIndicato testo della nota, nella lingua dell'utente
 * @returns {string}
 */
export function etichettaOfferta(offerta, notaSpreadNonIndicato) {
  const nome = `${offerta.fornitore} — ${offerta.nome}`
  return offerta.spreadNonIndicato ? `${nome} (${notaSpreadNonIndicato})` : nome
}

/**
 * Contratto attuale contro la migliore offerta valida: usato dall'avviso contratto e dal
 * riquadro "Risparmio potenziale", così i due numeri coincidono sempre.
 * Costo attuale sulla stessa base delle offerte: consumo × prezzo (regola A) + quota fissa di vendita.
 * @param {{ consumoAnnuo: number, prezzoAttuale: number, quotaFissaAttuale?: number }} inputs
 * @param {OffertaConCosto | null | undefined} migliore
 * @returns {{ costoAttuale: number, risparmioAnno: number } | null} € all'anno
 */
export function confrontoContrattoAttuale({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale = 0 }, migliore) {
  if (!migliore) return null
  const costoAttuale = consumoAnnuo * prezzoAttuale + quotaFissaAttuale
  return { costoAttuale, risparmioAnno: costoAttuale - migliore.costoAnnuo }
}

/**
 * PUN medio (€/kWh, senza perdite) sotto il quale la migliore indicizzata costa meno
 * della migliore fissa, per il consumo dell'utente.
 *
 * Il costo di ogni indicizzata cresce con il PUN con la stessa pendenza, consumo × (1 + λ),
 * sia per il mercato libero sia per le PLACET: la migliore indicizzata è quindi la stessa
 * a qualunque PUN, e il pareggio con la fissa (che non dipende dal PUN) è un solo valore:
 *   PUN* = (costo fissa − costo indicizzata con PUN 0) / (consumo × (1 + λ))
 * Se è ≤ 0 la fissa conviene a qualunque PUN.
 * @param {number} consumoAnnuo kWh
 * @param {Offerta | null} migliorFissa
 * @param {Offerta | null} migliorIndicizzata
 * @param {number} [perdite] fattore di perdita (λ)
 * @returns {number | null} €/kWh
 */
export function punDiPareggio(consumoAnnuo, migliorFissa, migliorIndicizzata, perdite = FATTORE_PERDITE_BT) {
  if (!consumoAnnuo || !migliorFissa || !migliorIndicizzata) return null
  const costoFissa = costoAnnuoOfferta(consumoAnnuo, migliorFissa, 0, perdite)
  const costoIndicizzataPunZero = costoAnnuoOfferta(consumoAnnuo, migliorIndicizzata, 0, perdite)
  return (costoFissa - costoIndicizzataPunZero) / (consumoAnnuo * (1 + perdite))
}

/** Righe mostrate nella classifica, dopo i filtri. */
export const OFFERTE_MOSTRATE = 20

/**
 * Prezzo dell'energia in €/kWh, secondo la formula della fonte:
 * - fissa: il prezzo del Portale, già comprensivo delle perdite;
 * - indicizzata del mercato libero: (1 + λ) · PUN + spread (lo spread include già le perdite);
 * - indicizzata PLACET: (1 + λ) · (PUN + α) (α è al netto delle perdite).
 * @param {Offerta} offerta
 * @param {number} pun €/kWh
 * @param {number} [perdite]
 * @returns {number}
 */
export function prezzoEnergiaOfferta(offerta, pun, perdite = FATTORE_PERDITE_BT) {
  if (offerta.tipo === 'fissa') return offerta.prezzoEnergia
  if (offerta.formula === 'placet') return (1 + perdite) * (pun + offerta.prezzoEnergia)
  return (1 + perdite) * pun + offerta.prezzoEnergia
}

/**
 * Costo annuo dell'offerta (energia + quota fissa), sulla base del prezzo dell'utente.
 * @param {number} consumoAnnuo kWh
 * @param {Offerta} offerta
 * @param {number} pun €/kWh
 * @param {number} [perdite]
 * @returns {number} €
 */
export function costoAnnuoOfferta(consumoAnnuo, offerta, pun, perdite = FATTORE_PERDITE_BT) {
  return consumoAnnuo * prezzoEnergiaOfferta(offerta, pun, perdite) + offerta.quotaFissaAnnua
}

/**
 * Data di oggi nel fuso dell'utente, AAAA-MM-GG (confrontabile con validaFino).
 * @param {Date} [data]
 * @returns {string}
 */
export function oggiIso(data = new Date()) {
  /** @param {number} n */
  const due = (n) => String(n).padStart(2, '0')
  return `${data.getFullYear()}-${due(data.getMonth() + 1)}-${due(data.getDate())}`
}

/** Oltre questo numero di giorni la pagina Offerte avvisa che il catalogo è vecchio. */
export const GIORNI_CATALOGO_AGGIORNATO = 14

/**
 * Giorni interi tra due date AAAA-MM-GG (in UTC: il cambio dell'ora legale non conta).
 * @param {string} dataImportazione
 * @param {string} oggi
 * @returns {number}
 */
export function giorniDalCatalogo(dataImportazione, oggi) {
  /** @param {string} iso */
  const giorno = (iso) => Date.UTC(.../** @type {[number, number, number]} */ (iso.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))))
  return Math.round((giorno(oggi) - giorno(dataImportazione)) / 86_400_000)
}

/**
 * Il catalogo ha più di GIORNI_CATALOGO_AGGIORNATO giorni?
 * @param {string} dataImportazione AAAA-MM-GG
 * @param {string} oggi AAAA-MM-GG
 * @returns {boolean}
 */
export function catalogoDaAggiornare(dataImportazione, oggi) {
  return giorniDalCatalogo(dataImportazione, oggi) > GIORNI_CATALOGO_AGGIORNATO
}

/**
 * Perché un'offerta non è sottoscrivibile dall'utente, oppure null.
 * La potenza si controlla solo se nota (estratta dalla bolletta o inserita).
 * @param {Offerta} offerta
 * @param {ContestoOfferte} ctx
 * @returns {'scaduta' | 'consumo' | 'potenza' | null}
 */
export function motivoNonApplicabile(offerta, { consumoAnnuo, potenzaImpegnata = null, oggi }) {
  if (offerta.validaFino && offerta.validaFino < oggi) return 'scaduta'
  if (offerta.consumoMin && consumoAnnuo < offerta.consumoMin) return 'consumo'
  if (offerta.consumoMax && consumoAnnuo > offerta.consumoMax) return 'consumo'
  if (potenzaImpegnata) {
    if (offerta.potenzaMin && potenzaImpegnata < offerta.potenzaMin) return 'potenza'
    if (offerta.potenzaMax && potenzaImpegnata > offerta.potenzaMax) return 'potenza'
  }
  return null
}

/**
 * Limiti di potenza da segnalare: solo se l'offerta ne ha e la potenza dell'utente non è nota.
 * @param {Offerta} offerta
 * @param {number | null | undefined} potenzaImpegnata kW
 * @returns {{ min: number | undefined, max: number | undefined } | null}
 */
export function notaPotenza(offerta, potenzaImpegnata) {
  if (potenzaImpegnata) return null
  if (!offerta.potenzaMin && !offerta.potenzaMax) return null
  return { min: offerta.potenzaMin, max: offerta.potenzaMax }
}

/**
 * Offerte applicabili con il loro costo annuo, dalla più economica.
 * @param {Offerta[]} offerte
 * @param {ContestoOfferte} ctx
 * @param {number} pun €/kWh
 * @returns {OffertaConCosto[]}
 */
export function offerteValide(offerte, ctx, pun) {
  return offerte
    .filter((o) => motivoNonApplicabile(o, ctx) === null)
    .map((o) => ({ ...o, costoAnnuo: costoAnnuoOfferta(ctx.consumoAnnuo, o, pun) }))
    .sort((a, b) => a.costoAnnuo - b.costoAnnuo || a.id.localeCompare(b.id))
}

/** @param {string} testo */
const normalizza = (testo) => testo.trim().toLowerCase().replace(/\s+/g, ' ')
/** @param {Offerta} o */
const chiaveVariante = (o) => normalizza(`${o.fornitore}\u0000${o.nome}`)

/** Campi che non sono condizioni dell'offerta: identificativo, nome, sito, e quelli calcolati dall'app. */
const NON_CONDIZIONI = new Set(['id', 'nome', 'url', 'costoAnnuo', 'varianti', 'altriNomi'])

/**
 * Chiave delle condizioni: fornitore e tutti i campi di prezzo, durata e limiti.
 * Si escludono i campi che NON sono condizioni (non si elencano quelli che lo sono):
 * un campo aggiunto in futuro al catalogo conta come condizione, finché non si decide il contrario.
 * @param {Offerta} offerta
 * @returns {string}
 */
export function chiaveCondizioni(offerta) {
  return JSON.stringify(Object.keys(offerta)
    .filter((k) => !NON_CONDIZIONI.has(k))
    .sort()
    .map((k) => [k, offerta[/** @type {keyof Offerta} */ (k)]]))
}

/**
 * Gruppi di offerte con le stesse condizioni e almeno due nomi diversi (per il report di importazione).
 * @param {Offerta[]} offerte
 * @returns {Offerta[][]}
 */
export function gruppiIdenticiTranneNome(offerte) {
  /** @type {Map<string, Offerta[]>} */
  const gruppi = new Map()
  for (const o of offerte) {
    const chiave = chiaveCondizioni(o)
    gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), o])
  }
  return [...gruppi.values()].filter((g) => new Set(g.map((o) => normalizza(o.nome))).size > 1)
}

/**
 * Una riga per offerta, raggruppando due casi (l'input deve essere già ordinato per costo):
 * - stesse condizioni, nome diverso (es. lo stesso prodotto venduto con marchi diversi):
 *   è la stessa offerta, gli altri nomi vanno in `altriNomi` ("disponibile anche come");
 * - stesso fornitore e nome, condizioni diverse (codici diversi): la più economica, con le
 *   altre in `varianti`.
 * Un doppione esatto (stesse condizioni, stesso nome) non aggiunge niente e non si ripete.
 * @param {OffertaConCosto[]} offerteOrdinate
 * @returns {RigaOfferta[]}
 */
export function raggruppaVarianti(offerteOrdinate) {
  /** @type {Map<string, RigaOfferta>} */
  const perNome = new Map()
  /** @type {Map<string, RigaOfferta>} */
  const perCondizioni = new Map()
  /** @type {RigaOfferta[]} */
  const righe = []
  for (const o of offerteOrdinate) {
    const stessaOfferta = perCondizioni.get(chiaveCondizioni(o))
    if (stessaOfferta) {
      const nomi = [stessaOfferta.nome, ...stessaOfferta.altriNomi.map((a) => a.nome)].map(normalizza)
      if (!nomi.includes(normalizza(o.nome))) stessaOfferta.altriNomi.push({ id: o.id, nome: o.nome, url: o.url })
      continue
    }
    const stessoNome = perNome.get(chiaveVariante(o))
    if (stessoNome) {
      stessoNome.varianti.push(o)
      continue
    }
    /** @type {RigaOfferta} */
    const riga = { ...o, varianti: [], altriNomi: [] }
    perNome.set(chiaveVariante(o), riga)
    perCondizioni.set(chiaveCondizioni(o), riga)
    righe.push(riga)
  }
  return righe
}

/**
 * Classifica per la scheda Offerte.
 * - `mostrate`: le prime OFFERTE_MOSTRATE righe dopo i filtri (verde, tipo);
 * - `valide`, `migliore`, `migliorFissa`, `migliorIndicizzata`: su TUTTE le offerte
 *   valide, senza filtri, per l'avviso contratto e il confronto fissa/indicizzata.
 * @param {Offerta[]} offerte
 * @param {ContestoOfferte & { pun: number, soloVerde?: boolean, tipo?: 'tutte' | 'fissa' | 'indicizzata' }} opzioni
 */
export function classificaOfferte(offerte, { consumoAnnuo, potenzaImpegnata = null, oggi, pun, soloVerde = false, tipo = 'tutte' }) {
  const valide = offerteValide(offerte, { consumoAnnuo, potenzaImpegnata, oggi }, pun)
  const filtrate = valide
    .filter((o) => !soloVerde || o.verde)
    .filter((o) => tipo === 'tutte' || o.tipo === tipo)
  const righe = raggruppaVarianti(filtrate)
  return {
    valide,
    mostrate: righe.slice(0, OFFERTE_MOSTRATE),
    righeFiltrate: righe.length,
    migliore: valide[0] ?? null,
    migliorFissa: valide.find((o) => o.tipo === 'fissa') ?? null,
    migliorIndicizzata: valide.find((o) => o.tipo === 'indicizzata') ?? null,
  }
}
