import { useEffect, useRef, useSyncExternalStore } from 'react'

/**
 * Navigazione con la History API, senza librerie.
 * - naviga(): pushState (o replaceState per i reindirizzamenti) e avviso a chi ascolta;
 * - tasto indietro/avanti: il browser emette `popstate`, che avvisa gli stessi ascoltatori;
 * - React legge l'indirizzo con useSyncExternalStore (usePosizione).
 * `finestra` si sostituisce nei test (navigazione.test.js).
 */
export function creaNavigazione(finestra = globalThis.window) {
  const EVENTO = 'lumia:navigazione'
  const leggi = () => (finestra ? finestra.location.pathname + finestra.location.search : '/')
  return {
    leggi,
    subscribe(fn) {
      finestra?.addEventListener('popstate', fn)
      finestra?.addEventListener(EVENTO, fn)
      return () => {
        finestra?.removeEventListener('popstate', fn)
        finestra?.removeEventListener(EVENTO, fn)
      }
    },
    naviga(destinazione, { sostituisci = false } = {}) {
      if (!finestra || destinazione === leggi()) return
      if (sostituisci) {
        finestra.history.replaceState(null, '', destinazione)
      } else {
        finestra.history.pushState(null, '', destinazione)
        finestra.scrollTo(0, 0)
      }
      finestra.dispatchEvent(new Event(EVENTO))
    },
  }
}

const navigazione = creaNavigazione()
export const naviga = navigazione.naviga

/** Indirizzo corrente: { percorso, ricerca }. */
export function usePosizione() {
  const href = useSyncExternalStore(navigazione.subscribe, navigazione.leggi, () => '/')
  const url = new URL(href, 'http://lumia.local')
  return { percorso: url.pathname, ricerca: url.search }
}

/**
 * Pagina "non trovata" lato client: meta robots noindex finché è mostrata. Sul server gli
 * indirizzi sconosciuti hanno già 404.html con stato 404; questa copre la navigazione interna.
 * Restituisce la funzione che toglie il meta.
 */
export function metaNoindex(documento = globalThis.document) {
  const meta = documento.createElement('meta')
  meta.setAttribute('name', 'robots')
  meta.setAttribute('content', 'noindex')
  documento.head.appendChild(meta)
  return () => documento.head.removeChild(meta)
}

/**
 * Sposta il focus sul titolo principale della pagina: chi usa un lettore di schermo sente
 * subito dove è arrivato. tabindex -1: focalizzabile dal codice, ma non nel giro del tasto Tab.
 */
export function focusTitolo(documento = globalThis.document) {
  if (!documento) return false
  const dentroMain = [...documento.querySelectorAll('main h1')]
  const candidati = dentroMain.length ? dentroMain : [...documento.querySelectorAll('h1')]
  // Mentre una scheda caricata a parte arriva, React tiene nella pagina quella precedente,
  // nascosta (display: none): il browser rifiuta il focus al suo titolo. Conta solo un
  // titolo che il focus lo riceve davvero; altrimenti false e si aspetta quello nuovo.
  for (const titolo of candidati) {
    if (!titolo.hasAttribute('tabindex')) titolo.setAttribute('tabindex', '-1')
    titolo.focus({ preventScroll: true })
    if (documento.activeElement === titolo) return true
  }
  return false
}

/**
 * A ogni cambio di pagina (non al primo caricamento): document.title e focus sul titolo.
 * Le schede caricate a parte (CER, ESG) mostrano il titolo solo quando il loro codice è
 * arrivato: si attende che compaia, per al massimo 3 secondi.
 */
export function useTitoloEFocus(titolo, percorso) {
  const primo = useRef(true)
  useEffect(() => {
    document.title = titolo
  }, [titolo])
  useEffect(() => {
    if (primo.current) {
      primo.current = false
      return undefined
    }
    if (focusTitolo()) return undefined
    const osservatore = new MutationObserver(() => {
      if (focusTitolo()) osservatore.disconnect()
    })
    osservatore.observe(document.body, { childList: true, subtree: true })
    const scadenza = setTimeout(() => osservatore.disconnect(), 3000)
    return () => {
      osservatore.disconnect()
      clearTimeout(scadenza)
    }
  }, [percorso])
}
