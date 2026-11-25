"use client"

import { useState } from "react"
import type { Account } from "@/lib/accounts"
import { institutionById } from "@/lib/institutions"
import { CompanyPicker } from "./CompanyPicker"
import { Preview } from "./AddAccountModal"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"

type Props = {
  account: Account
  onClose: () => void
  onSave: (changes: Pick<Account, "institutionId" | "customName">) => void
}

// Same company list as ADD ACCOUNT, limited to the account's existing TYPE.
export function ChangeCompanyModal({ account, onClose, onSave }: Props) {
  const [institutionId, setInstitutionId] = useState<string | null>(account.institutionId)
  const [customName, setCustomName] = useState(account.customName ?? "")

  const isOther = institutionId === "other"
  const name = isOther ? customName || "Other" : (institutionId && institutionById(institutionId)?.name) || ""
  const changed = institutionId !== account.institutionId || (isOther && customName.trim() !== (account.customName ?? ""))
  const valid = !!institutionId && changed && (!isOther || !!customName.trim())

  return (
    <Modal
      title="CHANGE COMPANY"
      onClose={onClose}
      onSubmit={() => valid && institutionId && onSave({ institutionId, customName: isOther ? customName.trim() : undefined })}
    >
      <div className="flex items-start justify-between gap-6">
        <p className="text-xs tracking-widest text-black/40 dark:text-white/40">{account.type} ACCOUNT</p>
        <Preview institutionId={institutionId} name={name} />
      </div>

      <CompanyPicker type={account.type} value={institutionId} onChange={setInstitutionId} />

      {isOther && (
        <label className="flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60">
          NAME
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            autoFocus
            className="border border-black/10 bg-white px-2 py-2 text-sm text-black dark:border-white/10 dark:bg-neutral-900 dark:text-white"
          />
        </label>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={!valid} className={primaryBtn}>SAVE</button>
        <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
      </div>
    </Modal>
  )
}
