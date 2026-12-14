import { useState, useEffect, useCallback, lazy, Suspense } from 'react'
import { risolviRotta, percorsoDopoOnboarding, percorsoServizio, percorsoSottoScheda } from './router/rotte'
import { naviga, usePosizione, useTitoloEFocus } from './router/navigazione'
import { useStorage } from './hooks/useStorage'
import { creaVoceStorico, registraNelloStorico } from './domain/storico'
import { QUOTA_FISSA_PREDEFINITA, campiDaInserire } from './domain/energia'
import { PUN_RIFERIMENTO } from './data/riferimenti'
import { T } from './i18n'
import { useOrganization } from './store/organization.store'
import Header from './components/Header'
import Drawer from './components/Drawer'
import SubTabs from './components/SubTabs'
import CalcTab from './components/CalcTab'
import AlertContratto from './components/AlertContratto'
import Landing from './components/Landing'
import Disclaimer from './components/Disclaimer'
import Onboarding from './components/Onboarding'
import WelcomeHub from './components/WelcomeHub'
import ServiceSelector from './components/ServiceSelector'
import ProfileModal from './components/ProfileModal'
import ErrorBoundary from './components/ErrorBoundary'
import NonTrovata from './components/NonTrovata'

// I moduli secondari (grafici, markdown, PDF) vengono scaricati solo quando servono
const CompareTab = lazy(() => import('./components/CompareTab'))
const HistoryTab = lazy(() => import('./components/HistoryTab'))
const CERTab = lazy(() => import('./components/CERTab'))
const ESGTab = lazy(() => import('./components/ESGTab'))

function TabFallback() {
  return <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text3)' }} aria-busy="true">…</div>
}

const DEFAULT_INPUTS = {
  consumoAnnuo: 15000,
  fasceAvanzate: false,
  f1: 9000, f2: 4000, f3: 2000,
  prezzoAttuale: 0.18,
  quotaFissaAttuale: QUOTA_FISSA_PREDEFINITA,
  quotaFissaOrigine: 'predefinita',   // 'predefinita' | 'utente' | 'bolletta': vedi origineQuotaFissa
  numeroPod: '',
  potenzaImpegnata: null, // kW, dalla bolletta o inserita dall'utente
  fonteConsumo: null,   // { fonte: 'bolletta_annuo' | 'periodo' | 'utente', giorni, mesi } se il consumo viene da una bolletta
  tipoCliente: null,    // 'domestico' | 'altri_usi' letto dall'ultima bolletta
  prezzoBolletta: null, // da dove viene prezzoAttuale se letto dalla bolletta: vedi prezzoEnergiaDaBolletta
  daInserire: [],       // valori non letti dall'ultima bolletta: vedi inputsDaBolletta
}

export default function App() {
  const [storedLang, setLang] = useStorage('eb_lang', 'it')
  const lang = storedLang === 'en' ? 'en' : 'it'
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [inputs, setInputs] = useStorage('eb_inputs', DEFAULT_INPUTS)
  const [history, setHistory] = useStorage('eb_history', [])
  const [savedMsg, setSavedMsg] = useState(false)
  const [org, store] = useOrganization()
  const t = T[lang]
  const clearHistory = useCallback(() => setHistory([]), [setHistory])

  // Schermata dall'indirizzo (src/router/rotte.js): refresh e link diretti portano alla stessa pagina
  const { percorso, ricerca } = usePosizione()
  const { rotta, reindirizza } = risolviRotta(percorso, ricerca, { haProfilo: Boolean(org.id) })
  const { schermata, modulo, subTab } = rotta

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Reindirizzamenti (es. pagina dell'app senza profilo → onboarding): sostituiscono la voce
  // nella cronologia, così il tasto indietro non riporta alla pagina appena lasciata
  useEffect(() => {
    if (reindirizza) naviga(reindirizza, { sostituisci: true })
  }, [reindirizza])

  // Titolo della scheda del browser: "Pagina · Lumia" (la landing ha il titolo completo dell'app)
  const nomePagina = t.rotte[rotta.titolo]
  useTitoloEFocus(rotta.titolo === 'landing' ? nomePagina : `${nomePagina} · Lumia`, percorso)

  function handleEnterApp() {
    naviga(org.id ? '/servizi' : '/inizia')
  }

  // Finito l'onboarding: la pagina richiesta prima (?dopo=...) oppure il benvenuto
  function handleOnboardingComplete() {
    naviga(percorsoDopoOnboarding(ricerca), { sostituisci: true })
  }

  // Servizi del selettore e del menu: 'calc' | 'cer' | 'esg'
  function handleSelectService(svcId) {
    naviga(percorsoServizio(svcId))
  }

  function handleResetAll() {
    store.reset()
    setHistory([])
    setInputs(DEFAULT_INPUTS)
    setProfileModalOpen(false)
    naviga('/', { sostituisci: true })
  }

  // `annuo` è il risultato di annualizzaConsumo: la bolletta copre di solito 1–2 mesi,
  // quindi il consumo del periodo (kwh) e quello annuo restano due dati distinti
  function handleBollettaEstratta(dati, annuo) {
    const kwh = dati.f1 + dati.f2 + dati.f3
    store.addBolletta({
      kwh, f1: dati.f1, f2: dati.f2, f3: dati.f3, pc: dati.pc, fornitore: dati.fornitore, periodo: dati.periodo,
      dataInizio: dati.dataInizio, dataFine: dati.dataFine,
      consumoAnnuo: Math.round(annuo.totale), fonteConsumoAnnuo: annuo.fonte,
    })
    store.aggiornaConsumoAnnuo({ tipo: 'bolletta', kwh: Math.round(annuo.totale), fonte: annuo.fonte })
  }

  function handleSave() {
    // Senza prezzo non c'è niente da salvare (il pulsante non è mostrato)
    if (campiDaInserire(inputs, 'confrontoPun').length > 0) return
    const { consumoAnnuo, prezzoAttuale, quotaFissaAttuale } = inputs
    // Un solo salvataggio per periodo: salvare di nuovo nello stesso mese sovrascrive
    const voce = creaVoceStorico({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale }, PUN_RIFERIMENTO)
    setHistory((prev) => registraNelloStorico(prev, voce))
    store.aggiornaConsumoAnnuo({ tipo: 'salvataggio', kwh: Math.round(consumoAnnuo), fonte: inputs.fonteConsumo?.fonte ?? null })
    setSavedMsg(true)
    setTimeout(() => setSavedMsg(false), 2000)
  }

  if (reindirizza) return null

  if (schermata === 'nonTrovata') {
    return <NonTrovata haProfilo={Boolean(org.id)} t={t.nonTrovata} />
  }

  if (schermata === 'landing') {
    return <Landing onEntra={handleEnterApp} lang={lang} setLang={setLang} />
  }

  if (schermata === 'onboarding') {
    return <Onboarding onComplete={handleOnboardingComplete} lang={lang} />
  }

  if (schermata === 'welcome') {
    return <WelcomeHub onContinue={() => naviga('/servizi')} lang={lang} t={t.hub.welcome} />
  }

  if (schermata === 'selector') {
    return <ServiceSelector onSelect={handleSelectService} lang={lang} t={t.hub.selector} />
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header lang={lang} setLang={setLang} onMenuOpen={() => setDrawerOpen(true)} />
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        modulo={modulo}
        onSelectModulo={handleSelectService}
        onHome={() => naviga('/servizi')}
        onOpenProfile={() => setProfileModalOpen(true)}
        t={t}
      />
      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        onResetAll={handleResetAll}
        t={t.profile}
      />
      <main style={{ flex: 1 }}>
      {modulo === 'consumi' && (
        <>
          {/* Le pagine dei consumi non hanno un titolo visibile: questo serve a lettori di schermo e focus */}
          <h1 className="sr-only">{nomePagina}</h1>
          <SubTabs subTab={subTab} setSubTab={(id) => naviga(percorsoSottoScheda(id))} t={t.header} />
          <div style={{ maxWidth: 1100, margin: '0 auto', padding: '1.5rem 2rem 0', width: '100%' }}>
            <AlertContratto inputs={inputs} t={t.alert} />
          </div>
        </>
      )}
      {savedMsg && (
        <div role="status" style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 999,
          background: '#2ecc71', color: '#0d0d0d', padding: '10px 20px',
          borderRadius: 6, fontWeight: 700, fontSize: 13,
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        }}>
          {t.saved}
        </div>
      )}
        <Suspense fallback={<TabFallback />}>
        {modulo === 'consumi' && subTab === 'calc' && (
          <ErrorBoundary variant="inline">
            <CalcTab
              inputs={inputs} setInputs={setInputs} onSave={handleSave} onBollettaEstratta={handleBollettaEstratta}
              consumoDaVerificare={org.consumoDaVerificare}
              consumoSalvato={org.consumoAnnuoDichiarato}
              onConfermaConsumo={() => store.aggiornaConsumoAnnuo({ tipo: 'conferma' })}
              t={t.calc} tUpload={t.upload} lang={lang}
            />
          </ErrorBoundary>
        )}
        {modulo === 'consumi' && subTab === 'compare' && (
          <ErrorBoundary variant="inline">
            <CompareTab inputs={inputs} t={t.compare} tPremium={t.premium} lang={lang} />
          </ErrorBoundary>
        )}
        {modulo === 'consumi' && subTab === 'history' && (
          <ErrorBoundary variant="inline">
            <HistoryTab history={history} onClear={clearHistory} t={t.history} />
          </ErrorBoundary>
        )}
        {modulo === 'cer' && (
          <ErrorBoundary variant="inline">
            <CERTab t={t.cer} lang={lang} />
          </ErrorBoundary>
        )}
        {modulo === 'esg' && (
          <ErrorBoundary variant="inline">
            <ESGTab t={t.esg} lang={lang} />
          </ErrorBoundary>
        )}
        </Suspense>
      </main>
      <Disclaimer t={t} lang={lang} />
    </div>
  )
}
