import { useState, useEffect, useRef } from 'react'
import { ESG_INDICATORS } from '../data/esg-indicators'
import { motivoNonApplicabile } from '../domain/esg'
import { testiIndicatore } from '../data/esg-indicators-en'
import styles from './ESGQuestionnaire.module.css'

const CATEGORY_ICONS = { E: '🌱', S: '👥', G: '⚖' }

export default function ESGQuestionnaire({ risposte, datiAutomatici, onSave, onClose, t, lang = 'it' }) {
  const [activeCategory, setActiveCategory] = useState('E')
  const [localAnswers, setLocalAnswers] = useState({ ...risposte })
  const latestAnswersRef = useRef({ ...risposte })
  const onSaveRef = useRef(onSave)
  const didSaveRef = useRef(false)

  useEffect(() => { onSaveRef.current = onSave }, [onSave])

  // Salvataggio automatico su unmount se non già salvato esplicitamente
  useEffect(() => {
    return () => {
      if (!didSaveRef.current) onSaveRef.current(latestAnswersRef.current)
    }
  }, [])

  const indicatorsByCategory = {
    E: ESG_INDICATORS.filter(i => i.category === 'E'),
    S: ESG_INDICATORS.filter(i => i.category === 'S'),
    G: ESG_INDICATORS.filter(i => i.category === 'G'),
  }

  const currentIndicators = indicatorsByCategory[activeCategory]

  function handleChange(id, value) {
    const updated = { ...localAnswers, [id]: value }
    setLocalAnswers(updated)
    latestAnswersRef.current = updated
  }

  function handleSaveAndClose() {
    didSaveRef.current = true
    onSave(localAnswers)
    onClose()
  }

  // Domande che non riguardano l'organizzazione (es. CdA con amministratore unico)
  const isFuoriContesto = (ind) => motivoNonApplicabile(ind, localAnswers) === 'contesto'

  function countAnswered(cat) {
    return indicatorsByCategory[cat].filter(i => {
      const r = localAnswers[i.id]
      return !isFuoriContesto(i) && r !== undefined && r !== null && r !== ''
    }).length
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={handleSaveAndClose}>← {t.back}</button>
        <button className={styles.saveBtn} onClick={handleSaveAndClose}>{t.saveExit}</button>
      </div>

      <div className={styles.titleSection}>
        <div className={styles.cardTitle}>{t.questionnaireTitle}</div>
        <h1 className={styles.h1}>{t.questionnaireSub}</h1>
      </div>

      <div className={styles.tabs}>
        {['E', 'S', 'G'].map(cat => {
          const total = indicatorsByCategory[cat].filter((i) => !isFuoriContesto(i)).length
          const answered = countAnswered(cat)
          return (
            <button
              key={cat}
              aria-pressed={activeCategory === cat}
              className={`${styles.tab} ${activeCategory === cat ? styles.tabActive : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              <span className={styles.tabIcon}>{CATEGORY_ICONS[cat]}</span>
              <span className={styles.tabName}>{{ E: t.environmental, S: t.social, G: t.governance }[cat]}</span>
              <span className={styles.tabCount}>{answered}/{total}</span>
            </button>
          )
        })}
      </div>

      <div className={styles.indicatorsList}>
        {currentIndicators.map(ind => {
          const value = localAnswers[ind.id]
          const isAuto = datiAutomatici[ind.id] !== undefined && value === datiAutomatici[ind.id]
          const motivo = motivoNonApplicabile(ind, localAnswers)
          const testi = testiIndicatore(ind, lang)

          if (motivo === 'contesto') {
            return (
              <div key={ind.id} className={`${styles.indicatorCard} ${styles.notApplicable}`}>
                <div className={styles.indHeader}>
                  <span className={styles.indCode}>{ind.id}</span>
                  <span className={styles.indQuestion}>{testi.question}</span>
                </div>
                <div className={styles.indMeta}>{t.nonApplicabile}</div>
              </div>
            )
          }

          // La domanda dà il nome al gruppo dei pulsanti e al campo: un lettore di schermo
          // annuncia "Sì" o il campo numerico insieme alla domanda a cui rispondono
          const idDomanda = `esg-domanda-${ind.id}`
          return (
            <div key={ind.id} className={styles.indicatorCard} role="group" aria-labelledby={idDomanda}>
              <div className={styles.indHeader}>
                <span className={styles.indCode}>{ind.id}</span>
                <span id={idDomanda} className={styles.indQuestion}>{testi.question}</span>
                {isAuto && <span className={styles.autoBadge}>{t.autoFilled}</span>}
              </div>

              <div className={styles.indInput}>
                {ind.type === 'boolean' && (
                  <div className={styles.boolGroup}>
                    <button
                      aria-pressed={value === true}
                      className={`${styles.boolBtn} ${value === true ? styles.boolActive : ''}`}
                      onClick={() => handleChange(ind.id, true)}
                    >
                      {t.yes}
                    </button>
                    <button
                      aria-pressed={value === false}
                      className={`${styles.boolBtn} ${value === false ? styles.boolActive : ''}`}
                      onClick={() => handleChange(ind.id, false)}
                    >
                      {t.no}
                    </button>
                  </div>
                )}

                {ind.type === 'number' && (
                  <div className={styles.numWrap}>
                    <input
                      type="number"
                      aria-labelledby={idDomanda}
                      value={value ?? ''}
                      onChange={(e) => handleChange(ind.id, e.target.value === '' ? null : parseFloat(e.target.value))}
                      placeholder="0"
                      min={0}
                      step="any"
                    />
                    {testi.unit && <span className={styles.numUnit}>{testi.unit}</span>}
                  </div>
                )}

                {ind.type === 'percentage' && (
                  <div className={styles.numWrap}>
                    <input
                      type="number"
                      aria-labelledby={idDomanda}
                      value={value ?? ''}
                      onChange={(e) => handleChange(ind.id, e.target.value === '' ? null : parseFloat(e.target.value))}
                      placeholder="0"
                      min={0}
                      max={100}
                      step="any"
                    />
                    <span className={styles.numUnit}>%</span>
                  </div>
                )}

                {ind.type === 'select' && (
                  <div className={styles.selectGroup}>
                    {ind.options.map(opt => (
                      <button
                        key={opt}
                        aria-pressed={value === opt}
                        className={`${styles.selectBtn} ${value === opt ? styles.selectActive : ''}`}
                        onClick={() => handleChange(ind.id, opt)}
                      >
                        {testi.etichettaOpzione(opt)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.indMeta}>
                {ind.weight === 0
                  ? <span className={styles.weight}>{t.domandaContesto}</span>
                  : <span className={styles.weight}>{t.weight}: {'★'.repeat(ind.weight)}{'☆'.repeat(5 - ind.weight)}</span>}
                {motivo === 'dipendenti_mancanti' && <span className={styles.weight}> · {t.servonoDipendenti}</span>}
              </div>
            </div>
          )
        })}
      </div>

      <div className={styles.footer}>
        <button className={styles.primaryBtn} onClick={handleSaveAndClose}>
          {t.saveAndContinue}
        </button>
      </div>
    </div>
  )
}
