import { Fragment, useEffect, useState } from 'react'
import { T } from '../i18n'
import styles from './Landing.module.css'
import { useScrollReveal } from '../hooks/useScrollReveal'
import Cifre from './Cifre'

export default function Landing({ onEntra, lang, setLang }) {
  const t = T[lang].landing
  const [scrolled, setScrolled] = useState(false)

  const problemaRef = useScrollReveal()
  const featuresRef = useScrollReveal()
  const ctaRef = useScrollReveal()

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 50)
    window.addEventListener('scroll', handler)
    return () => window.removeEventListener('scroll', handler)
  }, [])

  const line1 = t.heroTitle1.split(' ')
  const line2 = t.heroTitle2.split(' ')
  const line3 = t.heroTitle3.split(' ')
  const totalWords = line1.length + line2.length + line3.length

  return (
    <div className={styles.wrap}>
      <nav className={`${styles.nav} ${scrolled ? styles.navScrolled : ''}`}>
        <span className={styles.navLogo}>⚡ Lumia</span>
        <div className={styles.navRight}>
          <div className={styles.langSwitch}>
            <button
              className={`${styles.langBtn} ${lang === 'it' ? styles.langActive : ''}`}
              onClick={() => setLang('it')}
            >IT</button>
            <span className={styles.langDivider}>|</span>
            <button
              className={`${styles.langBtn} ${lang === 'en' ? styles.langActive : ''}`}
              onClick={() => setLang('en')}
            >EN</button>
          </div>
          <button className={styles.navCta} onClick={onEntra}>
            {lang === 'it' ? 'Entra →' : 'Enter →'}
          </button>
        </div>
      </nav>

      <main>
      <section className={styles.hero}>
        <div className={styles.grid} />
        <div className={styles.particle1} />
        <div className={styles.particle2} />
        <div className={styles.particle3} />
        <div className={styles.particle4} />
        <div className={styles.particle5} />
        <div className={styles.heroContent}>
          <div className={styles.pill} style={{ animationDelay: '0ms' }}>{t.pill}</div>
          <h1 className={styles.heroTitle}>
            {line1.map((word, i) => (
              <Fragment key={`l1-${i}`}>
                {i > 0 && ' '}
                <span
                  className={styles.heroWord}
                  style={{ animationDelay: `${i * 80 + 100}ms` }}
                >
                  {word}
                </span>
              </Fragment>
            ))}
            <br />
            {line2.map((word, i) => (
              <Fragment key={`l2-${i}`}>
                {i > 0 && ' '}
                <span
                  className={styles.heroWord}
                  style={{ animationDelay: `${(line1.length + i) * 80 + 100}ms` }}
                >
                  {word}
                </span>
              </Fragment>
            ))}
            <br />
            <span className={styles.heroAccent}>
              {line3.map((word, i) => (
                <Fragment key={`l3-${i}`}>
                  {i > 0 && ' '}
                  <span
                    className={styles.heroWord}
                    style={{ animationDelay: `${(line1.length + line2.length + i) * 80 + 100}ms` }}
                  >
                    {word}
                  </span>
                </Fragment>
              ))}
            </span>
          </h1>
          <p
            className={styles.heroSub}
            style={{ animationDelay: `${totalWords * 80 + 200}ms` }}
          >
            {t.heroSub}
          </p>
          <button
            className={styles.heroCta}
            style={{ animationDelay: `${totalWords * 80 + 320}ms` }}
            onClick={onEntra}
          >
            {t.heroCta}
          </button>
        </div>
        <div className={styles.scroll}>{t.scroll}</div>
      </section>

      <section ref={problemaRef} className={`${styles.problema} ${styles.revealSection}`}>
        <div className={styles.problemaInner}>
          <div className={styles.sectionTag}>{t.sectionTag1}</div>
          <h2 className={styles.sectionTitle}>
            {t.sectionTitle1}<br />
            <span style={{ color: 'var(--text3)' }}>{t.sectionTitle1b}</span>
          </h2>
          <Cifre lang={lang} styles={styles} />
        </div>
      </section>

      <section ref={featuresRef} className={`${styles.features} ${styles.revealSection}`}>
        <div className={styles.featuresInner}>
          <div className={styles.sectionTag}>{t.sectionTag2}</div>
          <h2 className={styles.sectionTitle}>{t.sectionTitle2}<br />{t.sectionTitle2b}</h2>
          <div className={styles.featureGrid}>
            {t.features.map((f, i) => (
              <div key={i} className={styles.featureCard}>
                <div className={styles.featureIcon}>{f.icon}</div>
                <div className={styles.featureTitle}>{f.title}</div>
                <div className={styles.featureDesc}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section ref={ctaRef} className={`${styles.cta} ${styles.revealSection}`}>
        <div className={styles.ctaInner}>
          <h2 className={styles.ctaTitle}>{t.ctaTitle}</h2>
          <button className={styles.ctaBtn} onClick={onEntra}>{t.ctaBtn}</button>
          <p className={styles.ctaNote}>{t.ctaNote}</p>
        </div>
      </section>

      </main>

      <footer className={styles.footer}>
        <span>{t.footer1}</span>
        <span style={{ color: 'var(--text3)' }}>{t.footer2}</span>
      </footer>
    </div>
  )
}
