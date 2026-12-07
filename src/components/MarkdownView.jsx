import ReactMarkdown from 'react-markdown'
import styles from './MarkdownView.module.css'

// Il contenuto è generato dall'AI: react-markdown non interpreta HTML grezzo
// e filtra gli URL pericolosi (javascript:, data:…). I link esterni si aprono
// in una nuova scheda senza accesso a window.opener.
const COMPONENTS = {
  // eslint-disable-next-line no-unused-vars
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
}

export default function MarkdownView({ content }) {
  return (
    <div className={styles.root}>
      <ReactMarkdown components={COMPONENTS}>{content}</ReactMarkdown>
    </div>
  )
}
