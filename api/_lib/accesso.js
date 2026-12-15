// @ts-check
import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Codici di accesso all'AI vera. Il sito pubblico funziona in modalità demo per tutti;
 * le chiamate al modello (a pagamento) richiedono un codice che l'autore dà su richiesta.
 *
 * I codici stanno solo nella variabile d'ambiente AI_CODICI_ACCESSO su Vercel, separati da
 * virgola: mai nel repository, nei test, nei log o nei messaggi. Senza la variabile
 * l'AI è spenta per tutti.
 */

/** Header HTTP con cui il client invia il codice. */
export const HEADER_CODICE = 'x-codice-accesso'
const MAX_LUNGHEZZA = 200

/**
 * I codici validi, dalla variabile AI_CODICI_ACCESSO (separati da virgola, spazi tolti).
 * @param {Record<string, string | undefined>} [env]
 * @returns {string[]}
 */
export function leggiCodici(env = process.env) {
  return (env.AI_CODICI_ACCESSO ?? '').split(',').map((c) => c.trim()).filter(Boolean)
}

/** @param {string} testo */
const impronta = (testo) => createHash('sha256').update(testo, 'utf8').digest()

/**
 * Restituisce il codice valido uguale al candidato, oppure null.
 *
 * Confronto a tempo costante: si confrontano le impronte SHA-256 (sempre 32 byte, quindi
 * timingSafeEqual non dipende dalla lunghezza del codice) con TUTTI i codici, senza
 * fermarsi al primo uguale. Il tempo di risposta non dice quanti caratteri sono giusti
 * né quale codice è stato trovato.
 * @param {unknown} candidato il valore dell'header, come arriva dal client
 * @param {string[]} codici i codici validi (leggiCodici)
 * @returns {string | null}
 */
export function verificaCodice(candidato, codici) {
  if (typeof candidato !== 'string' || candidato === '' || candidato.length > MAX_LUNGHEZZA) return null
  const h = impronta(candidato)
  let trovato = null
  for (const codice of codici) {
    const uguale = timingSafeEqual(h, impronta(codice))
    if (uguale) trovato = codice
  }
  return trovato
}

/**
 * Identificativo del codice per log e contatori: i primi 8 caratteri esadecimali
 * dell'impronta SHA-256. Distingue i codici tra loro ma non permette di risalire al
 * codice, a patto che sia lungo e casuale (vedi README per come generarlo).
 * @param {string} codice
 * @returns {string}
 */
export function idCodice(codice) {
  return createHash('sha256').update(codice, 'utf8').digest('hex').slice(0, 8)
}
