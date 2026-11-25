"use client"

import { useState } from "react"
import { useFinance } from "@/lib/store"
import { formatDate, formatMoney, scheduleDates } from "@/lib/finance"
import type { Subscription } from "@/lib/types"
import { CheckIcon } from "./icons"

type Props = {
  /** The loan plus any earlier parts split off by EDIT, oldest first. */
  parts: Subscription[]
  today: string
  color: string
}

type Payment = {
  part: Subscription
  scheduled: string
  date: string
  amountCents: number
  /** Date differs from the schedule. */
  moved: boolean
  /** Amount differs from the loan's usual payment. */
  repriced: boolean
}

/** "2026-10-02" -> "October 2" this year, "January 2, 2027" otherwise. */
function longDate(iso: string, today: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
  })
}

// Payment history + what's left: totals, a progress bar, then a timeline of
// every payment. Paid = filled check, next = ring, later = small grey dot.
// Click a payment's date or amount to change just that payment (paid early,
// pushed back, paid extra, a smaller final payment…).
export function LoanSchedule({ parts, today, color }: Props) {
  const { updateSubscription } = useFinance()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [draftAmount, setDraftAmount] = useState("")

  const payments: Payment[] = parts
    .flatMap((part) =>
      scheduleDates(part, part.endDate ?? today).map((scheduled) => {
        const date = part.dateOverrides?.[scheduled] ?? scheduled
        const amountCents = part.amountOverrides?.[scheduled] ?? part.amountCents
        return { part, scheduled, date, amountCents, moved: date !== scheduled, repriced: amountCents !== part.amountCents }
      }),
    )
    .sort((a, b) => a.date.localeCompare(b.date))

  const paid = payments.filter((p) => p.date <= today)
  const paidCents = paid.reduce((s, p) => s + p.amountCents, 0)
  const leftCents = payments.reduce((s, p) => s + p.amountCents, 0) - paidCents
  const nextIndex = paid.length < payments.length ? paid.length : -1
  const pct = payments.length ? (paid.length / payments.length) * 100 : 0

  const keyOf = (p: Payment) => `${p.part.id}:${p.scheduled}`

  const draftCents = Math.round(parseFloat(draftAmount.replace(/[$,\s]/g, "")) * 100)
  const draftValid = !!draft && Number.isFinite(draftCents) && draftCents >= 0

  function open(p: Payment) {
    setEditing(keyOf(p))
    setDraft(p.date)
    setDraftAmount((p.amountCents / 100).toFixed(2))
  }

  /** Save a date and amount for one payment; values equal to the schedule clear the change. */
  function save(p: Payment, date: string | null, cents: number | null) {
    const moved = { ...(p.part.dateOverrides ?? {}) }
    const priced = { ...(p.part.amountOverrides ?? {}) }
    if (!date || date === p.scheduled) delete moved[p.scheduled]
    else moved[p.scheduled] = date
    if (cents === null || cents === p.part.amountCents) delete priced[p.scheduled]
    else priced[p.scheduled] = cents
    updateSubscription(p.part.id, { dateOverrides: moved, amountOverrides: priced })
    setEditing(null)
  }


  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-lg tabular-nums">{formatMoney(paidCents)}</p>
          <p className="text-[10px] tracking-widest text-black/40 dark:text-white/40">PAID</p>
        </div>
        <div className="text-right">
          <p className="text-lg tabular-nums">{formatMoney(leftCents)}</p>
          <p className="text-[10px] tracking-widest text-black/40 dark:text-white/40">LEFT TO PAY</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>

      <ol className="mt-5 max-h-80 overflow-y-auto pr-1">
        {payments.map((p, i) => {
          const isPaid = i < paid.length
          const isNext = i === nextIndex
          const last = i === payments.length - 1
          // The line below a dot is coloured once the payment after it is paid too.
          const lineDone = i + 1 < paid.length
          const key = keyOf(p)
          const isEditing = editing === key
          return (
            <li key={key} className="relative flex gap-4 pb-4 last:pb-0">
              {!last && (
                <span
                  aria-hidden
                  className={`absolute left-[11px] top-7 bottom-1 w-0.5 rounded-full ${lineDone ? "" : "bg-black/10 dark:bg-white/10"}`}
                  style={lineDone ? { background: color } : undefined}
                />
              )}
              <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                {isPaid ? (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full text-white" style={{ background: color }}>
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                ) : isNext ? (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-black dark:border-white">
                    <span className="h-2.5 w-2.5 rounded-full bg-black dark:bg-white" />
                  </span>
                ) : (
                  <span className="h-3 w-3 rounded-full bg-black/10 dark:bg-white/15" />
                )}
              </span>

              {isEditing ? (
                <form
                  className="animate-fade-in flex flex-1 flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (draftValid) save(p, draft, draftCents)
                  }}
                >
                  <input
                    type="date"
                    value={draft}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={`Date for the ${formatDate(p.scheduled)} payment`}
                    className="border border-black/10 bg-white px-2 py-1 text-sm text-black dark:border-white/10 dark:bg-neutral-900 dark:text-white"
                  />
                  <span className="flex w-24 items-center border border-black/10 bg-white px-2 dark:border-white/10 dark:bg-neutral-900">
                    <span className="text-sm text-black/40 dark:text-white/40">$</span>
                    <input
                      value={draftAmount}
                      onChange={(e) => setDraftAmount(e.target.value)}
                      inputMode="decimal"
                      aria-label={`Amount for the ${formatDate(p.scheduled)} payment`}
                      className="w-full bg-transparent py-1 pl-1 text-sm tabular-nums text-black outline-none dark:text-white"
                    />
                  </span>
                  <button type="submit" disabled={!draftValid} className="rounded-md bg-black px-3 py-1.5 text-[10px] tracking-widest text-white disabled:opacity-50 dark:bg-neutral-200 dark:text-black">
                    SAVE
                  </button>
                  {/* Second row: cancel, and reset when this payment was changed. */}
                  <span className="flex basis-full gap-4 text-[10px] tracking-widest">
                    <button type="button" onClick={() => setEditing(null)} className="text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white">
                      CANCEL
                    </button>
                    {(p.moved || p.repriced) && (
                      <button type="button" onClick={() => save(p, null, null)} className="text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white">
                        RESET TO {formatDate(p.scheduled)} · {formatMoney(p.part.amountCents)}
                      </button>
                    )}
                  </span>
                </form>
              ) : (
                <span className={`flex flex-1 items-center justify-between gap-4 text-sm ${isPaid || isNext ? "" : "text-black/50 dark:text-white/50"}`}>
                  <button
                    type="button"
                    onClick={() => open(p)}
                    title="Change this payment's date or amount"
                    className="-mx-1.5 rounded px-1.5 py-0.5 text-left underline-offset-4 transition-colors hover:bg-black/5 hover:underline dark:hover:bg-white/10"
                  >
                    {longDate(p.date, today)}
                    {isNext && <span className="ml-2 text-[10px] tracking-widest text-black/40 no-underline dark:text-white/40">NEXT</span>}
                    {p.moved && <span className="ml-2 text-[10px] tracking-widest text-black/40 dark:text-white/40">MOVED</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => open(p)}
                    title="Change this payment's date or amount"
                    className="-mx-1.5 flex items-baseline gap-2 rounded px-1.5 py-0.5 tabular-nums underline-offset-4 transition-colors hover:bg-black/5 hover:underline dark:hover:bg-white/10"
                  >
                    {p.repriced && (
                      <span className="text-[10px] text-black/30 line-through dark:text-white/30">{formatMoney(p.part.amountCents)}</span>
                    )}
                    {formatMoney(p.amountCents)}
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
