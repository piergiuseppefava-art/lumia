/**
 * Limiti del file della bolletta, condivisi da client (src/services/ai.js) e server
 * (api/_lib/validate.js): un solo posto da cambiare, nessun rischio che divergano.
 * Vercel accetta body fino a 4,5 MB: ~3 MB di file diventano ~4 MB in base64.
 */
export const MAX_BILL_BYTES = 3 * 1024 * 1024
export const BILL_MEDIA_TYPES = ['application/pdf', 'image/jpeg', 'image/png']
