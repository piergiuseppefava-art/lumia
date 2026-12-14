/**
 * Rotte dell'app: indirizzo → schermata. Funzioni pure, senza browser (testate in rotte.test.js);
 * la parte che usa la History API è in usePercorso.js.
 *
 * `profilo: true`: la pagina richiede il profilo aziendale. Senza, si va all'onboarding
 * ricordando la pagina richiesta (?dopo=...), e finito l'onboarding si torna lì.
 * `titolo`: chiave dei testi in T[lang].rotte, per document.title.
 */
export const ROTTE = {
  '/': { schermata: 'landing', titolo: 'landing' },
  '/inizia': { schermata: 'onboarding', titolo: 'onboarding' },
  '/benvenuto': { schermata: 'welcome', titolo: 'welcome', profilo: true },
  '/servizi': { schermata: 'selector', titolo: 'selector', profilo: true },
  '/consumi/calcolo': { schermata: 'app', modulo: 'consumi', subTab: 'calc', titolo: 'calc', profilo: true },
  '/consumi/offerte': { schermata: 'app', modulo: 'consumi', subTab: 'compare', titolo: 'compare', profilo: true },
  '/consumi/storico': { schermata: 'app', modulo: 'consumi', subTab: 'history', titolo: 'history', profilo: true },
  '/cer': { schermata: 'app', modulo: 'cer', titolo: 'cer', profilo: true },
  '/esg': { schermata: 'app', modulo: 'esg', titolo: 'esg', profilo: true },
}

export const NON_TROVATA = { schermata: 'nonTrovata', titolo: 'nonTrovata' }
export const PERCORSO_ONBOARDING = '/inizia'
const DOPO_ONBOARDING_PREDEFINITO = '/benvenuto'

/** '/cer/' → '/cer'; la radice resta '/'. */
function normalizza(percorso) {
  return percorso.length > 1 ? percorso.replace(/\/+$/, '') : percorso
}

/**
 * Schermata per un indirizzo. `reindirizza`: indirizzo a cui andare al suo posto
 * (sostituendo la voce nella cronologia, così il tasto indietro non ci riporta qui).
 */
export function risolviRotta(percorso, ricerca, { haProfilo }) {
  const rotta = ROTTE[normalizza(percorso)]
  if (!rotta) return { rotta: NON_TROVATA }
  if (rotta.profilo && !haProfilo) {
    return { rotta, reindirizza: `${PERCORSO_ONBOARDING}?dopo=${encodeURIComponent(normalizza(percorso))}` }
  }
  if (rotta.schermata === 'onboarding' && haProfilo) return { rotta, reindirizza: '/servizi' }
  return { rotta }
}

/**
 * Dove andare finito l'onboarding: la pagina richiesta, se è una pagina dell'app,
 * altrimenti il percorso iniziale. Solo indirizzi della tabella ROTTE: il parametro
 * arriva dall'URL e non deve poter portare fuori dall'app.
 */
export function percorsoDopoOnboarding(ricerca) {
  const dopo = new URLSearchParams(ricerca).get('dopo')
  return dopo && ROTTE[dopo]?.profilo ? dopo : DOPO_ONBOARDING_PREDEFINITO
}

/**
 * Cosa risponde il server a una richiesta di pagina: 'app' (index.html, 200), 'file'
 * (file statico), 'api' (funzione), 'barra_finale' (redirect senza barra finale) oppure
 * 'non_trovata' (404.html con stato 404). La usa `vite preview` (vite.config.js); su Vercel
 * fanno lo stesso le riscritture di vercel.json, verificate contro ROTTE da server.test.js.
 */
export function rispostaServer(percorso, esisteFile) {
  if (percorso === '/api' || percorso.startsWith('/api/')) return 'api'
  if (percorso.length > 1 && percorso.endsWith('/')) return 'barra_finale'
  if (ROTTE[percorso]) return 'app'
  return esisteFile(percorso) ? 'file' : 'non_trovata'
}

const PER_SERVIZIO = { calc: '/consumi/calcolo', cer: '/cer', esg: '/esg' }
const PER_SOTTO_SCHEDA = { calc: '/consumi/calcolo', compare: '/consumi/offerte', history: '/consumi/storico' }

/** Servizio del selettore e del menu ('calc' | 'cer' | 'esg') → indirizzo. */
export const percorsoServizio = (id) => PER_SERVIZIO[id]

/** Sotto-scheda dei consumi ('calc' | 'compare' | 'history') → indirizzo. */
export const percorsoSottoScheda = (id) => PER_SOTTO_SCHEDA[id]
