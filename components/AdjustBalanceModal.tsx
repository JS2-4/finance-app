"use client"

import { useState } from "react"
import type { Account } from "@/lib/accounts"
import { formatDate, formatMoney, nowISO } from "@/lib/finance"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"

type Props = {
  account: Account
  name: string
  /** What the app currently calculates. */
  currentCents: number
  onClose: () => void
  onSave: (adjustment: { at: string; deltaCents: number }) => void
}

// Type the balance your bank shows; the difference is saved as a correction
// on this account. Everything already logged keeps counting, and anything
// after this keeps moving the balance as normal.
export function AdjustBalanceModal({ account, name, currentCents, onClose, onSave }: Props) {
  const credit = account.type === "CREDIT"
  const [value, setValue] = useState((currentCents / 100).toFixed(2))
  const cents = Math.round(parseFloat(value.replace(/[$,\s]/g, "")) * 100)
  const valid = Number.isFinite(cents) && cents >= 0
  const delta = valid ? cents - currentCents : 0
  const last = account.adjustments?.at(-1)

  return (
    <Modal
      title="ADJUST BALANCE"
      onClose={onClose}
      onSubmit={() => valid && delta !== 0 && onSave({ at: nowISO(), deltaCents: delta })}
      width="w-[440px]"
    >
      <p className="-mt-2 text-sm text-black/60 dark:text-white/60">
        Enter what {name} shows right now{credit ? " as your balance owed" : ""}. The difference is recorded as a correction, not as
        spending or income.
      </p>

      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="text-[10px] tracking-widest text-black/40 dark:text-white/40">IN THIS APP</p>
          <p className="mt-1 text-sm tabular-nums">{formatMoney(currentCents)}</p>
        </div>
        <label className="flex w-44 flex-col gap-2 text-[10px] tracking-widest text-black/60 dark:text-white/60">
          {credit ? "ACTUAL BALANCE OWED" : "ACTUAL BALANCE"}
          <span className="flex items-center border-b border-black/20 dark:border-white/20">
            <span className="text-sm text-black/40 dark:text-white/40">$</span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onFocus={(e) => e.target.select()}
              autoFocus
              inputMode="decimal"
              className="w-full bg-transparent py-2 pl-1 text-right text-sm tabular-nums text-black outline-none dark:text-white"
            />
          </span>
        </label>
      </div>

      <p className="-mt-2 text-[10px] tracking-widest text-black/40 dark:text-white/40">
        {!valid
          ? "ENTER AN AMOUNT"
          : delta === 0
            ? "ALREADY MATCHES"
            : `CORRECTION OF ${delta > 0 ? "+" : "−"}${formatMoney(Math.abs(delta))}`}
        {last && ` · LAST ADJUSTED ${formatDate(last.at.slice(0, 10))}`}
      </p>

      <div className="flex gap-3">
        <button type="submit" disabled={!valid || delta === 0} className={primaryBtn}>
          SAVE
        </button>
        <button type="button" onClick={onClose} className={secondaryBtn}>
          CANCEL
        </button>
      </div>
    </Modal>
  )
}
