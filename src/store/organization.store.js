/**
 * Organization Store
 * Stato globale dell'azienda dell'utente, cioè il profilo salvato in questo browser
 * (non ci sono account né login).
 * Tutti e tre i moduli (Consumi & Offerte, CER Navigator, ESG) leggono da qui.
 *
 * Persistenza e sincronizzazione tra schede: creaValorePersistito (./persistito.js).
 * I componenti lo leggono con useOrganization (useSyncExternalStore).
 */

import { aggiornaConsumoDichiarato } from '../domain/stato-calcolatore'
import { creaValorePersistito, useValorePersistito } from './persistito'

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

/**
 * Completa le sezioni mancanti con i valori iniziali. Gli aggiornamenti di formato tra
 * versioni sono in archivio.js (AGGIORNAMENTI), eseguiti all'avvio prima di leggere i dati.
 */
function completaOrganizzazione(parsed) {
  return {
    ...structuredClone(DEFAULT_ORG),
    ...parsed,
    esg: { ...structuredClone(DEFAULT_ORG.esg), ...(parsed.esg ?? {}) },
  }
}

class OrganizationStore {
  constructor(opzioni) {
    this.persistito = creaValorePersistito(STORAGE_KEY, { iniziale: DEFAULT_ORG, leggi: completaOrganizzazione, ...opzioni })
    // Funzioni stabili: useSyncExternalStore le riceve così come sono
    this.subscribe = this.persistito.subscribe
    this.get = this.persistito.get
  }

  /** Stato corrente: sempre l'ultimo salvato, anche se scritto da un'altra scheda. */
  get state() { return this.persistito.get() }

  update(patch) {
    this.persistito.set({ ...this.state, ...patch, updatedAt: new Date().toISOString() })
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
    this.persistito.rimuovi()
  }

  _generateId() {
    return crypto.randomUUID()
  }
}

/** Uno store; `storage` e `finestra` si sostituiscono solo nei test. */
export function creaOrganizationStore(opzioni = {}) {
  return new OrganizationStore(opzioni)
}

const store = creaOrganizationStore()

export function useOrganization() {
  return [useValorePersistito(store), store]
}

export default store
