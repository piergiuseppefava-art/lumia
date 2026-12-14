import { useState, useRef } from 'react'
import { extractBill, AiError, BILL_MEDIA_TYPES } from '../services/ai'
import styles from './BollettaUpload.module.css'

export default function BollettaUpload({ onDatiEstratti, t, lang }) {
  const [stato, setStato] = useState('idle')
  const [errore, setErrore] = useState(null)
  const [datiEstratti, setDatiEstratti] = useState(null)
  const inputRef = useRef()

  async function handleFile(file) {
    if (!file) return
    if (!BILL_MEDIA_TYPES.includes(file.type)) {
      setErrore(t.error)
      return
    }
    setStato('caricamento')
    setErrore(null)
    setDatiEstratti(null)

    try {
      // Il server valida già i valori estratti: qui arrivano solo numeri coerenti
      const dati = await extractBill(file, { lang })
      setDatiEstratti(dati)
      onDatiEstratti(dati)
      setStato('successo')
    } catch (e) {
      setErrore(e instanceof AiError ? e.message : t.error)
      setStato('idle')
    }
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

  const dropzoneLabel = stato === 'caricamento'
    ? t.loading
    : stato === 'successo'
      ? t.another
      : t.label

  return (
    <div className={styles.wrap}>
      <div
        className={`${styles.dropzone} ${stato === 'caricamento' ? styles.loading : ''} ${stato === 'successo' ? styles.success : ''}`}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => stato !== 'caricamento' && inputRef.current.click()}
        role="button"
        tabIndex={0}
        aria-label={dropzoneLabel}
        aria-busy={stato === 'caricamento'}
        onKeyDown={handleDropzoneKeyDown}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files[0]
            // Reset: permette di ricaricare lo stesso file dopo un errore
            e.target.value = ''
            handleFile(file)
          }}
        />
        {stato === 'idle' && (
          <>
            <div className={styles.icon}>⤓</div>
            <div className={styles.label}>{t.label}</div>
            <div className={styles.sub}>{t.sub}</div>
          </>
        )}
        {stato === 'caricamento' && (
          <>
            <div className={styles.spinner} />
            <div className={styles.label}>{t.loading}</div>
            <div className={styles.sub}>{t.loadingSub}</div>
          </>
        )}
        {stato === 'successo' && datiEstratti && (
          <>
            <div className={styles.icon} style={{ color: 'var(--green)' }}>✓</div>
            <div className={styles.label} style={{ color: 'var(--green)' }}>
              {t.success(datiEstratti.fornitore, datiEstratti.periodo)}
            </div>
            <div className={styles.riepilogo}>
              <span>F1: <strong>{datiEstratti.f1} kWh</strong></span>
              <span>F2: <strong>{datiEstratti.f2} kWh</strong></span>
              <span>F3: <strong>{datiEstratti.f3} kWh</strong></span>
              {datiEstratti.pc != null && <span>{t.prezzoEstratto}: <strong>{datiEstratti.pc.toFixed(4)} €/kWh</strong></span>}
              {datiEstratti.spesaVendita != null && <span>{t.spesaVendita}: <strong>{datiEstratti.spesaVendita} €/kWh</strong></span>}
            </div>
            <div className={styles.sub} style={{ textDecoration: 'underline', marginTop: 8 }}>
              {t.another}
            </div>
          </>
        )}
      </div>
      {errore && <div className={styles.errore} role="alert">{errore}</div>}
      <div className={styles.disclaimerUpload}>{t.disclaimer}</div>
    </div>
  )
}
