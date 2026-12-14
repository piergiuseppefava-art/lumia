/**
 * Confronto con le offerte del catalogo (public/data/offerte.json, generato da
 * scripts/importa-offerte.js dai dati aperti del Portale Offerte).
 *
 * Tutti i costi sono sulla stessa base del prezzo dell'utente (regola A):
 * energia al lordo delle perdite di rete, senza dispacciamento.
 */

import { FATTORE_PERDITE_BT } from './energia.js'

/**
 * "Fornitore — Nome", con la nota se lo spread non è indicato nella fonte: un'offerta
 * così non deve mai comparire (tanto meno come "migliore") senza l'avvertenza.
 */
export function etichettaOfferta(offerta, notaSpreadNonIndicato) {
  const nome = `${offerta.fornitore} — ${offerta.nome}`
  return offerta.spreadNonIndicato ? `${nome} (${notaSpreadNonIndicato})` : nome
}

/**
 * Contratto attuale contro la migliore offerta valida: usato dall'avviso contratto e dal
 * riquadro "Risparmio potenziale", così i due numeri coincidono sempre.
 * Costo attuale sulla stessa base delle offerte: consumo × prezzo (regola A) + quota fissa di vendita.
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
 */
export function prezzoEnergiaOfferta(offerta, pun, perdite = FATTORE_PERDITE_BT) {
  if (offerta.tipo === 'fissa') return offerta.prezzoEnergia
  if (offerta.formula === 'placet') return (1 + perdite) * (pun + offerta.prezzoEnergia)
  return (1 + perdite) * pun + offerta.prezzoEnergia
}

export function costoAnnuoOfferta(consumoAnnuo, offerta, pun, perdite = FATTORE_PERDITE_BT) {
  return consumoAnnuo * prezzoEnergiaOfferta(offerta, pun, perdite) + offerta.quotaFissaAnnua
}

/** Data di oggi nel fuso dell'utente, AAAA-MM-GG (confrontabile con validaFino). */
export function oggiIso(data = new Date()) {
  const due = (n) => String(n).padStart(2, '0')
  return `${data.getFullYear()}-${due(data.getMonth() + 1)}-${due(data.getDate())}`
}

/**
 * Perché un'offerta non è sottoscrivibile dall'utente, oppure null.
 * La potenza si controlla solo se nota (estratta dalla bolletta o inserita).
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

/** Limiti di potenza da segnalare: solo se l'offerta ne ha e la potenza dell'utente non è nota. */
export function notaPotenza(offerta, potenzaImpegnata) {
  if (potenzaImpegnata) return null
  if (!offerta.potenzaMin && !offerta.potenzaMax) return null
  return { min: offerta.potenzaMin, max: offerta.potenzaMax }
}

/** Offerte applicabili con il loro costo annuo, dalla più economica. */
export function offerteValide(offerte, ctx, pun) {
  return offerte
    .filter((o) => motivoNonApplicabile(o, ctx) === null)
    .map((o) => ({ ...o, costoAnnuo: costoAnnuoOfferta(ctx.consumoAnnuo, o, pun) }))
    .sort((a, b) => a.costoAnnuo - b.costoAnnuo || a.id.localeCompare(b.id))
}

const chiaveVariante = (o) => `${o.fornitore}\u0000${o.nome}`.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * Lo stesso venditore pubblica spesso la stessa offerta in più varianti (codici diversi,
 * stesso nome). Una riga per fornitore + nome: la variante più economica, con le altre
 * in `varianti`. L'input deve essere già ordinato per costo.
 */
export function raggruppaVarianti(offerteOrdinate) {
  const righe = new Map()
  for (const o of offerteOrdinate) {
    const chiave = chiaveVariante(o)
    if (righe.has(chiave)) righe.get(chiave).varianti.push(o)
    else righe.set(chiave, { ...o, varianti: [] })
  }
  return [...righe.values()]
}

/**
 * Classifica per la scheda Offerte.
 * - `mostrate`: le prime OFFERTE_MOSTRATE righe dopo i filtri (verde, tipo);
 * - `valide`, `migliore`, `migliorFissa`, `migliorIndicizzata`: su TUTTE le offerte
 *   valide, senza filtri, per l'avviso contratto e il confronto fissa/indicizzata.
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
