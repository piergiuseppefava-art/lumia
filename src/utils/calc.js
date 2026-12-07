export function calcCostoOfferta(consumoAnnuo, offerta, punRiferimento) {
  const prezzoEnergia = offerta.tipo === 'fissa'
    ? offerta.prezzoFisso
    : punRiferimento + offerta.spreadPun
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

export function monthLabel(date = new Date()) {
  return date.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })
}
