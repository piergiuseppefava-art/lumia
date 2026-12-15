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

test('documenti CER di esempio: si aprono dal file statico, con l\'etichetta', async ({ page }) => {
  await conDati(page)
  await page.goto('/cer')
  const esempi = page.getByRole('group', { name: t.esempi.titoloCer })
  await esempi.getByRole('button', { name: t.cer.docs.statuto }).click()
  const finestra = page.getByRole('dialog', { name: t.cer.docs.statuto })
  await expect(finestra.getByText(t.esempi.etichetta('15/12/2026'))).toBeVisible()
  await expect(finestra.getByRole('heading', { level: 1 })).toContainText('STATUTO')
  await page.keyboard.press('Escape')
  await expect(finestra).toBeHidden()
})

test('report ESG di esempio: si apre dal file statico, con l\'etichetta', async ({ page }) => {
  await conDati(page)
  await page.goto('/esg')
  await page.getByRole('button', { name: t.esempi.vediReport }).click()
  const finestra = page.getByRole('dialog', { name: t.esempi.titoloReport })
  await expect(finestra.getByText(t.esempi.etichetta('15/12/2026'))).toBeVisible()
  await expect(finestra.getByRole('heading', { level: 1 })).toContainText('Officina Rossi')
})
