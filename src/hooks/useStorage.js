import { useState, useEffect } from 'react'

/**
 * useState persistito in localStorage. Se lo storage non è disponibile
 * (navigazione privata, quota piena) l'app continua a funzionare in memoria.
 */
export function useStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored ? JSON.parse(stored) : initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch (err) {
      console.warn(`[useStorage] impossibile salvare "${key}"`, err)
    }
  }, [key, value])

  return [value, setValue]
}
