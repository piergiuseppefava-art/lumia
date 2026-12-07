import { Component } from 'react'
import styles from './ErrorBoundary.module.css'

/**
 * variant="inline": isola il crash di una singola sezione e permette di
 * riprovare senza ricaricare l'app. Senza variant: schermata a pagina intera.
 */
export default class ErrorBoundary extends Component {
  static getDerivedStateFromError() {
    return { crashed: true }
  }

  constructor(props) {
    super(props)
    this.state = { crashed: false }
    this.handleRetry = this.handleRetry.bind(this)
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  handleRetry() {
    if (this.props.variant === 'inline') this.setState({ crashed: false })
    else window.location.reload()
  }

  render() {
    if (!this.state.crashed) return this.props.children

    const inline = this.props.variant === 'inline'
    const Title = inline ? 'h2' : 'h1'
    return (
      <div className={inline ? styles.wrapInline : styles.wrap} role="alert">
        <div className={styles.box}>
          {!inline && <div className={styles.logo}>⚡ Lumia</div>}
          <Title className={styles.title}>
            Qualcosa è andato storto<br />
            <span className={styles.titleEn}>Something went wrong</span>
          </Title>
          <p className={styles.sub}>
            Si è verificato un errore imprevisto.<br />
            An unexpected error occurred.
          </p>
          <button className={styles.btn} onClick={this.handleRetry}>
            {inline ? 'Riprova / Retry' : 'Ricarica / Reload'}
          </button>
        </div>
      </div>
    )
  }
}
