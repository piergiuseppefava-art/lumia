/**
 * Parser CSV minimo (RFC 4180, separatore virgola) per il file PLACET del Portale
 * Offerte: campi tra virgolette, virgole e a capo nei campi, "" per una virgoletta.
 * Restituisce un oggetto per riga, con le chiavi dell'intestazione.
 */
export function parseCsv(sorgente) {
  const righe = []
  let riga = []
  let campo = ''
  let traVirgolette = false
  const testoPulito = sorgente.replace(/^\uFEFF/, '')
  for (let i = 0; i < testoPulito.length; i++) {
    const c = testoPulito[i]
    if (traVirgolette) {
      if (c === '"' && testoPulito[i + 1] === '"') { campo += '"'; i++ }
      else if (c === '"') traVirgolette = false
      else campo += c
    } else if (c === '"') traVirgolette = true
    else if (c === ',') { riga.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && testoPulito[i + 1] === '\n') i++
      riga.push(campo); campo = ''
      if (riga.some((v) => v !== '')) righe.push(riga)
      riga = []
    } else campo += c
  }
  if (campo !== '' || riga.length) { riga.push(campo); righe.push(riga) }
  const [intestazione, ...dati] = righe
  if (!intestazione) return []
  return dati.map((valori) => Object.fromEntries(intestazione.map((k, j) => [k.trim(), (valori[j] ?? '').trim()])))
}
