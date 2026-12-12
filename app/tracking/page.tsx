"use client"

import { INTERVAL_UNIT, formatDate, formatMoney } from "@/lib/finance"
import { useFinance } from "@/lib/store"
import { Header } from "@/components/Header"
import { TrackingList, type Package } from "@/components/TrackingList"

// INCOMING: shopping purchases (one-offs, subscriptions and loans) with a
// tracking number, on their way to you.
export default function IncomingPage() {
  const { transactions, subscriptions, packages: tracked, openAddTransaction, openEditTransaction, openEditSubscription, openPackage } = useFinance()
  const packages: Package[] = [
    // Tracked on their own, no purchase recorded yet.
    ...tracked
      .filter((p) => p.direction === "incoming")
      .map((p) => ({
        id: p.id,
        name: p.name ?? "PACKAGE",
        sub: `ADDED ${formatDate(p.addedAt.slice(0, 10))} · NO PURCHASE RECORDED`,
        tracking: p.tracking,
        icon: "package" as const,
        onEdit: () => openPackage("incoming", p),
        action: { label: "RECORD PURCHASE", onClick: () => openAddTransaction({ category: "shopping", fromPackageId: p.id }) },
      })),
    ...transactions
      .filter((t) => t.tracking)
      .map((t) => ({
        id: t.id,
        name: t.merchant,
        sub: `BOUGHT ${formatDate(t.date)} · ${formatMoney(Math.abs(t.amountCents))}`,
        tracking: t.tracking!,
        onEdit: () => openEditTransaction(t),
      })),
    // Current part only (an edit can split one into old + new parts).
    ...subscriptions
      .filter((s) => s.tracking && !s.replacedBy)
      .map((s) => ({
        id: s.id,
        name: s.merchant,
        sub: `${s.isLoan ? "LOAN" : "SUBSCRIPTION"} · ${formatMoney(s.amountCents)}/${INTERVAL_UNIT[s.interval]}`,
        tracking: s.tracking!,
        onEdit: () => openEditSubscription(s),
      })),
  ]
  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="INCOMING" action={{ label: "ADD PACKAGE", onClick: () => openPackage("incoming") }} />
      <TrackingList
        title="INCOMING"
        packages={packages}
        empty={
          <>
            <span>NOTHING ON THE WAY TO YOU</span>
            <button type="button" onClick={() => openPackage("incoming")} className="text-black/50 underline underline-offset-4 hover:text-black dark:text-white/50 dark:hover:text-white">
              ADD A TRACKING NUMBER
            </button>
          </>
        }
      />
    </main>
  )
}
