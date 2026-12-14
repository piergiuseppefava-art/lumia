import { describe, it, expect } from 'vitest'
import { documentoCompleto, contaDocumentiCompleti, puoPassareInAttivazione, DOCUMENTI_CER } from './cer.js'

const doc = (incompleto = false) => ({ content: '# Testo', generatedAt: '2026-12-01T10:00:00Z', incompleto })
const cerCon = (documentiGenerati, stato = 'in_costituzione') => ({ stato, documentiGenerati })
const tuttiCompleti = Object.fromEntries(DOCUMENTI_CER.map((k) => [k, doc()]))

describe('documenti della CER', () => {
  it('un documento interrotto per lunghezza non è completo', () => {
    expect(documentoCompleto(doc(true))).toBe(false)
    expect(documentoCompleto(doc(false))).toBe(true)
    expect(documentoCompleto(null)).toBe(false)
  })

  it('i documenti salvati prima di questa verifica (senza indicazione) restano validi', () => {
    expect(documentoCompleto({ content: '# Statuto', generatedAt: '2026-01-01T00:00:00Z' })).toBe(true)
  })

  it('conta solo i documenti completi', () => {
    expect(contaDocumentiCompleti(cerCon({ ...tuttiCompleti, statuto: doc(true) }))).toBe(3)
  })
})

describe('avanzamento di stato della CER', () => {
  it('con tutti e quattro i documenti completi la CER può passare in attivazione', () => {
    expect(puoPassareInAttivazione(cerCon(tuttiCompleti))).toBe(true)
  })

  it('un solo documento troncato blocca il passaggio in attivazione', () => {
    expect(puoPassareInAttivazione(cerCon({ ...tuttiCompleti, regolamento: doc(true) }))).toBe(false)
  })

  it('un documento mancante blocca il passaggio in attivazione', () => {
    expect(puoPassareInAttivazione(cerCon({ ...tuttiCompleti, checklistGSE: null }))).toBe(false)
  })

  it('solo una CER in costituzione può passare in attivazione', () => {
    expect(puoPassareInAttivazione(cerCon(tuttiCompleti, 'attiva'))).toBe(false)
  })
})
