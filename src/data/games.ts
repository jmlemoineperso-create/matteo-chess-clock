/** Historique des parties dans IndexedDB, avec repli en mémoire. */
import type { MoveRecord, Side, TimeControl } from '../engine'

export type Result = '1-0' | '0-1' | '1/2-1/2' | '*'

export interface GameRecord {
  id: string
  date: string
  white: string
  black: string
  control: TimeControl
  durationMs: number
  remaining: Record<Side, number>
  start: Record<Side, number>
  moves: Record<Side, number>
  flag: Side | null
  result: Result
  log: MoveRecord[]
  /** Renseigné pour les exercices du mode entraînement. */
  challenge?: { id: string; success: boolean; score: number }
}

const DB = 'matteo-chess-clock'
const STORE = 'games'
const fallback = new Map<string, GameRecord>()
let opening: Promise<IDBDatabase | null> | null = null

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open()
  if (!db) return null
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = op(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

export const games = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
  async all(): Promise<GameRecord[]> {
    const rows = (await run<GameRecord[]>('readonly', (s) => s.getAll())) ?? [...fallback.values()]
    return rows.sort((a, b) => b.date.localeCompare(a.date))
  },
  async put(g: GameRecord) {
    if ((await run('readwrite', (s) => s.put(g))) === null) fallback.set(g.id, g)
    changed()
  },
  async remove(id: string) {
    fallback.delete(id)
    await run('readwrite', (s) => s.delete(id))
    changed()
  },
  async clear() {
    fallback.clear()
    await run('readwrite', (s) => s.clear())
    changed()
  },
}
