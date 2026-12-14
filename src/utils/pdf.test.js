import { describe, it, expect, vi, beforeEach } from 'vitest'

// jsPDF simulato: registra il testo scritto su ciascuna pagina
const pagine = []
vi.mock('jspdf', () => ({
  jsPDF: class {
    constructor() { pagine.length = 0; pagine.push([]); this.corrente = 0 }
    setFontSize() {}
    setTextColor() {}
    text(testo) { pagine[this.corrente].push(String(testo)) }
    splitTextToSize(testo) { return testo.split('\n') }
    addPage() { pagine.push([]); this.corrente = pagine.length - 1 }
    getNumberOfPages() { return pagine.length }
    setPage(n) { this.corrente = n - 1 }
    save() {}
  },
}))

const { generatePDF } = await import('./pdf.js')

// Testo abbastanza lungo da occupare tre pagine
const contenutoLungo = Array.from({ length: 120 }, (_, i) => `Riga ${i + 1}`).join('\n')

describe('PDF di un documento incompleto', () => {
  beforeEach(() => { pagine.length = 0 })

  it('ogni pagina porta a piè di pagina "DOCUMENTO INCOMPLETO", non solo la prima', async () => {
    await generatePDF({ title: 'Statuto', content: contenutoLungo, filename: 'x.pdf', footer: 'DOCUMENTO INCOMPLETO' })
    expect(pagine.length).toBeGreaterThan(2)
    for (const pagina of pagine) expect(pagina).toContain('DOCUMENTO INCOMPLETO')
  })

  it('un documento completo non ha la scritta', async () => {
    await generatePDF({ title: 'Statuto', content: contenutoLungo, filename: 'x.pdf' })
    expect(pagine.flat()).not.toContain('DOCUMENTO INCOMPLETO')
  })
})
