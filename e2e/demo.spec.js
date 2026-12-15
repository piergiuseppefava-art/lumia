/**
 * Modalità demo, nel browser vero: quello che vede un visitatore del sito pubblico senza
 * codice di accesso. Nessuna di queste azioni deve chiamare /api/ai: l'ambiente comune
 * (ambiente.js) fa fallire il test a ogni chiamata inattesa.
 */
import { test, expect, conDati } from './ambiente.js'
import { T } from '../src/i18n.js'

const t = T.it

test('bolletta di esempio: dati inventati letti senza AI, valori di esempio e invito al codice', async ({ page }) => {
  await conDati(page)
  await page.goto('/consumi/calcolo')
  await page.getByRole('button', { name: t.upload.provaEsempio }).click()
  await expect(page.getByText(t.upload.datiEsempio)).toBeVisible()
  await expect(page.getByLabel(t.calc.consumoAnnuo)).toHaveValue('38300')
  await expect(page.getByText(t.calc.risultatiEsempio('consumo annuo, prezzo del contratto'))).toBeVisible()
  await expect(page.getByRole('link', { name: 'LinkedIn' })).toBeVisible()
  await expect(page.getByLabel(t.accesso.etichetta)).toBeVisible()
})
