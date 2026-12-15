/**
 * Selezione e normalizzazione delle offerte dagli open data del Portale Offerte
 * (ARERA / Acquirente Unico). Funzioni pure, testate con un estratto dei file reali
 * in tests/fixtures/. Lo script scripts/importa-offerte.js le usa per generare
 * public/data/offerte.json e docs/import-offerte.md.
 *
 * Due fonti:
 * - XML del mercato libero (PO_Offerte_E_MLIBERO): prezzi delle componenti
 *   "comprensivi delle perdite di rete" → indicizzate: (1 + λ) · PUN + spread;
 * - CSV PLACET (PO_Offerte_E_PLACET): α "al netto delle perdite" →
 *   indicizzate: (1 + λ) · (PUN + α).
 * Una PLACET si riconosce dal file di provenienza, non dal nome dell'offerta.
 */

import { createHash } from 'node:crypto'
import { parseXml, figli, trova, testo } from './xml-semplice.js'
import { parseCsv } from './csv-semplice.js'
// Stessa definizione di "stesse condizioni" usata dall'app per mostrarle in una riga
import { gruppiIdenticiTranneNome } from '../../src/domain/offerte.js'

/**
 * Limiti di plausibilità: un'offerta fuori da questi intervalli non viene importata
 * e finisce nel report con il motivo. Non sono benchmark di mercato: servono a
 * scartare errori di trasmissione e prezzi "dissuasivi" (es. PLACET a 1 €/kWh).
 */
export const PLAUSIBILITA = {
  prezzoFisso: { min: 0.05, max: 0.5 }, // €/kWh, al lordo delle perdite
  spread: { min: -0.02, max: 0.15 }, // €/kWh, anche α delle PLACET
  quotaFissaAnnua: { min: 0, max: 1500 }, // €/anno
}

/** Campi di un'offerta nel catalogo: solo quelli usati dall'interfaccia. */
export const CAMPI_OFFERTA = [
  'id', 'fornitore', 'nome', 'tipo', 'formula', 'fasce', 'prezzoEnergia', 'componentiEnergia',
  'quotaFissaAnnua', 'durataMesi', 'consumoMin', 'consumoMax', 'potenzaMin', 'potenzaMax',
  'validaFino', 'verde', 'conSconti', 'dispacciamentoProprio', 'spreadNonIndicato', 'url',
]

/**
 * PLACET fisse con prezzo dissuasivo verificato sui documenti del venditore (14/12/2026).
 * Le altre oltre il limite hanno lo stesso schema ma non sono state verificate una per una.
 */
export const PLACET_DISSUASIVE_VERIFICATE = {
  'placet:014830ESFFP04XXAUSIFIX261X2301BK': 'ForGreen, Placet_ForGreen_Fissa.pdf: "PVOL pari a 1,000000 €/kWh … PFIX pari a 999,99 €/POD/anno"',
  'placet:028269ESFMP01XXPLACLFISNDO260812': '100Energia, scheda sintetica: 0,732642 €/kWh (0,715 nel CSV più dispacciamento) e 420,00 €/anno',
}

export const FONTE_NOME = 'Portale Offerte (ARERA / Acquirente Unico), open data'
export const FONTE_LICENZA = 'Uso libero dei dati della sezione Open data, citando la fonte "Portale Offerte" (Informazioni legali del Portale)'

const INDICI_PUN = ['01', '08', '12'] // PUN Index GME con periodicità diverse
const FASCE = { '01': 'monoraria', '03': 'trioraria' }
const CAMPI_INTERVALLO_SEMPLICE = new Set(['PREZZO', 'UNITA_MISURA', 'FASCIA_COMPONENTE'])

export function sha256(contenuto) {
  return createHash('sha256').update(contenuto).digest('hex')
}

// ---------------------------------------------------------------------------
// Utilità
// ---------------------------------------------------------------------------

/** "16/12/2026_23:59:59" o "16/12/2026" → "2026-12-16". */
function dataIso(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s ?? '')
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

const numero = (s) => {
  const n = Number(s)
  return s !== null && s !== undefined && s !== '' && Number.isFinite(n) ? n : null
}
const media = (valori) => valori.reduce((a, b) => a + b, 0) / valori.length
const arrotonda = (n, cifre) => Number(n.toFixed(cifre))
const formatta = (n) => n.toLocaleString('it-IT', { maximumFractionDigits: 6 })
const positivo = (n) => (n !== null && n > 0 ? n : undefined)

/** Solo link http(s): un indirizzo senza schema diventa https, il resto si scarta. */
function normalizzaUrl(s) {
  const u = (s ?? '').trim()
  if (/^https?:\/\/[^\s]+$/i.test(u)) return u
  if (/^[\w-]+(\.[\w-]+)+(\/[^\s]*)?$/.test(u)) return `https://${u}`
  return undefined
}

function dominio(s) {
  const u = normalizzaUrl(s)
  return u ? new URL(u).hostname.replace(/^www\./, '') : null
}

/**
 * Id stabile e unico: il codice offerta, con un suffisso ~2, ~3… se ripetuto
 * (lo stesso codice può comparire per più venditori dello stesso gruppo).
 */
function idUnico(base, ids) {
  let id = base
  for (let n = 2; ids.has(id); n++) id = `${base}~${n}`
  ids.add(id)
  return id
}

/** Toglie i campi vuoti (null, undefined, false): il JSON resta più piccolo. */
function compatta(offerta) {
  return Object.fromEntries(CAMPI_OFFERTA
    .map((k) => [k, offerta[k]])
    .filter(([, v]) => v !== undefined && v !== null && v !== false))
}

function motivoPlausibilita({ id, tipo, formula, prezzoEnergia, quotaFissaAnnua }) {
  const fuori = (v, { min, max }) => v < min || v > max
  const intervallo = ({ min, max }) => `${formatta(min)}–${formatta(max)}`
  // PLACET fisse molto sopra il mercato: prezzi reali, messi per non essere scelti
  if (tipo === 'fissa' && formula === 'placet' && prezzoEnergia > PLAUSIBILITA.prezzoFisso.max) {
    const verificata = PLACET_DISSUASIVE_VERIFICATE[id] ? ' (verificato sui documenti del venditore)' : ''
    return `prezzo dissuasivo ${formatta(prezzoEnergia)} €/kWh, oltre il limite di ${formatta(PLAUSIBILITA.prezzoFisso.max)}${verificata}`
  }
  if (tipo === 'fissa' && fuori(prezzoEnergia, PLAUSIBILITA.prezzoFisso)) {
    return `prezzo energia ${formatta(prezzoEnergia)} €/kWh fuori dall'intervallo ${intervallo(PLAUSIBILITA.prezzoFisso)}`
  }
  if (tipo === 'indicizzata' && fuori(prezzoEnergia, PLAUSIBILITA.spread)) {
    return `spread ${formatta(prezzoEnergia)} €/kWh fuori dall'intervallo ${intervallo(PLAUSIBILITA.spread)}`
  }
  if (fuori(quotaFissaAnnua, PLAUSIBILITA.quotaFissaAnnua)) {
    return `quota fissa ${formatta(quotaFissaAnnua)} €/anno fuori dall'intervallo ${intervallo(PLAUSIBILITA.quotaFissaAnnua)}`
  }
  return null
}

/** Applica i filtri in ordine e conta quante offerte restano dopo ciascuno. */
function applicaFiltri(elementi, filtri, idDi, ctx) {
  const conteggi = [{ filtro: 0, descrizione: 'Offerte nel file', restano: elementi.length }]
  const scartate = []
  let restano = elementi
  for (const [numeroFiltro, descrizione, passa] of filtri) {
    const ok = []
    for (const e of restano) {
      if (passa(e, ctx)) ok.push(e)
      else scartate.push({ id: idDi(e), filtro: numeroFiltro })
    }
    restano = ok
    conteggi.push({ filtro: numeroFiltro, descrizione, restano: ok.length })
  }
  return { restano, conteggi, scartate }
}

/** Separa le offerte plausibili da quelle escluse, con il motivo. */
function verificaPlausibilita(candidate) {
  const offerte = []
  const escluse = []
  for (const { offerta, motivo } of candidate) {
    const m = motivo ?? motivoPlausibilita(offerta)
    if (m) escluse.push({ id: offerta.id, fornitore: offerta.fornitore, nome: offerta.nome, motivo: m })
    else offerte.push(compatta(offerta))
  }
  return { offerte, escluse }
}

// ---------------------------------------------------------------------------
// Mercato libero (XML)
// ---------------------------------------------------------------------------

const indiciDi = (o) => figli(o, 'RiferimentiPrezzoEnergia')
const intervalliDi = (o) => figli(o, 'ComponenteImpresa').flatMap((c) => figli(c, 'IntervalloPrezzi'))

export const FILTRI_MERCATO_LIBERO = [
  [1, 'Offerta singola di energia elettrica (escluse quelle vendibili solo con il gas)',
    (o) => testo(o, 'DettaglioOfferta/TIPO_MERCATO') === '01' && testo(o, 'DettaglioOfferta/OFFERTA_SINGOLA') === 'SI'],
  [2, 'Cliente BT altri usi (TIPO_CLIENTE 02)',
    (o) => testo(o, 'DettaglioOfferta/TIPO_CLIENTE') === '02'],
  [3, 'Valida alla data di importazione',
    (o, { dataImportazione }) => {
      const inizio = dataIso(testo(o, 'ValiditaOfferta/DATA_INIZIO'))
      const fine = dataIso(testo(o, 'ValiditaOfferta/DATA_FINE'))
      return inizio !== null && fine !== null && inizio <= dataImportazione && dataImportazione <= fine
    }],
  [4, 'Prezzo fisso (01) o variabile (02): escluse FLAT e MISTA',
    (o) => ['01', '02'].includes(testo(o, 'DettaglioOfferta/TIPO_OFFERTA'))],
  [5, 'Se variabile: un solo indice, il PUN, senza coefficiente',
    (o) => {
      if (testo(o, 'DettaglioOfferta/TIPO_OFFERTA') === '01') return true
      const indici = indiciDi(o)
      if (indici.length !== 1) return false
      const coefficiente = numero(testo(indici[0], 'COEFFICIENTE'))
      return INDICI_PUN.includes(testo(indici[0], 'IDX_PREZZO_ENERGIA')) && (coefficiente === null || coefficiente === 1)
    }],
  [6, 'Fasce monoraria (01) o F1/F2/F3 (03)',
    (o) => Object.hasOwn(FASCE, testo(o, 'TipoPrezzo/TIPOLOGIA_FASCE') ?? '')],
  [7, 'Nessuna limitazione geografica',
    (o) => !figli(o, 'ZoneOfferta').some((z) => z.figli.some((f) => ['REGIONE', 'PROVINCIA', 'COMUNE'].includes(f.nome)))],
  [8, 'Componenti solo in €/anno o €/kWh (escluse €/kW e una tantum)',
    (o) => intervalliDi(o).every((i) => ['01', '03'].includes(testo(i, 'UNITA_MISURA')))],
  [9, 'Nessun prezzo a scaglioni di consumo o a tempo',
    (o) => intervalliDi(o).every((i) => i.figli.every((f) => CAMPI_INTERVALLO_SEMPLICE.has(f.nome)))],
]

/**
 * Componenti che entrano nel prezzo. La specifica SII (Trasmissione Offerte v5.0, §12)
 * definisce TIPOLOGIA 02 "opzionale" solo per l'energia verde (MACROAREA 06): il suo
 * prezzo conta solo se il cliente sceglie l'opzione. Molti venditori marcano 02 anche
 * il prezzo dell'energia o la quota fissa: quelle componenti si contano comunque.
 */
function componentiNelPrezzo(o) {
  const energia = []
  const quoteAnnue = []
  // Per il report: quante offerte cambiano per la regola sulle componenti "opzionali"
  let opzionaliContate = false
  let energiaStandard = false
  for (const c of figli(o, 'ComponenteImpresa')) {
    const standard = testo(c, 'TIPOLOGIA') === '01'
    if (testo(c, 'MACROAREA') === '06' && !standard) continue
    const intervalli = figli(c, 'IntervalloPrezzi')
    const prezzi = (unita) => intervalli.filter((i) => testo(i, 'UNITA_MISURA') === unita).map((i) => numero(testo(i, 'PREZZO'))).filter((n) => n !== null)
    // Prezzi diversi per fascia: media semplice (approssimazione dichiarata)
    const kwh = prezzi('03')
    if (kwh.length) energia.push({ nome: testo(c, 'NOME') ?? '', prezzo: media(kwh), macroarea: testo(c, 'MACROAREA') })
    const anno = prezzi('01')
    if (anno.length) quoteAnnue.push(media(anno))
    if (!standard && (kwh.length || anno.length)) opzionaliContate = true
    if (standard && kwh.length) energiaStandard = true
  }
  return { energia, quoteAnnue, opzionaliContate, energiaStandard }
}

function offertaMercatoLibero(o, { nomiFornitori, ids }) {
  const piva = testo(o, 'IdentificativiOfferta/PIVA_UTENTE')
  const id = idUnico(`ml:${testo(o, 'IdentificativiOfferta/COD_OFFERTA') ?? ''}`, ids)

  const sito = testo(o, 'DettaglioOfferta/Contatti/URL_SITO_VENDITORE')
  const { energia, quoteAnnue, opzionaliContate, energiaStandard } = componentiNelPrezzo(o)
  const tipo = testo(o, 'DettaglioOfferta/TIPO_OFFERTA') === '01' ? 'fissa' : 'indicizzata'
  const prezzoEnergia = energia.reduce((s, c) => s + c.prezzo, 0)
  const quotaFissaAnnua = quoteAnnue.reduce((s, q) => s + q, 0)
  const durata = numero(testo(o, 'DettaglioOfferta/DURATA'))
  const dispacciamentoProprio = figli(o, 'Dispacciamento')
    .filter((d) => testo(d, 'TIPO_DISPACCIAMENTO') === '99')
    .reduce((s, d) => s + (numero(testo(d, 'VALORE_DISP')) ?? 0), 0)
  const caratteristiche = trova(o, 'CaratteristicheOfferta')

  const offerta = {
    id,
    fornitore: nomiFornitori.get(piva) ?? dominio(sito) ?? piva,
    nome: testo(o, 'DettaglioOfferta/NOME_OFFERTA') ?? '',
    tipo,
    formula: 'mercato_libero',
    fasce: FASCE[testo(o, 'TipoPrezzo/TIPOLOGIA_FASCE')],
    prezzoEnergia: arrotonda(prezzoEnergia, 6),
    // Dettaglio solo se le componenti sono più di una: con una sola coincide con prezzoEnergia
    componentiEnergia: energia.length > 1 ? energia.map((c) => ({ nome: c.nome, prezzo: arrotonda(c.prezzo, 6) })) : undefined,
    quotaFissaAnnua: arrotonda(quotaFissaAnnua, 2),
    durataMesi: positivo(durata),
    // 0 nei limiti significa "nessun limite"
    consumoMin: positivo(numero(testo(caratteristiche, 'CONSUMO_MIN'))),
    consumoMax: positivo(numero(testo(caratteristiche, 'CONSUMO_MAX'))),
    potenzaMin: positivo(numero(testo(caratteristiche, 'POTENZA_MIN'))),
    potenzaMax: positivo(numero(testo(caratteristiche, 'POTENZA_MAX'))),
    validaFino: dataIso(testo(o, 'ValiditaOfferta/DATA_FINE')),
    verde: energia.some((c) => c.macroarea === '06'),
    conSconti: figli(o, 'Sconto').length > 0,
    dispacciamentoProprio: dispacciamentoProprio > 0 ? arrotonda(dispacciamentoProprio, 6) : undefined,
    // Indicizzata senza alcuna componente €/kWh: lo spread non è "zero dichiarato", manca
    spreadNonIndicato: tipo === 'indicizzata' && energia.length === 0,
    url: normalizzaUrl(testo(o, 'DettaglioOfferta/Contatti/URL_OFFERTA')) ?? normalizzaUrl(sito),
  }
  // Un'indicizzata senza componenti €/kWh è "PUN + 0"; una fissa senza prezzo no
  const motivo = offerta.tipo === 'fissa' && energia.length === 0
    ? 'prezzo fisso mancante: nessuna componente energia in €/kWh'
    : null
  return { offerta, motivo, opzionaliContate, energiaStandard }
}

/** Indicizzate importate con spread 0: dichiarato dal venditore oppure non indicato nella fonte. */
function spreadZero(offerte) {
  return offerte
    .filter((o) => o.tipo === 'indicizzata' && o.prezzoEnergia === 0)
    .map((o) => ({ id: o.id, fornitore: o.fornitore, nome: o.nome, esito: o.spreadNonIndicato ? 'non_indicato' : 'dichiarato_zero' }))
    .sort((a, b) => a.nome.localeCompare(b.nome) || a.id.localeCompare(b.id))
}

export function selezionaMercatoLibero(xml, { dataImportazione, nomiFornitori = new Map() }) {
  const offerteXml = figli(parseXml(xml), 'offerta')
  const idDi = (o) => `ml:${testo(o, 'IdentificativiOfferta/COD_OFFERTA') ?? ''}`
  const { restano, conteggi, scartate } = applicaFiltri(offerteXml, FILTRI_MERCATO_LIBERO, idDi, { dataImportazione })
  const ids = new Set()
  const candidate = restano.map((o) => offertaMercatoLibero(o, { nomiFornitori, ids }))
  const { offerte, escluse } = verificaPlausibilita(candidate)
  const statistiche = {
    opzionaliContate: candidate.filter((c) => c.opzionaliContate).length,
    senzaPrezzoStandard: candidate.filter((c) => !c.energiaStandard).length,
    spreadZero: spreadZero(offerte),
  }
  return { conteggi, scartate, offerte, escluse, statistiche }
}

// ---------------------------------------------------------------------------
// PLACET (CSV)
// ---------------------------------------------------------------------------

export const FILTRI_PLACET = [
  [1, 'Cliente non domestico',
    (r) => r.tipo_cliente === 'non domestico'],
  [2, 'Valida alla data di importazione',
    (r, { dataImportazione }) => {
      const inizio = dataIso(r.data_inizio)
      const fine = dataIso(r.data_fine)
      return inizio !== null && fine !== null && inizio <= dataImportazione && dataImportazione <= fine
    }],
  [3, 'Nessuna limitazione geografica',
    (r) => !(r.regione || r.provincia || r.comune)],
  [4, 'Prezzi completi (α per le variabili, PVOL F1/F2/F3 per le fisse)',
    (r) => (r.tipo_offerta === 'prezzo variabile' && numero(r.alpha) !== null && numero(r.p_fix_v) !== null)
      || (r.tipo_offerta === 'prezzo fisso' && ['p_vol_f1', 'p_vol_f2', 'p_vol_f3', 'p_fix_f'].every((k) => numero(r[k]) !== null))],
]

/** Le PLACET sono obbligatorie per tutti i venditori: il CSV dà il nome di quasi ogni P.IVA. */
export function nomiFornitoriDaPlacet(csv) {
  const nomi = new Map()
  for (const r of parseCsv(csv)) {
    if (r.p_iva && r.denominazione && !nomi.has(r.p_iva)) nomi.set(r.p_iva, r.denominazione.replace(/\s+/g, ' '))
  }
  return nomi
}

function offertaPlacet(r, ids) {
  const fissa = r.tipo_offerta === 'prezzo fisso'
  const prezzoEnergia = fissa ? media([r.p_vol_f1, r.p_vol_f2, r.p_vol_f3].map(Number)) : Number(r.alpha)
  const offerta = {
    id: idUnico(`placet:${r.cod_offerta}`, ids),
    fornitore: r.denominazione.replace(/\s+/g, ' '),
    nome: r.nome_offerta,
    tipo: fissa ? 'fissa' : 'indicizzata',
    formula: 'placet',
    fasce: fissa ? 'trioraria' : 'monoraria',
    prezzoEnergia: arrotonda(prezzoEnergia, 6),
    quotaFissaAnnua: arrotonda(Number(fissa ? r.p_fix_f : r.p_fix_v), 2),
    // Condizioni economiche PLACET invariabili per 12 mesi dall'attivazione
    durataMesi: 12,
    validaFino: dataIso(r.data_fine),
    url: normalizzaUrl(r.url_offerta) ?? normalizzaUrl(r.url_sito_venditore),
  }
  return { offerta, motivo: null }
}

export function selezionaPlacet(csv, { dataImportazione }) {
  const righe = parseCsv(csv)
  const { restano, conteggi, scartate } = applicaFiltri(righe, FILTRI_PLACET, (r) => `placet:${r.cod_offerta}`, { dataImportazione })
  const ids = new Set()
  return { conteggi, scartate, ...verificaPlausibilita(restano.map((r) => offertaPlacet(r, ids))) }
}

// ---------------------------------------------------------------------------
// Catalogo e report
// ---------------------------------------------------------------------------

export const CRITERIO = 'Mercato libero: offerta singola di energia elettrica, cliente BT altri usi, valida alla data, '
  + 'fissa o indicizzata al solo PUN, fasce monoraria o F1/F2/F3, nazionale, componenti in €/anno o €/kWh senza scaglioni. '
  + 'PLACET: non domestiche, valide alla data, nazionali, con prezzi completi. '
  + 'Escluse le offerte fuori dai limiti di plausibilità.'

export function costruisciCatalogo({ ml, placet, dataImportazione, file, elencoVenditori }) {
  return {
    fonte: { nome: FONTE_NOME, licenza: FONTE_LICENZA, dataImportazione, criterio: CRITERIO, file, elencoVenditori },
    offerte: [...ml.offerte, ...placet.offerte].sort((a, b) => a.id.localeCompare(b.id)),
  }
}

/** JSON con un'offerta per riga: compatto ma leggibile nelle diff di git. */
export function serializzaCatalogo(catalogo) {
  const righe = catalogo.offerte.map((o) => JSON.stringify(o))
  return `{"fonte":${JSON.stringify(catalogo.fonte)},\n"offerte":[\n${righe.join(',\n')}\n]}\n`
}

/** Sintesi per la home (src/data/offerte-sintesi.json): data di importazione e numero di offerte. */
export function sintesiCatalogo(catalogo) {
  return { dataImportazione: catalogo.fonte.dataImportazione, offerte: catalogo.offerte.length }
}

export function serializzaSintesi(catalogo) {
  return `${JSON.stringify(sintesiCatalogo(catalogo))}\n`
}

const cella = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ')

export function reportImportazione(catalogo, { ml, placet }) {
  const { fonte } = catalogo
  const tabellaFiltri = (conteggi, prefisso) => [
    '| # | Filtro | Restano |', '|---|---|---|',
    ...conteggi.map((c) => `| ${c.filtro === 0 ? '—' : prefisso + c.filtro} | ${cella(c.descrizione)} | ${c.restano} |`),
  ]
  const tabellaEscluse = (escluse, origine) => escluse.map((e) => `| ${origine} | ${cella(e.id)} | ${cella(e.fornitore)} | ${cella(e.nome)} | ${cella(e.motivo)} |`)
  const fisse = catalogo.offerte.filter((o) => o.tipo === 'fissa').length
  const identiche = gruppiIdenticiTranneNome(catalogo.offerte)
  const L = PLAUSIBILITA
  return [
    `# Importazione offerte del ${fonte.dataImportazione}`,
    '',
    'File generato da `scripts/importa-offerte.js`: non modificarlo a mano.',
    '',
    `Fonte: ${fonte.nome}. Licenza: ${fonte.licenza}.`,
    '',
    '## File scaricati',
    '',
    '| Tipo | URL | Scaricato il | SHA-256 |', '|---|---|---|---|',
    ...fonte.file.map((f) => `| ${f.tipo} | ${cella(f.url)} | ${f.scaricatoIl} | \`${f.sha256}\` |`),
    '',
    '## Mercato libero: filtri di selezione',
    '',
    ...tabellaFiltri(ml.conteggi, ''),
    '',
    '## PLACET: filtri di selezione',
    '',
    ...tabellaFiltri(placet.conteggi, 'P'),
    '',
    ...(fonte.elencoVenditori ? [
      `Ragione sociale dei venditori: dal CSV PLACET per Partita IVA, poi da ${fonte.elencoVenditori.nome} (aggiornato al ${fonte.elencoVenditori.aggiornatoAl}, ${fonte.elencoVenditori.url}, SHA-256 del PDF \`${fonte.elencoVenditori.sha256}\`); il dominio del sito solo se la P.IVA non è in nessuno dei due.`,
      '',
    ] : []),
    '## Componenti marcate "opzionale"',
    '',
    'La specifica SII (Trasmissione Offerte v5.0, §12) definisce "opzionale" solo per l\'energia verde: le altre componenti opzionali entrano nel prezzo.',
    '',
    '| Offerte del mercato libero dopo i filtri | Numero |', '|---|---|',
    `| Con almeno una componente opzionale (non verde) contata nel prezzo | ${ml.statistiche.opzionaliContate} |`,
    `| Senza prezzo dell'energia se si contassero solo le componenti standard | ${ml.statistiche.senzaPrezzoStandard} |`,
    '',
    '## Indicizzate con spread zero',
    '',
    '"Dichiarato pari a 0": il venditore trasmette una componente spread a 0. "Spread non indicato nella fonte": nessuna componente in €/kWh; l\'offerta resta e l\'app la segnala sempre.',
    '',
    '| Id | Fornitore | Offerta | Esito |', '|---|---|---|---|',
    ...ml.statistiche.spreadZero.map((z) => `| ${cella(z.id)} | ${cella(z.fornitore)} | ${cella(z.nome)} | ${z.esito === 'non_indicato' ? 'spread non indicato nella fonte' : 'spread dichiarato pari a 0'} |`),
    '',
    '## Offerte identiche tranne il nome',
    '',
    `${identiche.length} gruppi, ${identiche.reduce((n, g) => n + g.length, 0)} offerte: stesso venditore e stesse condizioni di prezzo, durata e limiti, nome diverso (spesso marchi o canali di vendita diversi, con siti diversi). `
      + 'Restano tutte nel catalogo; l\'app ne mostra una riga sola, con gli altri nomi in "disponibile anche come".',
    '',
    '| Fornitore | Nomi | Offerte |', '|---|---|---|',
    ...identiche.map((g) => `| ${cella(g[0].fornitore)} | ${cella([...new Set(g.map((o) => o.nome))].join(' / '))} | ${g.length} |`),
    '',
    '## Escluse per plausibilità',
    '',
    'Le PLACET fisse oltre il limite sono "prezzi dissuasivi": prezzi reali, fissati per non essere scelti. Verificate sui documenti del venditore:',
    '',
    ...Object.entries(PLACET_DISSUASIVE_VERIFICATE).map(([id, documento]) => `- ${id}: ${documento}`),
    '',
    'Le altre hanno lo stesso schema e non sono state verificate una per una.',
    '',
    `Limiti: prezzo fisso ${formatta(L.prezzoFisso.min)}–${formatta(L.prezzoFisso.max)} €/kWh; `
      + `spread o α ${formatta(L.spread.min)}–${formatta(L.spread.max)} €/kWh; `
      + `quota fissa ${formatta(L.quotaFissaAnnua.min)}–${formatta(L.quotaFissaAnnua.max)} €/anno; `
      + 'le fisse devono avere un prezzo energia in €/kWh.',
    '',
    '| Fonte | Id | Fornitore | Offerta | Motivo |', '|---|---|---|---|---|',
    ...tabellaEscluse(ml.escluse, 'mercato libero'),
    ...tabellaEscluse(placet.escluse, 'PLACET'),
    '',
    '## Risultato',
    '',
    `${catalogo.offerte.length} offerte importate: ${ml.offerte.length} del mercato libero e ${placet.offerte.length} PLACET; `
      + `${fisse} a prezzo fisso e ${catalogo.offerte.length - fisse} indicizzate.`,
    '',
  ].join('\n')
}
