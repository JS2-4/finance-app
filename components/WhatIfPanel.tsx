"use client"

import { useState } from "react"
import { EARNED } from "@/lib/categories"
import { formatDate, formatMoney, todayISO } from "@/lib/finance"
import { askingPrices, unrecordedSales, type SellerItem } from "@/lib/seller"
import { Switch } from "./Switch"
import { CheckIcon, ChevronDownIcon, PlusIcon, TagIcon } from "./icons"

export type WhatIfItem = {
  id: string
  name: string
  amountCents: number
  kind: "SPEND" | "INCOME"
  /** Added from SELLER HUB (tapping the item again removes it). */
  sellerItemId?: string
}

type Props = {
  items: WhatIfItem[]
  onAdd: (item: WhatIfItem) => void
  onRemove: (id: string) => void
  onClear: () => void
  throughEndOfMonth: boolean
  onThroughEndOfMonthChange: (on: boolean) => void
  /** e.g. "NOVEMBER" */
  monthName: string
  /** Change from now to end of month from EXPECTED items (negative = more going out). */
  netExpectedCents: number
  /** For the SELLER HUB picker: unrecorded recent sales + listed items with a price. */
  sellerItems: SellerItem[]
}

const field =
  "border border-black/10 bg-white px-2 py-2 text-sm text-black placeholder:text-black/30 dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:placeholder:text-white/30"

// Scratchpad for "can I afford this?": nothing here is saved or touches the
// real transactions/accounts. Toggle THROUGH END OF {MONTH} to start from the
// balance after this month's EXPECTED charges instead of today's.
export function WhatIfPanel({
  items, onAdd, onRemove, onClear, throughEndOfMonth, onThroughEndOfMonthChange, monthName, netExpectedCents, sellerItems,
}: Props) {
  const [sellerOpen, setSellerOpen] = useState(false)
  // Sold but not recorded as income yet, then listed items (at their lowest asking price).
  const sellerOptions = [
    ...unrecordedSales(sellerItems, todayISO()).map((i) => ({
      item: i,
      cents: i.priceCents!,
      note: `SOLD ${formatDate(i.soldOn!)} · NOT RECORDED`,
    })),
    ...sellerItems
      .filter((i) => i.status === "LISTED" && askingPrices(i).length > 0)
      .map((i) => {
        const prices = askingPrices(i)
        return { item: i, cents: prices[0], note: prices.length > 1 ? `LISTED · LOWEST OF ${prices.length} PRICES` : "LISTED · IF IT SELLS" }
      }),
  ]
  const net = items.reduce((sum, w) => sum + (w.kind === "SPEND" ? -w.amountCents : w.amountCents), 0)
  const addedFrom = new Map(items.filter((w) => w.sellerItemId).map((w) => [w.sellerItemId!, w.id]))

  function toggleSeller(item: SellerItem, cents: number) {
    const existing = addedFrom.get(item.id)
    if (existing) onRemove(existing)
    else onAdd({ id: crypto.randomUUID(), name: item.name, amountCents: cents, kind: "INCOME", sellerItemId: item.id })
  }

  const [name, setName] = useState("")
  const [amount, setAmount] = useState("")
  const [kind, setKind] = useState<WhatIfItem["kind"]>("SPEND")

  const amountCents = Math.round(parseFloat(amount.replace(/[$,\s]/g, "")) * 100)
  const valid = Number.isFinite(amountCents) && amountCents > 0

  function add(e: React.FormEvent) {
    e.preventDefault()
    if (!valid) return
    onAdd({ id: crypto.randomUUID(), name: name.trim() || (kind === "SPEND" ? "Purchase" : "Income"), amountCents, kind })
    setName("")
    setAmount("")
  }

  return (
    <div className="animate-fade-in tile-spotlight mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs tracking-widest">WHAT-IF</p>
        <Switch checked={throughEndOfMonth} onChange={onThroughEndOfMonthChange} className="text-[10px]">
          <span className="flex flex-col items-end text-right">
            THROUGH END OF {monthName}
            {netExpectedCents !== 0 && (
              <span className="text-black/30 dark:text-white/30">
                {netExpectedCents > 0 ? "+" : ""}
                {formatMoney(netExpectedCents)} EXPECTED
              </span>
            )}
          </span>
        </Switch>
      </div>

      <form onSubmit={add} className="mt-4 grid grid-cols-[1fr_7rem] gap-2 sm:grid-cols-[1fr_7rem_auto_auto]">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New laptop" aria-label="Name" className={field} />
        <span className="flex items-center border border-black/10 bg-white px-2 dark:border-white/10 dark:bg-neutral-900">
          <span className="text-sm text-black/40 dark:text-white/40">$</span>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="0.00"
            aria-label="Amount"
            className="w-full bg-transparent py-2 pl-1 text-sm tabular-nums text-black outline-none placeholder:text-black/30 dark:text-white dark:placeholder:text-white/30"
          />
        </span>
        <div className="flex">
          {(["SPEND", "INCOME"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`border px-3 text-[10px] tracking-widest transition-colors duration-150 first:border-r-0 ${
                kind === k
                  ? "border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
                  : "border-black/10 text-black/60 hover:text-black dark:border-white/10 dark:text-white/60 dark:hover:text-white"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={!valid}
          className="flex items-center justify-center gap-2 bg-black px-4 py-2 text-xs tracking-widest text-white disabled:opacity-50 dark:bg-neutral-200 dark:text-black"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          ADD
        </button>
      </form>

      <div className="mt-3">
        {/* Seller Hub picker on the left; net of everything added, under the ADD button's right edge. */}
        <div className="flex items-center justify-between gap-4">
          {sellerOptions.length > 0 ? (
            <button
              type="button"
              onClick={() => setSellerOpen((o) => !o)}
              aria-expanded={sellerOpen}
              className="flex items-center gap-2 text-[10px] tracking-widest text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white"
            >
              <TagIcon className="h-3 w-3" />
              ADD FROM SELLER HUB · {sellerOptions.length}
              <ChevronDownIcon className={`h-3 w-3 transition-transform duration-200 ${sellerOpen ? "rotate-180" : ""}`} />
            </button>
          ) : (
            <span />
          )}
          <NetTotal cents={net} />
        </div>
          {sellerOpen && sellerOptions.length > 0 && (
            <ul className="animate-fade-in mt-2 max-h-64 overflow-y-auto rounded-lg border border-black/10 bg-white dark:border-white/10 dark:bg-neutral-900">
              {sellerOptions.map(({ item, cents, note }) => {
                const added = addedFrom.has(item.id)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggleSeller(item, cents)}
                      aria-pressed={added}
                      className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
                        added ? "bg-black/[0.04] dark:bg-white/[0.06]" : "hover:bg-black/[0.03] dark:hover:bg-white/5"
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-black/10 bg-white dark:border-white/10">
                        {item.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.photo} alt="" className="h-full w-full object-contain" />
                        ) : (
                          <TagIcon className="h-4 w-4 text-black/20" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs tracking-widest uppercase">{item.name}</span>
                        <span className="mt-0.5 block truncate text-[10px] tracking-widest text-black/40 dark:text-white/40">{note}</span>
                      </span>
                      <span className="text-sm tabular-nums" style={{ color: EARNED.shade }}>
                        +{formatMoney(cents)}
                      </span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          added
                            ? "border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
                            : "border-black/20 text-transparent dark:border-white/20"
                        }`}
                      >
                        <CheckIcon className="h-3 w-3" />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
      </div>

      {items.length > 0 && (
        <ul className="mt-4 border-t border-black/10 dark:border-white/10">
          {items.map((it) => (
            <li key={it.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-2.5">
              <span className="truncate text-xs tracking-widest uppercase text-black/70 dark:text-white/70">{it.name}</span>
              <span className="text-[13px] tabular-nums">
                {it.kind === "SPEND" ? "−" : "+"}
                {formatMoney(it.amountCents)}
              </span>
              <button
                type="button"
                onClick={() => onRemove(it.id)}
                aria-label={`Remove ${it.name}`}
                className="flex h-6 w-6 items-center justify-center rounded-full text-black/40 hover:bg-black/5 hover:text-black dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <PlusIcon className="h-3.5 w-3.5 rotate-45" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center justify-between text-[10px] tracking-widest text-black/40 dark:text-white/40">
        <span>NOT SAVED · JUST FOR PLANNING</span>
        {items.length > 0 && (
          <button type="button" onClick={onClear} className="hover:text-black dark:hover:text-white">
            CLEAR ALL
          </button>
        )}
      </div>
    </div>
  )
}

/** Net of the what-if items: green if up, grey at zero, red if down. The minus
 *  sign hangs outside the number so the digits never shift when it appears. */
function NetTotal({ cents }: { cents: number }) {
  const tone =
    cents > 0 ? "text-green-600 dark:text-green-500" : cents < 0 ? "text-red-500" : "text-black/30 dark:text-white/30"
  return (
    <span className={`relative text-sm tabular-nums ${tone}`} aria-label={`What-if total ${cents < 0 ? "minus " : ""}${formatMoney(Math.abs(cents))}`}>
      {cents < 0 && <span className="absolute right-full pr-px">-</span>}
      {formatMoney(Math.abs(cents))}
    </span>
  )
}
