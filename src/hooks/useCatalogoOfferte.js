import { useEffect, useState } from 'react'

/**
 * Catalogo offerte caricato solo quando serve: import() dinamico, così Vite mette
 * offerte.json in un file separato e la prima pagina non lo scarica.
 * La promessa è condivisa: il file si scarica una volta sola anche se più componenti
 * lo chiedono; dopo un errore si riprova al montaggio successivo.
 */
let promessa = null

export function caricaCatalogoOfferte() {
  promessa ??= import('../data/offerte.json')
    .then((modulo) => modulo.default)
    .catch((errore) => {
      promessa = null
      throw errore
    })
  return promessa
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
