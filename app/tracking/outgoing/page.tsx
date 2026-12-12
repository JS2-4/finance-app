"use client"

import Link from "next/link"
import { formatDate, formatMoney } from "@/lib/finance"
import { useFinance } from "@/lib/store"
import { Header } from "@/components/Header"
import { TrackingList, type Package } from "@/components/TrackingList"

// OUTGOING: Seller Hub sales with a tracking number, plus packages added here
// on their own, on their way to buyers.
export default function OutgoingPage() {
  const { sellerItems, packages: tracked, openPackage } = useFinance()
  const standalone: Package[] = tracked
    .filter((p) => p.direction === "outgoing")
    .map((p) => ({
      id: p.id,
      name: p.name ?? "PACKAGE",
      sub: `ADDED ${formatDate(p.addedAt.slice(0, 10))}`,
      tracking: p.tracking,
      icon: "package" as const,
      onEdit: () => openPackage("outgoing", p),
    }))
  const packages: Package[] = [...standalone, ...sellerItems
    .filter((i) => i.status === "SOLD" && i.tracking)
    .map((i) => ({
      id: i.id,
      name: i.name,
      sub: `SOLD ${i.soldOn ? formatDate(i.soldOn) : ""}${i.priceCents !== undefined ? ` · ${formatMoney(i.priceCents)}` : ""}`,
      photo: i.photo,
      tracking: i.tracking!,
      editHref: "/seller-hub",
      icon: "sale" as const,
    }))]
  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="OUTGOING" action={{ label: "ADD PACKAGE", onClick: () => openPackage("outgoing") }} />
      <TrackingList
        title="OUTGOING"
        packages={packages}
        empty={
          <>
            <span>NOTHING ON THE WAY TO A BUYER</span>
            <button type="button" onClick={() => openPackage("outgoing")} className="text-black/50 underline underline-offset-4 hover:text-black dark:text-white/50 dark:hover:text-white">
              ADD A TRACKING NUMBER
            </button>
            <Link href="/seller-hub" className="text-black/30 underline-offset-4 hover:text-black hover:underline dark:text-white/30 dark:hover:text-white">
              OR ADD ONE TO A SOLD ITEM IN LISTINGS
            </Link>
          </>
        }
      />
    </main>
  )
}
