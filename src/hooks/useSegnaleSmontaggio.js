import { useCallback, useEffect, useRef } from 'react'

/**
 * Un segnale che si annulla quando il componente viene smontato: passato alle richieste
 * all'AI, le interrompe se l'utente lascia la pagina mentre l'AI lavora.
 * Restituisce una funzione da chiamare al momento della richiesta: con StrictMode il
 * componente viene montato due volte e il segnale valido è quello dell'ultimo montaggio.
 */
export function useSegnaleSmontaggio() {
  const controllo = useRef(null)
  useEffect(() => {
    const c = new AbortController()
    controllo.current = c
    return () => c.abort()
  }, [])
  return useCallback(() => controllo.current?.signal, [])
}
