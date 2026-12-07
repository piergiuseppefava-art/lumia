import { describe, it, expect } from 'vitest'
import { parseBackup, buildBackup } from './backup.js'

const validBackup = {
  _version: 1,
  eb_organization: {
    id: 'org-1',
    nome: 'Acme Srl',
    partitaIva: '06655971007',
    cerAssociate: [{ id: 'cer-1', nome: 'CER Uno', stato: 'attiva', documentiGenerati: { statuto: { content: '# Statuto', generatedAt: '2026-01-01T00:00:00Z' } } }],
    esg: { risposte: { E06: true, E99: true }, score: { E: 140, S: 50, G: -3, total: 60, classe: 'C' } },
  },
  eb_inputs: { consumoAnnuo: 20000, prezzoAttuale: -5, extra: 'x' },
  eb_history: [{ id: 1, label: 'gen 2026', consumoAnnuo: 20000, costoAttuale: 3000, costoPunRiferimento: 2500 }, 'spazzatura'],
}

describe('parseBackup', () => {
  it('rifiuta JSON non valido, versioni sconosciute e backup senza organizzazione', () => {
    expect(parseBackup('{')).toBeNull()
    expect(parseBackup(JSON.stringify({ ...validBackup, _version: 2 }))).toBeNull()
    expect(parseBackup(JSON.stringify({ _version: 1, eb_organization: { nome: 'x' } }))).toBeNull()
  })

  it('ricostruisce i dati con i tipi attesi scartando chiavi sconosciute', () => {
    const data = parseBackup(JSON.stringify(validBackup))
    const org = data.eb_organization
    expect(org.nome).toBe('Acme Srl')
    expect(org.cerAssociate).toHaveLength(1)
    expect(org.cerAssociate[0].documentiGenerati.statuto.content).toBe('# Statuto')
    expect(org.cerAssociate[0].documentiGenerati.regolamento).toBeNull()
    expect(org.esg.risposte).toEqual({ E06: true })
    expect(org.esg.score).toEqual({ E: 100, S: 50, G: 0, total: 60, classe: 'C' })
    expect(data.eb_inputs.prezzoAttuale).toBe(0)
    expect(data.eb_inputs).not.toHaveProperty('extra')
    expect(data.eb_history).toHaveLength(1)
  })

  it('ignora chiavi __proto__ nel JSON (prototype pollution)', () => {
    const text = '{"_version":1,"eb_organization":{"id":"a","nome":"x","__proto__":{"polluted":true},' +
      '"esg":{"risposte":{"__proto__":{"polluted":true},"E06":true}}}}'
    const data = parseBackup(text)
    expect(data.eb_organization.esg.risposte).toEqual({ E06: true })
    expect(Object.hasOwn(data.eb_organization, '__proto__')).toBe(false)
    expect({}.polluted).toBeUndefined()
  })

  it('normalizza uno stato CER sconosciuto', () => {
    const backup = structuredClone(validBackup)
    backup.eb_organization.cerAssociate[0].stato = '<img onerror=alert(1)>'
    expect(parseBackup(JSON.stringify(backup)).eb_organization.cerAssociate[0].stato).toBe('in_costituzione')
  })
})

describe('buildBackup', () => {
  it('legge dallo storage e tollera valori corrotti', () => {
    const storage = { getItem: (k) => ({ eb_organization: '{"id":"a"}', eb_inputs: '{corrotto', eb_history: null })[k] }
    const backup = buildBackup(storage)
    expect(backup._version).toBe(1)
    expect(backup.eb_organization).toEqual({ id: 'a' })
    expect(backup.eb_inputs).toBeNull()
    expect(backup.eb_history).toEqual([])
  })
})
