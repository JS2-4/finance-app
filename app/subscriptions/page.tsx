"use client"

import { useFinance } from "@/lib/store"
import { EARNED } from "@/lib/categories"
import { formatMoney, monthlyEquivalent, todayISO } from "@/lib/finance"
import { Header } from "@/components/Header"
import { RecurringSections, isActive } from "@/components/RecurringPage"

// Every repeating expense (not loans) and recurring income, built from what
// was added with SUBSCRIPTION / RECURRING turned on in ADD TRANSACTION.
export default function SubscriptionsPage() {
  const { subscriptions, openAddTransaction, openEditSubscription, updateSubscription } = useFinance()
  const today = todayISO()

  const nonLoans = subscriptions.filter((s) => !s.isLoan && !s.replacedBy)
  const active = nonLoans.filter((s) => isActive(s, today))
  const spending = active.filter((s) => s.category !== "earned")
  const income = active.filter((s) => s.category === "earned")
  const ended = nonLoans.filter((s) => !isActive(s, today))

  const monthlyOut = spending.reduce((sum, s) => sum + monthlyEquivalent(s), 0)
  const monthlyIn = income.reduce((sum, s) => sum + monthlyEquivalent(s), 0)

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="SUBSCRIPTIONS" action={{ label: "ADD SUBSCRIPTION", onClick: () => openAddTransaction({ recurring: true }) }} />

      <section className="mx-auto w-full max-w-4xl px-4 pt-6 pb-14 sm:px-8">
        <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">SUBSCRIPTIONS</h1>
        <div className="mt-3 flex flex-wrap gap-x-14 gap-y-3">
          <div>
            <p className="text-3xl font-light tabular-nums">{formatMoney(monthlyOut)}</p>
            <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">
              PER MONTH · {spending.length} ACTIVE
            </p>
          </div>
          {monthlyIn > 0 && (
            <div>
              <p className="text-3xl font-light tabular-nums" style={{ color: EARNED.shade }}>+{formatMoney(monthlyIn)}</p>
              <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">RECURRING INCOME PER MONTH</p>
            </div>
          )}
        </div>

        <RecurringSections
          sections={[
            { title: "ACTIVE", items: spending },
            { title: "RECURRING INCOME", items: income },
            { title: "ENDED", items: ended, ended: true },
          ]}
          addLabel="ADD SUBSCRIPTION"
          onAdd={() => openAddTransaction({ recurring: true })}
          // Ending keeps past charges in your history and stops future ones.
          activeActions={(s) => [
            { label: "EDIT", onClick: () => openEditSubscription(s) },
            { label: s.category === "earned" ? "END" : "END SUBSCRIPTION", danger: true, onClick: () => updateSubscription(s.id, { endDate: today }) },
          ]}
          endedActions={(s) => [
            { label: "EDIT", onClick: () => openEditSubscription(s) },
            { label: "RESUME", onClick: () => updateSubscription(s.id, { endDate: undefined }) },
          ]}
        />
      </section>
    </main>
  )
}
