import { useState, useRef } from 'react'
import { extractBill, AiError, BILL_MEDIA_TYPES } from '../services/ai'
import { BOLLETTA_ESEMPIO } from '../data/bolletta-esempio'
import AccessoAi from './AccessoAi'
import { useSegnaleSmontaggio } from '../hooks/useSegnaleSmontaggio'
import styles from './BollettaUpload.module.css'

export default function BollettaUpload({ onDatiEstratti, onEsempio, t, lang }) {
  const [stato, setStato] = useState('idle')
  const [esempio, setEsempio] = useState(false)
  const [errore, setErrore] = useState(null)
  const [datiEstratti, setDatiEstratti] = useState(null)
  const inputRef = useRef()
  const segnale = useSegnaleSmontaggio()

  async function handleFile(file) {
    if (!file) return
    if (!BILL_MEDIA_TYPES.includes(file.type)) {
      setErrore(t.error)
      return
    }
    setStato('caricamento')
    setErrore(null)
    setDatiEstratti(null)
    setEsempio(false)

    try {
      // Il server valida già i valori estratti: qui arrivano solo numeri coerenti
      const dati = await extractBill(file, { lang, signal: segnale() })
      setDatiEstratti(dati)
      onDatiEstratti(dati)
      setStato('successo')
    } catch (e) {
      if (e?.code === 'aborted') return // pagina lasciata: nessuno vede più il risultato
      setErrore(e instanceof AiError ? e.message : t.error)
      setStato('idle')
    }
  }

  // Modalità demo: i dati della bolletta inventata, senza chiamare l'AI
  function caricaEsempio() {
    setErrore(null)
    setDatiEstratti(BOLLETTA_ESEMPIO)
    setEsempio(true)
    setStato('successo')
    onEsempio(BOLLETTA_ESEMPIO)
  }

  function handleDrop(e) {
    e.preventDefault()
    if (stato !== 'caricamento') handleFile(e.dataTransfer.files[0])
  }

  function handleDropzoneKeyDown(e) {
    if ((e.key === 'Enter' || e.key === ' ') && stato !== 'caricamento') {
      e.preventDefault()
      inputRef.current.click()
    }
  }

  return (
    <div className={styles.wrap}>
      <div
        className={`${styles.dropzone} ${stato === 'caricamento' ? styles.loading : ''} ${stato === 'successo' ? styles.success : ''}`}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => stato !== 'caricamento' && inputRef.current.click()}
        role="button"
        tabIndex={0}
        // Nessun aria-label: il nome è il testo che si vede nella zona (WCAG 2.5.3),
        // così chi usa i comandi vocali può pronunciarlo. Le icone sono nascoste.
        aria-busy={stato === 'caricamento'}
        onKeyDown={handleDropzoneKeyDown}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className={styles.fileNascosto}
          onChange={(e) => {
            const file = e.target.files[0]
            // Reset: permette di ricaricare lo stesso file dopo un errore
            e.target.value = ''
            handleFile(file)
          }}
        />
        {stato === 'idle' && (
          <>
            <div className={styles.icon} aria-hidden="true">⤓</div>
            <div className={styles.label}>{t.label}</div>
            <div className={styles.sub}>{t.sub}</div>
          </>
        )}
        {stato === 'caricamento' && (
          <>
            <div className={styles.spinner} aria-hidden="true" />
            <div className={styles.label}>{t.loading}</div>
            <div className={styles.sub}>{t.loadingSub}</div>
          </>
        )}
        {stato === 'successo' && datiEstratti && (
          <>
            <div className={`${styles.icon} ${styles.verde}`} aria-hidden="true">✓</div>
            <div className={`${styles.label} ${styles.verde}`}>
              {t.success(datiEstratti.fornitore, datiEstratti.periodo)}
            </div>
            {esempio && <div className={styles.datiEsempio}>{t.datiEsempio}</div>}
            <div className={styles.riepilogo}>
              <span>F1: <strong>{datiEstratti.f1} kWh</strong></span>
              <span>F2: <strong>{datiEstratti.f2} kWh</strong></span>
              <span>F3: <strong>{datiEstratti.f3} kWh</strong></span>
              {datiEstratti.pc != null && <span>{t.prezzoEstratto}: <strong>{datiEstratti.pc.toFixed(4)} €/kWh</strong></span>}
              {datiEstratti.spesaVendita != null && <span>{t.spesaVendita}: <strong>{datiEstratti.spesaVendita} €/kWh</strong></span>}
            </div>
            <div className={`${styles.sub} ${styles.altraBolletta}`}>
              {t.another}
            </div>
          </>
        )}
      </div>
      {errore && <div className={styles.errore} role="alert">{errore}</div>}
      <button type="button" className={styles.provaEsempio} onClick={caricaEsempio} disabled={stato === 'caricamento'}>
        {t.provaEsempio}
      </button>
      <AccessoAi lang={lang} />
      {/* Vero per costruzione: il server non scrive file e non registra il contenuto (tests/api/ai.test.js, "privacy") */}
      <p className={styles.privacy}>{t.privacy}</p>
      <div className={styles.disclaimerUpload}>{t.disclaimer}</div>
    </div>
  )
}
