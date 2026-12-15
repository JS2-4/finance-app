import type { Account } from "./accounts"
import type { SavedState } from "./persist"
import type { SellerItem } from "./seller"
import type { TrackedPackage, Tracking } from "./tracking"
import type { CategoryId, Subscription, Transaction } from "./types"

// Made-up data for a first look around: about three months of spending, a
// paycheck, subscriptions, two loans, a few resale listings and packages.
// Dates are worked out from today, so it always looks current.
//
// Every id starts with "sample-", which is how CLEAR SAMPLE DATA removes it
// without touching anything you added, and how package tracking knows never
// to send its made-up tracking numbers to the carrier service.
export const SAMPLE_PREFIX = "sample-"
export const isSample = (id: string) => id.startsWith(SAMPLE_PREFIX)

/** True when there is nothing saved at all, the only time sample data is offered. */
export function isEmptyState(s: Omit<SavedState, "version">) {
  return !s.transactions.length && !s.subscriptions.length && !s.accounts.length && !s.sellerItems.length && !s.packages?.length
}

// Small seeded random, so every visitor gets the same sample.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
function shift(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number)
  return iso(new Date(y, m - 1, d + days))
}
function monthStart(date: string, monthsBack: number, day = 1) {
  const [y, m] = date.split("-").map(Number)
  return iso(new Date(y, m - 1 - monthsBack, day))
}
function addMonthsTo(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number)
  return iso(new Date(y, m - 1 + n, d))
}

const PLACES: Record<CategoryId, [string, number, number][]> = {
  food: [
    ["Safeway", 1800, 6400], ["Campus Café", 450, 1100], ["Taqueria Vallarta", 1100, 1900], ["Pho Mai", 1400, 2200],
    ["Philz Coffee", 500, 750], ["Trader Joe's", 2200, 5800], ["Pizza My Heart", 900, 1600], ["Boba Guys", 600, 850],
  ],
  transport: [["Shell", 3200, 5200], ["Lyft", 900, 2400], ["Parking", 300, 1200]],
  entertainment: [["Movie night", 1400, 1900], ["Bowling", 2000, 3200], ["Steam", 999, 2999], ["Concert tickets", 4500, 8800]],
  shopping: [["Uniqlo", 1990, 5990], ["Thrift store", 800, 3500], ["Target", 1200, 4800], ["Bookshop", 1500, 3200]],
  other: [["Laundry", 300, 900], ["Haircut", 2500, 3500], ["Pharmacy", 800, 2400]],
}
// Purchases per 30 days.
const PER_MONTH: Record<CategoryId, number> = { food: 20, transport: 5, entertainment: 3, shopping: 3, other: 2 }

/** `today` is YYYY-MM-DD and `now` a local ISO datetime (see todayISO / nowISO). */
export function makeSample(today: string, now: string): Omit<SavedState, "version"> {
  const rand = random(28)
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)]
  const id = (kind: string, n: number | string) => `${SAMPLE_PREFIX}${kind}-${n}`
  const start = monthStart(today, 2)
  const added = `${start}T09:00:00`

  const accounts: Account[] = [
    { id: id("acct", "checking"), institutionId: "chase", type: "DEBIT", balanceCents: 241250, addedAt: added, includeInTotal: true },
    { id: id("acct", "card"), institutionId: "discover", type: "CREDIT", balanceCents: 18420, addedAt: added, includeInTotal: true },
    { id: id("acct", "savings"), institutionId: "other", customName: "Savings", type: "DEBIT", balanceCents: 520000, addedAt: added, includeInTotal: false },
  ]
  const [checking, card] = accounts.map((a) => a.id)

  const transactions: Transaction[] = []
  const add = (t: Omit<Transaction, "id" | "addedAt">) => {
    const txn = { ...t, id: id("txn", transactions.length + 1), addedAt: `${t.date}T18:00:00` }
    transactions.push(txn)
    return txn
  }
  const days = Math.max(1, Math.round((Date.parse(today) - Date.parse(start)) / 86400000))
  for (const category of Object.keys(PER_MONTH) as CategoryId[]) {
    const count = Math.round((PER_MONTH[category] * days) / 30)
    for (let i = 0; i < count; i++) {
      const [merchant, lo, hi] = pick(PLACES[category])
      add({
        merchant,
        amountCents: Math.round((lo + rand() * (hi - lo)) / 5) * 5,
        date: shift(start, Math.floor(rand() * (days + 1))),
        category,
        accountId: pick([checking, card, card]),
      })
    }
  }
  const tracked = (t: Omit<Tracking, "checkedAt">): Tracking => ({ ...t, checkedAt: now })
  add({
    merchant: "Work boots", amountCents: 8900, date: shift(today, -3), category: "shopping", accountId: card,
    tracking: tracked({ number: "1Z999AA10123456784", status: "in_transit", detail: "Departed facility", location: "Oakland, CA", eta: shift(today, 2) }),
  })
  add({
    merchant: "Wool beanie", amountCents: 2200, date: shift(today, -6), category: "shopping", accountId: card,
    tracking: tracked({ number: "9400111899562837410054", status: "delivered", detail: "Delivered, in mailbox", location: "Santa Cruz, CA", deliveredOn: shift(today, -2) }),
  })
  add({ merchant: "Uniqlo refund", amountCents: -1990, date: shift(today, -24), category: "shopping", accountId: card })

  const sub = (s: Omit<Subscription, "id" | "addedAt">, n: string): Subscription => ({ ...s, id: id("sub", n), addedAt: added })
  const laptopStart = monthStart(today, 3)
  const bikeStart = monthStart(today, 1, 10)
  const subscriptions: Subscription[] = [
    sub({ merchant: "Paycheck", amountCents: 68000, category: "earned", accountId: checking, startDate: shift(start, 1), interval: "BIWEEKLY" }, "pay"),
    sub({ merchant: "Music streaming", amountCents: 1199, category: "entertainment", accountId: card, startDate: monthStart(today, 9, 18), interval: "MONTHLY" }, "music"),
    sub({ merchant: "Phone plan", amountCents: 3500, category: "other", accountId: checking, startDate: monthStart(today, 7, 20), interval: "MONTHLY" }, "phone"),
    sub({ merchant: "Gym", amountCents: 2999, category: "other", accountId: card, startDate: monthStart(today, 4, 5), interval: "MONTHLY" }, "gym"),
    sub({ merchant: "Cloud storage", amountCents: 299, category: "other", accountId: card, startDate: monthStart(today, 10, 22), interval: "MONTHLY" }, "cloud"),
    sub({ merchant: "Laptop (pay later)", amountCents: 9167, category: "shopping", accountId: checking, startDate: laptopStart, interval: "MONTHLY", isLoan: true, endDate: addMonthsTo(laptopStart, 11) }, "laptop"),
    sub({ merchant: "Bike", amountCents: 4500, category: "transport", accountId: card, startDate: bikeStart, interval: "MONTHLY", isLoan: true, endDate: addMonthsTo(bikeStart, 5) }, "bike"),
  ]

  const item = (n: string, name: string, photo: string, retailCents: number, daysAgo: number, rest: Partial<SellerItem>): SellerItem => ({
    id: id("item", n), name, photo: `/sample/${photo}.jpg`, retailCents, addedAt: `${shift(today, -daysAgo)}T12:00:00`, status: "LISTED", ...rest,
  })
  const sold = (cents: number, daysAgo: number): Partial<SellerItem> => ({ status: "SOLD", priceCents: cents, soldOn: shift(today, -daysAgo) })
  const listed = (...prices: number[]): Partial<SellerItem> => ({
    status: "LISTED", priceCents: Math.min(...prices), listings: prices.map((priceCents, i) => ({ id: id("listing", `${prices.join("-")}-${i}`), priceCents })),
  })
  const sellerItems: SellerItem[] = [
    item("jacket", "Tan chore jacket", "chore-jacket", 3000, 20, {
      ...sold(6500, 8),
      tracking: tracked({ number: "9405511899223344556677", status: "out_for_delivery", detail: "Out for delivery", location: "Portland, OR", eta: today }),
    }),
    item("hoodie", "Navy zip hoodie", "navy-hoodie", 2500, 45, sold(4800, 27)),
    item("overcoat", "Black overcoat", "overcoat", 4000, 80, sold(9000, 62)),
    item("cargos", "Olive cargo pants", "cargo-pants", 1800, 100, sold(4200, 85)),
    item("denim", "Vintage denim", "denim", 2500, 30, listed(6000, 5800)),
    item("longsleeve", "Cream long sleeve", "long-sleeve", 1200, 14, listed(2800)),
    item("sage", "Sage zip hoodie", "sage-hoodie", 2200, 10, listed(5200, 4900)),
  ]
  // Sales are recorded as income, except the newest, left for WHAT-IF to offer.
  for (const s of sellerItems) {
    if (s.status !== "SOLD" || s.tracking) continue
    const t = add({ merchant: `Sold: ${s.name}`, amountCents: s.priceCents!, date: s.soldOn!, category: "earned", accountId: checking, sellerItemId: s.id })
    s.linkedTransactionId = t.id
  }

  const packages: TrackedPackage[] = [
    { id: id("pkg", "case"), direction: "incoming", name: "Phone case", tracking: tracked({ number: "TBA123456789012", status: "label_created" }), addedAt: `${shift(today, -1)}T20:00:00` },
  ]

  return { transactions, subscriptions, accounts, sellerItems, packages }
}
