import { useId, useState } from 'react'
import { T } from '../i18n'
import { LINK_LINKEDIN } from '../data/autore'
import { leggiCodiceAccesso, salvaCodiceAccesso } from '../services/codice-accesso'
import styles from './AccessoAi.module.css'

/**
 * Accanto a ogni funzione AI: come avere un codice di accesso e il campo per inserirlo.
 * Nessun modulo e nessun dato raccolto: il codice si chiede all'autore su LinkedIn e
 * resta solo in sessionStorage. Tutte le istanze leggono lo stesso valore.
 */
export default function AccessoAi({ lang }) {
  const t = (T[lang] ?? T.it).accesso
  const [codice, setCodice] = useState(leggiCodiceAccesso)
  const id = useId()

  function aggiorna(e) {
    setCodice(e.target.value)
    salvaCodiceAccesso(e.target.value)
  }

  return (
    <div className={styles.accesso}>
      <p className={styles.invito}>
        {t.invito}{' '}
        <a href={LINK_LINKEDIN} target="_blank" rel="noopener noreferrer">{t.linkedin}</a>.
      </p>
      <label className={styles.campo} htmlFor={id}>
        <span>{t.etichetta}</span>
        <input
          id={id}
          type="text"
          value={codice}
          onChange={aggiorna}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className={styles.input}
        />
      </label>
    </div>
  )
}
