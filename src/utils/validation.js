/**
 * Normalizza una Partita IVA: rimuove spazi e l'eventuale prefisso "IT".
 */
export function normalizePartitaIva(piva) {
  return String(piva ?? '').replace(/\s+/g, '').toUpperCase().replace(/^IT/, '')
}

/**
 * Valida una Partita IVA italiana: 11 cifre con cifra di controllo corretta
 * (algoritmo di Luhn come da DPR 633/1972, art. 35).
 */
export function isValidPartitaIva(piva) {
  const digits = normalizePartitaIva(piva)
  if (!/^\d{11}$/.test(digits)) return false
  // Le prime 7 cifre sono la matricola del contribuente: non può essere nulla
  if (digits.startsWith('0000000')) return false

  let sum = 0
  for (let i = 0; i < 10; i++) {
    let n = digits.charCodeAt(i) - 48
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  const check = (10 - (sum % 10)) % 10
  return check === digits.charCodeAt(10) - 48
}
