"use client"

import { useMemo, useState } from "react"
import { useFinance } from "@/lib/store"
import { CATEGORIES, EARNED, categoryMeta, isIncome, isMoneyIn } from "@/lib/categories"
import { addMonths, allEntries, formatMoney, monthKey, todayISO } from "@/lib/finance"
import type { Entry, EntryCategory } from "@/lib/types"
import { Header } from "@/components/Header"
import { accountName } from "@/components/AccountCard"
import { categoryIcons } from "@/components/categoryIcons"
import { PlusIcon, RepeatIcon } from "@/components/icons"
import { RowMenu } from "@/components/RowMenu"
import { RemoveAccountModal } from "@/components/RemoveAccountModal"

/** "2026-11-18" -> "TODAY" / "YESTERDAY" / "WED, NOV 18" (+ year if not this year) */
function dayLabel(date: string, today: string) {
  if (date === today) return "TODAY"
  const [y, m, d] = date.split("-").map(Number)
  const day = new Date(y, m - 1, d)
  const [ty, tm, td] = today.split("-").map(Number)
  const yesterday = new Date(ty, tm - 1, td - 1)
  if (day.getTime() === yesterday.getTime()) return "YESTERDAY"
  return day
    .toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", ...(y !== ty ? { year: "numeric" } : {}) })
    .toUpperCase()
}

// Everything that has actually happened (today or earlier), newest first,
// grouped by day. Future-dated items stay on OVERVIEW under EXPECTED until
// their day comes.
export default function TransactionsPage() {
  const { transactions, subscriptions, accounts, openAddTransaction, openEditEntry, removeTransaction } = useFinance()
  const [menuId, setMenuId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const today = todayISO()
  const [filter, setFilter] = useState<EntryCategory | "ALL">("ALL")

  const days = useMemo(() => {
    const posted = allEntries(transactions, subscriptions, addMonths(monthKey(today), 1))
      .filter((e) => e.date <= today)
      .filter((e) => filter === "ALL" || e.category === filter)
      // Newest date first; same day → most recently added first.
      .sort((a, b) => b.date.localeCompare(a.date) || (b.addedAt ?? "").localeCompare(a.addedAt ?? ""))
    const groups: { date: string; entries: Entry[] }[] = []
    for (const e of posted) {
      const last = groups[groups.length - 1]
      if (last?.date === e.date) last.entries.push(e)
      else groups.push({ date: e.date, entries: [e] })
    }
    return groups
  }, [transactions, subscriptions, filter, today])

  const accountNames = Object.fromEntries(accounts.map((a) => [a.id, accountName(a)]))
  const hasAny = transactions.length > 0 || subscriptions.length > 0

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="TRANSACTIONS" action={{ label: "ADD TRANSACTION", onClick: () => openAddTransaction() }} />

      <section className="mx-auto w-full max-w-4xl px-4 pt-6 pb-14 sm:px-8">
        <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">RECENT TRANSACTIONS</h1>

        {hasAny && (
          <div className="mt-5 flex flex-wrap gap-2">
            {(["ALL", ...CATEGORIES.map((c) => c.id), EARNED.id] as const).map((id) => {
              const cat = id === "ALL" ? undefined : categoryMeta(id)
              const active = filter === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  aria-pressed={active}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] tracking-widest transition-colors duration-150 ${
                    active
                      ? "border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
                      : "border-black/10 text-black/60 hover:text-black dark:border-white/10 dark:text-white/60 dark:hover:text-white"
                  }`}
                >
                  {cat && <span className="h-1.5 w-1.5 rounded-full" style={{ background: cat.shade }} />}
                  {cat ? cat.label : "ALL"}
                </button>
              )
            })}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-6">
          {days.map(({ date, entries }, i) => (
            <div key={date} className="animate-fade-in-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <p className="text-[10px] tracking-widest text-black/40 dark:text-white/40">{dayLabel(date, today)}</p>
                <p className="text-[10px] tabular-nums tracking-widest text-black/40 dark:text-white/40">
                  {(() => {
                    const net = entries.reduce((s, e) => s + (isIncome(e) ? e.amountCents : -e.amountCents), 0)
                    return `${net > 0 ? "+" : net < 0 ? "−" : ""}${formatMoney(Math.abs(net))}`
                  })()}
                </p>
              </div>
              <ul className="tile-spotlight divide-y divide-black/5 rounded-xl border border-black/10 bg-black/[0.02] dark:divide-white/5 dark:border-white/10 dark:bg-white/[0.02]">
                {entries.map((e) => {
                  const cat = categoryMeta(e.category)
                  const Icon = categoryIcons[e.category]
                  return (
                    <li key={e.id} className="relative flex items-center gap-4 py-3 pl-4 pr-2 sm:pl-5 sm:pr-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-white dark:bg-neutral-900"
                        style={{ color: cat.shade, borderColor: cat.shade }}
                        title={cat.label}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-xs tracking-widest uppercase">{e.merchant}</span>
                          {e.subscriptionId && (
                            <span title="Subscription" className="text-black/40 dark:text-white/40">
                              <RepeatIcon className="h-3 w-3" />
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block truncate text-[10px] tracking-widest uppercase text-black/40 dark:text-white/40">
                          {cat.label} · {e.accountId ? (accountNames[e.accountId] ?? "Removed account") : "Cash"}
                        </span>
                      </span>
                      <span
                        className="text-sm tabular-nums"
                        style={isIncome(e) ? { color: cat.shade } : isMoneyIn(e) ? { color: EARNED.shade } : undefined}
                      >
                        {isMoneyIn(e) ? "+" : "−"}
                        {formatMoney(Math.abs(e.amountCents))}
                      </span>
                      <RowMenu
                        label={`Options for ${e.merchant} on ${e.date}`}
                        open={menuId === e.id}
                        onToggle={(open) => setMenuId(open ? e.id : null)}
                        actions={
                          // A subscription/loan charge is edited through its subscription.
                          e.subscriptionId
                            ? [
                                {
                                  label: (() => {
                                    const sub = subscriptions.find((x) => x.id === e.subscriptionId)
                                    return sub?.isLoan ? "EDIT LOAN" : e.category === "earned" ? "EDIT RECURRING INCOME" : "EDIT SUBSCRIPTION"
                                  })(),
                                  onClick: () => openEditEntry(e),
                                },
                              ]
                            : [
                                { label: "EDIT", onClick: () => openEditEntry(e) },
                                { label: "DELETE", danger: true, onClick: () => setDeleting(e) },
                              ]
                        }
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}

          {days.length === 0 && (
            <button
              type="button"
              onClick={() => openAddTransaction()}
              className="flex w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/15 py-14 text-xs tracking-widest text-black/40 transition-colors duration-150 hover:border-black/30 hover:text-black/70 dark:border-white/15 dark:text-white/40 dark:hover:border-white/30 dark:hover:text-white/70"
            >
              <PlusIcon className="h-6 w-6" />
              {hasAny && filter !== "ALL" ? "NOTHING IN THIS CATEGORY YET" : "NO TRANSACTIONS YET · ADD TRANSACTION"}
            </button>
          )}
        </div>
      </section>

      {deleting && (
        <RemoveAccountModal
          name={deleting.merchant}
          title="DELETE TRANSACTION"
          body={`This removes ${deleting.merchant} (${formatMoney(deleting.amountCents)}) from your history and undoes its effect on your balance. This can't be undone.`}
          confirmLabel="I UNDERSTAND THIS WILL BE DELETED"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            removeTransaction(deleting.id)
            setDeleting(null)
          }}
        />
      )}
    </main>
  )
}
