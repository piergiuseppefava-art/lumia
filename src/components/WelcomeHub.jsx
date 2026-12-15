import Cifre from './Cifre'
import styles from './WelcomeHub.module.css'

export default function WelcomeHub({ onContinue, t, lang }) {
  return (
    <main className={styles.wrap}>
      <div className={styles.grid} />
      <div className={styles.particle1} />
      <div className={styles.particle2} />
      <div className={styles.particle3} />
      <div className={styles.particle4} />
      <div className={styles.particle5} />
      <div className={styles.content}>
        <h1 className={styles.mission}>{t.mission}</h1>
        <p className={styles.sub}>{t.sub}</p>
        <Cifre lang={lang} styles={styles} />
        <button className={styles.cta} onClick={onContinue}>{t.cta}</button>
      </div>
    </main>
  )
}
