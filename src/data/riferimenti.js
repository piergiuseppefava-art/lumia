/**
 * Valori di riferimento aggiornati a mano, con fonte e data.
 *
 * Il PUN è la media mensile del PUN Index GME dell'ultimo mese disponibile. Va
 * aggiornato quando si rigenerano le offerte (npm run importa-offerte): un test
 * (riferimenti.test.js) fallisce se è più vecchio di 3 mesi rispetto alle offerte,
 * perché il confronto fisse/indicizzate dipende da questo valore.
 *
 * I dati GME sono pubblici, ma il loro uso commerciale richiede un accordo con il
 * GME: vedi README.
 */

/** PUN Index GME, ottobre 2026: 230,82 €/MWh = 0,23082 €/kWh (senza perdite di rete). */
export const PUN_RIFERIMENTO = 0.23082
/** Mese a cui si riferisce la media, AAAA-MM. */
export const PUN_MESE = '2026-10'
export const PUN_FONTE = 'GME, Newsletter n. 208 del 16/11/2026'
export const PUN_FONTE_URL = 'https://www.mercatoelettrico.org/Portals/0/Documents/Newsletter/20261116Newsletter.pdf'
/** Giorno in cui il valore è stato letto sulla fonte. */
export const PUN_VERIFICATO = '2026-12-14'

/** Fattore di emissione della rete elettrica italiana, kgCO₂/kWh (ISPRA 2024). */
export const FATTORE_EMISSIONI = 0.233
