import { sha256 } from './offerte-portale.js'

/**
 * Scarica un file degli open data e ne registra URL, data e SHA-256.
 * Ogni errore dice il file, lo stato e la causa probabile: chi esegue il comando deve
 * capire subito perché si è fermato (DECISIONI, riga 71).
 */
export async function scaricaFile(url, tipo, fetchFn = fetch) {
  let risposta
  try {
    risposta = await fetchFn(url)
  } catch (err) {
    throw new Error(`${tipo}: download non riuscito (${err.message}) per ${url}`, { cause: err })
  }
  if (risposta.status === 403) {
    throw new Error(`${tipo}: HTTP 403 per ${url}. Il Portale Offerte rifiuta il download da questo indirizzo `
      + '(succede sempre dai server di GitHub): da un computer personale riprova più tardi o da un\'altra rete.')
  }
  if (risposta.status === 404) {
    throw new Error(`${tipo}: HTTP 404 per ${url}: il file del giorno potrebbe non essere ancora pubblicato; riprova più tardi o indica la data con --data AAAA-MM-GG.`)
  }
  if (!risposta.ok) throw new Error(`${tipo}: HTTP ${risposta.status} per ${url}`)
  const contenuto = Buffer.from(await risposta.arrayBuffer())
  return { contenuto, info: { tipo, url, scaricatoIl: new Date().toISOString(), sha256: sha256(contenuto) } }
}
