/* Solo per i test. */
/**
 * Ambiente di test senza browser: localStorage è una Map e ogni scheda ha la sua "finestra"
 * (un EventTarget). Come nel browser, quando una scheda scrive, l'evento `storage` arriva
 * alle ALTRE schede, non a quella che ha scritto.
 */
export function browserFinto() {
  const dati = new Map()
  const schede = []
  const eventoStorage = (key, newValue) => Object.assign(new Event('storage'), { key, newValue })
  const nuovaScheda = () => {
    const finestra = new EventTarget()
    const storage = {
      getItem: (k) => (dati.has(k) ? dati.get(k) : null),
      setItem: (k, v) => {
        dati.set(k, String(v))
        schede.filter((s) => s !== finestra).forEach((s) => s.dispatchEvent(eventoStorage(k, String(v))))
      },
      removeItem: (k) => {
        dati.delete(k)
        schede.filter((s) => s !== finestra).forEach((s) => s.dispatchEvent(eventoStorage(k, null)))
      },
      clear: () => {
        dati.clear()
        schede.filter((s) => s !== finestra).forEach((s) => s.dispatchEvent(eventoStorage(null, null)))
      },
    }
    schede.push(finestra)
    return { storage, finestra }
  }
  return { dati, nuovaScheda }
}

