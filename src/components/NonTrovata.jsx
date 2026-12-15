import { useEffect } from 'react'
import { naviga, metaNoindex } from '../router/navigazione'
import styles from './NonTrovata.module.css'

/** Indirizzo sconosciuto: pagina dedicata con i link per tornare, non la landing. */
export default function NonTrovata({ haProfilo, t }) {
  useEffect(() => metaNoindex(), [])
  const vai = (destinazione) => (e) => {
    e.preventDefault()
    naviga(destinazione)
  }
  return (
    <main className={styles.wrap}>
      <h1 className={styles.titolo}>{t.titolo}</h1>
      <p className={styles.testo}>{t.testo}</p>
      <div className={styles.link}>
        {haProfilo && <a href="/servizi" onClick={vai('/servizi')}>{t.servizi}</a>}
        <a href="/" onClick={vai('/')}>{t.home}</a>
      </div>
    </main>
  )
}
