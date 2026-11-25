"use client"

import { categoryMeta } from "@/lib/categories"
import { INTERVAL_UNIT, allCharges, charges, formatDate, formatMoney, nextChargeDate } from "@/lib/finance"
import type { Subscription } from "@/lib/types"
import { categoryIcons } from "./categoryIcons"
import { DotsIcon, LoanIcon } from "./icons"
import { LoanSchedule } from "./LoanSchedule"

type Props = {
  sub: Subscription
  /** Earlier parts split off by EDIT, so history and loan progress carry over. */
  history: Subscription[]
  today: string
  accountNames: Record<string, string>
  index: number
  menuOpen: boolean
  onMenuToggle: (open: boolean) => void
  /** ••• menu entries. */
  actions: { label: string; onClick: () => void; danger?: boolean }[]
  /** Faded (ENDED / PAID OFF sections) unless opened. */
  dimmed?: boolean
  /** Loans only: clicked open, lifted above the dimmed page with the payment schedule below. */
  expanded?: boolean
  onExpand?: (open: boolean) => void
}

const small = "text-[10px] tracking-widest uppercase text-black/40 dark:text-white/40"

// One subscription, loan, or recurring income. Loans add a payoff progress bar.
export function RecurringCard({
  sub, history, today, accountNames, index, menuOpen, onMenuToggle, actions, dimmed, expanded = false, onExpand,
}: Props) {
  const expandable = !!sub.isLoan && !!onExpand
  const cat = categoryMeta(sub.category)
  const Icon = sub.isLoan ? LoanIcon : categoryIcons[sub.category]
  const income = sub.category === "earned"
  const next = nextChargeDate(sub, today)
  const parts = [...history, sub]
  const paidCharges = parts.flatMap((p) => charges(p, today))
  const paidCount = paidCharges.length
  const paidCents = paidCharges.reduce((c, x) => c + x.amountCents, 0)
  const since = parts[0].startDate
  const paidWith = sub.accountId ? (accountNames[sub.accountId] ?? "Removed account") : "Cash"

  // Loans: total number of payments from first to final.
  // Payments still to come are all on the current part (earlier parts are done).
  const upcoming = sub.isLoan && sub.endDate ? allCharges({ ...sub, endDate: sub.endDate }).filter((c) => c.date > today) : []
  const totalCount = sub.isLoan && sub.endDate ? paidCount + upcoming.length : 0
  const leftCents = upcoming.reduce((c, x) => c + x.amountCents, 0)
  const pct = totalCount ? Math.min(100, (paidCount / totalCount) * 100) : 0

  return (
    <li
      {...(expandable
        ? {
            role: "button",
            tabIndex: 0,
            "aria-expanded": expanded,
            onClick: () => onExpand!(!expanded),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.target !== e.currentTarget) return
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                onExpand!(!expanded)
              }
            },
          }
        : {})}
      className={`animate-fade-in-up tile-spotlight relative rounded-xl border border-black/10 p-5 outline-none transition-[transform,opacity] duration-150 focus-visible:ring-2 focus-visible:ring-black/30 dark:border-white/10 ${
        // Opened: square off the bottom so the schedule panel continues the card.
        expanded ? "z-50 rounded-b-none bg-neutral-100 shadow-xl dark:bg-neutral-900" : "bg-black/[0.02] dark:bg-white/[0.02]"
      } ${expandable && !expanded ? "cursor-pointer hover:scale-[1.01]" : ""} ${dimmed && !expanded ? "opacity-60" : ""}`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {actions.length > 0 && (
        // Clicks inside the ••• menu shouldn't open/close the card.
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => onMenuToggle(!menuOpen)}
            aria-label={`Options for ${sub.merchant}`}
            aria-expanded={menuOpen}
            className="absolute right-3 top-3 z-30 flex h-7 w-7 items-center justify-center rounded-full text-black/40 transition-colors duration-150 hover:bg-black/5 hover:text-black dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <DotsIcon />
          </button>
          {menuOpen && (
            <>
              <button type="button" aria-label="Close menu" onClick={() => onMenuToggle(false)} className="fixed inset-0 z-30 cursor-default" />
              <div className="animate-fade-in absolute right-3 top-11 z-40 w-48 overflow-hidden rounded-lg border border-black/10 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-neutral-900">
                {actions.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => {
                      onMenuToggle(false)
                      a.onClick()
                    }}
                    className={`block w-full px-3 py-2 text-left text-xs tracking-widest ${
                      a.danger
                        ? "text-red-500 hover:bg-red-500/10"
                        : "text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </span>
      )}

      <div className="flex items-start gap-4 pr-8">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border bg-white dark:bg-neutral-900"
          style={{ color: cat.shade, borderColor: cat.shade }}
          title={cat.label}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs tracking-widest uppercase">{sub.merchant}</p>
          <p className="mt-1.5 text-xl font-light tabular-nums" style={income ? { color: cat.shade } : undefined}>
            {income && "+"}
            {formatMoney(sub.amountCents)}
            <span className="ml-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">/ {INTERVAL_UNIT[sub.interval]}</span>
          </p>
          <p className={`mt-1.5 ${small}`}>
            {next ? <>Next {formatDate(next)}</> : <>Ended {sub.endDate ? formatDate(sub.endDate) : ""}</>}
            {" · "}
            {paidWith}
          </p>
        </div>
      </div>

      {sub.isLoan ? (
        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
            <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: cat.shade }} />
          </div>
          <div className={`mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 ${small}`}>
            <span>
              {paidCount} of {totalCount} payments · {formatMoney(leftCents)} left
            </span>
            <span>Final {sub.endDate && formatDate(sub.endDate)}</span>
          </div>
        </div>
      ) : (
        <p className={`mt-4 ${small}`}>
          Since {formatDate(since)} · {formatMoney(paidCents)} {income ? "received" : "paid"} so far
        </p>
      )}
      {expanded && expandable && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-extend absolute -inset-x-px top-full z-50 cursor-default rounded-b-xl border border-t-0 border-black/10 bg-neutral-100 p-5 shadow-[0_28px_40px_-16px_rgba(0,0,0,0.45)] dark:border-white/10 dark:bg-neutral-900"
        >
          <LoanSchedule parts={parts} today={today} color={cat.shade} />
        </div>
      )}
    </li>
  )
}
