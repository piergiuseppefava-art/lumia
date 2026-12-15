/**
 * Parser XML minimo per i file open data del Portale Offerte, senza dipendenze.
 *
 * Copre ciò che quei file usano: elementi annidati, elementi vuoti (<a/>), testo,
 * commenti, dichiarazione <?xml?>, CDATA ed entità. Gli attributi vengono ignorati
 * (nei file c'è solo xmlns sulla radice). Non è un parser XML generale.
 */

const ENTITA = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decodifica(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-z]+);/g, (tutto, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
    return ENTITA[e] ?? tutto
  })
}

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z_][\w.:-]*)[^>]*?(\/?)>|([^<]+)/g

/** Restituisce l'elemento radice: { nome, testo, figli: [...] }. */
export function parseXml(sorgente) {
  const documento = { nome: '#documento', testo: '', figli: [] }
  const pila = [documento]
  for (const [, cdata, chiusura, nome, autoChiuso, libero] of sorgente.matchAll(TOKEN)) {
    const corrente = pila.at(-1)
    if (cdata !== undefined) corrente.testo += cdata
    else if (libero !== undefined) corrente.testo += decodifica(libero)
    else if (nome !== undefined) {
      if (chiusura) {
        if (corrente.nome !== nome) throw new Error(`XML non valido: </${nome}> chiude <${corrente.nome}>`)
        corrente.testo = corrente.testo.trim()
        pila.pop()
      } else {
        const elemento = { nome, testo: '', figli: [] }
        corrente.figli.push(elemento)
        if (!autoChiuso) pila.push(elemento)
      }
    }
  }
  if (pila.length !== 1) throw new Error(`XML non valido: <${pila.at(-1).nome}> non chiuso`)
  const radice = documento.figli[0]
  if (!radice) throw new Error('XML vuoto')
  return radice
}

/** Figli diretti con un dato nome. */
export function figli(elemento, nome) {
  return elemento ? elemento.figli.filter((f) => f.nome === nome) : []
}

/** Primo discendente lungo un percorso "A/B/C", oppure null. */
export function trova(elemento, percorso) {
  let corrente = elemento
  for (const parte of percorso.split('/')) {
    corrente = corrente?.figli.find((f) => f.nome === parte) ?? null
    if (!corrente) return null
  }
  return corrente
}

/** Testo del primo discendente lungo il percorso, oppure null se manca o è vuoto. */
export function testo(elemento, percorso) {
  const t = trova(elemento, percorso)?.testo
  return t ? t : null
}
