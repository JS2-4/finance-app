"use client"

import { useEffect, useMemo, useState } from "react"
import { useFinance } from "@/lib/store"
import { EARNED } from "@/lib/categories"
import {
  allEntries, balanceTotals, endOfMonth, formatMoney, formatMonth, inOut, listMonths, monthKey, spendingChange, splitMonth, summarize, todayISO,
} from "@/lib/finance"
import { Header } from "@/components/Header"
import { MonthPicker } from "@/components/MonthPicker"
import { SpendingBar, type Segment } from "@/components/SpendingBar"
import { CategoryRow } from "@/components/CategoryRow"
import { BalanceSummary, type BalanceView } from "@/components/BalanceSummary"
import { WhatIfPanel, type WhatIfItem } from "@/components/WhatIfPanel"
import { accountName } from "@/components/AccountCard"
import { categoryIcons, ExpectedIcon } from "@/components/categoryIcons"
import { PlusIcon } from "@/components/icons"
import { SpendingChange } from "@/components/SpendingChange"
import { SampleData } from "@/components/SampleData"

const EXPECTED = { id: "expected", label: "EXPECTED", color: "#8a8a8a" }

const stat = "mt-3 text-2xl font-light tabular-nums sm:text-3xl"
const statSub = "mt-1 text-[10px] tracking-widest uppercase text-black/40 dark:text-white/40"

export default function Home() {
  const { transactions, subscriptions, accounts, sellerItems, openAddTransaction, openEditEntry, lastSaved } = useFinance()
  const today = todayISO()

  const months = useMemo(() => listMonths(transactions, subscriptions), [transactions, subscriptions])
  const [month, setMonth] = useState(monthKey(today))
  // Set rather than a single id so several rows can be open at once.
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [balanceView, setBalanceView] = useState<BalanceView>("BALANCE")
  const [whatIfs, setWhatIfs] = useState<WhatIfItem[]>([])
  const [throughEom, setThroughEom] = useState(false)

  // Every entry (one-offs + recurring charges) through the last month shown.
  const entries = useMemo(
    () => allEntries(transactions, subscriptions, months[months.length - 1]),
    [transactions, subscriptions, months],
  )
  const { spent, expected } = useMemo(() => splitMonth(entries, month, today), [entries, month, today])
  const done = inOut(spent)
  const upcoming = inOut(expected)
  const summaries = summarize(done.spending)

  const current = balanceTotals(accounts, entries, today)
  const eom = balanceTotals(accounts, entries, endOfMonth(today))
  const monthName = new Date().toLocaleString("en-US", { month: "long" }).toUpperCase()
  const whatIfStart = throughEom ? eom.net : current.net
  const whatIfDelta = whatIfs.reduce((sum, w) => sum + (w.kind === "SPEND" ? -w.amountCents : w.amountCents), 0)
  const accountNames = Object.fromEntries(accounts.map((a) => [a.id, accountName(a)]))

  // The bar is money out only; EARNED gets its own row and stat.
  const segments: Segment[] = [
    ...summaries.map((s) => ({ id: s.category.id, label: s.category.label, color: s.category.shade, cents: s.totalCents })),
    { ...EXPECTED, cents: upcoming.out, striped: true },
  ]

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Clicking a bar segment or legend entry opens that row and scrolls to it.
  function reveal(id: string) {
    setOpen((prev) => new Set(prev).add(id))
    requestAnimationFrame(() =>
      document.getElementById(`row-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    )
  }

  // After saving from ADD TRANSACTION, jump to the month it landed in and
  // open its row, so the chart update is visible right away.
  useEffect(() => {
    if (!lastSaved) return
    setMonth(monthKey(lastSaved.date))
    reveal(lastSaved.date > today ? "expected" : lastSaved.category)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastSaved])

  const isPastMonth = month < monthKey(today)

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="OVERVIEW" action={{ label: "ADD TRANSACTION", onClick: () => openAddTransaction() }} />

      <section className="mx-auto w-full max-w-4xl px-4 pt-6 pb-14 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">YOUR FINANCES</h1>
          <MonthPicker months={months} value={month} onChange={setMonth} />
        </div>

        <SampleData />

        {/* Phones: SPENT | EARNED side by side, BALANCE on its own row. */}
        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 sm:flex sm:flex-wrap sm:gap-x-14">
          <div>
            <p className="pb-1 text-[10px] tracking-widest">SPENT</p>
            <p className={stat}>{formatMoney(done.out)}</p>
            <p className={statSub}>
              In {formatMonth(month)}
              {upcoming.out > 0 && <> · {formatMoney(upcoming.out)} expected</>}
            </p>
            <SpendingChange change={spendingChange(entries, month, today)} />
          </div>
          <div>
            <p className="pb-1 text-[10px] tracking-widest">EARNED</p>
            <p className={stat} style={done.in > 0 ? { color: EARNED.shade } : undefined}>
              {done.in > 0 && "+"}
              {formatMoney(done.in)}
            </p>
            <p className={statSub}>{upcoming.in > 0 ? <>{formatMoney(upcoming.in)} expected</> : <>&nbsp;</>}</p>
          </div>
          <div className="col-span-2">
          <BalanceSummary
            view={balanceView}
            onViewChange={setBalanceView}
            current={current}
            whatIf={{
              start: whatIfStart,
              startLabel: throughEom ? `at end of ${monthName}` : "now",
              result: whatIfStart + whatIfDelta,
              count: whatIfs.length,
            }}
            hasAccounts={accounts.length > 0}
          />
          </div>
        </div>

        {balanceView === "WHAT-IF" && (
          <WhatIfPanel
            items={whatIfs}
            onAdd={(w) => setWhatIfs((prev) => [...prev, w])}
            onRemove={(id) => setWhatIfs((prev) => prev.filter((w) => w.id !== id))}
            onClear={() => setWhatIfs([])}
            throughEndOfMonth={throughEom}
            onThroughEndOfMonthChange={setThroughEom}
            monthName={monthName}
            netExpectedCents={eom.net - current.net}
            sellerItems={sellerItems}
          />
        )}

        <div className="mt-8">
          <SpendingBar segments={segments} onSelect={reveal} />
        </div>

        <ul className="mt-8 flex flex-col gap-3">
          {summaries.map((s, i) => (
            <CategoryRow
              key={s.category.id}
              id={s.category.id}
              label={s.category.label}
              color={s.category.shade}
              Icon={categoryIcons[s.category.id]}
              total={formatMoney(s.totalCents)}
              entries={s.transactions}
              index={i}
              open={open.has(s.category.id)}
              onToggle={() => toggle(s.category.id)}
              accountNames={accountNames}
              onEntryClick={openEditEntry}
            />
          ))}
          <CategoryRow
            id={EARNED.id}
            label={EARNED.label}
            color={EARNED.shade}
            Icon={categoryIcons.earned}
            total={<span style={done.in > 0 ? { color: EARNED.shade } : undefined}>{done.in > 0 && "+"}{formatMoney(done.in)}</span>}
            entries={done.income}
            index={summaries.length}
            open={open.has(EARNED.id)}
            onToggle={() => toggle(EARNED.id)}
            accountNames={accountNames}
            onEntryClick={openEditEntry}
            emptyLabel="NOTHING EARNED YET"
          />
          <CategoryRow
            id={EXPECTED.id}
            label={EXPECTED.label}
            color={EXPECTED.color}
            Icon={ExpectedIcon}
            total={
              <>
                {formatMoney(upcoming.out)}
                {upcoming.in > 0 && <span style={{ color: EARNED.shade }}> · +{formatMoney(upcoming.in)}</span>}
              </>
            }
            entries={expected}
            index={summaries.length + 1}
            open={open.has(EXPECTED.id)}
            onToggle={() => toggle(EXPECTED.id)}
            accountNames={accountNames}
            onEntryClick={openEditEntry}
            showEntryCategory
            emptyLabel={isPastMonth ? "MONTH IS OVER" : "NOTHING ELSE EXPECTED THIS MONTH"}
          />

          {/* Same dashed "add" tile treatment as the closet grid. */}
          <li>
            <button
              type="button"
              onClick={() => openAddTransaction()}
              className="group flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-black/15 py-5 text-xs tracking-widest text-black/40 transition-colors duration-150 hover:border-black/30 hover:text-black/70 dark:border-white/15 dark:text-white/40 dark:hover:border-white/30 dark:hover:text-white/70"
            >
              <PlusIcon className="h-4 w-4" />
              ADD TRANSACTION
            </button>
          </li>
        </ul>
      </section>
    </main>
  )
}
