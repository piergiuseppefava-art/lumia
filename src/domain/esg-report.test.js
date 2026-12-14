import { describe, it, expect } from 'vitest'
import { calcolaScoreESG } from './esg.js'
import { creaReportSalvato, reportSuperato, intestazioneReportPdf } from './esg-report.js'

const risposte = { E03: 60, E04: true, S03: 10, G01: true }
const report = () => creaReportSalvato({ text: '# Report', incompleto: false, score: calcolaScoreESG(risposte) }, risposte, new Date('2026-12-01T10:00:00Z'))

const t = {
  pdfScore: (s) => `Score del report: ${s.total}/100 — Classe ${s.classe}`,
  pdfGenerato: (d) => `Generato: ${d}`,
  pdfSuperato: 'REPORT SUPERATO',
  incompletePdf: 'REPORT INCOMPLETO',
}

describe('report ESG superato', () => {
  it('un report appena generato con le risposte attuali non è superato', () => {
    expect(reportSuperato(report(), risposte)).toBe(false)
  })

  it('salva lo score e la versione del metodo con cui è stato scritto il testo', () => {
    expect(report().score).toEqual(calcolaScoreESG(risposte))
    expect(report().score.scoringVersion).toBe(2)
  })

  it('cambiare una risposta lo rende superato', () => {
    expect(reportSuperato(report(), { ...risposte, S03: 25 })).toBe(true)
  })

  it('aggiungere o togliere una risposta lo rende superato', () => {
    expect(reportSuperato(report(), { ...risposte, S09: 4 })).toBe(true)
    const senzaG01 = Object.fromEntries(Object.entries(risposte).filter(([k]) => k !== 'G01'))
    expect(reportSuperato(report(), senzaG01)).toBe(true)
  })

  it('una risposta lasciata vuota equivale a nessuna risposta', () => {
    expect(reportSuperato(report(), { ...risposte, S09: null, S08: '' })).toBe(false)
  })

  it('un report scritto con un metodo di calcolo precedente è superato anche con le stesse risposte', () => {
    const vecchio = { ...report(), score: { ...report().score, scoringVersion: 1 } }
    expect(reportSuperato(vecchio, risposte)).toBe(true)
  })

  it('un report salvato prima di questa verifica (senza score né risposte) è superato', () => {
    expect(reportSuperato({ content: '# Report', generatedAt: '2026-06-01T00:00:00Z' }, risposte)).toBe(true)
  })
})

describe('intestazione del PDF', () => {
  it('riporta lo score del report, mai quello attuale sopra il testo vecchio', () => {
    const r = report()
    const nuoveRisposte = { ...risposte, E03: 100, S03: 5 }
    const righe = intestazioneReportPdf(r, nuoveRisposte, t).join('\n')
    expect(righe).toContain(`Score del report: ${r.score.total}/100`)
    expect(righe).not.toContain(`${calcolaScoreESG(nuoveRisposte).total}/100`)
    expect(righe).toContain('REPORT SUPERATO')
  })

  it('un report aggiornato non porta l\'avviso di superato', () => {
    expect(intestazioneReportPdf(report(), risposte, t).join('\n')).not.toContain('SUPERATO')
  })

  it('un report senza score salvato non mostra nessuno score', () => {
    const righe = intestazioneReportPdf({ content: '# R', generatedAt: '2026-06-01T00:00:00Z' }, risposte, t).join('\n')
    expect(righe).not.toMatch(/\/100/)
    expect(righe).toContain('REPORT SUPERATO')
  })

  it('un report incompleto lo dichiara in testa', () => {
    const r = { ...report(), incompleto: true }
    expect(intestazioneReportPdf(r, risposte, t)[0]).toBe('REPORT INCOMPLETO')
  })
})
