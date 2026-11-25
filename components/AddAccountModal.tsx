"use client"

import { useEffect, useState } from "react"
import type { Account, AccountType } from "@/lib/accounts"
import { nowISO } from "@/lib/finance"
import { institutionById } from "@/lib/institutions"
import { Checkbox } from "./Checkbox"
import { CompanyPicker, offersType } from "./CompanyPicker"
import { InstitutionLogo } from "./InstitutionLogo"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"

type Props = {
  onClose: () => void
  onAdd: (account: Account) => void
}

const label = "flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60"

// Layout follows the sketch: TYPE + COMPANY on the left, a preview tile of the
// chosen company top-right, CURRENT BALANCE on an underline at the bottom.
export function AddAccountModal({ onClose, onAdd }: Props) {
  const [type, setType] = useState<AccountType>("DEBIT")
  const [institutionId, setInstitutionId] = useState<string | null>(null)
  const [customName, setCustomName] = useState("")
  const [balance, setBalance] = useState("")
  const [includeInTotal, setIncludeInTotal] = useState(true)

  // Switching TYPE can rule out the selected company (e.g. Apple Card under DEBIT).
  useEffect(() => {
    if (institutionId && !offersType(institutionId, type)) setInstitutionId(null)
  }, [type, institutionId])

  const institution = institutionId ? institutionById(institutionId) : undefined
  const isOther = institutionId === "other"
  const displayName = isOther ? customName || "Other" : institution?.name ?? ""

  const balanceCents = Math.round(parseFloat(balance.replace(/[$,\s]/g, "")) * 100)
  const valid = !!institution && Number.isFinite(balanceCents) && balanceCents >= 0 && (!isOther || !!customName.trim())

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid || !institutionId) return
    onAdd({
      id: crypto.randomUUID(),
      institutionId,
      customName: isOther ? customName.trim() : undefined,
      type,
      balanceCents,
      addedAt: nowISO(),
      includeInTotal,
    })
  }

  return (
    <Modal title="ADD ACCOUNT" onClose={onClose} onSubmit={submit}>
      <div className="flex items-start justify-between gap-6">
        <div className={label}>
          TYPE
          <div className="flex">
            {(["CREDIT", "DEBIT"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                aria-pressed={type === t}
                className={`border px-4 py-2 text-xs tracking-widest transition-colors duration-150 first:rounded-l-lg first:border-r-0 last:rounded-r-lg ${
                  type === t
                    ? "border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
                    : "border-black/10 text-black/60 hover:text-black dark:border-white/10 dark:text-white/60 dark:hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Preview institutionId={institutionId} name={displayName} />
      </div>

      <CompanyPicker type={type} value={institutionId} onChange={setInstitutionId} />

      {isOther && (
        <label className={label}>
          NAME
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            autoFocus
            className="border border-black/10 bg-white px-2 py-2 text-sm text-black dark:border-white/10 dark:bg-neutral-900 dark:text-white"
          />
        </label>
      )}

      <label className="flex items-end justify-between gap-6 text-xs tracking-widest text-black/60 dark:text-white/60">
        {type === "CREDIT" ? "CURRENT BALANCE OWED" : "CURRENT BALANCE"}
        <span className="flex w-48 items-center border-b border-black/20 dark:border-white/20">
          <span className="text-sm text-black/40 dark:text-white/40">$</span>
          <input
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            inputMode="decimal"
            placeholder="0.00"
            className="w-full bg-transparent py-1 pl-1 text-right text-sm tabular-nums text-black outline-none placeholder:text-black/30 dark:text-white dark:placeholder:text-white/30"
          />
        </span>
      </label>

      <Checkbox checked={includeInTotal} onChange={setIncludeInTotal}>
        INCLUDE IN TOTAL BALANCE ON OVERVIEW
      </Checkbox>

      <div className="flex gap-3">
        <button type="submit" disabled={!valid} className={primaryBtn}>ADD</button>
        <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
      </div>
    </Modal>
  )
}

export function Preview({ institutionId, name }: { institutionId: string | null; name: string }) {
  const institution = institutionId ? institutionById(institutionId) : undefined
  return institution ? (
    <InstitutionLogo institution={institution} name={name} size="lg" />
  ) : (
    <div className="h-24 w-24 shrink-0 rounded-xl border border-dashed border-black/15 dark:border-white/15" />
  )
}
