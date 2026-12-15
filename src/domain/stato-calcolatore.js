/**
 * Stato del calcolatore e del consumo salvato nel profilo: valori di esempio,
 * valori da inserire, aggiornamenti dopo una bolletta o un inserimento a mano.
 * Funzioni pure come quelle di energia.js, ma descrivono lo stato dei dati
 * dell'utente, non le regole dell'energia: queste restano in energia.js.
 */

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
