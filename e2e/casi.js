/**
 * Le schermate controllate nel browser, comuni all'impaginazione (impaginazione.spec.js) e
 * all'accessibilità (accessibilita.spec.js): ogni caso ha i dati salvati, l'indirizzo e,
 * se serve, le azioni per arrivare allo stato da controllare (apri).
 */
import { conDati, paginaFerma } from './ambiente.js'
import { creaVoceStorico } from '../src/domain/storico.js'
import { PUN_RIFERIMENTO } from '../src/data/riferimenti.js'
import { T } from '../src/i18n.js'

const comune = {
  consumoAnnuo: 38300, fasceAvanzate: true, f1: 20000, f2: 10000, f3: 8300, numeroPod: 'IT001E00000000',
  fonteConsumo: { fonte: 'bolletta_annuo' }, valoriEsempio: [],
}
export const INPUTS = {
  conBox: {
    ...comune, prezzoAttuale: 0.1214, quotaFissaAttuale: 216, quotaFissaOrigine: 'bolletta', potenzaImpegnata: 16.5, tipoCliente: 'altri_usi',
    daInserire: [], prezzoBolletta: { fonte: 'box', prezzoContratto: 0.1102, perditeRete: 0.0112, coerente: true },
  },
  senzaBox: {
    ...comune, prezzoAttuale: 0.12798192771084338, quotaFissaAttuale: 216, quotaFissaOrigine: 'bolletta', potenzaImpegnata: 16.5, tipoCliente: 'altri_usi',
    daInserire: [], prezzoBolletta: { fonte: 'righe_dettaglio', coerente: true },
  },
  daInserire: {
    ...comune, fasceAvanzate: false, f1: null, f2: null, f3: null, prezzoAttuale: null, quotaFissaAttuale: null, quotaFissaOrigine: 'da_inserire',
    potenzaImpegnata: null, tipoCliente: null, daInserire: ['prezzoAttuale', 'quotaFissaAttuale', 'potenzaImpegnata', 'tipoCliente'],
    prezzoBolletta: { fonte: null, coerente: null },
  },
}
export const STORICO = [[2026, 11, 0.1214], [2026, 10, 0.128], [2026, 9, 0.2442]]
  .map(([anno, mese, prezzo]) => creaVoceStorico({ consumoAnnuo: 38300, prezzoAttuale: prezzo, quotaFissaAttuale: 216 }, PUN_RIFERIMENTO, new Date(anno, mese, 15)))

export const CASI = [
  { nome: 'presentazione', percorso: '/', azienda: null },
  { nome: 'onboarding, passo 1', percorso: '/inizia', azienda: null },
  { nome: 'benvenuto', percorso: '/benvenuto' },
  { nome: 'scelta del servizio', percorso: '/servizi' },
  {
    nome: 'onboarding, settore', percorso: '/inizia', azienda: null,
    apri: async (p, t) => {
      await p.getByLabel(t.onboarding.step1).fill('Officina Rossi S.r.l.')
      await p.getByRole('button', { name: t.onboarding.next }).click()
      await p.getByRole('button', { name: t.onboarding.next }).click()
      await p.getByRole('heading', { name: t.onboarding.step3 }).waitFor()
    },
  },
  { nome: 'calcolo, bolletta con Box', percorso: '/consumi/calcolo', inputs: INPUTS.conBox },
  { nome: 'calcolo, bolletta senza Box', percorso: '/consumi/calcolo', inputs: INPUTS.senzaBox },
  { nome: 'calcolo, valori da inserire', percorso: '/consumi/calcolo', inputs: INPUTS.daInserire },
  { nome: 'calcolo, valori di esempio', percorso: '/consumi/calcolo', inputs: null },
  {
    nome: 'calcolo, bolletta di esempio', percorso: '/consumi/calcolo', inputs: null,
    apri: async (p, t) => {
      await p.getByRole('button', { name: t.upload.provaEsempio }).click()
      await p.getByText(t.upload.datiEsempio).waitFor()
    },
  },
  { nome: 'offerte, bolletta con Box', percorso: '/consumi/offerte', inputs: INPUTS.conBox },
  { nome: 'offerte, valori di esempio', percorso: '/consumi/offerte', inputs: null },
  { nome: 'storico', percorso: '/consumi/storico', inputs: INPUTS.conBox, storico: STORICO },
  { nome: 'CER', percorso: '/cer', inputs: INPUTS.conBox },
  { nome: 'ESG', percorso: '/esg', inputs: INPUTS.conBox },
  {
    nome: 'CER, documento di esempio', percorso: '/cer', inputs: INPUTS.conBox,
    apri: async (p, t) => {
      await p.getByRole('group', { name: t.esempi.titoloCer }).getByRole('button', { name: t.cer.docs.checklistGSE }).click()
      await p.getByRole('dialog').getByRole('heading', { level: 1 }).waitFor()
    },
  },
  {
    nome: 'ESG, report di esempio', percorso: '/esg', inputs: INPUTS.conBox,
    apri: async (p, t) => {
      await p.getByRole('button', { name: t.esempi.vediReport }).click()
      await p.getByRole('dialog').getByRole('heading', { level: 1 }).waitFor()
    },
  },
  {
    nome: 'CER, modulo', percorso: '/cer', inputs: INPUTS.conBox,
    apri: async (p, t) => {
      await p.getByRole('button', { name: `+ ${t.cer.newCER}` }).click()
      await p.getByRole('heading', { name: t.cer.formStep1Title }).waitFor()
    },
  },
  {
    nome: 'ESG, questionario', percorso: '/esg', inputs: INPUTS.conBox,
    apri: async (p, t) => {
      await p.getByRole('button', { name: `${t.esg.start} →` }).click()
      await p.getByRole('heading', { name: t.esg.questionnaireSub }).waitFor()
    },
  },
  // Le schede Sociale e Governance hanno le opzioni a pulsanti, più lunghe in inglese
  ...[['social', 'S01'], ['governance', 'G00']].map(([scheda, primo]) => ({
    nome: `ESG, questionario, ${scheda}`, percorso: '/esg', inputs: INPUTS.conBox,
    apri: async (p, t) => {
      await p.getByRole('button', { name: `${t.esg.start} →` }).click()
      await p.getByRole('button', { name: new RegExp(t.esg[scheda]) }).click()
      await p.locator(`#esg-domanda-${primo}`).waitFor()
    },
  })),
]

/** Dati salvati, indirizzo, azioni del caso: la schermata è pronta da misurare. */
export async function apriCaso(page, caso, lingua) {
  await conDati(page, { azienda: caso.azienda, inputs: caso.inputs ?? null, storico: caso.storico ?? null, lingua })
  if (caso.preparaPagina) await caso.preparaPagina(page)
  await page.goto(caso.percorso)
  await page.locator('main h1').first().waitFor({ state: 'attached' })
  if (caso.apri) await caso.apri(page, T[lingua])
  await paginaFerma(page)
}
