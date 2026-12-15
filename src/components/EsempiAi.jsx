import { useCallback, useId, useState } from 'react'
import { T } from '../i18n'
import { DATA_ESEMPI, ESEMPIO_REPORT_ESG, esempioDocumentoCer } from '../data/esempi-ai'
import { DOCUMENTI_CER } from '../domain/cer'
import DocumentPreview from './DocumentPreview'
import styles from './EsempiAi.module.css'

/**
 * Modalità demo: documenti CER e report ESG generati una volta dall'AI per dati inventati
 * (scripts/genera-esempi-ai.js), letti da public/esempi/ senza chiamare l'AI.
 */
const dataEsempi = () => DATA_ESEMPI.split('-').reverse().join('/') // AAAA-MM-GG → GG/MM/AAAA

function useEsempio(lang) {
  const t = (T[lang] ?? T.it).esempi
  const [aperto, setAperto] = useState(null) // { titolo, testo }
  const [caricamento, setCaricamento] = useState(null)
  const [errore, setErrore] = useState(null)

  async function apri(titolo, percorso) {
    setCaricamento(percorso)
    setErrore(null)
    try {
      const risposta = await fetch(percorso)
      if (!risposta.ok) throw new Error(String(risposta.status))
      setAperto({ titolo, testo: await risposta.text() })
    } catch {
      setErrore(t.errore)
    } finally {
      setCaricamento(null)
    }
  }
  const chiudi = useCallback(() => setAperto(null), [])

  const finestra = aperto && (
    <DocumentPreview
      title={aperto.titolo}
      content={aperto.testo}
      etichetta={t.etichetta(dataEsempi())}
      onClose={chiudi}
      t={{ close: (T[lang] ?? T.it).cer.close }}
    />
  )
  return { t, apri, caricamento, errore, finestra }
}

/** I quattro documenti di esempio di una CER inventata. */
export default function EsempiCer({ lang }) {
  const { t, apri, caricamento, errore, finestra } = useEsempio(lang)
  const nomi = (T[lang] ?? T.it).cer.docs
  const idTitolo = useId()
  return (
    <div className={styles.esempi} role="group" aria-labelledby={idTitolo}>
      <span id={idTitolo} className={styles.titolo}>{t.titoloCer}</span>
      <div className={styles.pulsanti}>
        {DOCUMENTI_CER.map((chiave) => (
          <button
            key={chiave}
            type="button"
            className={styles.pulsante}
            onClick={() => apri(nomi[chiave], esempioDocumentoCer(chiave))}
            disabled={caricamento !== null}
          >
            {nomi[chiave]}
          </button>
        ))}
      </div>
      {errore && <p className={styles.errore} role="alert">{errore}</p>}
      {finestra}
    </div>
  )
}

/** Il report ESG di esempio di un'azienda inventata. */
export function EsempioEsg({ lang }) {
  const { t, apri, caricamento, errore, finestra } = useEsempio(lang)
  return (
    <div className={styles.esempi}>
      <button
        type="button"
        className={styles.pulsante}
        onClick={() => apri(t.titoloReport, ESEMPIO_REPORT_ESG)}
        disabled={caricamento !== null}
      >
        {t.vediReport}
      </button>
      {errore && <p className={styles.errore} role="alert">{errore}</p>}
      {finestra}
    </div>
  )
}
