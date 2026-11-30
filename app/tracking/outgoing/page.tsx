"use client"

import Link from "next/link"
import { formatDate, formatMoney } from "@/lib/finance"
import { useFinance } from "@/lib/store"
import { Header } from "@/components/Header"
import { TrackingList, type Package } from "@/components/TrackingList"

// OUTGOING: Seller Hub sales with a tracking number, on their way to buyers.
export default function OutgoingPage() {
  const { sellerItems } = useFinance()
  const packages: Package[] = sellerItems
    .filter((i) => i.status === "SOLD" && i.tracking)
    .map((i) => ({
      id: i.id,
      name: i.name,
      sub: `SOLD ${i.soldOn ? formatDate(i.soldOn) : ""}${i.priceCents !== undefined ? ` · ${formatMoney(i.priceCents)}` : ""}`,
      photo: i.photo,
      tracking: i.tracking!,
      editHref: "/seller-hub",
    }))
  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="OUTGOING" />
      <TrackingList
        title="OUTGOING"
        packages={packages}
        empty={
          <>
            <span>NOTHING ON THE WAY TO A BUYER</span>
            <Link href="/seller-hub" className="text-black/50 underline underline-offset-4 hover:text-black dark:text-white/50 dark:hover:text-white">
              ADD TRACKING TO A SOLD ITEM IN LISTINGS
            </Link>
          </>
        }
      />
    </main>
  )
}
