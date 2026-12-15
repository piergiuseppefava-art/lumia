/**
 * Età del PUN di riferimento (src/data/riferimenti.js), per la issue "PUN da aggiornare".
 *
 * Il PUN si aggiorna a mano: la media mensile esce nella newsletter del GME, in PDF, e i
 * dati grezzi richiedono una registrazione. Il workflow delle offerte apre una issue
 * quando il PUN ha più di 2 mesi rispetto a oggi e la chiude quando è stato aggiornato.
 */

export const MESI_PUN_MASSIMI = 2
export const TITOLO_ISSUE_PUN = 'PUN da aggiornare'

/** Mesi interi tra il mese del PUN ('2026-10') e il mese di una data ('2026-12-15'). */
export function mesiDalPun(punMese, oggi) {
  const [a1, m1] = punMese.split('-').map(Number)
  const [a2, m2] = oggi.split('-').map(Number)
  return (a2 - a1) * 12 + (m2 - m1)
}

export function statoPun(pun, oggi) {
  const mesi = mesiDalPun(pun.mese, oggi)
  return { mesi, daAggiornare: mesi > MESI_PUN_MASSIMI }
}

const nomeMese = (aaaamm) => {
  const [anno, mese] = aaaamm.split('-').map(Number)
  return new Date(Date.UTC(anno, mese - 1, 1)).toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function corpoIssuePun(pun, oggi) {
  const { mesi } = statoPun(pun, oggi)
  return [
    `Il PUN di riferimento è la media di **${nomeMese(pun.mese)}**: ${mesi} mesi rispetto a oggi (${oggi.split('-').reverse().join('/')}).`,
    '',
    `Fonte attuale: ${pun.fonte}, letta il ${pun.verificato.split('-').reverse().join('/')}.`,
    '',
    'Per aggiornarlo:',
    '1. prendere la media mensile del PUN Index dall\'ultima newsletter del GME (mercatoelettrico.org);',
    '2. aggiornare `PUN_RIFERIMENTO`, `PUN_MESE`, `PUN_FONTE`, `PUN_FONTE_URL` e `PUN_VERIFICATO` in `src/data/riferimenti.js`;',
    '3. `npm run check`, poi una pull request.',
    '',
    `Tra un mese il test \`src/data/riferimenti.test.js\` fallirebbe con il catalogo nuovo (PUN più vecchio di 3 mesi rispetto alle offerte) e il workflow delle offerte non aprirebbe la pull request.`,
    '',
    "Questa issue la apre e la aggiorna il workflow \"Aggiorna offerte\"; al primo giro dopo l'aggiornamento del PUN in `main` si chiude da sola.",
  ].join('\n')
}
