import { useId, useMemo, useState } from 'react'
import { PUN_RIFERIMENTO } from '../data/riferimenti'
import { calcCostoAttuale, fmt } from '../utils/calc'
import { useCatalogoOfferte } from '../hooks/useCatalogoOfferte'
import { classificaOfferte, etichettaOfferta, oggiIso } from '../domain/offerte'
import { confrontoOfferteApplicabile, statoTipoCliente } from '../domain/energia'
import styles from './AlertContratto.module.css'

export default function AlertContratto({ inputs, t }) {
  const sogliaId = useId()
  const [soglia, setSoglia] = useState(200)
  const [chiuso, setChiuso] = useState(false)
  const { catalogo } = useCatalogoOfferte()

  // Migliore tra TUTTE le offerte valide per l'utente (scadenza, consumo, potenza), senza filtri
  const analisi = useMemo(() => {
    if (!catalogo) return null
    const { consumoAnnuo, prezzoAttuale, quotaFissaAttuale, potenzaImpegnata } = inputs
    const { migliore } = classificaOfferte(catalogo.offerte, {
      consumoAnnuo, potenzaImpegnata, oggi: oggiIso(), pun: PUN_RIFERIMENTO,
    })
    if (!migliore) return null
    const risparmioAnno = calcCostoAttuale(consumoAnnuo, prezzoAttuale, quotaFissaAttuale) - migliore.costoAnnuo
    return { migliore, risparmioAnno, conviene: risparmioAnno >= soglia }
  }, [catalogo, inputs, soglia])

  if (chiuso) return null

  // Le offerte del catalogo sono business: a un cliente domestico non si consiglia di passare a una di esse
  if (!confrontoOfferteApplicabile(inputs.tipoCliente)) {
    return (
      <div className={`${styles.wrap} ${styles.ok}`} role="note">
        <div className={styles.left}>
          <div className={styles.icon}>ℹ</div>
          <div className={styles.content}>
            <div className={styles.title}>{t.domesticoTitle}</div>
            <div className={styles.sub}>{t.domesticoDesc}</div>
          </div>
        </div>
      </div>
    )
  }

  if (!analisi) return null
  const { migliore, risparmioAnno, conviene } = analisi

  return (
    <div className={`${styles.wrap} ${conviene ? styles.alert : styles.ok}`}>
      <div className={styles.left}>
        {conviene ? (
          <>
            <div className={styles.icon}>⚠</div>
            <div className={styles.content}>
              <div className={styles.title}>{t.notOptimal}</div>
              <div className={styles.sub}>
                {t.notOptimalDesc(etichettaOfferta(migliore, t.spreadNonIndicato), fmt(risparmioAnno), fmt(soglia, 0))}
              </div>
              {statoTipoCliente(inputs.tipoCliente) === 'non_verificato' && (
                <div className={styles.sub}>{t.tipoNonVerificato}</div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className={styles.icon} style={{ color: 'var(--green)' }}>✓</div>
            <div className={styles.content}>
              <div className={styles.title} style={{ color: 'var(--green)' }}>{t.optimal}</div>
              <div className={styles.sub}>{t.optimalDesc(fmt(soglia, 0))}</div>
              {statoTipoCliente(inputs.tipoCliente) === 'non_verificato' && (
                <div className={styles.sub}>{t.tipoNonVerificato}</div>
              )}
            </div>
          </>
        )}
      </div>
      <div className={styles.right}>
        <div className={styles.sogliaWrap}>
          <label className={styles.sogliaLabel} htmlFor={sogliaId}>{t.soglia}</label>
          <div className={styles.sogliaInput}>
            <input
              id={sogliaId}
              type="number"
              value={soglia}
              min={0}
              step={50}
              onChange={(e) => setSoglia(parseFloat(e.target.value) || 0)}
            />
            <span className={styles.sogliaUnit}>{t.unit}</span>
          </div>
        </div>
        <button className={styles.closeBtn} onClick={() => setChiuso(true)} aria-label={t.close}>×</button>
      </div>
    </div>
  )
}
