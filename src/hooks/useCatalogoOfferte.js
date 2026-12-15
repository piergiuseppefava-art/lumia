import { useEffect, useState } from 'react'

/**
 * Catalogo offerte: file statico public/data/offerte.json (circa 570 kB, 60 kB
 * compresso), scaricato con fetch solo da scheda Offerte e avviso contratto.
 * Come file statico resta nella cache HTTP del browser e non viene analizzato come
 * JavaScript; non pesa sul bundle. CSP: basta connect-src 'self'.
 *
 * La promessa è condivisa: il file si scarica una volta sola anche se più componenti
 * lo chiedono; dopo un errore si riprova alla richiesta successiva.
 */
export const URL_CATALOGO = '/data/offerte.json'

let promessa = null

export function caricaCatalogoOfferte(fetchFn = fetch) {
  promessa ??= (async () => {
    const risposta = await fetchFn(URL_CATALOGO)
    if (!risposta.ok) throw new Error(`Catalogo offerte non disponibile (HTTP ${risposta.status})`)
    // Se il file manca, il rewrite della SPA risponde con index.html: json() fallisce
    const catalogo = await risposta.json()
    if (!Array.isArray(catalogo?.offerte) || !catalogo.fonte) throw new Error('Risposta che non è il catalogo offerte')
    return catalogo
  })().catch((errore) => {
    promessa = null
    throw errore
  })
  return promessa
}

/** Solo per i test: dimentica il catalogo già caricato. */
export function _azzeraCatalogo() {
  promessa = null
}

/** { catalogo: { fonte, offerte } | null, errore: Error | null } */
export function useCatalogoOfferte() {
  const [stato, setStato] = useState({ catalogo: null, errore: null })
  useEffect(() => {
    let attivo = true
    caricaCatalogoOfferte().then(
      (catalogo) => { if (attivo) setStato({ catalogo, errore: null }) },
      (errore) => { if (attivo) setStato({ catalogo: null, errore }) },
    )
    return () => { attivo = false }
  }, [])
  return stato
}
