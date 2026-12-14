import { useMemo } from 'react'
import { FATTORE_EMISSIONI } from '../data/riferimenti'
import { fmt } from '../utils/calc'
import { etichettaOfferta } from '../domain/offerte'
import styles from './PremiumVerde.module.css'

/**
 * Sovrapprezzo dell'energia verde: migliore offerta verde contro migliore non verde,
 * tra TUTTE le offerte valide (`valide`, già ordinate per costo annuo), senza filtri.
 */
export default function PremiumVerde({ inputs, valide, t }) {
  const { consumoAnnuo } = inputs

  const analisi = useMemo(() => {
    const miglioreVerde = valide.find(o => o.verde)
    const miglioreNonVerde = valide.find(o => !o.verde)
    if (!miglioreVerde || !miglioreNonVerde) return null

    const premiumAnno = miglioreVerde.costoAnnuo - miglioreNonVerde.costoAnnuo
    const premiumMese = premiumAnno / 12
    const co2Evitata = consumoAnnuo * FATTORE_EMISSIONI / 1000
    const costoPertCO2 = co2Evitata > 0 ? premiumAnno / co2Evitata : 0

    return { miglioreVerde, miglioreNonVerde, premiumMese, premiumAnno, co2Evitata, costoPertCO2 }
  }, [consumoAnnuo, valide])

  if (!analisi) return null

  const { miglioreVerde, miglioreNonVerde, premiumMese, premiumAnno, co2Evitata, costoPertCO2 } = analisi
  // Il sovrapprezzo può essere negativo: la verde più economica costa meno della standard
  const piuCara = premiumAnno > 0
  const conveniente = premiumAnno < 500

  return (
    <div className={styles.wrap}>
      <div className={styles.cardTitle}>{t.title}</div>

      <div className={styles.confronto}>
        <div className={styles.offertaBox}>
          <div className={styles.offertaLabel}>{t.migliorVerde}</div>
          <div className={styles.offertaNome}>{etichettaOfferta(miglioreVerde, t.spreadNonIndicato)}</div>
          <div className={styles.offertaPrezzo}>{fmt(miglioreVerde.costoAnnuo)} {t.perYear}</div>
          <div className={styles.offertaBadge} style={{ color: 'var(--green)', background: 'rgba(46,204,113,0.1)' }}>
            ✓ {t.verde}
          </div>
        </div>

        <div className={styles.vs}>vs</div>

        <div className={styles.offertaBox}>
          <div className={styles.offertaLabel}>{t.migliorStd}</div>
          <div className={styles.offertaNome}>{etichettaOfferta(miglioreNonVerde, t.spreadNonIndicato)}</div>
          <div className={styles.offertaPrezzo}>{fmt(miglioreNonVerde.costoAnnuo)} {t.perYear}</div>
          <div className={styles.offertaBadge} style={{ color: 'var(--text3)', background: 'var(--bg3)' }}>
            ◆ {t.standard}
          </div>
        </div>
      </div>

      <div className={styles.metriche}>
        <div className={styles.metrica}>
          <div className={styles.metricaLabel}>{t.premiumMese}</div>
          <div className={styles.metricaVal} style={{ color: premiumMese > 0 ? 'var(--amber)' : 'var(--green)' }}>
            {premiumMese > 0 ? '+' : ''}{fmt(premiumMese)} €
          </div>
        </div>
        <div className={styles.metrica}>
          <div className={styles.metricaLabel}>{t.premiumAnno}</div>
          <div className={styles.metricaVal} style={{ color: premiumMese > 0 ? 'var(--amber)' : 'var(--green)' }}>
            {premiumAnno > 0 ? '+' : ''}{fmt(premiumAnno)} €
          </div>
        </div>
        <div className={styles.metrica}>
          <div className={styles.metricaLabel}>{t.co2Evitata}</div>
          <div className={styles.metricaVal} style={{ color: 'var(--green)' }}>
            {fmt(co2Evitata, 2)} tCO₂
          </div>
        </div>
        <div className={styles.metrica}>
          <div className={styles.metricaLabel}>{t.costoTco2}</div>
          {/* Se la verde costa meno, il "costo" per tonnellata sarebbe negativo: non ha senso mostrarlo */}
          {piuCara
            ? <div className={styles.metricaVal}>{fmt(costoPertCO2)} €/t</div>
            : <div className={styles.metricaVal} style={{ color: 'var(--green)' }}>— <span className={styles.metricaNota}>{t.verdeGiaMeno}</span></div>}
        </div>
      </div>

      <div className={`${styles.verdetto} ${conveniente ? styles.verdettoPro : styles.verdettoNeutro}`}>
        {!piuCara
          ? t.verdettoMeno(fmt(-premiumAnno), fmt(-premiumMese))
          : conveniente
            ? t.verdettoPro(fmt(premiumAnno), fmt(premiumMese))
            : t.verdettoNeutro(fmt(premiumAnno))
        }
      </div>
    </div>
  )
}
