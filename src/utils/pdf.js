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
  const plain = sanitizeForPDF(content)
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^[-*]\s+/gm, '• ')
    .replace(/^\d+\.\s+/gm, (m) => m)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^>\s+/gm, '')
    .replace(/^---+$/gm, '')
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
