/**
 * Regole di dominio sui consumi elettrici. Funzioni pure: nessun accesso a
 * React, localStorage o rete, così sono testabili e usate sia dal client sia
 * dal server (api/_lib/validate.js).
 */

/**
 * Fattore convenzionale di perdita per i prelievi in bassa tensione (λ): il venditore
 * compra al PUN l'energia prelevata più quella persa in rete, quindi paga PUN × (1 + λ).
 * Fonte: Tabella 4 del TIS (ARERA), 10% dal 1° gennaio 2023 (delibera 117/2022/R/eel);
 * confermata per il 2027 dalla delibera 459/2026/R/eel del 1° dicembre 2026, che rinvia
 * il nuovo regime delle perdite al 1° gennaio 2028.
 */
export const FATTORE_PERDITE_BT = 0.10
export const FATTORE_PERDITE_BT_VERIFICATO = '2026-12-14'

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
 * Regola A: prezzoAttuale è il prezzo del contratto al lordo delle perdite, senza
 * dispacciamento (vedi prezzoEnergiaDaBolletta), e il PUN viene portato sulla stessa
 * base: PUN × (1 + perdite).
 * La quota fissa del contratto attuale viene restituita a parte, esclusa dal confronto.
 * Il risparmio rispetto a offerte reali (energia + quota fissa) è nel confronto offerte.
 */
export function confrontoConPun({ consumoAnnuo, prezzoAttuale, quotaFissaAttuale = 0 }, pun, perdite = FATTORE_PERDITE_BT) {
  const costoEnergiaAttuale = consumoAnnuo * prezzoAttuale
  // Stessa base del prezzo dell'utente: l'energia prelevata in BT si paga al lordo delle perdite
  const costoEnergiaPun = consumoAnnuo * pun * (1 + perdite)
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

/**
 * Valori di esempio: al primo avvio il calcolatore mostra numeri plausibili, ma non sono
 * dati dell'azienda. Finché uno di questi resta un esempio (`inputs.valoriEsempio`) i
 * risultati che ne dipendono mostrano i numeri senza verdetti (CAMPI_RICHIESTI).
 * Smette di essere un esempio quando l'utente lo scrive o arriva da una bolletta.
 */
export const VALORI_ESEMPIO = { consumoAnnuo: 15000, prezzoAttuale: 0.18, quotaFissaAttuale: 180 }
export const CAMPI_ESEMPIO = Object.keys(VALORI_ESEMPIO)

/** Origine della quota fissa quando non è un esempio. */
export const ORIGINI_QUOTA_FISSA = ['utente', 'bolletta', 'da_inserire']

/** Dati del calcolatore al primo avvio (e dopo "cancella tutto"). */
export const INPUTS_INIZIALI = {
  ...VALORI_ESEMPIO,
  valoriEsempio: CAMPI_ESEMPIO,
  fasceAvanzate: false,
  f1: 9000, f2: 4000, f3: 2000, // somma = consumo di esempio
  quotaFissaOrigine: null, // 'utente' | 'bolletta' | 'da_inserire'; null finché è un esempio: vedi origineQuotaFissa
  numeroPod: '',
  potenzaImpegnata: null, // kW, dalla bolletta o inserita dall'utente
  fonteConsumo: null,     // { fonte: 'bolletta_annuo' | 'periodo' | 'utente', giorni, mesi } se il consumo viene da una bolletta
  tipoCliente: null,      // 'domestico' | 'altri_usi' letto dall'ultima bolletta
  prezzoBolletta: null,   // da dove viene prezzoAttuale se letto dalla bolletta: vedi prezzoEnergiaDaBolletta
  daInserire: [],         // valori non letti dall'ultima bolletta: vedi inputsDaBolletta
}

const eEsempio = (inputs, campo) => (inputs.valoriEsempio ?? []).includes(campo)

/** Il valore non è più un esempio (l'utente l'ha scritto). */
export function senzaEsempio(inputs, campo) {
  return Array.isArray(inputs.valoriEsempio)
    ? { ...inputs, valoriEsempio: inputs.valoriEsempio.filter((c) => c !== campo) }
    : inputs
}

/**
 * Da dove viene il prezzo del contratto attuale: la voce della bolletta usata
 * (prezzoEnergiaDaBolletta: 'box' | 'vendita_meno_dispacciamento' | 'righe_dettaglio'),
 * null se la bolletta non lo riporta, 'esempio' finché è il valore di esempio, altrimenti
 * 'utente' (conValoreInserito azzera prezzoBolletta quando l'utente scrive il prezzo).
 */
export function fontePrezzo(inputs) {
  if (eEsempio(inputs, 'prezzoAttuale')) return 'esempio'
  return inputs.prezzoBolletta ? inputs.prezzoBolletta.fonte ?? null : 'utente'
}

/**
 * Da dove viene la quota fissa del contratto attuale: 'esempio' | 'utente' | 'bolletta' |
 * 'da_inserire'. I dati salvati prima la ricevono dagli aggiornamenti 4 → 5 e 6 → 7
 * (src/store/archivio.js).
 */
export function origineQuotaFissa(inputs) {
  if (eEsempio(inputs, 'quotaFissaAttuale')) return 'esempio'
  return ORIGINI_QUOTA_FISSA.includes(inputs.quotaFissaOrigine) ? inputs.quotaFissaOrigine : 'utente'
}

/**
 * Prezzo dell'energia del contratto attuale, sulla stessa base dei prezzi del Portale
 * Offerte: al lordo delle perdite di rete, senza dispacciamento né rete e oneri.
 *
 * Catena di ripiego:
 * 1. Box dell'offerta: prezzo del contratto + perdite di rete (fonte 'box');
 * 2. Scontrino dell'energia: spesa per la vendita − dispacciamento ('vendita_meno_dispacciamento');
 * 3. righe di dettaglio della materia energia (bollette senza Box né Scontrino): quote
 *    energia con perdite incluse, media pesata sui kWh = Σ € / Σ kWh ('righe_dettaglio');
 * 4. altrimenti null: il prezzo è da inserire.
 * Il "prezzo medio energia attiva" e il costo medio della bolletta includono rete, oneri
 * (e a volte IVA) e non si usano mai.
 *
 * coerente: true se il prezzo torna con un altro totale della bolletta (entro
 * TOLLERANZA_COERENZA_PREZZO), false se no, null se non verificabile:
 * - Box: contratto + perdite + dispacciamento = spesa per la vendita;
 * - righe: (materia energia − quota fissa − dispacciamento del periodo) / Σ kWh = prezzo.
 */
export const TOLLERANZA_COERENZA_PREZZO = 0.001 // €/kWh: arrotondamenti delle righe in bolletta

export function prezzoEnergiaDaBolletta({
  prezzoContratto, perditeRete, dispacciamento, spesaVendita,
  righeEnergia, righeEnergiaPerditeIncluse, materiaEnergiaEuro, quotaFissaPeriodoEuro, dispacciamentoEuro,
} = {}) {
  const ok = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0
  const vicini = (a, b) => Math.abs(a - b) <= TOLLERANZA_COERENZA_PREZZO
  const kwhRighe = Array.isArray(righeEnergia) ? righeEnergia.reduce((s, r) => s + r.kwh, 0) : 0
  if (ok(prezzoContratto) && prezzoContratto > 0 && ok(perditeRete)) {
    const prezzo = prezzoContratto + perditeRete
    const coerente = ok(dispacciamento) && ok(spesaVendita) ? vicini(prezzo + dispacciamento, spesaVendita) : null
    return { prezzo, fonte: 'box', coerente }
  }
  if (ok(spesaVendita) && ok(dispacciamento) && spesaVendita - dispacciamento > 0) {
    return { prezzo: spesaVendita - dispacciamento, fonte: 'vendita_meno_dispacciamento', coerente: null }
  }
  // Solo righe che comprendono le perdite: senza, il prezzo non sarebbe sulla base del Portale
  if (righeEnergiaPerditeIncluse === true && kwhRighe > 0) {
    const prezzo = righeEnergia.reduce((s, r) => s + r.euro, 0) / kwhRighe
    const coerente = ok(materiaEnergiaEuro) && ok(quotaFissaPeriodoEuro) && ok(dispacciamentoEuro)
      ? vicini((materiaEnergiaEuro - quotaFissaPeriodoEuro - dispacciamentoEuro) / kwhRighe, prezzo)
      : null
    if (prezzo > 0) return { prezzo, fonte: 'righe_dettaglio', coerente }
  }
  return { prezzo: null, fonte: null, coerente: null }
}

/** Quota fissa di vendita in €/anno a partire dal valore stampato e dalla sua unità. */
const FATTORI_QUOTA = { anno: 1, mese: 12, giorno: GIORNI_ANNO }
export const UNITA_QUOTA_FISSA = Object.keys(FATTORI_QUOTA)

export function quotaFissaAnnuaDaBolletta(valore, unita) {
  if (typeof valore !== 'number' || !Number.isFinite(valore) || valore < 0) return null
  if (!UNITA_QUOTA_FISSA.includes(unita)) return null
  return valore * FATTORI_QUOTA[unita]
}

/** 'domestico' | 'business' | 'non_verificato' (tipo non letto dalla bolletta né indicato). */
export function statoTipoCliente(tipoCliente) {
  if (tipoCliente === 'domestico') return 'domestico'
  if (tipoCliente === 'altri_usi') return 'business'
  return 'non_verificato'
}

/**
 * Valori del contratto che vengono dalla bolletta. Quando si carica una bolletta nuova,
 * quelli che non si leggono si svuotano e diventano "da inserire": un valore della
 * bolletta precedente (magari di un altro fornitore) non deve sopravvivere in silenzio.
 */
export const CAMPI_DA_BOLLETTA = ['prezzoAttuale', 'quotaFissaAttuale', 'potenzaImpegnata', 'tipoCliente']

/**
 * Risultati e valori da cui dipendono. Finché uno di questi è da inserire il risultato non
 * si mostra; finché uno è un valore di esempio si mostrano i numeri ma nessun verdetto.
 */
export const CAMPI_RICHIESTI = {
  // costo attuale e differenza col PUN: solo energia, la quota fissa è esclusa
  confrontoPun: ['consumoAnnuo', 'prezzoAttuale'],
  // avviso contratto e risparmio potenziale: costo completo, offerte valide per potenza e tipo cliente
  confrontoOfferte: ['consumoAnnuo', 'prezzoAttuale', 'quotaFissaAttuale', 'potenzaImpegnata', 'tipoCliente'],
}

/** I valori da inserire che servono a un risultato ('confrontoPun' | 'confrontoOfferte'). */
export function campiDaInserire(inputs, risultato) {
  const mancanti = inputs.daInserire ?? []
  return CAMPI_RICHIESTI[risultato].filter((campo) => mancanti.includes(campo))
}

/** I valori di esempio che entrano in un risultato ('confrontoPun' | 'confrontoOfferte'). */
export function campiDiEsempio(inputs, risultato) {
  return CAMPI_RICHIESTI[risultato].filter((campo) => eEsempio(inputs, campo))
}

/** Senza prezzo né quota fissa non si calcola niente: cancellarli li rende di nuovo da inserire. */
const SEMPRE_NECESSARI = ['prezzoAttuale', 'quotaFissaAttuale']

/** Un valore inserito (o cancellato, null) dall'utente. */
export function conValoreInserito(inputs, campo, valore) {
  const altri = (inputs.daInserire ?? []).filter((c) => c !== campo)
  const daInserire = valore === null && SEMPRE_NECESSARI.includes(campo) ? [...altri, campo] : altri
  return {
    ...senzaEsempio(inputs, campo),
    [campo]: valore,
    daInserire: CAMPI_DA_BOLLETTA.filter((c) => daInserire.includes(c)),
    ...(campo === 'prezzoAttuale' ? { prezzoBolletta: null } : {}),
    ...(campo === 'quotaFissaAttuale' ? { quotaFissaOrigine: valore === null ? 'da_inserire' : 'utente' } : {}),
  }
}

/**
 * Dati del contratto dopo aver caricato una bolletta. `dati` è l'estrazione validata
 * (validateBillExtraction), `annuo` il risultato di annualizzaConsumo.
 * Tutto ciò che viene dalla bolletta viene sostituito: con il valore letto, oppure con
 * null e il campo in `daInserire`. Fasce annue assenti: null (non si inventano e non
 * restano quelle della bolletta precedente).
 */
export function inputsDaBolletta(precedenti, dati, annuo) {
  const quota = dati.quotaFissaAnnua != null ? Math.round(dati.quotaFissaAnnua * 100) / 100 : null
  const valori = {
    prezzoAttuale: dati.pc ?? null,
    quotaFissaAttuale: quota,
    potenzaImpegnata: dati.potenzaImpegnata ?? null,
    tipoCliente: dati.tipoCliente ?? null,
  }
  const conFasce = annuo.f1 !== null
  return {
    ...precedenti,
    ...valori,
    daInserire: CAMPI_DA_BOLLETTA.filter((c) => valori[c] === null),
    valoriEsempio: [], // consumo, prezzo e quota ora vengono dalla bolletta (o sono da inserire)
    quotaFissaOrigine: quota !== null ? 'bolletta' : 'da_inserire',
    prezzoBolletta: {
      fonte: dati.pcFonte ?? null,
      coerente: dati.pcCoerente ?? null,
      prezzoContratto: dati.prezzoContratto ?? null,
      perditeRete: dati.perditeRete ?? null,
      spesaVendita: dati.spesaVendita ?? null,
    },
    consumoAnnuo: Math.round(annuo.totale),
    fonteConsumo: { fonte: annuo.fonte, giorni: annuo.giorni ?? null, mesi: annuo.mesi ?? null },
    // Senza fasce annue in bolletta si mostra solo il totale
    fasceAvanzate: conFasce,
    f1: conFasce ? Math.round(annuo.f1) : null,
    f2: conFasce ? Math.round(annuo.f2) : null,
    f3: conFasce ? Math.round(annuo.f3) : null,
  }
}
