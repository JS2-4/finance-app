import type { Account } from "./accounts"
import type { SellerItem } from "./seller"
import type { TrackedPackage } from "./tracking"
import type { Subscription, Transaction } from "./types"

// Saves the whole app state in this browser's IndexedDB. IndexedDB rather
// than localStorage because localStorage caps out around 5 MB, which Seller
// Hub photos would fill quickly. Falls back to localStorage if IndexedDB is
// unavailable (some private-browsing modes).
//
// Data is per browser: another browser or device starts empty. Syncing across
// devices would mean moving this to a backend like Convex.

export type SavedState = {
  version: 1
  transactions: Transaction[]
  subscriptions: Subscription[]
  accounts: Account[]
  sellerItems: SellerItem[]
  /** TRACKING packages with no transaction. Missing in older saves. */
  packages?: TrackedPackage[]
}

const DB_NAME = "finance-app"
const STORE = "kv"
const KEY = "state"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode)
        const req = run(t.objectStore(STORE))
        t.oncomplete = () => {
          db.close()
          resolve(req.result)
        }
        t.onerror = t.onabort = () => {
          db.close()
          reject(t.error ?? req.error)
        }
      }),
  )
}

const hasIndexedDb = () => typeof indexedDB !== "undefined"

export async function loadState(): Promise<SavedState | null> {
  if (hasIndexedDb()) {
    try {
      return ((await tx("readonly", (s) => s.get(KEY))) as SavedState | undefined) ?? null
    } catch {
      // fall through to localStorage
    }
  }
  const raw = localStorage.getItem(DB_NAME)
  return raw ? (JSON.parse(raw) as SavedState) : null
}

export async function saveState(state: SavedState): Promise<void> {
  if (hasIndexedDb()) {
    try {
      await tx("readwrite", (s) => s.put(state, KEY))
      return
    } catch {
      // fall through to localStorage
    }
  }
  localStorage.setItem(DB_NAME, JSON.stringify(state)) // throws if full
}
