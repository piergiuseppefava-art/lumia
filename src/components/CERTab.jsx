import { useState } from 'react'
import { useOrganization } from '../store/organization.store'
import CERForm from './CERForm'
import CERDetail from './CERDetail'
import ConfirmModal from './ConfirmModal'
import EsempiCer from './EsempiAi'
import { contaDocumentiCompleti, DOCUMENTI_CER } from '../domain/cer'
import styles from './CERTab.module.css'

export default function CERTab({ t, lang }) {
  const [org, store] = useOrganization()
  const [view, setView] = useState('list')
  const [selectedCERId, setSelectedCERId] = useState(null)

  const cerList = org.cerAssociate || []
  const selectedCER = cerList.find(c => c.id === selectedCERId)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  function handleCreated(cer) {
    setSelectedCERId(cer.id)
    setView('detail')
  }

  function handleDelete(cerId) {
    setConfirmDeleteId(cerId)
  }

  function executeDelete() {
    store.removeCER(confirmDeleteId)
    setView('list')
    setSelectedCERId(null)
    setConfirmDeleteId(null)
  }

  if (view === 'form') {
    return <CERForm onCreated={handleCreated} onCancel={() => setView('list')} t={t} />
  }

  return (
    <>
      <ConfirmModal
        isOpen={confirmDeleteId !== null}
        message={t.confirmDelete}
        onConfirm={executeDelete}
        onCancel={() => setConfirmDeleteId(null)}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
      />
      {view === 'detail' && selectedCER ? (
        <CERDetail
          cer={selectedCER}
          organizzazione={org}
          onBack={() => setView('list')}
          onDelete={() => handleDelete(selectedCER.id)}
          t={t}
          lang={lang}
        />
      ) : (
      <div className={styles.wrap}>
      <div className={styles.header}>
        <div>
          <div className={styles.cardTitle}>{t.title}</div>
          <h1 className={styles.h1}>{t.subtitle}</h1>
        </div>
        <button className={styles.newBtn} onClick={() => setView('form')}>
          + {t.newCER}
        </button>
      </div>
      <EsempiCer lang={lang} />

      {cerList.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>⚡</div>
          <div className={styles.emptyTitle}>{t.emptyTitle}</div>
          <div className={styles.emptySub}>{t.emptySub}</div>
          <button className={styles.emptyBtn} onClick={() => setView('form')}>
            {t.startNow}
          </button>
        </div>
      ) : (
        <div className={styles.grid}>
          {cerList.map(cer => (
            <button
              type="button"
              key={cer.id}
              className={styles.card}
              onClick={() => { setSelectedCERId(cer.id); setView('detail') }}
            >
              <span className={styles.cardHeader}>
                <span className={styles.cardName}>{cer.nome}</span>
                <span className={`${styles.statusBadge} ${styles[`status_${cer.stato}`]}`}>
                  {t.status[cer.stato] || cer.stato}
                </span>
              </span>
              <span className={styles.cardBody}>
                <span className={styles.cardRow}>
                  <span className={styles.cardLabel}>{t.power}</span>
                  <span className={styles.cardValue}>{cer.potenzaTotaleKw} kW</span>
                </span>
                <span className={styles.cardRow}>
                  <span className={styles.cardLabel}>{t.members}</span>
                  <span className={styles.cardValue}>{cer.numeroMembri}</span>
                </span>
                <span className={styles.cardRow}>
                  <span className={styles.cardLabel}>{t.cabin}</span>
                  <span className={styles.cardValue}>{cer.cabinaPrimaria || '—'}</span>
                </span>
              </span>
              <span className={styles.cardFooter}>
                <span className={styles.docs}>
                  {contaDocumentiCompleti(cer)}/{DOCUMENTI_CER.length} {t.docsLabel}
                </span>
                <span className={styles.openLink}>{t.open} →</span>
              </span>
            </button>
          ))}
        </div>
      )}
      </div>
      )}
    </>
  )
}
