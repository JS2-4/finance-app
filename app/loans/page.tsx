"use client"

import { useFinance } from "@/lib/store"
import { allCharges, formatMoney, monthlyEquivalent, nextChargeDate, todayISO } from "@/lib/finance"
import { Header } from "@/components/Header"
import { RecurringSections, isActive } from "@/components/RecurringPage"

// Built from ADD TRANSACTION entries with SUBSCRIPTION + LOAN checked.
export default function LoansPage() {
  const { subscriptions, openAddTransaction, openEditSubscription, updateSubscription } = useFinance()
  const today = todayISO()

  const loans = subscriptions.filter((s) => s.isLoan && !s.replacedBy)
  // Soonest upcoming payment first; paid-off ones most recently finished first.
  const active = loans
    .filter((s) => isActive(s, today))
    .sort((a, b) => nextChargeDate(a, today)!.localeCompare(nextChargeDate(b, today)!))
  const paidOff = loans
    .filter((s) => !isActive(s, today))
    .sort((a, b) => (b.endDate ?? "").localeCompare(a.endDate ?? ""))

  // Remaining payments only depend on the current part (earlier parts are fully paid).
  const remaining = active.reduce((sum, s) => {
    const left = allCharges({ ...s, endDate: s.endDate! }).filter((c) => c.date > today)
    return sum + left.reduce((c, x) => c + x.amountCents, 0)
  }, 0)
  const monthly = active.reduce((sum, s) => sum + monthlyEquivalent(s), 0)

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="LOANS" action={{ label: "ADD LOAN", onClick: () => openAddTransaction({ loan: true }) }} />

      <section className="mx-auto w-full max-w-4xl px-4 pt-6 pb-14 sm:px-8">
        <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">LOANS</h1>
        <div className="mt-3 flex flex-wrap gap-x-14 gap-y-3">
          <div>
            <p className="text-3xl font-light tabular-nums">{formatMoney(remaining)}</p>
            <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">LEFT TO PAY</p>
          </div>
          <div>
            <p className="text-3xl font-light tabular-nums">{formatMoney(monthly)}</p>
            <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">PER MONTH · {active.length} ACTIVE</p>
          </div>
        </div>

        <RecurringSections
          sections={[
            { title: "ACTIVE", items: active },
            { title: "PAID OFF", items: paidOff, ended: true },
          ]}
          addLabel="ADD LOAN"
          onAdd={() => openAddTransaction({ loan: true })}
          // Paying off early sets today as the final payment.
          activeActions={(s) => [
            { label: "EDIT", onClick: () => openEditSubscription(s) },
            { label: "MARK PAID OFF", onClick: () => updateSubscription(s.id, { endDate: today }) },
          ]}
          endedActions={(s) => [{ label: "EDIT", onClick: () => openEditSubscription(s) }]}
        />
      </section>
    </main>
  )
}
