import { useState } from 'react'
import { useOrganization } from '../store/organization.store'
import styles from './CERForm.module.css'

const LEGAL_FORM_VALS = ['associazione', 'cooperativa', 'consorzio', 'altro']
const PLANT_TYPE_ICONS = { fotovoltaico: '☀', eolico: '◎', idroelettrico: '≋', biogas: '◯', misto: '⊕' }
const PLANT_TYPE_VALS = Object.keys(PLANT_TYPE_ICONS)

/**
 * Il campo vuoto resta vuoto mentre l'utente scrive. Con un ripiego (`|| 1`) il campo
 * svuotato tornava a "1" e chi scriveva 15 otteneva 115. Il passo non prosegue finché il
 * valore non è valido (canProceed).
 */
const numeroOVuoto = (testo, converti) => (testo === '' ? '' : converti(testo))

export default function CERForm({ onCreated, onCancel, t }) {
  const [, store] = useOrganization()
  const [step, setStep] = useState(1)
  const [data, setData] = useState({
    nome: '',
    formaGiuridica: 'associazione',
    indirizzoSede: '',
    cap: '',
    provincia: '',
    cabinaPrimaria: '',
    potenzaTotaleKw: 0,
    tipologiaImpianto: 'fotovoltaico',
    numeroMembri: 1,
  })

  const totalSteps = 4
  const canProceed = {
    1: data.nome.trim().length > 0 && data.formaGiuridica,
    2: data.indirizzoSede.trim() && /^\d{5}$/.test(data.cap) && /^[A-Z]{2}$/.test(data.provincia),
    3: data.cabinaPrimaria.trim() && data.potenzaTotaleKw > 0,
    4: Number.isInteger(data.numeroMembri) && data.numeroMembri >= 1 && data.tipologiaImpianto,
  }

  function handleFinish() {
    const cer = store.addCER(data)
    onCreated(cer)
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <div className={styles.header}>
          <button className={styles.backBtn} onClick={onCancel}>← {t.cancel}</button>
          <span className={styles.progress}>{t.step} {step}/{totalSteps}</span>
        </div>

        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${(step / totalSteps) * 100}%` }} />
        </div>

        {step === 1 && (
          <>
            <h2 className={styles.title}>{t.formStep1Title}</h2>
            <p className={styles.subtitle}>{t.formStep1Sub}</p>
            <div className={styles.field}>
              <label htmlFor="cer-nome">{t.cerName}</label>
              <input
                id="cer-nome"
                type="text"
                value={data.nome}
                onChange={(e) => setData({ ...data, nome: e.target.value })}
                placeholder={t.cerNamePh}
                autoFocus
              />
            </div>
            <div className={styles.field}>
              {/* L'etichetta dà il nome al gruppo di pulsanti: il lettore di schermo la annuncia */}
              <label id="cer-forma-giuridica">{t.legalForm}</label>
              <div className={styles.options} role="group" aria-labelledby="cer-forma-giuridica">
                {LEGAL_FORM_VALS.map(val => (
                  <button
                    type="button"
                    key={val}
                    aria-pressed={data.formaGiuridica === val}
                    className={`${styles.option} ${data.formaGiuridica === val ? styles.optionActive : ''}`}
                    onClick={() => setData({ ...data, formaGiuridica: val })}
                  >
                    {t.legalForms[val]}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className={styles.title}>{t.formStep2Title}</h2>
            <p className={styles.subtitle}>{t.formStep2Sub}</p>
            <div className={styles.field}>
              <label htmlFor="cer-indirizzo">{t.address}</label>
              <input
                id="cer-indirizzo"
                type="text"
                value={data.indirizzoSede}
                onChange={(e) => setData({ ...data, indirizzoSede: e.target.value })}
                placeholder={t.addressPh}
                autoFocus
              />
            </div>
            <div className={styles.row2}>
              <div className={styles.field}>
                <label htmlFor="cer-cap">{t.cap}</label>
                <input
                id="cer-cap"
                  type="text"
                  value={data.cap}
                  onChange={(e) => setData({ ...data, cap: e.target.value.replace(/\D/g, '') })}
                  inputMode="numeric"
                  placeholder="20100"
                  maxLength={5}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="cer-provincia">{t.province}</label>
                <input
                id="cer-provincia"
                  type="text"
                  value={data.provincia}
                  onChange={(e) => setData({ ...data, provincia: e.target.value.replace(/[^a-z]/gi, '').toUpperCase() })}
                  placeholder="MI"
                  maxLength={2}
                />
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className={styles.title}>{t.formStep3Title}</h2>
            <p className={styles.subtitle}>{t.formStep3Sub}</p>
            <div className={styles.field}>
              <label htmlFor="cer-cabina">{t.cabin}</label>
              <input
                id="cer-cabina"
                type="text"
                value={data.cabinaPrimaria}
                onChange={(e) => setData({ ...data, cabinaPrimaria: e.target.value })}
                placeholder={t.cabinPh}
                autoFocus
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="cer-potenza">{t.power}</label>
              <input
                id="cer-potenza"
                type="number"
                value={data.potenzaTotaleKw}
                onChange={(e) => setData({ ...data, potenzaTotaleKw: numeroOVuoto(e.target.value, parseFloat) })}
                placeholder="100"
                min={0}
                step={0.1}
              />
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h2 className={styles.title}>{t.formStep4Title}</h2>
            <p className={styles.subtitle}>{t.formStep4Sub}</p>
            <div className={styles.field}>
              <label id="cer-tipologia">{t.plantType}</label>
              <div className={styles.options} role="group" aria-labelledby="cer-tipologia">
                {PLANT_TYPE_VALS.map(val => (
                  <button
                    type="button"
                    key={val}
                    aria-pressed={data.tipologiaImpianto === val}
                    className={`${styles.option} ${data.tipologiaImpianto === val ? styles.optionActive : ''}`}
                    onClick={() => setData({ ...data, tipologiaImpianto: val })}
                  >
                    {PLANT_TYPE_ICONS[val]} {t.plantTypes[val]}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.field}>
              <label htmlFor="cer-membri">{t.members}</label>
              <input
                id="cer-membri"
                type="number"
                value={data.numeroMembri}
                onChange={(e) => setData({ ...data, numeroMembri: numeroOVuoto(e.target.value, (v) => parseInt(v, 10)) })}
                placeholder="10"
                min={1}
              />
            </div>
          </>
        )}

        <div className={styles.actions}>
          {step > 1 && (
            <button className={styles.prevBtn} onClick={() => setStep(step - 1)}>
              ← {t.back}
            </button>
          )}
          {step < totalSteps && (
            <button
              className={styles.nextBtn}
              onClick={() => setStep(step + 1)}
              disabled={!canProceed[step]}
            >
              {t.next} →
            </button>
          )}
          {step === totalSteps && (
            <button
              className={styles.finishBtn}
              onClick={handleFinish}
              disabled={!canProceed[step]}
            >
              {t.createCER}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
