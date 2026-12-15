import { useSyncExternalStore } from 'react'
import { statoArchivio } from '../store/archivio'
import { T } from '../i18n'
import styles from './AvvisoSolaLettura.module.css'

/**
 * Dati salvati da una versione più nuova dell'app (un'altra scheda o un aggiornamento
 * poi annullato): l'app li legge ma non li sovrascrive. Vedi src/store/archivio.js.
 */
export default function AvvisoSolaLettura({ archivio = statoArchivio, lang = 'it' }) {
  const { solaLettura } = useSyncExternalStore(archivio.subscribe, archivio.get, archivio.get)
  if (!solaLettura) return null
  return <div className={styles.avviso} role="alert">{(T[lang] ?? T.it).archivio.solaLettura}</div>
}
