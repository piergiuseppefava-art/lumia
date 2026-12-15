/**
 * Cifre della home e del benvenuto: ognuna con le sue fonti (indirizzo e data).
 * I testi, in italiano e in inglese, stanno in i18n.js sotto `cifre`; un test impedisce
 * che nei testi della home compaia un numero fuori da qui.
 *
 * Il numero di offerte viene dal file di sintesi che scrive `npm run importa-offerte`,
 * così la home non scarica il catalogo intero e la cifra resta legata alla sua data.
 */
import sintesi from './offerte-sintesi.json'

export const CIFRE = [
  {
    id: 'bollette',
    valore: 24,
    fonti: [
      { id: 'confcommercio', url: 'https://www.confcommercio.it/notizie/analisi-su-caro-energia', data: '2025-02-24' },
    ],
  },
  {
    id: 'offerte',
    valore: sintesi.offerte,
    fonti: [
      { id: 'portale', url: 'https://www.ilportaleofferte.it/portaleOfferte/it/open-data.page', data: sintesi.dataImportazione },
    ],
  },
  {
    id: 'esg',
    valore: 40,
    fonti: [
      { id: 'mef', url: 'https://dt.mef.gov.it/it/attivita_istituzionali/sistema_bancario_finanziario/finanza_sostenibile/dialogo_sostenibilita/', data: '2025-12' },
    ],
    // Riga secondaria sotto la fonte: per una PMI la soglia CSRD non è il dato principale
    nota: { id: 'csrd', url: 'https://eur-lex.europa.eu/eli/dir/2026/470/oj', data: '2026-02-26' },
  },
]
