/**
 * Organization Store
 * Stato globale dell'organizzazione loggata.
 * Tutti e tre i moduli (Consumi & Offerte, CER Navigator, ESG) leggono da qui.
 */

import { useEffect, useState } from 'react'
import { migraConsumoDichiarato, aggiornaConsumoDichiarato } from '../domain/energia'

const STORAGE_KEY = 'eb_organization'

const DEFAULT_ORG = {
  // Identità
  id: null,
  nome: '',
  partitaIva: '',
  settoreAteco: '',
  numeroDipendenti: null,

  // Modulo Consumi & Offerte
  bollette: [],
  contrattoAttuale: null,
  consumoAnnuoDichiarato: null,
  fonteConsumoAnnuo: null,     // 'bolletta_annuo' | 'periodo' | 'utente' | 'manuale'
  consumoDaVerificare: false,  // true per i valori salvati prima che esistesse la fonte

  // Modulo CER Navigator
  cerAssociate: [],

  // Modulo ESG
  esg: {
    risposte: {},          // { indicatorId: value }
    score: null,           // { E: 75, S: 60, G: 80, total: 72, classe: 'B' }
    ultimoReport: null,    // vedi creaReportSalvato (src/domain/esg-report.js): testo, score e risposte usati
    storico: [],           // [{ score, date }]
  },

  // Metadata
  createdAt: null,
  updatedAt: null,
}

class OrganizationStore {
  constructor() {
    this.listeners = new Set()
    this.state = this._load()
  }

  _load() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (!stored) return structuredClone(DEFAULT_ORG)
      const parsed = JSON.parse(stored)
      // Migrazione: i salvataggi più vecchi non hanno tutte le sezioni
      return {
        ...structuredClone(DEFAULT_ORG),
        ...parsed,
        ...migraConsumoDichiarato(parsed),
        esg: { ...structuredClone(DEFAULT_ORG.esg), ...(parsed.esg ?? {}) },
      }
    } catch {
      return structuredClone(DEFAULT_ORG)
    }
  }

  _save() {
    this.state = { ...this.state, updatedAt: new Date().toISOString() }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state))
    } catch (err) {
      console.warn('[store] impossibile salvare su localStorage', err)
    }
    this._notify()
  }

  _notify() {
    this.listeners.forEach(fn => fn(this.state))
  }

  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  get() { return this.state }

  update(patch) {
    this.state = { ...this.state, ...patch }
    this._save()
  }

  setIdentita({ nome, partitaIva, settoreAteco, numeroDipendenti }) {
    this.update({
      id: this.state.id || this._generateId(),
      nome, partitaIva, settoreAteco, numeroDipendenti,
      createdAt: this.state.createdAt || new Date().toISOString(),
    })
  }

  // CONSUMI & OFFERTE
  addBolletta(bolletta) {
    this.update({
      bollette: [bolletta, ...this.state.bollette].slice(0, 24),
    })
  }

  /** evento: vedi aggiornaConsumoDichiarato in src/domain/energia.js */
  aggiornaConsumoAnnuo(evento) {
    this.update(aggiornaConsumoDichiarato(this.state, evento))
  }

  // CER NAVIGATOR
  addCER(cer) {
    const newCER = {
      id: this._generateId(),
      nome: cer.nome,
      formaGiuridica: cer.formaGiuridica || 'associazione',
      cabinaPrimaria: cer.cabinaPrimaria || '',
      indirizzoSede: cer.indirizzoSede || '',
      provincia: cer.provincia || '',
      cap: cer.cap || '',
      potenzaTotaleKw: cer.potenzaTotaleKw || 0,
      tipologiaImpianto: cer.tipologiaImpianto || 'fotovoltaico',
      numeroMembri: cer.numeroMembri || 1,
      stato: 'in_costituzione',
      documentiGenerati: {
        statuto: null, regolamento: null,
        letteraDistributore: null, checklistGSE: null,
      },
      dataCreazione: new Date().toISOString(),
      dataCostituzione: null,
      ...cer,
    }
    this.update({
      cerAssociate: [...this.state.cerAssociate, newCER],
    })
    return newCER
  }

  updateCER(cerId, patch) {
    this.update({
      cerAssociate: this.state.cerAssociate.map(c =>
        c.id === cerId ? { ...c, ...patch } : c
      ),
    })
  }

  removeCER(cerId) {
    this.update({
      cerAssociate: this.state.cerAssociate.filter(c => c.id !== cerId),
    })
  }

  saveCERDocument(cerId, docType, content, { incompleto = false } = {}) {
    const doc = { content, generatedAt: new Date().toISOString(), incompleto }
    this.update({
      cerAssociate: this.state.cerAssociate.map(c =>
        c.id === cerId
          ? { ...c, documentiGenerati: { ...c.documentiGenerati, [docType]: doc } }
          : c
      ),
    })
  }

  // ESG MODULE
  setESGAnswer(indicatorId, value) {
    this.update({
      esg: {
        ...this.state.esg,
        risposte: { ...this.state.esg.risposte, [indicatorId]: value },
      },
    })
  }

  setESGAnswers(answersObject) {
    this.update({
      esg: {
        ...this.state.esg,
        risposte: { ...this.state.esg.risposte, ...answersObject },
      },
    })
  }

  setESGScore(score) {
    const newSnapshot = { score, date: new Date().toISOString() }
    this.update({
      esg: {
        ...this.state.esg,
        score,
        storico: [newSnapshot, ...(this.state.esg.storico || [])].slice(0, 12),
      },
    })
  }

  /** report: creato con creaReportSalvato, così porta con sé score e risposte da cui è nato */
  setESGReport(report) {
    this.update({
      esg: {
        ...this.state.esg,
        ultimoReport: report,
      },
    })
  }

  resetESG() {
    this.update({
      esg: { risposte: {}, score: null, ultimoReport: null, storico: [] },
    })
  }

  reset() {
    this.state = structuredClone(DEFAULT_ORG)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // storage non disponibile: lo stato in memoria è comunque azzerato
    }
    this._notify()
  }

  _generateId() {
    return crypto.randomUUID()
  }
}

const store = new OrganizationStore()

export function useOrganization() {
  const [state, setState] = useState(store.get())
  useEffect(() => store.subscribe(setState), [])
  return [state, store]
}

export default store
