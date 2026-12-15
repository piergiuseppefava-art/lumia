import { describe, it, expect } from 'vitest'
import { BOLLETTA_ESEMPIO } from '../../src/data/bolletta-esempio.js'
import { validateBillExtraction } from '../../api/_lib/validate.js'
import { ESTRAZIONE_B } from '../fixtures/estrazioni-bollette.js'

describe('bolletta di esempio della modalità demo', () => {
  it('è esattamente ciò che il server restituirebbe per la bolletta sintetica B (dati inventati)', () => {
    // Se cambiano la validazione o la fixture, i dati statici della demo vanno rigenerati
    expect(BOLLETTA_ESEMPIO).toEqual(validateBillExtraction(ESTRAZIONE_B))
  })

  it('ha un fornitore di fantasia', () => {
    expect(BOLLETTA_ESEMPIO.fornitore).toMatch(/Fittizio/)
  })
})
