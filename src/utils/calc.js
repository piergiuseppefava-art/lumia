import { FATTORE_PERDITE_BT } from '../domain/energia.js'

/**
 * Costo annuo di un'offerta del Portale Offerte, al lordo delle perdite di rete
 * (stessa base del prezzo dell'utente, regola A).
 * - fissa: il prezzo del Portale è già "comprensivo delle perdite di rete";
 * - indicizzata: (1 + λ) · PUN + spread. Lo spread delle offerte del mercato libero
 *   è una componente impresa, anch'essa comprensiva delle perdite: applicare λ anche
 *   allo spread conterebbe le perdite due volte.
 */
export function calcCostoOfferta(consumoAnnuo, offerta, punRiferimento, perdite = FATTORE_PERDITE_BT) {
  const prezzoEnergia = offerta.tipo === 'fissa'
    ? offerta.prezzoFisso
    : punRiferimento * (1 + perdite) + offerta.spreadPun
  return consumoAnnuo * prezzoEnergia + offerta.quotaFissaAnnua
}

export function calcCostoRiferimentoPun(consumoAnnuo, punRiferimento) {
  return consumoAnnuo * punRiferimento
}

export function calcCostoAttuale(consumoAnnuo, prezzoAttuale, quotaFissaAttuale = 0) {
  return consumoAnnuo * prezzoAttuale + quotaFissaAttuale
}

const formatters = new Map()

/** Formato numerico italiano con separatore delle migliaia: 12345.6 → "12.345,60". */
export function fmt(n, d = 2) {
  if (!formatters.has(d)) {
    formatters.set(d, new Intl.NumberFormat('it-IT', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
      useGrouping: 'always',
    }))
  }
  const value = Number(n)
  return formatters.get(d).format(Number.isFinite(value) ? value : 0)
}

export function fmtSign(n) {
  return (n >= 0 ? '+' : '') + fmt(n)
}

/** '2026-10' → "ottobre 2026" (it-IT) o "October 2026" (en-GB). */
export function etichettaMese(aaaamm, locale = 'it-IT') {
  const [anno, mese] = aaaamm.split('-').map(Number)
  return new Date(Date.UTC(anno, mese - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function monthLabel(date = new Date()) {
  return date.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })
}
