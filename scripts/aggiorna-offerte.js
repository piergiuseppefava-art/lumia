#!/usr/bin/env node
/**
 * npm run aggiorna-offerte: aggiorna il catalogo delle offerte dal proprio computer.
 *
 * Il Portale Offerte non consente il download dai server di GitHub (HTTP 403), quindi
 * l'importazione non può girare in un workflow (DECISIONI, riga 71). Il comando:
 *   1. importa le offerte del giorno (npm run importa-offerte);
 *   2. esegue lint, test, build e test nel browser;
 *   3. crea il ramo dati/offerte-AAAA-MM-GG con catalogo, sintesi e report, e lo manda su GitHub;
 *   4. indica l'indirizzo per aprire la pull request (la CI parte sulla pull request).
 * Si ferma al primo errore, con la sua causa. Gli argomenti passano a importa-offerte
 * (es. npm run aggiorna-offerte -- --data 2026-12-14).
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { eseguiPassi, ramoDati, urlNuovaPullRequest } from './lib/aggiorna.js'

const FILE_DATI = ['public/data/offerte.json', 'src/data/offerte-sintesi.json', 'docs/import-offerte.md']

const git = (...argomenti) => {
  const r = spawnSync('git', argomenti, { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`git ${argomenti.join(' ')}: ${r.stderr.trim()}`)
  return r.stdout.trim()
}

function esegui({ nome, comando, argomenti }) {
  console.log(`\n▶ ${nome}`)
  return spawnSync(comando, argomenti, { stdio: 'inherit' }).status ?? 1
}

function ferma(messaggio) {
  console.error(`\n✖ ${messaggio}`)
  process.exit(1)
}

try {
  if (git('status', '--porcelain')) ferma('Ci sono modifiche non salvate: il comando parte solo da un ramo pulito (di solito main aggiornato).')
  const base = git('rev-parse', '--abbrev-ref', 'HEAD')

  const esito = eseguiPassi([
    { nome: 'Importazione delle offerte del giorno', comando: 'npm', argomenti: ['run', 'importa-offerte', '--', ...process.argv.slice(2)] },
    { nome: 'Lint', comando: 'npm', argomenti: ['run', 'lint'] },
    { nome: 'Test', comando: 'npm', argomenti: ['run', 'test'] },
    { nome: 'Build', comando: 'npm', argomenti: ['run', 'build'] },
    { nome: 'Test nel browser', comando: 'npm', argomenti: ['run', 'e2e'] },
  ], esegui)
  if (!esito.ok) {
    ferma(`Fermato a "${esito.fallito}" (codice ${esito.codice}): la causa è nel messaggio sopra. Nessun ramo creato.`
      + (esito.fallito.startsWith('Importazione') ? '' : `\n  I file del catalogo sono stati modificati: per annullare, git checkout -- ${FILE_DATI.join(' ')}`))
  }

  const { dataImportazione } = JSON.parse(readFileSync('src/data/offerte-sintesi.json', 'utf8'))
  const ramo = ramoDati(dataImportazione)
  const dataIt = dataImportazione.split('-').reverse().join('/')
  git('checkout', '-b', ramo)
  git('add', ...FILE_DATI)
  git('commit', '-m', `Offerte del ${dataIt} dal Portale Offerte`, '-m', 'Importate con npm run aggiorna-offerte: lint, test, build e test nel browser superati. Report in docs/import-offerte.md.')
  git('push', '-u', 'origin', ramo)
  console.log(`\n✔ Ramo ${ramo} mandato su GitHub. Apri la pull request verso ${base}:\n  ${urlNuovaPullRequest(git('remote', 'get-url', 'origin'), base, ramo)}`)
} catch (err) {
  ferma(err.message)
}
