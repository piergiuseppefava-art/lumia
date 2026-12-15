import { Fragment } from 'react'
import { T } from '../i18n'
import { CIFRE } from '../data/cifre'
import { useCountUp } from '../hooks/useCountUp'
import { dataIt, etichettaMese } from '../utils/calc'

/** '2025-02-24' → "24/02/2025"; '2025-12' → "dicembre 2025" / "December 2025". */
export function dataFonte(iso, lang) {
  return iso.length === 7 ? etichettaMese(iso, lang === 'en' ? 'en-GB' : 'it-IT') : dataIt(iso)
}

function Cifra({ cifra, t, lang, styles }) {
  const testi = t[cifra.id]
  const [valore, finito, ref] = useCountUp(cifra.valore, { start: 0, duration: 1500 })
  const numero = testi.num(finito ? cifra.valore : Math.round(valore))
  const label = typeof testi.label === 'function' ? testi.label(dataFonte(cifra.fonti[0].data, lang)) : testi.label

  return (
    <div className={styles.stat}>
      <div ref={ref} className={styles.statNum}>{numero}</div>
      <div className={styles.statLabel}>{label}</div>
      <div className={styles.statDesc}>{testi.desc}</div>
      <div className={styles.statFonte}>
        {cifra.fonti.length > 1 ? t.fonti : t.fonte}:{' '}
        {cifra.fonti.map((fonte, i) => (
          <Fragment key={fonte.id}>
            {i > 0 && ' · '}
            <a href={fonte.url} target="_blank" rel="noopener noreferrer">{t.nomiFonti[fonte.id]}</a>
            , {dataFonte(fonte.data, lang)}
          </Fragment>
        ))}
      </div>
      {cifra.nota && (
        <div className={styles.statNota}>
          {testi.nota}{' '}
          (<a href={cifra.nota.url} target="_blank" rel="noopener noreferrer">{t.nomiFonti[cifra.nota.id]}</a>
          , {dataFonte(cifra.nota.data, lang)})
        </div>
      )}
    </div>
  )
}

/** Le cifre della home e del benvenuto, ognuna con fonte e data. `styles` viene dalla pagina. */
export default function Cifre({ lang, styles }) {
  const t = T[lang].cifre
  return (
    <div className={styles.stats}>
      {CIFRE.map((cifra) => <Cifra key={cifra.id} cifra={cifra} t={t} lang={lang} styles={styles} />)}
    </div>
  )
}
