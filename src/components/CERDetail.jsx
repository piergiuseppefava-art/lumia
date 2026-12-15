import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useOrganization } from '../store/organization.store'
import { generateCerDocument } from '../services/ai'
import AccessoAi from './AccessoAi'
import { generatePDF, safeFilename } from '../utils/pdf'
import { documentoCompleto, contaDocumentiCompleti, puoPassareInAttivazione } from '../domain/cer'
import { useFocusTrap } from '../hooks/useFocusTrap'
import MarkdownView from './MarkdownView'
import ConfirmModal from './ConfirmModal'
import styles from './CERDetail.module.css'

const DOCUMENTI = [
  { key: 'statuto', icon: '📜' },
  { key: 'regolamento', icon: '📋' },
  { key: 'letteraDistributore', icon: '✉' },
  { key: 'checklistGSE', icon: '✓' },
]

const PREV_STATO = { in_attivazione: 'in_costituzione', attiva: 'in_attivazione' }

function DocumentPreview({ title, content, onClose, onDownload, t }) {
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
        <div className={styles.modalContent}>
          <MarkdownView content={content} />
        </div>
        <div className={styles.modalFooter}>
          <button className={styles.downloadBtn} onClick={onDownload}>
            ↓ {t.downloadPDF}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function CERDetail({ cer, organizzazione, onBack, onDelete, t, lang }) {
  const [, store] = useOrganization()
  const [generating, setGenerating] = useState(null)
  const [errors, setErrors] = useState({})
  const [previewDoc, setPreviewDoc] = useState(null)
  const [confirmActivate, setConfirmActivate] = useState(false)

  const closePreview = useCallback(() => setPreviewDoc(null), [])
  // Un documento interrotto dal limite di lunghezza non conta: va rigenerato
  const docsCompleted = contaDocumentiCompleti(cer)
  const allDocsGenerated = puoPassareInAttivazione(cer)

  async function handleGenerate(docKey) {
    setGenerating(docKey)
    setErrors(prev => ({ ...prev, [docKey]: null }))
    try {
      const { text, incompleto } = await generateCerDocument(docKey, cer, organizzazione, { lang })
      store.saveCERDocument(cer.id, docKey, text, { incompleto })
    } catch (e) {
      setErrors(prev => ({ ...prev, [docKey]: e.message }))
    } finally {
      setGenerating(null)
    }
  }

  async function handleDownloadPDF(docKey) {
    const doc = cer.documentiGenerati[docKey]
    if (!doc) return
    await generatePDF({
      title: t.docs[docKey],
      headerLines: documentoCompleto(doc) ? [] : [t.incompletePdf],
      footer: documentoCompleto(doc) ? null : t.incompleteFooter,
      content: doc.content,
      filename: safeFilename(`${cer.nome}_${docKey}`, 'pdf'),
    })
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={onBack}>← {t.back}</button>
        <button className={styles.deleteBtn} onClick={onDelete}>{t.delete}</button>
      </div>

      <div className={styles.titleSection}>
        <div className={styles.cardTitle}>{t.legalForms[cer.formaGiuridica] ?? cer.formaGiuridica}</div>
        <h1 className={styles.h1}>{cer.nome}</h1>
        <div className={styles.meta}>
          <span>{cer.indirizzoSede}, {cer.cap} {cer.provincia}</span>
          <span>·</span>
          <span>{cer.potenzaTotaleKw} kW</span>
          <span>·</span>
          <span>{cer.numeroMembri} {t.membersLabel}</span>
        </div>
      </div>

      <div className={styles.statusBox}>
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{t.cabin}</span>
          <span className={styles.statusValue}>{cer.cabinaPrimaria}</span>
        </div>
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{t.plantType}</span>
          <span className={styles.statusValue}>{cer.tipologiaImpianto}</span>
        </div>
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{t.status_label}</span>
          <span className={`${styles.statusBadge} ${styles[`status_${cer.stato}`]}`}>
            {t.status[cer.stato]}
          </span>
        </div>
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{t.docsGenerated}</span>
          <span className={styles.statusValue}>{docsCompleted}/4</span>
        </div>
      </div>

      <div className={styles.advanceSection}>
        <div className={styles.cardTitle}>{t.advance.title}</div>

        {cer.stato === 'in_costituzione' && (
          <>
            <p className={styles.advanceChecklistTitle}>{t.advance.checklistTitle}</p>
            <div className={styles.advanceChecklist}>
              {DOCUMENTI.map(doc => {
                const saved = cer.documentiGenerati[doc.key]
                const generated = documentoCompleto(saved)
                return (
                  <div key={doc.key} className={styles.checkItem}>
                    <span className={generated ? styles.checkDone : styles.checkMissing}>
                      {generated ? '✓' : saved ? '⚠' : '✗'}
                    </span>
                    <span>{t.docs[doc.key]}{saved && !generated ? ` — ${t.incompleteShort}` : ''}</span>
                  </div>
                )
              })}
            </div>
            <button
              className={styles.advanceBtn}
              disabled={!allDocsGenerated}
              onClick={() => store.updateCER(cer.id, { stato: 'in_attivazione' })}
            >
              {t.advance.advanceBtn}
            </button>
            {!allDocsGenerated && (
              <p className={styles.advanceHint}>{t.advance.advanceHint}</p>
            )}
          </>
        )}

        {cer.stato === 'in_attivazione' && (
          <>
            <p className={styles.advanceSub}>{t.advance.waitingGSE}</p>
            <button
              className={styles.advanceBtn}
              onClick={() => setConfirmActivate(true)}
            >
              {t.advance.confirmActivateBtn}
            </button>
          </>
        )}

        {cer.stato === 'attiva' && (
          <div className={styles.advanceDone}>
            <span className={styles.advanceDoneIcon}>✓</span>
            <div>
              <div className={styles.advanceDoneTitle}>{t.advance.active}</div>
              <div className={styles.advanceDoneSub}>{t.advance.activeSub}</div>
            </div>
          </div>
        )}

        {cer.stato === 'sospesa' && (
          <p className={styles.advanceSuspended}>{t.advance.suspended}</p>
        )}

        {PREV_STATO[cer.stato] && (
          <button
            className={styles.regressBtn}
            onClick={() => store.updateCER(cer.id, { stato: PREV_STATO[cer.stato] })}
          >
            ← {t.advance.regressBtn}
          </button>
        )}
      </div>

      <ConfirmModal
        isOpen={confirmActivate}
        message={t.advance.confirmActivateMsg}
        onConfirm={() => { store.updateCER(cer.id, { stato: 'attiva' }); setConfirmActivate(false) }}
        onCancel={() => setConfirmActivate(false)}
        confirmLabel={t.advance.confirmActivateBtn}
        cancelLabel={t.cancel}
      />

      <div className={styles.docsSection}>
        <div className={styles.cardTitle}>{t.docsTitle}</div>
        <h2 className={styles.h2}>{t.docsSubtitle}</h2>
        <AccessoAi lang={lang} />

        <div className={styles.docsList}>
          {DOCUMENTI.map(doc => {
            const generated = cer.documentiGenerati[doc.key]
            const incompleto = generated && !documentoCompleto(generated)
            const isGenerating = generating === doc.key
            const hasError = errors[doc.key]

            // Il nome del documento dà il nome al gruppo: "Genera con AI" di quale documento
            const idNome = `cer-doc-${doc.key}`
            return (
              <div key={doc.key} className={styles.docCard} role="group" aria-labelledby={idNome}>
                <div className={styles.docHeader}>
                  <div className={styles.docIcon}>{doc.icon}</div>
                  <div className={styles.docInfo}>
                    <div id={idNome} className={styles.docName}>{t.docs[doc.key]}</div>
                    <div className={styles.docDesc}>{t.docsDesc[doc.key]}</div>
                  </div>
                  <div className={styles.docStatus}>
                    {generated && !incompleto && <span className={styles.docDone}>✓</span>}
                    {incompleto && <span className={styles.docIncomplete}>⚠ {t.incompleteShort}</span>}
                  </div>
                </div>

                {hasError && <div className={styles.docError} role="alert">{hasError}</div>}
                {incompleto && <div className={styles.docError} role="alert">{t.incompleteWarning}</div>}

                <div className={styles.docActions}>
                  {!generated && !isGenerating && (
                    <button className={styles.genBtn} onClick={() => handleGenerate(doc.key)} disabled={generating !== null}>
                      {t.generate}
                    </button>
                  )}
                  {isGenerating && (
                    <div className={styles.generating}>
                      <div className={styles.spinner} />
                      <span>{t.generating}</span>
                    </div>
                  )}
                  {generated && (
                    <>
                      <button className={styles.previewBtn} onClick={() => setPreviewDoc(doc.key)}>
                        {t.preview}
                      </button>
                      <button className={styles.downloadBtn} onClick={() => handleDownloadPDF(doc.key)}>
                        ↓ PDF
                      </button>
                      <button className={styles.regenBtn} onClick={() => handleGenerate(doc.key)} disabled={generating !== null}>
                        {t.regenerate}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {previewDoc && cer.documentiGenerati[previewDoc] && (
        <DocumentPreview
          title={t.docs[previewDoc]}
          content={cer.documentiGenerati[previewDoc].content}
          onClose={closePreview}
          onDownload={() => handleDownloadPDF(previewDoc)}
          t={t}
        />
      )}
    </div>
  )
}
