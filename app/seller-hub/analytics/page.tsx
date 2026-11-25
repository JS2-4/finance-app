"use client"

import { useState } from "react"
import { useFinance } from "@/lib/store"
import { addMonths, formatMoney, monthKey, todayISO } from "@/lib/finance"
import { profitCents, type SellerItem } from "@/lib/seller"
import { Header } from "@/components/Header"
import { SellerItemModal } from "@/components/SellerItemModal"
import { ProfitByMonth, type MonthProfit } from "@/components/ProfitByMonth"
import { EyeIcon, EyeOffIcon, TagIcon } from "@/components/icons"

const signed = (c: number) => `${c > 0 ? "+" : c < 0 ? "−" : ""}${formatMoney(Math.abs(c))}`
const tone = (c: number) => (c > 0 ? "text-green-600 dark:text-green-500" : c < 0 ? "text-red-500" : "")
const pct = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n)}%`

function Stat({ value, label, className = "" }: { value: React.ReactNode; label: string; className?: string }) {
  return (
    <div>
      <p className={`text-3xl font-light tabular-nums ${className}`}>{value}</p>
      <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">{label}</p>
    </div>
  )
}

const card = "tile-spotlight rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.02]"
const heading = "text-[10px] tracking-widest text-black/40 dark:text-white/40"

// SELLER HUB › ANALYTICS: totals, profit by month, and every sale ranked by profit.
export default function SellerAnalyticsPage() {
  const { sellerItems, addSellerItem, updateSellerItem } = useFinance()
  const [adding, setAdding] = useState(false)
  const today = todayISO()

  // Every sale appears in SALES BY PROFIT; ones with the eye off are left out
  // of all the totals and the chart.
  const allSold = sellerItems.filter((i) => i.status === "SOLD" && i.priceCents !== undefined)
  const sold = allSold.filter((i) => !i.hiddenFromAnalytics)
  const hiddenCount = allSold.length - sold.length
  const listed = sellerItems.filter((i) => i.status === "LISTED")
  const profit = sold.reduce((s, i) => s + profitCents(i)!, 0)
  const revenue = sold.reduce((s, i) => s + i.priceCents!, 0)
  const cost = sold.reduce((s, i) => s + i.retailCents, 0)
  const inventory = listed.reduce((s, i) => s + i.retailCents, 0)
  const priced = listed.filter((i) => i.priceCents !== undefined)
  const potential = priced.reduce((s, i) => s + i.priceCents! - i.retailCents, 0)

  // Last 6 months, oldest → newest.
  const months: MonthProfit[] = Array.from({ length: 6 }, (_, k) => {
    const m = addMonths(monthKey(today), k - 5)
    const inMonth = sold.filter((i) => i.soldOn && monthKey(i.soldOn) === m)
    const [y, mm] = m.split("-").map(Number)
    return {
      month: m,
      label: new Date(y, mm - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" }).toUpperCase(),
      profitCents: inMonth.reduce((s, i) => s + profitCents(i)!, 0),
      sold: inMonth.length,
    }
  })

  const ranked = [...allSold].sort((a, b) => profitCents(b)! - profitCents(a)!)

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="ANALYTICS" action={{ label: "ADD ITEM", onClick: () => setAdding(true) }} />

      <section className="mx-auto w-full max-w-5xl px-4 pt-6 pb-14 sm:px-8">
        <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">SELLER ANALYTICS</h1>

        <div className="mt-4 grid grid-cols-2 gap-x-10 gap-y-6 md:grid-cols-3">
          <Stat value={signed(profit)} label={`EARNINGS · ${sold.length} SOLD`} className={tone(profit)} />
          <Stat value={formatMoney(revenue)} label="REVENUE" />
          <Stat value={cost ? pct((profit / cost) * 100) : "–"} label="RETURN ON COST" className={cost ? tone(profit) : "text-black/30 dark:text-white/30"} />
          <Stat value={sold.length ? signed(Math.round(profit / sold.length)) : "–"} label="AVG EARNINGS PER SALE" className={sold.length ? tone(profit) : "text-black/30 dark:text-white/30"} />
          <Stat value={formatMoney(inventory)} label={`IN INVENTORY · ${listed.length} LISTED`} />
          <Stat
            value={priced.length ? signed(potential) : "–"}
            label={`POTENTIAL EARNINGS · ${priced.length} PRICED`}
            className={priced.length ? tone(potential) : "text-black/30 dark:text-white/30"}
          />
        </div>

        <div className={`mt-10 ${card}`}>
          <p className={heading}>EARNINGS BY MONTH</p>
          <div className="mt-6">
            <ProfitByMonth data={months} />
          </div>
        </div>

        <div className={`mt-6 ${card}`}>
          <div className="flex items-center justify-between gap-4">
            <p className={heading}>SALES BY EARNINGS</p>
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => allSold.forEach((i) => i.hiddenFromAnalytics && updateSellerItem(i.id, { hiddenFromAnalytics: false }))}
                className={`${heading} hover:text-black dark:hover:text-white`}
              >
                {hiddenCount} HIDDEN · SHOW ALL
              </button>
            )}
          </div>
          {ranked.length === 0 ? (
            <p className="mt-6 pb-2 text-center text-[10px] tracking-widest text-black/30 dark:text-white/30">
              MARK A LISTING AS SOLD TO SEE IT HERE
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-black/5 dark:divide-white/5">
              {ranked.map((i) => {
                const p = profitCents(i)!
                const hidden = !!i.hiddenFromAnalytics
                // Hidden rows stay listed (so they can be turned back on) but fade out.
                const fade = `transition-opacity duration-200 ${hidden ? "opacity-35" : ""}`
                return (
                  <li key={i.id} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 py-2.5 sm:grid-cols-[auto_1fr_auto_auto_auto] sm:gap-4">
                    <span className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-md border border-black/10 bg-white dark:border-white/10 ${fade}`}>
                      {i.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.photo} alt="" className="h-full w-full object-contain" />
                      ) : (
                        <TagIcon className="h-4 w-4 text-black/20" />
                      )}
                    </span>
                    <span className={`min-w-0 ${fade}`}>
                      <span className="block truncate text-xs tracking-widest uppercase">{i.name}</span>
                      <span className="mt-0.5 block truncate whitespace-nowrap text-[10px] tabular-nums tracking-widest text-black/40 dark:text-white/40">
                        {formatMoney(i.retailCents)} → {formatMoney(i.priceCents!)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSellerItem(i.id, { hiddenFromAnalytics: !hidden })}
                      aria-pressed={!hidden}
                      aria-label={hidden ? `Include ${i.name} in analytics` : `Hide ${i.name} from analytics`}
                      title={hidden ? "Hidden from totals · click to include" : "Included in totals · click to hide"}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-black/30 transition-colors hover:bg-black/5 hover:text-black/60 dark:text-white/30 dark:hover:bg-white/10 dark:hover:text-white/60"
                    >
                      {hidden ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                    </button>
                    {/* Fixed width so the eye column lines up no matter how long the % is. */}
                    <span className={`hidden w-12 text-right text-[10px] tabular-nums tracking-widest sm:block ${tone(p)} ${fade}`}>
                      {i.retailCents ? pct((p / i.retailCents) * 100) : ""}
                    </span>
                    <span className={`text-right text-sm tabular-nums sm:w-24 ${tone(p)} ${fade}`}>
                      {signed(p)}
                      {/* Phones: % sits under the amount instead of its own column. */}
                      <span className="block text-[10px] tracking-widest sm:hidden">
                        {i.retailCents ? pct((p / i.retailCents) * 100) : ""}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      {adding && (
        <SellerItemModal
          onClose={() => setAdding(false)}
          onSave={(item: SellerItem) => {
            addSellerItem(item)
            setAdding(false)
          }}
        />
      )}
    </main>
  )
}
