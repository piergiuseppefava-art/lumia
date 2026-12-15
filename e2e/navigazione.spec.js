/**
 * Avanti e indietro del browser, con il focus: a ogni cambio di pagina l'indirizzo, il
 * titolo della scheda e il focus sul titolo principale (chi usa un lettore di schermo
 * sente dove è arrivato). In jsdom la cronologia del browser non esiste davvero: qui sì.
 */
import { test, expect, conDati } from './ambiente.js'
import { T } from '../src/i18n.js'

const t = T.it

/**
 * Indirizzo, titolo della scheda del browser e focus sul titolo principale della pagina
 * (per i consumi è il nome della pagina, per CER ed ESG il titolo della sezione).
 */
async function siamoSu(pagina, percorso, nomePagina, titoloPagina = nomePagina) {
  await expect(pagina).toHaveURL(percorso)
  await expect(pagina).toHaveTitle(`${nomePagina} · Lumia`)
  const titolo = pagina.locator('main h1').first()
  await expect(titolo).toHaveText(titoloPagina)
  await expect(titolo).toBeFocused()
}
// Nome esatto: il menu laterale chiuso ha "Consumi & Offerte". È inert (fuori dall'albero di
// accessibilità di Chrome e dal giro del Tab), ma la ricerca per ruolo di Playwright lo conta
const scheda = (pagina, nome) => pagina.getByRole('button', { name: nome, exact: true })

test('schede dei consumi: indietro e avanti ripercorrono le schede, con titolo e focus', async ({ page }) => {
  await conDati(page)
  await page.goto('/consumi/calcolo')
  await expect(page).toHaveTitle(`${t.rotte.calc} · Lumia`)

  await scheda(page, t.header.compare).click()
  await siamoSu(page, '/consumi/offerte', t.rotte.compare)
  await scheda(page, t.header.history).click()
  await siamoSu(page, '/consumi/storico', t.rotte.history)

  await page.goBack()
  await siamoSu(page, '/consumi/offerte', t.rotte.compare)
  await expect(scheda(page, t.header.compare)).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await siamoSu(page, '/consumi/calcolo', t.rotte.calc)
  await page.goForward()
  await siamoSu(page, '/consumi/offerte', t.rotte.compare)
})

test('tra sezioni dal menu: indietro torna alla sezione precedente, anche a una caricata a parte', async ({ page }) => {
  await conDati(page)
  await page.goto('/consumi/calcolo')

  const vaiDalMenu = async (nome) => {
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.getByRole('dialog', { name: t.drawer.nav }).getByRole('button', { name: new RegExp(nome) }).click()
  }
  await vaiDalMenu('ESG Scoring')
  await siamoSu(page, '/esg', t.rotte.esg, t.esg.subtitle)
  // da una scheda caricata a parte all'altra: React tiene la precedente nascosta finché
  // la nuova arriva, il focus deve andare al titolo nuovo, non a quello nascosto
  await vaiDalMenu('CER Navigator')
  await siamoSu(page, '/cer', t.rotte.cer, t.cer.subtitle)
  // verso una pagina già caricata: il menu che si chiude non deve rubare il focus al titolo
  await vaiDalMenu('Consumi & Offerte')
  await siamoSu(page, '/consumi/calcolo', t.rotte.calc)

  await page.goBack()
  await siamoSu(page, '/cer', t.rotte.cer, t.cer.subtitle)
  await page.goBack()
  await siamoSu(page, '/esg', t.rotte.esg, t.esg.subtitle)
  await page.goBack()
  await siamoSu(page, '/consumi/calcolo', t.rotte.calc)
})

test('link diretto senza profilo: onboarding, poi la pagina richiesta; indietro non riporta all\'onboarding', async ({ page }) => {
  await page.goto('/')
  await page.goto('/esg')
  await expect(page).toHaveURL('/inizia?dopo=%2Fesg')

  await page.getByLabel(t.onboarding.step1).fill('Officina Rossi S.r.l.')
  await page.getByRole('button', { name: t.onboarding.next }).click()
  await page.getByRole('button', { name: t.onboarding.next }).click()
  await page.getByRole('button', { name: 'Manifattura' }).click()
  await page.getByRole('button', { name: t.onboarding.next }).click()
  await page.getByRole('button', { name: '10–49' }).click()
  await page.getByRole('button', { name: t.onboarding.finish }).click()
  await siamoSu(page, '/esg', t.rotte.esg, t.esg.subtitle)

  // reindirizzamento e fine onboarding sostituiscono la voce: indietro si torna alla presentazione
  await page.goBack()
  await expect(page).toHaveURL('/')
  await expect(page).toHaveTitle(t.rotte.landing)
})
