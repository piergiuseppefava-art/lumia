/**
 * Età del catalogo delle offerte, per la issue "Offerte da aggiornare" del workflow
 * .github/workflows/controlla-dati.yml. Stessa soglia dell'avviso nella pagina Offerte.
 */
import { giorniDalCatalogo, catalogoDaAggiornare } from '../../src/domain/offerte.js'

export const TITOLO_ISSUE_OFFERTE = 'Offerte da aggiornare'

export function statoOfferte(sintesi, oggi) {
  return { giorni: giorniDalCatalogo(sintesi.dataImportazione, oggi), daAggiornare: catalogoDaAggiornare(sintesi.dataImportazione, oggi) }
}

const dataIt = (iso) => iso.split('-').reverse().join('/')

export function corpoIssueOfferte(sintesi, oggi) {
  const { giorni } = statoOfferte(sintesi, oggi)
  return [
    `Il catalogo è del **${dataIt(sintesi.dataImportazione)}** (${sintesi.offerte} offerte): ${giorni} giorni rispetto a oggi (${dataIt(oggi)}). Nella pagina Offerte compare già l'avviso.`,
    '',
    'Per aggiornarlo, dal proprio computer, sul ramo `main` aggiornato:',
    '',
    '```',
    'npm run aggiorna-offerte',
    '```',
    '',
    'Il comando importa le offerte del giorno, esegue lint, test, build e test nel browser, crea il ramo `dati/offerte-AAAA-MM-GG` e indica come aprire la pull request.',
    '',
    'Non è automatico perché il Portale Offerte non consente il download dai server di GitHub (HTTP 403, prova del 15/12/2026).',
    '',
    "Questa issue la apre e la aggiorna il workflow \"Controlla dati\"; al primo giro dopo l'aggiornamento del catalogo in `main` si chiude da sola.",
  ].join('\n')
}
