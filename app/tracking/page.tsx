"use client"

import { formatDate, formatMoney } from "@/lib/finance"
import { useFinance } from "@/lib/store"
import { Header } from "@/components/Header"
import { TrackingList, type Package } from "@/components/TrackingList"

// INCOMING: shopping purchases with a tracking number, on their way to you.
export default function IncomingPage() {
  const { transactions, openAddTransaction, openEditTransaction } = useFinance()
  const packages: Package[] = transactions
    .filter((t) => t.tracking)
    .map((t) => ({
      id: t.id,
      name: t.merchant,
      sub: `BOUGHT ${formatDate(t.date)} · ${formatMoney(Math.abs(t.amountCents))}`,
      tracking: t.tracking!,
      onEdit: () => openEditTransaction(t),
    }))
  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="INCOMING" action={{ label: "ADD PURCHASE", onClick: () => openAddTransaction({ category: "shopping" }) }} />
      <TrackingList
        title="INCOMING"
        packages={packages}
        empty={
          <>
            <span>NOTHING ON THE WAY TO YOU</span>
            <span className="text-black/30 dark:text-white/30">ADD A SHOPPING PURCHASE WITH ITS TRACKING NUMBER</span>
          </>
        }
      />
    </main>
  )
}
