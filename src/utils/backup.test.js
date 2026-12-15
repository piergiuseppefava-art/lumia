import { describe, it, expect } from 'vitest'
import { parseBackup, buildBackup, backupPiuRecente } from './backup.js'
import { VERSIONE_DATI } from '../store/archivio.js'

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
    expect(parseBackup(JSON.stringify({ ...validBackup, _version: 0 }))).toBeNull()
    expect(parseBackup(JSON.stringify({ ...validBackup, _version: 'uno' }))).toBeNull()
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
    // backup versione 1: lo score senza versione è del metodo 1 (aggiornamento 2 → 3)
    expect(org.esg.score).toEqual({ E: 100, S: 50, G: 0, total: 60, classe: 'C', scoringVersion: 1 })
    expect(data.eb_inputs.prezzoAttuale).toBe(0)
    expect(data.eb_inputs).not.toHaveProperty('extra')
    expect(data.eb_history).toHaveLength(1)
  })

  it('un backup vecchio con un consumo annuo senza fonte lo segna come da verificare', () => {
    const vecchio = { ...validBackup, eb_organization: { ...validBackup.eb_organization, consumoAnnuoDichiarato: 1250 } }
    const org = parseBackup(JSON.stringify(vecchio)).eb_organization
    expect(org.consumoDaVerificare).toBe(true)
    expect(org.fonteConsumoAnnuo).toBeNull()
  })

  it('un backup recente conserva la fonte e la verifica del consumo annuo', () => {
    const recente = { ...validBackup, eb_organization: { ...validBackup.eb_organization, consumoAnnuoDichiarato: 15000, fonteConsumoAnnuo: 'periodo', consumoDaVerificare: false } }
    const org = parseBackup(JSON.stringify(recente)).eb_organization
    expect(org).toMatchObject({ consumoAnnuoDichiarato: 15000, fonteConsumoAnnuo: 'periodo', consumoDaVerificare: false })
  })

  it('conserva le voci dello storico nel formato attuale e marca le vecchie come calcolo precedente', () => {
    const voce = { id: 2, periodo: '2026-03', label: 'mar 2026', consumoAnnuo: 15000, costoEnergiaAttuale: 2100, costoEnergiaPun: 1800, differenza: 300, quotaFissa: 180, versioneCalcolo: 2 }
    const data = parseBackup(JSON.stringify({ ...validBackup, eb_history: [voce, validBackup.eb_history[0]] }))
    expect(data.eb_history[0]).toEqual(voce)
    expect(data.eb_history[1]).not.toHaveProperty('versioneCalcolo')
  })

  it('il report ESG conserva score, versione e risposte da cui è nato', () => {
    const ultimoReport = { content: '# R', generatedAt: '2026-12-01T10:00:00Z', incompleto: false,
      score: { E: 50, S: 40, G: 30, total: 40, classe: 'E', scoringVersion: 2 }, risposte: { E04: true, X99: 1 } }
    const conReport = { ...validBackup, eb_organization: { ...validBackup.eb_organization, esg: { ...validBackup.eb_organization.esg, ultimoReport } } }
    const r = parseBackup(JSON.stringify(conReport)).eb_organization.esg.ultimoReport
    expect(r.score).toEqual(ultimoReport.score)
    expect(r.risposte).toEqual({ E04: true })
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
    expect(backup._version).toBe(VERSIONE_DATI)
    expect(backup.eb_organization).toEqual({ id: 'a' })
    expect(backup.eb_inputs).toBeNull()
    expect(backup.eb_history).toEqual([])
  })
})

describe('valori del contratto da inserire nel backup', () => {
  const conInputs = (eb_inputs) => parseBackup(JSON.stringify({ ...validBackup, eb_inputs })).eb_inputs

  it('un valore da inserire resta null e da inserire, non diventa un valore predefinito', () => {
    const r = conInputs({
      consumoAnnuo: 38300, prezzoAttuale: null, quotaFissaAttuale: 216, quotaFissaOrigine: 'bolletta',
      potenzaImpegnata: null, tipoCliente: null, f1: null, f2: null, f3: null,
      daInserire: ['prezzoAttuale', 'potenzaImpegnata', 'tipoCliente', 'campoInventato'],
    })
    expect(r.prezzoAttuale).toBeNull()
    expect(r.daInserire).toEqual(['prezzoAttuale', 'potenzaImpegnata', 'tipoCliente'])
    expect([r.f1, r.f2, r.f3]).toEqual([null, null, null])
  })

  it('prezzo o quota fissa mancanti senza indicazione: diventano da inserire', () => {
    const r = conInputs({ consumoAnnuo: 15000, prezzoAttuale: null, quotaFissaAttuale: null, quotaFissaOrigine: 'da_inserire' })
    expect(r.daInserire).toEqual(['prezzoAttuale', 'quotaFissaAttuale'])
    expect(r.quotaFissaOrigine).toBe('da_inserire')
  })
})

describe('versione del backup = versione dei dati', () => {
  it('il backup esportato porta la versione dei dati', () => {
    const storage = { getItem: (k) => (k === 'eb_organization' ? JSON.stringify({ id: 'o', nome: 'X' }) : null) }
    expect(buildBackup(storage)._version).toBe(VERSIONE_DATI)
  })

  it('un backup vecchio (versione 1) passa dagli stessi aggiornamenti di localStorage', () => {
    const vecchio = {
      _version: 1,
      eb_organization: { id: 'o', nome: 'X', consumoAnnuoDichiarato: 1250 },
      eb_inputs: { consumoAnnuo: 15000, prezzoAttuale: 0.2, quotaFissaAttuale: 180 },
      eb_history: [{ id: 1, kwh: { f1: 1 } }],
    }
    const data = parseBackup(JSON.stringify(vecchio))
    expect(data.eb_organization.consumoDaVerificare).toBe(true)
    // 15.000 kWh senza fonte e quota 180 senza origine erano i valori predefiniti: ora valori di esempio
    expect(data.eb_inputs.valoriEsempio).toEqual(['consumoAnnuo', 'quotaFissaAttuale'])
    expect(data.eb_inputs.quotaFissaOrigine).toBeUndefined()
    expect(data.eb_inputs.daInserire).toEqual([])
    expect(data.eb_history).toEqual([])
  })

  it('valori mancanti o non validi: diventano il valore di esempio, dichiarato come tale', () => {
    const backup = { _version: VERSIONE_DATI, eb_organization: { id: 'o', nome: 'X' }, eb_inputs: { consumoAnnuo: 'tanti', prezzoAttuale: 0.21, quotaFissaAttuale: null, valoriEsempio: [] } }
    const { eb_inputs: inputs } = parseBackup(JSON.stringify(backup))
    expect(inputs.consumoAnnuo).toBe(15000)
    expect(inputs.valoriEsempio).toEqual(['consumoAnnuo']) // la quota null è "da inserire", non un esempio
    expect(inputs.daInserire).toEqual(['quotaFissaAttuale'])
  })

  it('un backup di una versione più nuova non si importa', () => {
    const futuro = JSON.stringify({ ...validBackup, _version: VERSIONE_DATI + 1 })
    expect(parseBackup(futuro)).toBeNull()
    expect(backupPiuRecente(futuro)).toBe(true)
    expect(backupPiuRecente(JSON.stringify(validBackup))).toBe(false)
  })
})
