"use client"

import { useState } from "react"
import { Checkbox } from "./Checkbox"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"

type Props = {
  name: string
  onClose: () => void
  onConfirm: () => void
  /** Defaults are for accounts; SELLER HUB passes its own wording. */
  title?: string
  body?: string
  confirmLabel?: string
}

// CONFIRM DELETE stays disabled until the box is ticked.
export function RemoveAccountModal({
  name,
  onClose,
  onConfirm,
  title = "REMOVE ACCOUNT",
  body = `This will remove ${name} and its balance from your accounts. This can't be undone.`,
  confirmLabel = "I UNDERSTAND THIS ACCOUNT WILL BE REMOVED",
}: Props) {
  const [checked, setChecked] = useState(false)

  return (
    <Modal title={title} onClose={onClose} onSubmit={() => checked && onConfirm()} width="w-[440px]">
      <p className="-mt-2 text-sm text-black/60 dark:text-white/60">
        {body}
      </p>

      <Checkbox checked={checked} onChange={setChecked}>
        {confirmLabel}
      </Checkbox>

      <div className="flex gap-3">
        <button type="submit" disabled={!checked} className={primaryBtn}>CONFIRM DELETE</button>
        <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
      </div>
    </Modal>
  )
}
