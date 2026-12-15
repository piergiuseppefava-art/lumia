export function calcCostoRiferimentoPun(consumoAnnuo, punRiferimento) {
  return consumoAnnuo * punRiferimento
}

const formatters = new Map()

/** Formato numerico italiano con separatore delle migliaia: 12345.6 → "12.345,60". */
/**
 * Valore del campo prezzo. Letto dalla bolletta (spesso una media, es. 0,12798192771…):
 * 4 decimali, come gli altri prezzi; il valore preciso resta in inputs e nei calcoli.
 * Scritto dall'utente: com'è, così il campo non cambia sotto le dita mentre scrive.
 */
export function prezzoNelCampo({ prezzoAttuale, prezzoBolletta }) {
  if (prezzoAttuale == null) return ''
  return prezzoBolletta?.fonte ? prezzoAttuale.toFixed(4) : prezzoAttuale
}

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

/** '2026-12-14' → "14/12/2026". */
export function dataIt(iso) {
  return iso.split('-').reverse().join('/')
}

/** '2026-10' → "ottobre 2026" (it-IT) o "October 2026" (en-GB). */
export function etichettaMese(aaaamm, locale = 'it-IT') {
  const [anno, mese] = aaaamm.split('-').map(Number)
  return new Date(Date.UTC(anno, mese - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function monthLabel(date = new Date()) {
  return date.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })
}
