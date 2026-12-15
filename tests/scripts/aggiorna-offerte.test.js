import { describe, it, expect, vi } from 'vitest'
import { scaricaFile } from '../../scripts/lib/scarica.js'
import { eseguiPassi, ramoDati, urlNuovaPullRequest } from '../../scripts/lib/aggiorna.js'
import { statoOfferte, corpoIssueOfferte, TITOLO_ISSUE_OFFERTE } from '../../scripts/lib/eta-offerte.js'

const URL_PLACET = 'https://www.ilportaleofferte.it/portaleOfferte/resources/opendata/csv/offerte/2026_12/PO_Offerte_E_PLACET_20261215.csv'

describe('download dei file del Portale Offerte', () => {
  it('file scaricato: contenuto, URL, data e SHA-256', async () => {
    const fetchFn = vi.fn(async () => new Response('a,b\n1,2\n', { status: 200 }))
    const { contenuto, info } = await scaricaFile(URL_PLACET, 'placet', fetchFn)
    expect(contenuto.toString()).toBe('a,b\n1,2\n')
    expect(info).toMatchObject({ tipo: 'placet', url: URL_PLACET, sha256: expect.stringMatching(/^[0-9a-f]{64}$/) })
  })

  // Il 15/12/2026 il Portale ha risposto 403 dai server di GitHub: l'errore deve dire la causa
  it('403: errore con stato, file e cosa fare', async () => {
    const fetchFn = async () => new Response('Forbidden', { status: 403 })
    await expect(scaricaFile(URL_PLACET, 'placet', fetchFn)).rejects.toThrow(
      /^placet: HTTP 403 per https:\/\/www\.ilportaleofferte\.it\/.*PLACET_20261215\.csv\. Il Portale Offerte rifiuta il download/)
  })

  it('file del giorno non ancora pubblicato (404) e rete assente: errori distinti', async () => {
    await expect(scaricaFile(URL_PLACET, 'placet', async () => new Response('', { status: 404 })))
      .rejects.toThrow(/^placet: HTTP 404 per .*: il file del giorno potrebbe non essere ancora pubblicato/)
    await expect(scaricaFile(URL_PLACET, 'placet', async () => { throw new TypeError('fetch failed') }))
      .rejects.toThrow(/^placet: download non riuscito \(fetch failed\) per /)
  })
})

describe('comando npm run aggiorna-offerte', () => {
  const passi = [
    { nome: 'Importazione', comando: 'npm', argomenti: ['run', 'importa-offerte'] },
    { nome: 'Lint', comando: 'npm', argomenti: ['run', 'lint'] },
    { nome: 'Test', comando: 'npm', argomenti: ['run', 'test'] },
  ]

  it('esegue i passi in ordine finché vanno a buon fine', () => {
    const esegui = vi.fn(() => 0)
    expect(eseguiPassi(passi, esegui)).toEqual({ ok: true })
    expect(esegui.mock.calls.map(([p]) => p.nome)).toEqual(['Importazione', 'Lint', 'Test'])
  })

  it('si ferma al primo passo che fallisce: dopo un\'importazione fallita non parte nient\'altro', () => {
    const esegui = vi.fn((passo) => (passo.nome === 'Importazione' ? 1 : 0))
    expect(eseguiPassi(passi, esegui)).toEqual({ ok: false, fallito: 'Importazione', codice: 1 })
    expect(esegui).toHaveBeenCalledTimes(1)
  })

  it('ramo e indirizzo per aprire la pull request', () => {
    expect(ramoDati('2026-12-15')).toBe('dati/offerte-2026-12-15')
    expect(urlNuovaPullRequest('https://github.com/utente/lumia.git', 'main', 'dati/offerte-2026-12-15'))
      .toBe('https://github.com/utente/lumia/compare/main...dati/offerte-2026-12-15?expand=1')
    expect(urlNuovaPullRequest('git@github.com:utente/lumia.git', 'main', 'dati/offerte-2026-12-15'))
      .toBe('https://github.com/utente/lumia/compare/main...dati/offerte-2026-12-15?expand=1')
  })
})

describe('issue "Offerte da aggiornare"', () => {
  const sintesi = { dataImportazione: '2026-12-14', offerte: 1692 }

  it('da aggiornare solo oltre 14 giorni, come l\'avviso nella pagina Offerte', () => {
    expect(statoOfferte(sintesi, '2026-12-28')).toEqual({ giorni: 14, daAggiornare: false })
    expect(statoOfferte(sintesi, '2026-12-29')).toEqual({ giorni: 15, daAggiornare: true })
  })

  it('il testo dice la data del catalogo, da quanti giorni e il comando da eseguire', () => {
    expect(TITOLO_ISSUE_OFFERTE).toBe('Offerte da aggiornare')
    const corpo = corpoIssueOfferte(sintesi, '2027-01-04')
    expect(corpo).toContain('14/12/2026')
    expect(corpo).toContain('21 giorni')
    expect(corpo).toContain('npm run aggiorna-offerte')
    expect(corpo).toMatch(/server di GitHub/)
    expect(corpo).toMatch(/si chiude da sola/)
  })
})
