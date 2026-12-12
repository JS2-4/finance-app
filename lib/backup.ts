import { todayISO } from "./finance"
import type { SavedState } from "./persist"
import { safePhoto, safeUrl } from "./seller"
import { safePackages, safeTracking } from "./tracking"

// Backup file = everything the app saves, as one JSON file (photos included,
// as data URLs). Import replaces all current data with the file's contents.

export type BackupFile = SavedState & { app: "finance-app"; exportedAt: string }

const LAST_EXPORT_KEY = "lastBackupAt"

export function downloadBackup(state: SavedState) {
  const exportedAt = new Date().toISOString()
  const file: BackupFile = { app: "finance-app", exportedAt, ...state }
  const blob = new Blob([JSON.stringify(file)], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `finance-backup-${todayISO()}.json` // local date, not UTC
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  try {
    localStorage.setItem(LAST_EXPORT_KEY, exportedAt)
  } catch {}
}

export function lastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY)
  } catch {
    return null
  }
}

/** Read and sanity-check a backup file. Throws a short, user-facing message. */
export async function readBackup(file: File): Promise<BackupFile> {
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error("THAT FILE ISN'T A BACKUP")
  }
  const d = data as Partial<BackupFile>
  if (!d || d.app !== "finance-app") throw new Error("THAT FILE ISN'T A BACKUP FROM THIS APP")
  if (d.version !== 1) throw new Error("THIS BACKUP IS FROM A NEWER VERSION OF THE APP")
  for (const key of ["transactions", "subscriptions", "accounts", "sellerItems"] as const) {
    if (!Array.isArray(d[key])) throw new Error("THIS BACKUP LOOKS DAMAGED")
  }
  // Clean anything that could be used to run code or load outside content:
  // listing links must be http(s), photos must be embedded images.
  const backup = d as BackupFile
  backup.sellerItems = backup.sellerItems.map((i) => ({
    ...i,
    photo: safePhoto(i.photo),
    listings: i.listings?.map((l) => ({ ...l, url: safeUrl(l.url) })),
    tracking: safeTracking(i.tracking),
  }))
  backup.transactions = backup.transactions.map((t) => ({ ...t, tracking: safeTracking(t.tracking) }))
  backup.subscriptions = backup.subscriptions.map((s) => ({ ...s, tracking: safeTracking(s.tracking) }))
  backup.packages = safePackages(backup.packages)
  return backup
}

/** "today", "yesterday", "5 days ago" */
export function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  return days <= 0 ? "TODAY" : days === 1 ? "YESTERDAY" : `${days} DAYS AGO`
}

/** Backup timestamp as MM/DD/YYYY in the viewer's timezone. */
export const backupDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })
