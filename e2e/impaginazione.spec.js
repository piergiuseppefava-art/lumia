/**
 * Impaginazione misurata (non confronto di immagini): in ogni schermata, a 340, 360, 390
 * e 1280 px, in italiano e in inglese:
 * - nessun testo o campo si sovrappone a un altro e nessun testo esce dal proprio riquadro
 *   (la misura dello script manuale di docs/CONTROLLI-VISIVI.md);
 * - nessun testo esce dai bordi dello schermo. Si misura il testo, non il contenitore: un
 *   `overflow-x: hidden` sulla pagina taglierebbe il testo senza far scorrere il documento,
 *   e il solo controllo dello scorrimento non lo vedrebbe.
 *
 * Perché misure e non screenshot: uno screenshot confrontato pixel per pixel cambia con il
 * font o l'antialiasing del sistema (Mac in locale, Linux in CI) anche quando nulla è rotto.
 * Una sovrapposizione misurata è un difetto ovunque.
 */
import { test, expect, conDati, paginaFerma } from './ambiente.js'
import { creaVoceStorico } from '../src/domain/storico.js'
import { PUN_RIFERIMENTO } from '../src/data/riferimenti.js'
import { T } from '../src/i18n.js'

const comune = {
  consumoAnnuo: 38300, fasceAvanzate: true, f1: 20000, f2: 10000, f3: 8300, numeroPod: 'IT001E00000000',
  fonteConsumo: { fonte: 'bolletta_annuo' }, valoriEsempio: [],
}
const INPUTS = {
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
const STORICO = [[2026, 11, 0.1214], [2026, 10, 0.128], [2026, 9, 0.2442]]
  .map(([anno, mese, prezzo]) => creaVoceStorico({ consumoAnnuo: 38300, prezzoAttuale: prezzo, quotaFissaAttuale: 216 }, PUN_RIFERIMENTO, new Date(anno, mese, 15)))

const CASI = [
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

/**
 * Gira nel browser. Elementi con testo proprio e campi: due di questi non devono
 * sovrapporsi, salvo uno dentro l'altro o un'unità di misura dentro un campo che le lascia
 * spazio (l'area del testo, bordo destro meno padding, finisce prima dell'unità).
 */
function misura() {
  // Con una finestra modale aperta si misura la finestra: copre la pagina per costruzione
  const main = document.querySelector('main [role="dialog"][aria-modal="true"]') ?? document.querySelector('main')
  const larghezzaSchermo = document.documentElement.clientWidth
  const testoProprio = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
  const els = [...main.querySelectorAll('*')].filter((e) => {
    if (!(testoProprio(e) || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.tagName))) return false
    if (e.tagName === 'INPUT' && e.type === 'file') return false
    if (e.closest('.sr-only')) return false
    const r = e.getBoundingClientRect()
    const st = getComputedStyle(e)
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.opacity !== '0'
  })
  const classe = (e) => (e.className?.toString() ?? '').split(' ')[0].replace(/^_|_[a-z0-9]+_\d+$/gi, '')
  const nome = (e) => `${e.tagName.toLowerCase()}${classe(e) ? '.' + classe(e) : ''} «${(e.innerText || e.value || e.placeholder || '').trim().slice(0, 35)}»`
  const unitaNelCampo = (a, b) => {
    const campo = [a, b].find((e) => e.tagName === 'INPUT')
    const altro = campo === a ? b : a
    if (!campo || altro.tagName === 'INPUT') return false
    const fineTesto = campo.getBoundingClientRect().right - parseFloat(getComputedStyle(campo).paddingRight)
    return altro.getBoundingClientRect().left >= fineTesto - 1
  }
  // Riquadri delle singole righe: un link spezzato su due righe ha un riquadro complessivo
  // largo quanto entrambe, che "copre" il testo che lo segue sulla seconda riga anche se a
  // schermo non si toccano (falso allarme visto in CI su Linux, banner delle fonti a 360 px)
  const riquadri = (e) => {
    const righe = [...e.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
    return righe.length ? righe : [e.getBoundingClientRect()]
  }
  const problemi = []
  for (let i = 0; i < els.length; i++) {
    for (let j = i + 1; j < els.length; j++) {
      const [a, b] = [els[i], els[j]]
      if (a.contains(b) || b.contains(a) || unitaNelCampo(a, b)) continue
      let sovrapposizione = null
      for (const r of riquadri(a)) {
        for (const s of riquadri(b)) {
          const x = Math.min(r.right, s.right) - Math.max(r.left, s.left)
          const y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
          if (x > 1 && y > 1) sovrapposizione = `${x.toFixed(0)}×${y.toFixed(0)} px`
        }
      }
      if (sovrapposizione) problemi.push(`${nome(a)} ⟷ ${nome(b)} (${sovrapposizione})`)
    }
  }
  // testo che esce dal proprio riquadro in orizzontale (tagliato o sopra altro)
  for (const e of els) {
    if (testoProprio(e) && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible') {
      problemi.push(`${nome(e)} esce dal riquadro (${e.scrollWidth} > ${e.clientWidth} px)`)
    }
  }

  // Bordi dello schermo, su tutta la pagina (anche intestazione e menu): prima il documento,
  // poi ogni testo e campo. Esclusi: testi per i lettori di schermo, parti inert o nascoste
  // (il menu laterale chiuso), contenuti dentro un riquadro che scorre apposta (overflow-x
  // auto/scroll, come la tabella dello storico). Un antenato con overflow hidden NON li
  // esclude: è proprio il caso del testo tagliato.
  if (document.documentElement.scrollWidth > larghezzaSchermo + 1) {
    problemi.push(`la pagina scorre in orizzontale (${document.documentElement.scrollWidth} > ${larghezzaSchermo} px)`)
  }
  const inRiquadroCheScorre = (e) => {
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (['auto', 'scroll'].includes(getComputedStyle(a).overflowX)) return true
    }
    return false
  }
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('.sr-only, [inert], [aria-hidden="true"]')) continue
    const st = getComputedStyle(e)
    if (st.display === 'none' || st.visibility === 'hidden' || inRiquadroCheScorre(e)) continue
    const rettangoli = []
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue
      const intervallo = document.createRange()
      intervallo.selectNodeContents(n)
      rettangoli.push(...intervallo.getClientRects())
    }
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(e.tagName)) rettangoli.push(e.getBoundingClientRect())
    const fuori = rettangoli.find((r) => r.width > 0 && (r.left < -1 || r.right > larghezzaSchermo + 1))
    if (fuori) problemi.push(`${nome(e)} esce dallo schermo (da ${fuori.left.toFixed(0)} a ${fuori.right.toFixed(0)} px, schermo ${larghezzaSchermo} px)`)
  }
  return { controllati: els.length, problemi }
}

for (const lingua of ['it', 'en']) {
  for (const larghezza of [340, 360, 390, 1280]) {
    test.describe(`${lingua}, a ${larghezza} px`, () => {
      test.use({ viewport: { width: larghezza, height: 900 } })

      for (const caso of CASI) {
        test(caso.nome, async ({ page }) => {
          await conDati(page, { azienda: caso.azienda, inputs: caso.inputs ?? null, storico: caso.storico ?? null, lingua })
          await page.goto(caso.percorso)
          await page.locator('main h1').first().waitFor({ state: 'attached' })
          if (caso.apri) await caso.apri(page, T[lingua])
          await paginaFerma(page)

          const { controllati, problemi } = await page.evaluate(misura)
          // almeno titolo, testo e un pulsante: una pagina vuota passerebbe senza misurare niente
          expect(controllati, 'la schermata deve avere contenuto da misurare').toBeGreaterThanOrEqual(5)
          expect(problemi).toEqual([])
        })
      }
    })
  }
}

// Scheda offerta: sul telefono nome e importo su due colonne strette facevano andare a capo il
// dettaglio quasi parola per parola. Sotto i 480 px l'importo va sotto, su una sola colonna.
test.describe('scheda offerta: una colonna sul telefono, due sul desktop', () => {
  for (const larghezza of [340, 390, 479, 480, 1280]) {
    test(`a ${larghezza} px`, async ({ page }) => {
      await page.setViewportSize({ width: larghezza, height: 900 })
      await conDati(page, { inputs: INPUTS.conBox })
      await page.goto('/consumi/offerte')
      const riga = page.locator('[class*="_resultRow_"]').first()
      await riga.waitFor()
      await paginaFerma(page)
      const principale = await riga.locator('[class*="_rMain_"]').boundingBox()
      const importo = await riga.locator('[class*="_rNums_"]').boundingBox()
      const scheda = await riga.boundingBox()
      if (larghezza < 480) {
        expect(importo.y, 'importo sotto il nome e il dettaglio').toBeGreaterThanOrEqual(principale.y + principale.height)
        // il dettaglio arriva al bordo destro della scheda (tolto il margine interno di 14 px)
        expect(principale.x + principale.width, 'dettaglio fino al bordo destro').toBeGreaterThanOrEqual(scheda.x + scheda.width - 16)
      } else {
        expect(importo.x, 'importo a destra del nome').toBeGreaterThanOrEqual(principale.x + principale.width)
      }
    })
  }
})
