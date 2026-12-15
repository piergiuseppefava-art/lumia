import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'

/**
 * Controllo dei tipi su src/domain/ e api/_lib/ (regole di business e sicurezza dell'API):
 * ogni file è annotato con // @ts-check e JSDoc, e `npm run typecheck` (tsc) gira in
 * `npm run check` e in CI. Il controllo vero è tsc; qui si verifica che non si possa saltare.
 */
const CARTELLE = ['src/domain', 'api/_lib']
const radice = new URL('../', import.meta.url)
const leggi = (percorso) => readFileSync(new URL(percorso, radice), 'utf8')

describe('controllo dei tipi', () => {
  it('ogni file di src/domain/ e api/_lib/ (test esclusi) comincia con // @ts-check', () => {
    const file = CARTELLE.flatMap((c) => readdirSync(new URL(c, radice)).filter((f) => f.endsWith('.js') && !f.includes('.test.')).map((f) => `${c}/${f}`))
    expect(file.length).toBeGreaterThanOrEqual(11)
    const senza = file.filter((f) => !leggi(f).startsWith('// @ts-check\n'))
    expect(senza).toEqual([])
  })

  it('tsc controlla proprio quelle cartelle, con allowJs e checkJs, e senza tipi impliciti', () => {
    const pkg = JSON.parse(leggi('package.json'))
    expect(pkg.scripts.typecheck).toBe('tsc -p tsconfig.controllo.json --noEmit --allowJs --checkJs')
    const config = JSON.parse(leggi('tsconfig.controllo.json'))
    expect(config.include).toEqual(['src/domain/**/*.js', 'api/_lib/**/*.js'])
    expect(config.compilerOptions.noImplicitAny).toBe(true)
  })

  it('il controllo gira in npm run check e in CI', () => {
    const pkg = JSON.parse(leggi('package.json'))
    expect(pkg.scripts.check).toContain('npm run typecheck')
    expect(leggi('.github/workflows/ci.yml')).toMatch(/run: npm run typecheck/)
  })
})
