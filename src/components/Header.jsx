import styles from './Header.module.css'
import { useOrganization } from '../store/organization.store'

export default function Header({ lang, setLang, onMenuOpen }) {
  const [org] = useOrganization()

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.logo}>⚡</span>
        <span className={styles.name}>Lumia</span>
        {org.nome && (
          <>
            <span className={styles.divider}>/</span>
            <span className={styles.orgName} title={org.nome}>{org.nome}</span>
          </>
        )}
      </div>
      <div className={styles.right}>
        <div className={styles.langSwitch}>
          <button
            className={`${styles.langBtn} ${lang === 'it' ? styles.langActive : ''}`}
            aria-pressed={lang === 'it'}
            // Il nome accessibile comincia con il testo visibile (WCAG 2.5.3): chi usa i
            // comandi vocali dice "EN", il lettore di schermo legge anche la lingua per esteso
            aria-label="IT Italiano"
            lang="it"
            onClick={() => setLang('it')}
          >IT</button>
          <span className={styles.langDivider}>|</span>
          <button
            className={`${styles.langBtn} ${lang === 'en' ? styles.langActive : ''}`}
            aria-pressed={lang === 'en'}
            aria-label="EN English"
            lang="en"
            onClick={() => setLang('en')}
          >EN</button>
        </div>
        <button className={styles.hamburger} onClick={onMenuOpen} title="Menu" aria-label="Menu" aria-haspopup="dialog">☰</button>
      </div>
    </header>
  )
}
