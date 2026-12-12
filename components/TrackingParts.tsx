"use client"

import { useState } from "react"
import { useFinance } from "@/lib/store"
import { ChevronDownIcon } from "./icons"
import { cleanTrackingNumber, detectCarrier, STATUS_LABEL, type Tracking } from "@/lib/tracking"

const field =
  "border border-black/10 bg-white px-2 py-2 text-sm text-black placeholder:text-black/30 dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:placeholder:text-white/30 dark:[color-scheme:dark]"

/** Optional tracking number (or a pasted carrier link). Shows the carrier it
 *  recognised, or a warning if it can't be a tracking number. */
export function TrackingField({
  value, onChange, hint, required,
}: { value: string; onChange: (v: string) => void; hint: string; required?: boolean }) {
  const number = value.trim() ? cleanTrackingNumber(value) : null
  const bad = !!value.trim() && !number
  return (
    <label className="flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60">
      <span className="flex items-baseline justify-between gap-3">
        TRACKING NUMBER
        {!required && <span className="text-[10px] text-black/30 dark:text-white/30">OPTIONAL</span>}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Number or tracking link"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        className={`${field} ${bad ? "border-red-500 dark:border-red-500" : ""}`}
      />
      <span className={`text-[10px] ${bad ? "text-red-500" : "text-black/40 dark:text-white/40"}`}>
        {bad ? "THAT DOESN'T LOOK LIKE A TRACKING NUMBER" : number ? `${detectCarrier(number).name.toUpperCase()} · ${number}` : hint}
      </span>
    </label>
  )
}

/** The value a TrackingField's text saves as: keeps the old status if the
 *  number didn't change, starts fresh if it did, undefined if cleared.
 *  Returns null when the text is invalid. */
export function trackingFromInput(input: string, existing?: Tracking): Tracking | undefined | null {
  if (!input.trim()) return undefined
  const number = cleanTrackingNumber(input)
  if (!number) return null
  return existing?.number === number ? existing : { number }
}

const DOT: Record<string, string> = {
  delivered: "bg-[#2E9E5B]",
  issue: "bg-red-500",
}

/** STATUS: IN TRANSIT ● — orange dot blinks while it's on the way, green once
 *  delivered, red for a problem. */
export function TrackingStatus({ tracking, className = "" }: { tracking: Tracking; className?: string }) {
  const { trackingIssue } = useFinance()
  const s = tracking.status
  // Live status isn't set up on the server: the TRACK link is all there is.
  if (trackingIssue === "not_configured" && !s) return null
  return (
    <span className={`inline-flex items-center gap-2 text-[10px] tracking-widest ${className}`}>
      <span className="text-black/40 dark:text-white/40">STATUS:</span>
      {s ? (
        <>
          <span className="text-black dark:text-white">{STATUS_LABEL[s].toUpperCase()}</span>
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${DOT[s] ?? "animate-blink bg-[#F28C28]"}`}
          />
        </>
      ) : (
        <span className="text-black/40 dark:text-white/40">
          {trackingIssue === "locked" ? "LOCKED" : tracking.checkedAt ? "NOT AVAILABLE YET" : "CHECKING…"}
        </span>
      )}
    </span>
  )
}

/** LATEST UPDATE ⌄ — the carrier's latest scan text, tucked away until tapped. */
export function TrackingDetails({ tracking }: { tracking: Tracking }) {
  const [open, setOpen] = useState(false)
  if (!tracking.detail) return null
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        className="flex items-center gap-1.5 text-[10px] tracking-widest text-black/40 transition-colors hover:text-black dark:text-white/40 dark:hover:text-white"
      >
        LATEST UPDATE
        <ChevronDownIcon className={`h-3 w-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <p className="animate-fade-in mt-2 border-l border-black/10 pl-3 text-[10px] leading-relaxed tracking-widest text-black/50 dark:border-white/10 dark:text-white/50">
          {tracking.detail.toUpperCase()}
          {tracking.location ? ` · ${tracking.location.toUpperCase()}` : ""}
        </p>
      )}
    </div>
  )
}

/** UPS · 1Z… with a TRACK link to the carrier's page. */
export function TrackingLink({ tracking, className = "" }: { tracking: Tracking; className?: string }) {
  const carrier = detectCarrier(tracking.number)
  return (
    <span className={`flex min-w-0 items-center gap-2 text-[10px] tracking-widest text-black/40 dark:text-white/40 ${className}`}>
      <span className="truncate">
        {carrier.name.toUpperCase()} · {tracking.number}
      </span>
      <a
        href={carrier.url(tracking.number)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 rounded-md border border-black/10 px-2 py-0.5 text-black/60 transition-colors hover:border-black/30 hover:text-black dark:border-white/10 dark:text-white/60 dark:hover:border-white/30 dark:hover:text-white"
      >
        TRACK ↗
      </a>
    </span>
  )
}
