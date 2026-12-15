/**
 * Indicatori ESG
 * Set di 40 indicatori (più una domanda di contesto, G00) ispirato al Documento per il dialogo di
 * sostenibilità tra PMI e banche del Ministero dell'Economia e delle Finanze. La corrispondenza
 * uno a uno con gli indicatori del documento non è stata verificata (DECISIONI, riga 69).
 *
 * Ogni indicatore ha:
 * - id: codice univoco
 * - category: E (Environmental), S (Social), G (Governance)
 * - question: domanda all'utente
 * - type: tipo di risposta (boolean, number, select, percentage)
 * - options: opzioni se select
 * - weight: peso nello score (0-5; 0 = domanda di contesto, non valutata)
 * - autoFrom: campo per auto-popolamento (opzionale)
 * - unit: unità di misura (opzionale)
 * - direction (non booleani): 'higher' | 'lower' | 'target' (vicino a un valore ideale) | 'none' (contesto)
 * - scoring (non booleani): come la risposta diventa punti, vedi src/domain/esg.js
 *     { metodo: 'curva', punti: [[valore, frazione], ...], perDipendenti?: n }
 *         frazione dei punti interpolata linearmente tra i punti; con perDipendenti
 *         il valore viene prima rapportato a n dipendenti (S01)
 *     { metodo: 'trasparenza' }  dato dichiarato = 50% dei punti, qualunque valore
 *     { metodo: 'scala' }        opzioni in ordine crescente di merito
 *     { metodo: 'contesto' }     non valutata
 * - nonApplicabileSe: { idDomanda: risposta } — esclude l'indicatore dal calcolo
 *
 * Le soglie sono scelte di progetto, non benchmark ufficiali: vedi docs/DECISIONI.md.
 */

/** La domanda di contesto: non è uno dei 40 indicatori, decide solo quali altre domande si applicano. */
export const DOMANDA_DI_CONTESTO = 'G00'

/**
 * Come la risposta diventa punti; punti e perDipendenti solo con il metodo 'curva'.
 * @typedef {object} Scoring
 * @property {'curva' | 'trasparenza' | 'scala' | 'contesto'} metodo
 * @property {Array<[number, number]>} [punti]
 * @property {number} [perDipendenti]
 */
/**
 * Un indicatore ESG (campi descritti sopra).
 * @typedef {object} Indicatore
 * @property {string} id
 * @property {'E' | 'S' | 'G'} category
 * @property {string} question
 * @property {'boolean' | 'number' | 'select' | 'percentage'} type
 * @property {string[]} [options]
 * @property {number} weight
 * @property {string} [autoFrom]
 * @property {string} [unit]
 * @property {'higher' | 'lower' | 'target' | 'none'} [direction]
 * @property {Scoring} [scoring]
 * @property {Record<string, string | boolean>} [nonApplicabileSe]
 * @property {boolean} [invertScore]
 */

/** @type {Indicatore[]} */
export const ESG_INDICATORS = [
  // ============================================
  // ENVIRONMENTAL (15 indicatori)
  // ============================================
  {
    id: 'E01',
    category: 'E',
    question: 'Emissioni Scope 2 annuali (tCO₂)',
    type: 'number',
    weight: 2,
    autoFrom: 'bollette',
    unit: 'tCO₂',
    direction: 'lower',
    // Deriva da E02 (consumi × fattore di emissione): misura la trasparenza, non la prestazione
    scoring: { metodo: 'trasparenza' },
  },
  {
    id: 'E02',
    category: 'E',
    question: 'Consumo energetico annuo totale (MWh)',
    type: 'number',
    weight: 2,
    autoFrom: 'bollette',
    unit: 'MWh',
    direction: 'lower',
    scoring: { metodo: 'trasparenza' },
  },
  {
    id: 'E03',
    category: 'E',
    question: 'Percentuale energia da fonti rinnovabili',
    type: 'percentage',
    weight: 5,
    direction: 'higher',
    scoring: { metodo: 'curva', punti: [[0, 0], [100, 1]] },
  },
  {
    id: 'E04',
    category: 'E',
    question: 'Avete certificazione ISO 14001 (sistema gestione ambientale)?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'E05',
    category: 'E',
    question: 'Avete certificazione ISO 50001 (sistema gestione energia)?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'E06',
    category: 'E',
    question: 'Avete impianti fotovoltaici o partecipate a una CER?',
    type: 'boolean',
    weight: 4,
    autoFrom: 'cer',
  },
  {
    id: 'E07',
    category: 'E',
    question: 'Riduzione consumi energetici negli ultimi 3 anni',
    type: 'percentage',
    weight: 3,
    direction: 'higher',
    scoring: { metodo: 'curva', punti: [[0, 0], [20, 1]] },
  },
  {
    id: 'E08',
    category: 'E',
    question: 'Avete una politica di gestione rifiuti documentata?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'E09',
    category: 'E',
    question: 'Percentuale rifiuti riciclati',
    type: 'percentage',
    weight: 3,
    direction: 'higher',
    scoring: { metodo: 'curva', punti: [[0, 0], [100, 1]] },
  },
  {
    id: 'E10',
    category: 'E',
    question: 'Consumo idrico annuo (m³)',
    type: 'number',
    weight: 2,
    unit: 'm³',
    direction: 'lower',
    scoring: { metodo: 'trasparenza' },
  },
  {
    id: 'E11',
    category: 'E',
    question: 'Avete obiettivi di riduzione emissioni Scope 1+2 entro il 2030?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'E12',
    category: 'E',
    question: 'Avete una flotta aziendale elettrica/ibrida?',
    type: 'select',
    options: ['nessuna', 'parziale', 'maggioranza', 'totale'],
    weight: 3,
    direction: 'higher',
    scoring: { metodo: 'scala' },
  },
  {
    id: 'E13',
    category: 'E',
    question: 'Avete eseguito una diagnosi energetica nell\'ultimo triennio?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'E14',
    category: 'E',
    question: 'Avete acquisito Garanzie di Origine (GO) per energia verde?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'E15',
    category: 'E',
    question: 'Investimenti annui in transizione ecologica (€)',
    type: 'number',
    weight: 4,
    unit: '€',
    direction: 'higher',
    // € per dipendente
    scoring: { metodo: 'curva', perDipendenti: 1, punti: [[0, 0], [1000, 1]] },
  },

  // ============================================
  // SOCIAL (13 indicatori)
  // ============================================
  {
    id: 'S01',
    category: 'S',
    question: 'Numero totale dipendenti',
    type: 'number',
    weight: 0,
    autoFrom: 'organizzazione',
    // Dato di contesto: serve a rapportare gli altri indicatori al numero di dipendenti
    direction: 'none',
    scoring: { metodo: 'contesto' },
  },
  {
    id: 'S02',
    category: 'S',
    question: 'Percentuale donne in posizioni manageriali',
    type: 'percentage',
    weight: 4,
    direction: 'target',
    scoring: { metodo: 'curva', punti: [[0, 0], [50, 1], [100, 0]] },
  },
  {
    id: 'S03',
    category: 'S',
    question: 'Tasso di turnover dipendenti annuo',
    type: 'percentage',
    weight: 3,
    direction: 'lower',
    scoring: { metodo: 'curva', punti: [[10, 1], [30, 0]] },
  },
  {
    id: 'S04',
    category: 'S',
    question: 'Ore di formazione media per dipendente / anno',
    type: 'number',
    weight: 3,
    unit: 'ore',
    direction: 'higher',
    scoring: { metodo: 'curva', punti: [[0, 0], [24, 1]] },
  },
  {
    id: 'S05',
    category: 'S',
    question: 'Avete un piano di welfare aziendale?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'S06',
    category: 'S',
    question: 'Avete certificazione UNI/PdR 125 (parità di genere)?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'S07',
    category: 'S',
    question: 'Avete certificazione SA8000 (responsabilità sociale)?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'S08',
    category: 'S',
    question: 'Numero infortuni sul lavoro nell\'ultimo anno',
    type: 'number',
    weight: 4,
    direction: 'lower',
    // Infortuni ogni 100 dipendenti
    scoring: { metodo: 'curva', perDipendenti: 100, punti: [[0, 1], [4, 0]] },
  },
  {
    id: 'S09',
    category: 'S',
    question: 'Differenziale retributivo medio uomo-donna (gender pay gap)',
    type: 'percentage',
    weight: 4,
    direction: 'lower',
    // 5%: riferimento ispirato alla Direttiva UE 2023/970, che lo applica per categoria di lavoratori
    scoring: { metodo: 'curva', punti: [[5, 1], [20, 0]] },
  },
  {
    id: 'S10',
    category: 'S',
    question: 'Avete politiche di smart working/lavoro flessibile?',
    type: 'boolean',
    weight: 2,
  },
  {
    id: 'S11',
    category: 'S',
    question: 'Iniziative di responsabilità sociale verso il territorio',
    type: 'select',
    options: ['nessuna', '1-2 attività', '3-5 attività', 'oltre 5'],
    weight: 3,
    direction: 'higher',
    scoring: { metodo: 'scala' },
  },
  {
    id: 'S12',
    category: 'S',
    question: 'Avete un sistema di valutazione fornitori su criteri ESG?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'S13',
    category: 'S',
    question: 'Investimenti annui in formazione dipendenti (€)',
    type: 'number',
    weight: 2,
    unit: '€',
    direction: 'higher',
    // € per dipendente
    scoring: { metodo: 'curva', perDipendenti: 1, punti: [[0, 0], [500, 1]] },
  },

  // ============================================
  // GOVERNANCE (12 indicatori)
  // ============================================
  {
    id: 'G00',
    category: 'G',
    question: 'Organo amministrativo',
    type: 'select',
    options: ['amministratore unico', 'consiglio di amministrazione'],
    weight: 0,
    // Domanda di contesto: con amministratore unico le domande sul CdA non sono applicabili
    direction: 'none',
    scoring: { metodo: 'contesto' },
  },
  {
    id: 'G01',
    category: 'G',
    question: 'Avete un Codice Etico documentato e diffuso?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'G02',
    category: 'G',
    question: 'Avete adottato un Modello 231 (D.Lgs. 231/2001)?',
    type: 'boolean',
    weight: 5,
  },
  {
    id: 'G03',
    category: 'G',
    question: 'Avete un Organismo di Vigilanza attivo?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'G04',
    category: 'G',
    question: 'Percentuale donne nel CdA',
    type: 'percentage',
    weight: 4,
    direction: 'target',
    nonApplicabileSe: { G00: 'amministratore unico' },
    scoring: { metodo: 'curva', punti: [[0, 0], [50, 1], [100, 0]] },
  },
  {
    id: 'G05',
    category: 'G',
    question: 'Avete certificazione ISO 27001 (sicurezza informazioni)?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'G06',
    category: 'G',
    question: 'Avete una policy whistleblowing conforme al D.Lgs. 24/2023?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'G07',
    category: 'G',
    question: 'Avete una policy anti-corruzione documentata?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'G08',
    category: 'G',
    question: 'Numero membri indipendenti nel CdA',
    type: 'number',
    weight: 3,
    direction: 'higher',
    nonApplicabileSe: { G00: 'amministratore unico' },
    scoring: { metodo: 'curva', punti: [[0, 0], [1, 0.6], [2, 1]] },
  },
  {
    id: 'G09',
    category: 'G',
    question: 'Pubblicate un bilancio di sostenibilità o report ESG annuale?',
    type: 'boolean',
    weight: 4,
  },
  {
    id: 'G10',
    category: 'G',
    question: 'Avete una funzione di Risk Management formalizzata?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'G11',
    category: 'G',
    question: 'Avete un comitato/responsabile sostenibilità?',
    type: 'boolean',
    weight: 3,
  },
  {
    id: 'G12',
    category: 'G',
    question: 'Avete subito sanzioni o procedimenti negli ultimi 3 anni?',
    type: 'boolean',
    weight: 5,
    invertScore: true,
  },
]

/**
 * @param {string} classe classe ESG, da A a E
 * @returns {string} colore CSS
 */
export function getColorByClass(classe) {
  /** @type {Record<string, string>} */
  const colori = { A: '#2ecc71', B: '#7ed957', C: '#e8a020', D: '#e67e22', E: '#e74c3c' }
  return colori[classe] || '#888'
}

/**
 * @param {number} score da 0 a 100
 * @returns {string} colore CSS
 */
export function getColorByScore(score) {
  if (score >= 75) return '#2ecc71'
  if (score >= 55) return '#e8a020'
  return '#e74c3c'
}
