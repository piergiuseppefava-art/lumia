function sanitizeForPDF(text) {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '--')
    .replace(/–/g, '-')
    .replace(/…/g, '...')
}

/**
 * Nome file sicuro per il download: solo lettere, cifre, "-" e "_".
 */
export function safeFilename(name, ext) {
  const base = String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80)
  return `${base || 'documento'}.${ext}`
}

const SEPARATORE_TABELLA = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/
const celle = (riga) => riga.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())

/**
 * Tabelle Markdown in righe di testo: nel PDF il carattere è proporzionale e le colonne
 * non si possono allineare, quindi ogni riga di dati diventa
 * "• Intestazione: valore · Intestazione: valore". Una tabella è riconosciuta solo
 * da intestazione + riga di separazione (|---|---|).
 */
function tabelleInRighe(testo) {
  const righe = testo.split('\n')
  const uscita = []
  for (let i = 0; i < righe.length; i++) {
    const intestazione = righe[i]
    if (intestazione.trim().startsWith('|') && SEPARATORE_TABELLA.test(righe[i + 1]?.trim() ?? '')) {
      const nomi = celle(intestazione)
      i += 2
      while (i < righe.length && righe[i].trim().startsWith('|')) {
        uscita.push('• ' + celle(righe[i]).map((v, k) => (nomi[k] ? `${nomi[k]}: ${v}` : v)).join(' · '))
        i++
      }
      i--
      continue
    }
    uscita.push(intestazione)
  }
  return uscita.join('\n')
}

/** Il Markdown dei documenti generati, ridotto a testo semplice per il PDF. */
export function markdownInTesto(content) {
  return tabelleInRighe(content)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^[-*]\s+/gm, '• ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/^---+$/gm, '')
}

/**
 * footer: testo ripetuto a piè di ogni pagina (es. "DOCUMENTO INCOMPLETO"), così
 * l'avviso resta visibile anche se le pagine vengono stampate o inoltrate separatamente.
 */
export async function generatePDF({ title, headerLines = [], content, filename, footer = null }) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  let y = 20

  pdf.setFontSize(14)
  pdf.text(title, 15, y)
  y += 10

  if (headerLines.length > 0) {
    pdf.setFontSize(10)
    headerLines.forEach(line => {
      pdf.text(line, 15, y)
      y += 6
    })
  }

  pdf.setFontSize(10)
  const plain = markdownInTesto(sanitizeForPDF(content))
  const lines = pdf.splitTextToSize(plain, 180)
  lines.forEach(line => {
    if (y > 280) {
      pdf.addPage()
      y = 20
    }
    pdf.text(line, 15, y)
    y += 5
  })

  if (footer) {
    const totale = pdf.getNumberOfPages()
    pdf.setFontSize(9)
    for (let n = 1; n <= totale; n++) {
      pdf.setPage(n)
      pdf.text(sanitizeForPDF(footer), 15, 290)
    }
  }

  pdf.save(filename)
}
