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

const { markdownInTesto } = await import('./pdf.js')

describe('dal Markdown al testo del PDF', () => {
  it('una tabella diventa una riga per riga di dati, con l\'intestazione accanto a ogni valore', () => {
    const md = [
      'Riepilogo:',
      '',
      '| Dimensione | Score | Classe |',
      '|:-----------|------:|:------:|',
      '| Ambientale | 72 | **B** |',
      '| Sociale | 55 | C |',
      '',
      'Fine.',
    ].join('\n')
    expect(markdownInTesto(md)).toBe([
      'Riepilogo:',
      '',
      '• Dimensione: Ambientale · Score: 72 · Classe: B',
      '• Dimensione: Sociale · Score: 55 · Classe: C',
      '',
      'Fine.',
    ].join('\n'))
  })

  it('nel PDF non restano i separatori della tabella', () => {
    const testo = markdownInTesto('| A | B |\n|---|---|\n| 1 | 2 |')
    expect(testo).not.toMatch(/\||---/)
  })

  it('una riga con barre verticali fuori da una tabella resta com\'è', () => {
    expect(markdownInTesto('Scope 1 | Scope 2')).toBe('Scope 1 | Scope 2')
  })

  it('titoli, grassetti, elenchi e liste numerate come prima', () => {
    expect(markdownInTesto('## Titolo\n**forte** e *corsivo*\n- voce\n1. primo')).toBe('Titolo\nforte e corsivo\n• voce\n1. primo')
  })
})
