import { useState } from 'react'
import { useOrganization } from '../store/organization.store'
import { generateEsgReport } from '../services/ai'
import { getColorByClass } from '../data/esg-indicators'
import { generatePDF, safeFilename } from '../utils/pdf'
import { creaReportSalvato, reportSuperato, intestazioneReportPdf } from '../domain/esg-report'
import MarkdownView from './MarkdownView'
import AccessoAi from './AccessoAi'
import { useSegnaleSmontaggio } from '../hooks/useSegnaleSmontaggio'
import { EsempioEsg } from './EsempiAi'
import styles from './ESGReport.module.css'

export default function ESGReport({ onBack, score, risposte, organizzazione, t, lang }) {
  const [, store] = useOrganization()
  const [stato, setStato] = useState('idle')
  const [errore, setErrore] = useState(null)
  const segnale = useSegnaleSmontaggio()

  const reportEsistente = organizzazione.esg?.ultimoReport
  // Risposte o metodo di calcolo cambiati dopo la generazione: il testo non descrive più lo score attuale
  const superato = reportEsistente ? reportSuperato(reportEsistente, risposte) : false

  async function handleGenerate() {
    setStato('generating')
    setErrore(null)
    try {
      const generato = await generateEsgReport(organizzazione, risposte, { lang, signal: segnale() })
      store.setESGReport(creaReportSalvato(generato, risposte))
    } catch (e) {
      if (e?.code === 'aborted') return // pagina lasciata: nessuno vede più il risultato
      setErrore(e.message)
    } finally {
      setStato('idle')
    }
  }

  async function handleDownloadPDF() {
    if (!reportEsistente) return
    await generatePDF({
      title: `Report ESG — ${organizzazione.nome}`,
      headerLines: intestazioneReportPdf(reportEsistente, risposte, t),
      footer: reportEsistente.incompleto ? t.incompleteFooter : null,
      content: reportEsistente.content,
      filename: safeFilename(`Report_ESG_${organizzazione.nome}`, 'pdf'),
    })
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={onBack}>← {t.back}</button>
        {reportEsistente && (
          <button className={styles.downloadBtn} onClick={handleDownloadPDF}>
            ↓ {t.downloadPDF}
          </button>
        )}
      </div>

      <div className={styles.titleSection}>
        <div className={styles.cardTitle}>{t.reportTitle}</div>
        <h1 className={styles.h1}>{organizzazione.nome}</h1>
        <div className={styles.scoreSummary}>
          <div className={styles.scoreItem}>
            <span className={styles.scoreLabel}>Score</span>
            <span className={styles.scoreValue}>{score.total}/100</span>
          </div>
          <div className={styles.scoreItem}>
            <span className={styles.scoreLabel}>{t.class}</span>
            <span className={styles.classBadge} style={{ background: getColorByClass(score.classe) }}>
              {score.classe}
            </span>
          </div>
          <div className={styles.scoreItem}>
            <span className={styles.scoreLabel}>E / S / G</span>
            <span className={styles.scoreValue}>{score.E} · {score.S} · {score.G}</span>
          </div>
        </div>
      </div>

      <AccessoAi lang={lang} />
      {!reportEsistente && <EsempioEsg lang={lang} />}

      {!reportEsistente && stato !== 'generating' && (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>📄</div>
          <div className={styles.emptyTitle}>{t.noReportYet}</div>
          <div className={styles.emptySub}>{t.noReportSub}</div>
          {errore && <div className={styles.error} role="alert">{errore}</div>}
          <button className={styles.primaryBtn} onClick={handleGenerate}>
            {t.generateReport} →
          </button>
        </div>
      )}

      {stato === 'generating' && (
        <div className={styles.loadingBox}>
          <div className={styles.spinner} />
          <div className={styles.loadingTitle}>{t.generatingReport}</div>
          <div className={styles.loadingSub}>{t.generatingReportSub}</div>
        </div>
      )}

      {reportEsistente && stato !== 'generating' && (
        <>
          <div className={styles.reportMeta}>
            <span>
              {t.generatedAt}: {new Date(reportEsistente.generatedAt).toLocaleString('it-IT')}
            </span>
            <button className={styles.regenBtn} onClick={handleGenerate}>
              {t.regenerate}
            </button>
          </div>
          {errore && <div className={styles.error} role="alert">{errore}</div>}
          {reportEsistente.incompleto && <div className={styles.error} role="alert">{t.incompleteWarning}</div>}
          {superato && (
            <div className={styles.error} role="alert">{t.reportSuperato(reportEsistente.score, score)}</div>
          )}

          <div className={styles.reportContent}>
            <MarkdownView content={reportEsistente.content} />
          </div>
        </>
      )}
    </div>
  )
}

