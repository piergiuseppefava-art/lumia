import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { validateBillExtraction } from '../../api/_lib/validate.js'
import { buildBillPrompt } from '../../api/_lib/prompts.js'
import { statoTipoCliente } from '../../src/domain/energia.js'

/**
 * Bolletta business SINTETICA (dati inventati): tests/fixtures/bolletta-business-sintetica.txt.
 * Cliente BT altri usi, IVA 22%, tabella dell'energia reattiva in kvarh, Box dell'offerta,
 * potenza impegnata 30 kW (disponibile 33), consumo annuo per fascia.
 *
 * ESTRAZIONE è il JSON che il modello deve restituire leggendo quella bolletta. Il primo
 * test controlla che ogni numero sia davvero scritto nella bolletta, così fixture e test
 * non possono divergere. La prova del modello sul PDF resta manuale (in locale).
 */
const BOLLETTA = readFileSync(new URL('../fixtures/bolletta-business-sintetica.txt', import.meta.url), 'utf8')

const ESTRAZIONE = {
  f1: 2180, f2: 1020, f3: 940,
  energiaReattivaF1: 1090, energiaReattivaF2: 410, energiaReattivaF3: 300,
  prezzoContratto: 0.135, perditeRete: 0.0138, dispacciamento: 0.012, spesaVendita: 0.1608,
  quotaFissaVendita: 15, quotaFissaVenditaUnita: 'mese',
  fornitore: 'Fornitore Fittizio S.p.A.', periodo: 'Ottobre 2026', dataInizio: '2026-10-01', dataFine: '2026-10-31',
  consumoAnnuo: 48600, consumoAnnuoF1: 25400, consumoAnnuoF2: 12100, consumoAnnuoF3: 11100,
  consumoAnnuoTipo: 'ultimi_12_mesi', tipoCliente: 'altri_usi', potenzaImpegnata: 30,
}

const it2 = (n, decimali = 0) => new Intl.NumberFormat('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali, useGrouping: 'always' }).format(n)

describe('bolletta business sintetica', () => {
  it('è marcata come dati inventati', () => {
    expect(BOLLETTA).toMatch(/^=+\nDATI INVENTATI/)
  })

  it('ogni numero dell\'estrazione attesa è scritto nella bolletta', () => {
    for (const campo of ['f1', 'f2', 'f3', 'consumoAnnuo', 'consumoAnnuoF1', 'consumoAnnuoF2', 'consumoAnnuoF3']) {
      expect(BOLLETTA, campo).toContain(`${it2(ESTRAZIONE[campo])} kWh`)
    }
    for (const fascia of ['F1', 'F2', 'F3']) {
      expect(BOLLETTA).toContain(`${it2(ESTRAZIONE[`energiaReattiva${fascia}`])} kvarh`)
    }
    for (const campo of ['prezzoContratto', 'perditeRete', 'dispacciamento', 'spesaVendita']) {
      expect(BOLLETTA, campo).toContain(`${it2(ESTRAZIONE[campo], 4)} €/kWh`)
    }
    expect(BOLLETTA).toContain('15,00 €/mese')
    expect(BOLLETTA).toContain('Potenza impegnata: 30,0 kW')
    expect(BOLLETTA).toContain('BT ALTRI USI')
    expect(BOLLETTA).toContain('IVA 22%')
  })
})

describe('validatore sulla bolletta business sintetica', () => {
  const r = validateBillExtraction(ESTRAZIONE)

  it('tipo di cliente: business (BT altri usi)', () => {
    expect(r.tipoCliente).toBe('altri_usi')
    expect(statoTipoCliente(r.tipoCliente)).toBe('business')
  })

  it('prezzo da confrontare = prezzo del contratto + perdite (0,1350 + 0,0138), coerente con lo Scontrino', () => {
    expect(r.pc).toBeCloseTo(0.1488, 6)
    expect(r.pcFonte).toBe('box')
    expect(r.pcCoerente).toBe(true) // 0,1488 + 0,0120 di dispacciamento = 0,1608
    expect(r.pc).not.toBeCloseTo(0.241, 3) // non il prezzo medio con rete e oneri
  })

  it('consumi in kWh dell\'energia attiva; i kvarh non entrano nei consumi', () => {
    expect([r.f1, r.f2, r.f3]).toEqual([2180, 1020, 940])
    expect(r.f1 + r.f2 + r.f3).toBe(4140)
    expect(r).not.toHaveProperty('energiaReattivaF1')
  })

  it('kvarh scambiati per kWh: se una fascia dei consumi coincide con la reattiva, la lettura è rifiutata', () => {
    const scambiata = { ...ESTRAZIONE, f1: 1090, f2: 410, f3: 300 }
    expect(validateBillExtraction(scambiata)).toBeNull()
    const unaFascia = { ...ESTRAZIONE, f1: 1090 }
    expect(validateBillExtraction(unaFascia)).toBeNull()
  })

  it('senza tabella della reattiva (bollette domestiche) la lettura resta valida', () => {
    const { energiaReattivaF1, energiaReattivaF2, energiaReattivaF3, ...senza } = ESTRAZIONE
    expect([energiaReattivaF1, energiaReattivaF2, energiaReattivaF3]).toEqual([1090, 410, 300])
    expect(validateBillExtraction(senza)).not.toBeNull()
    expect(validateBillExtraction({ ...ESTRAZIONE, energiaReattivaF3: 0, f3: 0 })).not.toBeNull()
  })

  it('potenza impegnata (30 kW), non quella disponibile; quota fissa di vendita in €/anno', () => {
    expect(r.potenzaImpegnata).toBe(30)
    expect(r.quotaFissaAnnua).toBeCloseTo(180, 6)
  })

  it('consumo annuo per fascia, ultimi 12 mesi', () => {
    expect([r.consumoAnnuo, r.consumoAnnuoF1, r.consumoAnnuoF2, r.consumoAnnuoF3]).toEqual([48600, 25400, 12100, 11100])
    expect(r.consumoAnnuoTipo).toBe('ultimi_12_mesi')
  })

  it('il prompt distingue energia attiva (kWh) e reattiva (kvarh)', () => {
    const text = buildBillPrompt({ mediaType: 'application/pdf', data: 'AAAA' }).messages[0].content[1].text
    expect(text).toContain('kvarh')
    expect(text).toContain('energiaReattivaF1')
    expect(text).toMatch(/energia attiva/i)
  })
})
