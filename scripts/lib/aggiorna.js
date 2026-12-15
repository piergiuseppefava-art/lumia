/**
 * Passi di `npm run aggiorna-offerte` (scripts/aggiorna-offerte.js): si eseguono in ordine e
 * ci si ferma al primo che fallisce, così un'importazione fallita non lascia partire i
 * controlli su un catalogo vecchio.
 */
export function eseguiPassi(passi, esegui) {
  for (const passo of passi) {
    const codice = esegui(passo)
    if (codice !== 0) return { ok: false, fallito: passo.nome, codice }
  }
  return { ok: true }
}

export const ramoDati = (data) => `dati/offerte-${data}`

/** Indirizzo per aprire la pull request da un remote GitHub (https o ssh). */
export function urlNuovaPullRequest(remote, base, ramo) {
  const percorso = remote.trim().replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '')
  return `${percorso}/compare/${base}...${ramo}?expand=1`
}
