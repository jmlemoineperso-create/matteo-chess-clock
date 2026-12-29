/**
 * localStorage : réglages et partie en cours. L'écriture synchrone est voulue :
 * elle aboutit même si la page est fermée juste après.
 * Si le stockage est refusé (navigation privée stricte), on garde tout en mémoire.
 */
const memory = new Map<string, string>()
let available = true

export const storage = {
  get<T>(key: string): T | null {
    try {
      const raw = available ? localStorage.getItem(key) : (memory.get(key) ?? null)
      return raw === null ? null : (JSON.parse(raw) as T)
    } catch {
      return null
    }
  },
  set(key: string, value: unknown) {
    const raw = JSON.stringify(value)
    try {
      localStorage.setItem(key, raw)
      available = true
    } catch {
      available = false
      memory.set(key, raw)
    }
  },
  remove(key: string) {
    memory.delete(key)
    try {
      localStorage.removeItem(key)
    } catch {
      /* stockage indisponible */
    }
  },
  get persistent() {
    try {
      localStorage.setItem('matteo.probe', '1')
      localStorage.removeItem('matteo.probe')
      return true
    } catch {
      return false
    }
  },
}

/** Demande au navigateur de ne pas purger les données. Sans garantie. */
export async function askPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false
  } catch {
    return false
  }
}
