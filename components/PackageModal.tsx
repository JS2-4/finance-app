"use client"

import { useState } from "react"
import { nowISO } from "@/lib/finance"
import type { TrackedPackage } from "@/lib/tracking"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"
import { Segmented } from "./Segmented"
import { TrackingField, trackingFromInput } from "./TrackingParts"

type Props = {
  /** Editing an existing package; omit to add one. */
  pkg?: TrackedPackage
  direction: TrackedPackage["direction"]
  onClose: () => void
  onSave: (p: TrackedPackage) => void
  onRemove?: (id: string) => void
}

const field =
  "border border-black/10 bg-white px-2 py-2 text-sm text-black placeholder:text-black/30 dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:placeholder:text-white/30"

// ADD PACKAGE on the TRACKING tabs: follow a package with no purchase or sale
// attached. A purchase can be recorded from it later in ADD TRANSACTION.
export function PackageModal({ pkg, direction: initial, onClose, onSave, onRemove }: Props) {
  const [direction, setDirection] = useState(pkg?.direction ?? initial)
  const [name, setName] = useState(pkg?.name ?? "")
  const [input, setInput] = useState(pkg?.tracking.number ?? "")
  const tracking = trackingFromInput(input, pkg?.tracking)
  const valid = !!tracking

  function submit() {
    if (!tracking) return
    onSave({
      id: pkg?.id ?? crypto.randomUUID(),
      direction,
      name: name.trim() || undefined,
      tracking,
      addedAt: pkg?.addedAt ?? nowISO(),
    })
  }

  return (
    <Modal title={pkg ? "EDIT PACKAGE" : "ADD PACKAGE"} onClose={onClose} onSubmit={submit}>
      <Segmented
        options={["INCOMING", "OUTGOING"] as const}
        value={direction === "incoming" ? "INCOMING" : "OUTGOING"}
        onChange={(v) => setDirection(v === "INCOMING" ? "incoming" : "outgoing")}
      />
      <label className="flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60">
        <span className="flex items-baseline justify-between gap-3">
          NAME
          <span className="text-[10px] text-black/30 dark:text-white/30">OPTIONAL</span>
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={direction === "incoming" ? "e.g. Charcoal hoodie" : "e.g. Jordan 4 to buyer"}
          className={field}
        />
      </label>
      <TrackingField
        value={input}
        onChange={setInput}
        required
        hint={
          direction === "incoming"
            ? "RECORD THE PURCHASE LATER FROM ADD TRANSACTION, OR LEAVE IT AS JUST A PACKAGE"
            : "SHOWS UNDER TRACKING › OUTGOING"
        }
      />
      <div className="flex gap-3">
        <button type="submit" disabled={!valid} className={primaryBtn}>{pkg ? "SAVE CHANGES" : "SAVE"}</button>
        <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
      </div>
      {pkg && onRemove && (
        <button
          type="button"
          onClick={() => onRemove(pkg.id)}
          className="-mt-2 self-start text-[10px] tracking-widest text-red-500/80 underline-offset-4 hover:text-red-500 hover:underline"
        >
          REMOVE PACKAGE
        </button>
      )}
    </Modal>
  )
}
