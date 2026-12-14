/**
 * Regole di dominio sui consumi elettrici. Funzioni pure: nessun accesso a
 * React, localStorage o rete, così sono testabili e usate sia dal client sia
 * dal server (api/_lib/validate.js).
 */

/** Durate che l'utente può indicare quando la bolletta non riporta il periodo. */
export const MESI_INDICABILI = [1, 2, 3, 6, 12]

/** Un periodo fatturato più corto o più lungo di così è quasi certamente un errore di lettura. */
export const GIORNI_PERIODO_MIN = 7
export const GIORNI_PERIODO_MAX = 400

const GIORNI_ANNO = 365
const MS_GIORNO = 24 * 60 * 60 * 1000

/** Natura del "consumo annuo" letto in bolletta (Bolletta 2.0 ARERA). */
export const TIPI_CONSUMO_ANNUO = ['ultimi_12_mesi', 'da_inizio_fornitura']

/** Data ISO AAAA-MM-GG esistente in calendario → millisecondi UTC, altrimenti null. */
function parseData(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [y, m, d] = value.split('-').map(Number)
  const ms = Date.UTC(y, m - 1, d)
  const check = new Date(ms)
  // Scarta date come 2026-02-30, che Date "aggiusterebbe" al 2 marzo
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null
  return ms
}

/**
 * Giorni del periodo fatturato, primo e ultimo giorno inclusi
 * (1–31 marzo = 31 giorni). null se le date mancano, non esistono,
 * sono invertite o danno un periodo fuori da [GIORNI_PERIODO_MIN, GIORNI_PERIODO_MAX].
 */
export function giorniPeriodo(dataInizio, dataFine) {
  const inizio = parseData(dataInizio)
  const fine = parseData(dataFine)
  if (inizio === null || fine === null) return null
  const giorni = Math.round((fine - inizio) / MS_GIORNO) + 1
  if (giorni < GIORNI_PERIODO_MIN || giorni > GIORNI_PERIODO_MAX) return null
  return giorni
}

const isKwh = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0

function scalaFasce({ f1, f2, f3 }, fattore) {
  const a = { f1: f1 * fattore, f2: f2 * fattore, f3: f3 * fattore }
  return { ...a, totale: a.f1 + a.f2 + a.f3 }
}

/** Fonte 1: il consumo annuo stampato in bolletta, se affidabile. */
function daConsumoAnnuoStampato(b) {
  // "Consumo da inizio fornitura" copre meno di 12 mesi: non è un dato annuo
  if (b.consumoAnnuoTipo !== 'ultimi_12_mesi' || !isKwh(b.consumoAnnuo) || b.consumoAnnuo === 0) return null
  // Un consumo annuo inferiore a quello del solo periodo fatturato è un errore di lettura
  if (b.consumoAnnuo < b.f1 + b.f2 + b.f3) return null

  const fasce = [b.consumoAnnuoF1, b.consumoAnnuoF2, b.consumoAnnuoF3]
  const fasceDisponibili = fasce.every(isKwh)
  return {
    totale: b.consumoAnnuo,
    f1: fasceDisponibili ? fasce[0] : null,
    f2: fasceDisponibili ? fasce[1] : null,
    f3: fasceDisponibili ? fasce[2] : null,
    fonte: 'bolletta_annuo',
    stimato: false,
  }
}

/**
 * Consumo annuo a partire da una bolletta, con la sua fonte. Priorità:
 *
 * 1. 'bolletta_annuo' — consumo degli ultimi 12 mesi stampato in bolletta: usato
 *    così com'è (stimato: false). Le fasce annue sono null se la bolletta non le riporta.
 * 2. 'periodo' — consumo del periodo fatturato × 365 / giorni del periodo (stimato: true).
 * 3. 'utente' — consumo del periodo × 12 / mesi indicati dall'utente (stimato: true).
 *
 * Restituisce null quando nessuna fonte è disponibile: in quel caso l'interfaccia
 * chiede all'utente quanti mesi copre la bolletta. Nessuna ipotesi automatica.
 *
 * @param {{f1:number,f2:number,f3:number,dataInizio?:string|null,dataFine?:string|null,
 *          consumoAnnuo?:number|null,consumoAnnuoF1?:number|null,consumoAnnuoF2?:number|null,
 *          consumoAnnuoF3?:number|null,consumoAnnuoTipo?:string|null}} bolletta
 * @param {{mesiIndicati?: number}} [opzioni]
 * @returns {{totale:number,f1:number|null,f2:number|null,f3:number|null,
 *            fonte:'bolletta_annuo'|'periodo'|'utente',stimato:boolean,
 *            giorni?:number,mesi?:number} | null}
 */
export function annualizzaConsumo(bolletta, { mesiIndicati } = {}) {
  if (!bolletta || ![bolletta.f1, bolletta.f2, bolletta.f3].every(isKwh)) return null

  const stampato = daConsumoAnnuoStampato(bolletta)
  if (stampato) return stampato

  const giorni = giorniPeriodo(bolletta.dataInizio, bolletta.dataFine)
  if (giorni !== null) {
    return { ...scalaFasce(bolletta, GIORNI_ANNO / giorni), fonte: 'periodo', stimato: true, giorni }
  }

  if (MESI_INDICABILI.includes(mesiIndicati)) {
    return { ...scalaFasce(bolletta, 12 / mesiIndicati), fonte: 'utente', stimato: true, mesi: mesiIndicati }
  }

  return null
}

/** Fonti possibili del consumo annuo salvato nel profilo: quelle di annualizzaConsumo più l'inserimento a mano. */
export const FONTI_CONSUMO_DICHIARATO = ['bolletta_annuo', 'periodo', 'utente', 'manuale']

/**
 * Migrazione del consumo annuo salvato nel profilo. Prima che esistesse la fonte
 * del dato, il consumo di una bolletta (di solito un mese) veniva salvato come
 * annuo: un valore senza fonte è quindi "da verificare" finché l'utente non
 * ricarica la bolletta o lo conferma. Idempotente.
 */
export function migraConsumoDichiarato({ consumoAnnuoDichiarato = null, fonteConsumoAnnuo, consumoDaVerificare } = {}) {
  const fonte = FONTI_CONSUMO_DICHIARATO.includes(fonteConsumoAnnuo) ? fonteConsumoAnnuo : null
  const presente = consumoAnnuoDichiarato !== null && consumoAnnuoDichiarato !== undefined
  return {
    consumoAnnuoDichiarato: presente ? consumoAnnuoDichiarato : null,
    fonteConsumoAnnuo: fonte,
    consumoDaVerificare: typeof consumoDaVerificare === 'boolean' ? consumoDaVerificare : presente && fonte === null,
  }
}

/**
 * Nuovo stato del consumo annuo del profilo dopo un evento:
 * - { tipo: 'bolletta', kwh, fonte }: valore annualizzato da una bolletta appena caricata;
 * - { tipo: 'conferma' }: l'utente conferma il valore salvato;
 * - { tipo: 'salvataggio', kwh, fonte }: salvataggio dal calcolatore (fonte null se inserito a mano).
 * Salvare di nuovo lo stesso valore da verificare non vale come conferma.
 */
export function aggiornaConsumoDichiarato(stato, evento) {
  const attuale = migraConsumoDichiarato(stato)
  switch (evento.tipo) {
    case 'bolletta':
      return { consumoAnnuoDichiarato: evento.kwh, fonteConsumoAnnuo: evento.fonte, consumoDaVerificare: false }
    case 'conferma':
      return { ...attuale, fonteConsumoAnnuo: 'manuale', consumoDaVerificare: false }
    case 'salvataggio': {
      const fonte = FONTI_CONSUMO_DICHIARATO.includes(evento.fonte) ? evento.fonte : 'manuale'
      if (attuale.consumoDaVerificare && evento.kwh === attuale.consumoAnnuoDichiarato && fonte === 'manuale') return attuale
      return { consumoAnnuoDichiarato: evento.kwh, fonteConsumoAnnuo: fonte, consumoDaVerificare: false }
    }
    default:
      return attuale
  }
}

/**
 * Confronto tra il contratto attuale e il PUN di riferimento, su basi omogenee.
 *
 * Il PUN è un prezzo all'ingrosso dell'energia, senza quota fissa: per confrontarlo
 * con il contratto attuale si usa solo la componente energia (consumo × prezzo).
 * La quota fissa del contratto attuale viene restituita a parte, esclusa dal confronto.
 * Il risparmio rispetto a offerte reali (energia + quota fissa) è nel confronto offerte.
 */
export function confrontoConPun({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale = 0 }, pun) {
  const costoEnergiaAttuale = consumoAnnuo * prezzoAttuale
  const costoEnergiaPun = consumoAnnuo * pun
  return {
    costoEnergiaAttuale,
    costoEnergiaPun,
    differenza: costoEnergiaAttuale - costoEnergiaPun,
    quotaFissaEsclusa: quotaFissaAttuale,
  }
}

/** Tipologia di cliente in bolletta: 'domestico' oppure 'altri_usi' (BT altri usi, cioè business). */
export const TIPI_CLIENTE = ['domestico', 'altri_usi']

/**
 * Le offerte del catalogo sono offerte business (BT altri usi): per un cliente domestico
 * il confronto non è applicabile. Se il tipo non è noto il confronto resta disponibile.
 */
export function confrontoOfferteApplicabile(tipoCliente) {
  return tipoCliente !== 'domestico'
}

/** Quota fissa di esempio mostrata finché l'utente non inserisce la propria. */
export const QUOTA_FISSA_PREDEFINITA = 180
export const ORIGINI_QUOTA_FISSA = ['predefinita', 'utente', 'bolletta']

/**
 * Da dove viene la quota fissa del contratto attuale. Per i dati salvati prima che
 * l'origine esistesse: 180 € è il valore predefinito, qualunque altro valore l'ha
 * inserito l'utente.
 */
export function origineQuotaFissa({ quotaFissaAttuale, quotaFissaOrigine }) {
  if (ORIGINI_QUOTA_FISSA.includes(quotaFissaOrigine)) return quotaFissaOrigine
  return quotaFissaAttuale === QUOTA_FISSA_PREDEFINITA ? 'predefinita' : 'utente'
}
