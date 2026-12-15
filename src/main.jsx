import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Font self-hosted: nessuna richiesta a server di terze parti
import '@fontsource/dm-mono/400.css'
import '@fontsource/dm-mono/500.css'
import '@fontsource/syne/400.css'
import '@fontsource/syne/600.css'
import '@fontsource/syne/700.css'
import '@fontsource/syne/800.css'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import AvvisoSolaLettura from './components/AvvisoSolaLettura.jsx'

// Lingua dell'avviso di sola lettura (prima che App sia montata); storage non disponibile: italiano
const lang = (() => {
  try {
    return localStorage.getItem('eb_lang') === '"en"' ? 'en' : 'it'
  } catch {
    return 'it'
  }
})()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AvvisoSolaLettura lang={lang} />
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
