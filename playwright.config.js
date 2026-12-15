import { defineConfig, devices } from '@playwright/test'

/**
 * Test in un browser vero (Chromium), su ciò che jsdom non vede: impaginazione misurata,
 * avanti/indietro con il focus, stati HTTP del server. I flussi dell'utente restano in
 * src/flussi/ (Vitest + jsdom). Vedi docs/DECISIONI.md, riga 68.
 *
 * - Server: la build di produzione servita da `vite preview` in modalità e2e, che applica
 *   le stesse regole di vercel.json (rotte, 404, header) e non riceve chiavi: nessun
 *   test può chiamare Claude.
 * - Nessun retry: un test fragile deve fallire subito, non passare al secondo tentativo.
 */
const PORTA = 4173 // tra le origini di sviluppo ammesse da /api/ai

export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    // movimento ridotto: le animazioni CSS si fermano subito (index.css) e la pagina si può
    // misurare. Va in contextOptions: come opzione diretta di `use` sarebbe ignorata
    contextOptions: { reducedMotion: 'reduce' },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npx vite preview --mode e2e --port ${PORTA} --strictPort`,
    url: `http://localhost:${PORTA}/`,
    // mai un server già avviato: potrebbe non essere in modalità e2e (e avere le chiavi)
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
