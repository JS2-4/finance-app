"use client"

import { useEffect, useRef, useState } from "react"
import { useFinance } from "@/lib/store"
import { ago, backupDate, downloadBackup, lastBackupAt, readBackup, type BackupFile } from "@/lib/backup"
import { Checkbox } from "./Checkbox"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"

const btn =
  "flex-1 rounded-lg border border-black/10 py-2 text-[10px] tracking-widest text-black/70 transition-colors hover:border-black/30 hover:text-black dark:border-white/10 dark:text-white/70 dark:hover:border-white/30 dark:hover:text-white"

// BACKUP section of the ☰ drawer: EXPORT downloads everything as one file;
// IMPORT replaces everything with a file (after a summary + confirm tick).
export function BackupControls() {
  const { snapshot, restore } = useFinance()
  const fileRef = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [confirmed, setConfirmed] = useState(false)

  useEffect(() => setLast(lastBackupAt()), [])

  async function pick(file?: File) {
    setError(null)
    if (!file) return
    try {
      setPending(await readBackup(file))
      setConfirmed(false)
    } catch (e) {
      setError((e as Error).message)
    }
    if (fileRef.current) fileRef.current.value = "" // allow picking the same file again
  }

  const current = snapshot()
  const count = (s: { transactions: unknown[]; subscriptions: unknown[]; accounts: unknown[]; sellerItems: unknown[] }) =>
    `${s.accounts.length} ACCOUNTS · ${s.transactions.length} TRANSACTIONS · ${s.subscriptions.length} SUBSCRIPTIONS & LOANS · ${s.sellerItems.length} SELLER HUB ITEMS`

  return (
    <div>
      <p className="text-xs tracking-widest text-black/60 dark:text-white/60">BACKUP</p>
      <p className={`mt-1 text-[10px] tracking-widest ${last ? "text-black/40 dark:text-white/40" : "text-red-500"}`}>
        {last ? `LAST BACKED UP ${ago(last)}` : "NEVER BACKED UP"}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => {
            downloadBackup(current)
            setLast(lastBackupAt())
          }}
          className={btn}
        >
          EXPORT
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className={btn}>
          IMPORT
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {error && <p className="mt-2 text-[10px] tracking-widest text-red-500">{error}</p>}

      {pending && (
        <Modal
          title="RESTORE BACKUP"
          onClose={() => setPending(null)}
          onSubmit={() => {
            if (!confirmed) return
            restore(pending)
            setPending(null)
          }}
          width="w-[460px]"
        >
          <div className="flex flex-col gap-3 text-[10px] leading-relaxed tracking-widest">
            <div>
              <p className="text-black/40 dark:text-white/40">BACKUP FROM {backupDate(pending.exportedAt)}</p>
              <p className="mt-0.5">{count(pending)}</p>
            </div>
            <div>
              <p className="text-black/40 dark:text-white/40">REPLACES WHAT&apos;S HERE NOW</p>
              <p className="mt-0.5">{count(current)}</p>
            </div>
          </div>
          <p className="text-[10px] tracking-widest text-black/40 dark:text-white/40">
            TIP: EXPORT FIRST IF YOU MIGHT WANT TODAY&apos;S DATA BACK.
          </p>
          <Checkbox checked={confirmed} onChange={setConfirmed}>
            REPLACE ALL CURRENT DATA WITH THIS BACKUP
          </Checkbox>
          <div className="flex gap-3">
            <button type="submit" disabled={!confirmed} className={primaryBtn}>RESTORE</button>
            <button type="button" onClick={() => setPending(null)} className={secondaryBtn}>CANCEL</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
