import { describe, it, expect } from 'vitest'
import {
  prezzoEnergiaOfferta, costoAnnuoOfferta, motivoNonApplicabile, notaPotenza,
  offerteValide, raggruppaVarianti, classificaOfferte, etichettaOfferta, confrontoContrattoAttuale, punDiPareggio, chiaveCondizioni, gruppiIdenticiTranneNome, OFFERTE_MOSTRATE,
  giorniDalCatalogo, catalogoDaAggiornare, GIORNI_CATALOGO_AGGIORNATO,
} from './offerte.js'

const PUN = 0.12
const OGGI = '2026-12-14'
const ctx = { consumoAnnuo: 15000, potenzaImpegnata: null, oggi: OGGI }

let n = 0
const offerta = (campi) => ({
  id: `o${++n}`, fornitore: 'F', nome: `Offerta ${n}`, tipo: 'fissa', formula: 'mercato_libero',
  prezzoEnergia: 0.2, quotaFissaAnnua: 120, validaFino: '2027-01-31', ...campi,
})

describe('prezzo energia per formula', () => {
  it('fissa: il prezzo del Portale, già comprensivo delle perdite', () => {
    expect(prezzoEnergiaOfferta(offerta({ prezzoEnergia: 0.21 }), PUN)).toBe(0.21)
  })

  it('indicizzata del mercato libero: (1 + λ) · PUN + spread', () => {
    const o = offerta({ tipo: 'indicizzata', prezzoEnergia: 0.02 })
    expect(prezzoEnergiaOfferta(o, PUN)).toBeCloseTo(1.1 * 0.12 + 0.02, 10)
  })

  it('indicizzata PLACET: (1 + λ) · (PUN + α), perché α è al netto delle perdite', () => {
    const o = offerta({ tipo: 'indicizzata', formula: 'placet', prezzoEnergia: 0.02 })
    expect(prezzoEnergiaOfferta(o, PUN)).toBeCloseTo(1.1 * (0.12 + 0.02), 10)
  })

  it('a parità di spread la PLACET costa di più: λ si applica anche ad α', () => {
    const ml = offerta({ tipo: 'indicizzata', prezzoEnergia: 0.05, quotaFissaAnnua: 0 })
    const placet = { ...ml, formula: 'placet' }
    expect(costoAnnuoOfferta(10000, placet, PUN) - costoAnnuoOfferta(10000, ml, PUN)).toBeCloseTo(10000 * 0.1 * 0.05, 6)
  })

  it('a parità di prezzo netto, una fissa e un\'indicizzata del mercato libero costano uguale', () => {
    // Prezzo netto PUN + 0,01: al lordo delle perdite la fissa vale (PUN + 0,01) × 1,1;
    // lo spread del Portale è anch'esso al lordo: 0,01 × 1,1
    const fissa = offerta({ prezzoEnergia: (PUN + 0.01) * 1.1, quotaFissaAnnua: 150 })
    const indicizzata = offerta({ tipo: 'indicizzata', prezzoEnergia: 0.01 * 1.1, quotaFissaAnnua: 150 })
    expect(costoAnnuoOfferta(15000, indicizzata, PUN)).toBeCloseTo(costoAnnuoOfferta(15000, fissa, PUN), 6)
  })

  it('mercato libero: le perdite non si applicano due volte allo spread', () => {
    const conSpread = costoAnnuoOfferta(10000, offerta({ tipo: 'indicizzata', prezzoEnergia: 0.02 }), PUN)
    const senzaSpread = costoAnnuoOfferta(10000, offerta({ tipo: 'indicizzata', prezzoEnergia: 0 }), PUN)
    expect(conSpread - senzaSpread).toBeCloseTo(10000 * 0.02, 6)
  })

  it('costo annuo: consumo × prezzo energia + quota fissa', () => {
    expect(costoAnnuoOfferta(15000, offerta({ prezzoEnergia: 0.2, quotaFissaAnnua: 120 }), PUN)).toBeCloseTo(3120, 6)
    expect(costoAnnuoOfferta(0, offerta({ quotaFissaAnnua: 120 }), PUN)).toBe(120)
  })
})

describe('offerte applicabili all\'utente', () => {
  it('esclude le offerte scadute, valide fino a ieri; tiene quelle valide fino a oggi', () => {
    expect(motivoNonApplicabile(offerta({ validaFino: '2026-12-13' }), ctx)).toBe('scaduta')
    expect(motivoNonApplicabile(offerta({ validaFino: OGGI }), ctx)).toBeNull()
  })

  it('esclude le offerte fuori dai limiti di consumo', () => {
    expect(motivoNonApplicabile(offerta({ consumoMax: 10000 }), ctx)).toBe('consumo')
    expect(motivoNonApplicabile(offerta({ consumoMin: 20000 }), ctx)).toBe('consumo')
    expect(motivoNonApplicabile(offerta({ consumoMin: 10000, consumoMax: 30000 }), ctx)).toBeNull()
  })

  it('bolletta Iren (3,0 kW impegnati): esclude le offerte riservate a potenze diverse', () => {
    const iren = { ...ctx, potenzaImpegnata: 3 }
    expect(motivoNonApplicabile(offerta({ potenzaMin: 4.5, potenzaMax: 50 }), iren)).toBe('potenza')
    expect(motivoNonApplicabile(offerta({ potenzaMax: 1.5 }), iren)).toBe('potenza')
    expect(motivoNonApplicabile(offerta({ potenzaMax: 3 }), iren)).toBeNull()
    expect(motivoNonApplicabile(offerta({ potenzaMax: 6 }), iren)).toBeNull()
  })

  it('potenza non nota: l\'offerta resta, con la nota sui limiti di potenza', () => {
    const o = offerta({ potenzaMax: 6 })
    expect(motivoNonApplicabile(o, ctx)).toBeNull()
    expect(notaPotenza(o, null)).toEqual({ min: undefined, max: 6 })
    expect(notaPotenza(o, 3)).toBeNull() // potenza nota e compatibile: nessuna nota
    expect(notaPotenza(offerta({}), null)).toBeNull() // nessun limite: nessuna nota
  })
})

describe('classifica', () => {
  it('offerte valide ordinate per costo annuo, senza le non applicabili', () => {
    const cara = offerta({ prezzoEnergia: 0.3 })
    const economica = offerta({ prezzoEnergia: 0.15 })
    const scaduta = offerta({ prezzoEnergia: 0.1, validaFino: '2026-01-01' })
    const valide = offerteValide([cara, economica, scaduta], ctx, PUN)
    expect(valide.map((o) => o.id)).toEqual([economica.id, cara.id])
    expect(valide[0].costoAnnuo).toBeCloseTo(15000 * 0.15 + 120, 6)
  })

  it('varianti con stesso fornitore e nome: una riga con la più economica e le altre come varianti', () => {
    const a = offerta({ fornitore: 'Sorgenia', nome: 'Next', prezzoEnergia: 0.19 })
    const b = offerta({ fornitore: 'Sorgenia', nome: 'NEXT ', prezzoEnergia: 0.17 })
    const c = offerta({ fornitore: 'Sorgenia', nome: 'Next', prezzoEnergia: 0.21 })
    const altra = offerta({ fornitore: 'Edison', nome: 'Next', prezzoEnergia: 0.18 })
    const righe = raggruppaVarianti(offerteValide([a, b, c, altra], ctx, PUN))
    expect(righe.map((r) => r.id)).toEqual([b.id, altra.id])
    expect(righe[0].varianti.map((v) => v.id)).toEqual([a.id, c.id])
    expect(righe[1].varianti).toEqual([])
  })

  it(`mostra le prime ${OFFERTE_MOSTRATE} righe, dopo aver applicato i filtri verde e tipo`, () => {
    // 25 fisse non verdi più economiche, poi 3 indicizzate verdi
    const fisse = Array.from({ length: 25 }, (_, i) => offerta({ nome: `Fissa ${i}`, prezzoEnergia: 0.1 + i / 1000 }))
    const verdi = Array.from({ length: 3 }, (_, i) => offerta({ nome: `Verde ${i}`, tipo: 'indicizzata', verde: true, prezzoEnergia: 0.1 + i / 100 }))
    const tutte = [...fisse, ...verdi]

    const senzaFiltri = classificaOfferte(tutte, { ...ctx, pun: PUN })
    expect(senzaFiltri.mostrate).toHaveLength(OFFERTE_MOSTRATE)
    expect(senzaFiltri.righeFiltrate).toBe(28)

    const soloVerdi = classificaOfferte(tutte, { ...ctx, pun: PUN, soloVerde: true })
    expect(soloVerdi.mostrate.map((o) => o.nome)).toEqual(['Verde 0', 'Verde 1', 'Verde 2'])

    const soloIndicizzate = classificaOfferte(tutte, { ...ctx, pun: PUN, tipo: 'indicizzata' })
    expect(soloIndicizzate.mostrate).toHaveLength(3)
  })

  it('strategia e avviso usano tutte le offerte valide, non solo quelle filtrate o mostrate', () => {
    const fisse = Array.from({ length: 25 }, (_, i) => offerta({ nome: `Fissa ${i}`, prezzoEnergia: 0.1 + i / 1000 }))
    const indicizzata = offerta({ tipo: 'indicizzata', prezzoEnergia: 0.5 }) // fuori dalle prime 20
    const r = classificaOfferte([...fisse, indicizzata], { ...ctx, pun: PUN, soloVerde: true })
    expect(r.mostrate).toHaveLength(0)
    expect(r.valide).toHaveLength(26)
    expect(r.migliore.nome).toBe('Fissa 0')
    expect(r.migliorFissa.nome).toBe('Fissa 0')
    expect(r.migliorIndicizzata.id).toBe(indicizzata.id)
  })
})

describe('età del catalogo', () => {
  // Entro metà gennaio resta valido il 42% delle offerte importate il 14/12: oltre due
  // settimane l'utente va avvisato che alcune potrebbero non essere più disponibili
  it('giorni interi tra la data di importazione e oggi, anche a cavallo di mese e anno', () => {
    expect(giorniDalCatalogo('2026-12-14', '2026-12-14')).toBe(0)
    expect(giorniDalCatalogo('2026-12-14', '2026-12-28')).toBe(14)
    expect(giorniDalCatalogo('2026-12-14', '2027-01-15')).toBe(32)
    // cambio dell'ora legale: sempre giorni interi
    expect(giorniDalCatalogo('2027-03-20', '2027-04-03')).toBe(14)
  })

  it('da aggiornare solo oltre 14 giorni', () => {
    expect(GIORNI_CATALOGO_AGGIORNATO).toBe(14)
    expect(catalogoDaAggiornare('2026-12-14', '2026-12-28')).toBe(false)
    expect(catalogoDaAggiornare('2026-12-14', '2026-12-29')).toBe(true)
  })
})

describe('catalogo generato (public/data/offerte.json)', () => {
  it('ogni offerta ha i campi che il calcolo usa, con id unici', async () => {
    const { default: catalogo } = await import('../../public/data/offerte.json')
    const ids = new Set()
    for (const o of catalogo.offerte) {
      expect(ids.has(o.id)).toBe(false)
      ids.add(o.id)
      expect(['fissa', 'indicizzata']).toContain(o.tipo)
      expect(['mercato_libero', 'placet']).toContain(o.formula)
      expect(Number.isFinite(o.prezzoEnergia)).toBe(true)
      expect(Number.isFinite(o.quotaFissaAnnua)).toBe(true)
      expect(o.validaFino).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
    expect(catalogo.fonte.dataImportazione).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('etichetta dell\'offerta', () => {
  it('un\'offerta senza spread nella fonte porta sempre la nota accanto al nome', () => {
    const edison = offerta({ fornitore: 'Edison Energia S.p.A.', nome: 'Edison World Business Luce', spreadNonIndicato: true })
    expect(etichettaOfferta(edison, 'spread non indicato nella fonte'))
      .toBe('Edison Energia S.p.A. — Edison World Business Luce (spread non indicato nella fonte)')
    expect(etichettaOfferta(offerta({ fornitore: 'A2A', nome: 'Fissa' }), 'spread non indicato nella fonte')).toBe('A2A — Fissa')
  })
})

describe('confronto con il contratto attuale', () => {
  const contratto = { consumoAnnuo: 15000, prezzoAttuale: 0.2, quotaFissaAttuale: 145.2 }

  it('risparmio annuo passando alla migliore offerta valida', () => {
    const migliore = { costoAnnuo: 2700 }
    // contratto: 15.000 × 0,2 + 145,2 = 3.145,2
    expect(confrontoContrattoAttuale(contratto, migliore)).toEqual({ costoAttuale: 3145.2, risparmioAnno: expect.closeTo(445.2, 6) })
  })

  it('risparmio negativo se il contratto attuale costa già meno', () => {
    expect(confrontoContrattoAttuale(contratto, { costoAnnuo: 3200 }).risparmioAnno).toBeCloseTo(-54.8, 6)
  })

  it('nessuna offerta valida: nessun confronto', () => {
    expect(confrontoContrattoAttuale(contratto, null)).toBeNull()
  })
})

describe('PUN di pareggio fissa/indicizzata', () => {
  const fissa = offerta({ prezzoEnergia: 0.2, quotaFissaAnnua: 120 })
  const indicizzata = offerta({ tipo: 'indicizzata', prezzoEnergia: 0.02, quotaFissaAnnua: 180 })

  it('al PUN di pareggio la migliore fissa e la migliore indicizzata costano uguale', () => {
    // 15.000 × 0,2 + 120 = 3.120 = 15.000 × (1,1 · P + 0,02) + 180  →  P = 2.640 / 16.500 = 0,16
    const p = punDiPareggio(15000, fissa, indicizzata)
    expect(p).toBeCloseTo(0.16, 10)
    expect(costoAnnuoOfferta(15000, indicizzata, p)).toBeCloseTo(costoAnnuoOfferta(15000, fissa, p), 6)
  })

  it('sotto il pareggio conviene l\'indicizzata, sopra la fissa', () => {
    const p = punDiPareggio(15000, fissa, indicizzata)
    expect(costoAnnuoOfferta(15000, indicizzata, p - 0.01)).toBeLessThan(costoAnnuoOfferta(15000, fissa, 0))
    expect(costoAnnuoOfferta(15000, indicizzata, p + 0.01)).toBeGreaterThan(costoAnnuoOfferta(15000, fissa, 0))
  })

  it('PLACET: tiene conto che α è moltiplicato anch\'esso per (1 + λ)', () => {
    const placet = { ...indicizzata, formula: 'placet' }
    // 3.120 = 15.000 × 1,1 × (P + 0,02) + 180  →  P = 2.940 / 16.500 − 0,02
    expect(punDiPareggio(15000, fissa, placet)).toBeCloseTo(2940 / 16500 - 0.02, 10)
  })

  it('dipende dal consumo: con consumi bassi pesa di più la differenza tra le quote fisse', () => {
    expect(punDiPareggio(3000, fissa, indicizzata)).toBeLessThan(punDiPareggio(50000, fissa, indicizzata))
  })

  it('la migliore indicizzata è la stessa a qualunque PUN: tutte hanno la stessa pendenza', () => {
    const offerte = [
      fissa,
      indicizzata,
      offerta({ tipo: 'indicizzata', prezzoEnergia: 0.01, quotaFissaAnnua: 400 }),
      offerta({ tipo: 'indicizzata', formula: 'placet', prezzoEnergia: 0.012, quotaFissaAnnua: 150 }),
    ]
    const migliore = (pun) => classificaOfferte(offerte, { ...ctx, pun }).migliorIndicizzata.id
    expect(migliore(0.05)).toBe(migliore(0.5))
  })

  it('senza consumo o senza una delle due offerte non c\'è pareggio', () => {
    expect(punDiPareggio(0, fissa, indicizzata)).toBeNull()
    expect(punDiPareggio(15000, null, indicizzata)).toBeNull()
  })
})

describe('offerte identiche tranne il nome', () => {
  // Caso reale del 14/12/2026: START SRL (Recenergy) pubblica le stesse condizioni con nomi
  // e siti diversi. Copiate da public/data/offerte.json.
  const recenergy = (codice, nome, url) => ({
    id: `ml:036052ESVFL01XX${codice}`, fornitore: 'START SRL - SB UNIPERSONALE', nome, tipo: 'indicizzata',
    formula: 'mercato_libero', fasce: 'trioraria', prezzoEnergia: 0, quotaFissaAnnua: 240, validaFino: '2027-12-31', url,
  })
  const p32 = recenergy('P32202607PLUGBUSN', 'P32202607PLUGBUSN', 'https://www.plugenergy.it')
  const caf032 = recenergy('PEEBUSINESSCAF032', 'PEEBUSINESSCAF032', 'https://www.caflucegas.it')
  const caf111 = { ...recenergy('PEEBUSINESSCAF111', 'PEEBUSINESSCAF111', 'https://www.caflucegas.it'), quotaFissaAnnua: 180 }

  it('stesse condizioni di prezzo, durata e limiti: una riga, con "disponibile anche come"', () => {
    const righe = raggruppaVarianti(offerteValide([p32, caf032, caf111], ctx, PUN))
    expect(righe).toHaveLength(2)
    const riga = righe.find((r) => r.nome === 'P32202607PLUGBUSN')
    expect(riga.altriNomi).toEqual([{ id: caf032.id, nome: 'PEEBUSINESSCAF032', url: 'https://www.caflucegas.it' }])
    expect(riga.varianti).toEqual([])
  })

  it('basta una condizione diversa (qui la quota fissa) per restare offerte distinte', () => {
    expect(chiaveCondizioni(caf111)).not.toBe(chiaveCondizioni(caf032))
    expect(chiaveCondizioni(p32)).toBe(chiaveCondizioni(caf032))
  })

  it('fornitori diversi con le stesse condizioni restano distinti', () => {
    const altro = { ...caf032, id: 'ml:altro', fornitore: 'Altro venditore' }
    expect(raggruppaVarianti(offerteValide([p32, altro], ctx, PUN))).toHaveLength(2)
  })

  it('i gruppi per il report: solo quelli con almeno due nomi diversi', () => {
    const doppione = { ...p32, id: 'ml:doppione' }
    const gruppi = gruppiIdenticiTranneNome([p32, caf032, caf111, doppione])
    expect(gruppi).toHaveLength(1)
    expect(gruppi[0].map((o) => o.nome)).toEqual(['P32202607PLUGBUSN', 'PEEBUSINESSCAF032', 'P32202607PLUGBUSN'])
  })
})
