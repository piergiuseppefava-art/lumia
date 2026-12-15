import { useEffect, useId, useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import MarkdownView from './MarkdownView'
import styles from './CERDetail.module.css'

/**
 * Finestra di anteprima di un documento in Markdown: un documento CER generato, o un
 * esempio della modalità demo. `etichetta`: nota mostrata sopra il testo (per gli esempi,
 * da dove viene). Senza `onDownload` non c'è il pulsante del PDF.
 */
export default function DocumentPreview({ title, content, onClose, onDownload, etichetta, t }) {
  const panelRef = useRef(null)
  const titleId = useId()
  useFocusTrap(panelRef, true)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        ref={panelRef}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h3 id={titleId}>{title}</h3>
          <button className={styles.modalClose} onClick={onClose} aria-label={t.close}>×</button>
        </div>
        {/* Il testo scorre: regione con il nome del documento, raggiungibile con Tab anche senza link (WCAG 2.1.1) */}
        <div className={styles.modalContent} role="region" aria-labelledby={titleId} tabIndex={0}>
          {etichetta && <p className={styles.etichettaEsempio} role="note">{etichetta}</p>}
          <MarkdownView content={content} />
        </div>
        {onDownload && (
          <div className={styles.modalFooter}>
            <button className={styles.downloadBtn} onClick={onDownload}>
              ↓ {t.downloadPDF}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
