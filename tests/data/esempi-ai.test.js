import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { DATA_ESEMPI, ESEMPIO_AZIENDA, ESEMPIO_CER, ESEMPIO_RISPOSTE_ESG, ESEMPIO_REPORT_ESG, esempioDocumentoCer } from '../../src/data/esempi-ai.js'
import { CER_DOC_TYPES, validateCerPayload, validateEsgPayload } from '../../api/_lib/validate.js'

const leggi = (percorso) => readFileSync(new URL(`../../public${percorso}`, import.meta.url), 'utf8')
const FILE = [...CER_DOC_TYPES.map(esempioDocumentoCer), ESEMPIO_REPORT_ESG]

describe('esempi generati dall\'AI (modalità demo)', () => {
  it('i dati inventati sono validi per il server: gli esempi passano dalla stessa validazione della produzione', () => {
    for (const docType of CER_DOC_TYPES) expect(() => validateCerPayload({ docType, cer: ESEMPIO_CER, org: ESEMPIO_AZIENDA })).not.toThrow()
    expect(() => validateEsgPayload({ org: ESEMPIO_AZIENDA, answers: ESEMPIO_RISPOSTE_ESG })).not.toThrow()
  })

  it('c\'è un file per ogni documento CER e per il report ESG, scritto per i dati inventati', () => {
    for (const percorso of FILE) {
      const testo = leggi(percorso)
      expect(testo.length, percorso).toBeGreaterThan(2000)
      expect(testo, percorso).toMatch(/^# /) // inizia con il titolo, senza preambolo
    }
    for (const docType of CER_DOC_TYPES) expect(leggi(esempioDocumentoCer(docType))).toContain(ESEMPIO_CER.nome)
    expect(leggi(ESEMPIO_REPORT_ESG)).toContain(ESEMPIO_AZIENDA.nome)
  })

  it('nessun dato di contatto o identificativo: niente email, link, IBAN, partite IVA, telefoni', () => {
    for (const percorso of FILE) {
      const testo = leggi(percorso)
      expect(testo, percorso).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i)
      expect(testo, percorso).not.toMatch(/https?:\/\//)
      expect(testo, percorso).not.toMatch(/\bIT\d{2}[A-Z]\d{10}/)
      expect(testo, percorso).not.toMatch(/\b\d{11}\b/)
      expect(testo, percorso).not.toMatch(/\+39|\b0\d{1,3}[ .]?\d{6,8}\b/)
    }
  })

  it('la data di generazione è una data vera, non nel futuro', () => {
    expect(DATA_ESEMPI).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(new Date(`${DATA_ESEMPI}T00:00:00Z`).getTime()).toBeLessThanOrEqual(Date.now())
  })
})
