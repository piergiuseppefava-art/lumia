/**
 * Impaginazione misurata (non confronto di immagini): in ogni schermata, a 390 e 1280 px,
 * nessun testo o campo si sovrappone a un altro e nessun testo esce dal proprio riquadro.
 * Prima era uno script manuale (docs/CONTROLLI-VISIVI.md); la misura è la stessa.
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
  { nome: 'calcolo, bolletta con Box', percorso: '/consumi/calcolo', inputs: INPUTS.conBox },
  { nome: 'calcolo, bolletta senza Box', percorso: '/consumi/calcolo', inputs: INPUTS.senzaBox },
  { nome: 'calcolo, valori da inserire', percorso: '/consumi/calcolo', inputs: INPUTS.daInserire },
  { nome: 'calcolo, valori di esempio', percorso: '/consumi/calcolo', inputs: null },
  { nome: 'offerte, bolletta con Box', percorso: '/consumi/offerte', inputs: INPUTS.conBox },
  { nome: 'offerte, valori di esempio', percorso: '/consumi/offerte', inputs: null },
  { nome: 'storico', percorso: '/consumi/storico', inputs: INPUTS.conBox, storico: STORICO },
  { nome: 'CER', percorso: '/cer', inputs: INPUTS.conBox },
  { nome: 'ESG', percorso: '/esg', inputs: INPUTS.conBox },
  {
    nome: 'CER, modulo', percorso: '/cer', inputs: INPUTS.conBox,
    apri: async (p) => {
      await p.getByRole('button', { name: `+ ${T.it.cer.newCER}` }).click()
      await p.getByRole('heading', { name: T.it.cer.formStep1Title }).waitFor()
    },
  },
  {
    nome: 'ESG, questionario', percorso: '/esg', inputs: INPUTS.conBox,
    apri: async (p) => {
      await p.getByRole('button', { name: `${T.it.esg.start} →` }).click()
      await p.getByRole('heading', { name: T.it.esg.questionnaireSub }).waitFor()
    },
  },
]

/**
 * Gira nel browser. Elementi con testo proprio e campi: due di questi non devono
 * sovrapporsi, salvo uno dentro l'altro o un'unità di misura dentro un campo che le lascia
 * spazio (l'area del testo, bordo destro meno padding, finisce prima dell'unità).
 */
function misura() {
  const main = document.querySelector('main')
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
  const problemi = []
  for (let i = 0; i < els.length; i++) {
    for (let j = i + 1; j < els.length; j++) {
      const [a, b] = [els[i], els[j]]
      if (a.contains(b) || b.contains(a) || unitaNelCampo(a, b)) continue
      const r = a.getBoundingClientRect()
      const s = b.getBoundingClientRect()
      const x = Math.min(r.right, s.right) - Math.max(r.left, s.left)
      const y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
      if (x > 1 && y > 1) problemi.push(`${nome(a)} ⟷ ${nome(b)} (${x.toFixed(0)}×${y.toFixed(0)} px)`)
    }
  }
  // testo che esce dal proprio riquadro in orizzontale (tagliato o sopra altro)
  for (const e of els) {
    if (testoProprio(e) && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible') {
      problemi.push(`${nome(e)} esce dal riquadro (${e.scrollWidth} > ${e.clientWidth} px)`)
    }
  }
  return { controllati: els.length, problemi }
}

for (const larghezza of [390, 1280]) {
  test.describe(`a ${larghezza} px`, () => {
    test.use({ viewport: { width: larghezza, height: 900 } })

    for (const caso of CASI) {
      test(caso.nome, async ({ page }) => {
        await conDati(page, { inputs: caso.inputs, storico: caso.storico ?? null })
        await page.goto(caso.percorso)
        await page.locator('main h1').first().waitFor({ state: 'attached' })
        if (caso.apri) await caso.apri(page)
        await paginaFerma(page)

        const { controllati, problemi } = await page.evaluate(misura)
        // almeno titolo, testo e un pulsante: una pagina vuota passerebbe senza misurare niente
        expect(controllati, 'la schermata deve avere contenuto da misurare').toBeGreaterThanOrEqual(5)
        expect(problemi).toEqual([])
      })
    }
  })
}
