import type { Account } from "./accounts"
import { CATEGORIES, isIncome } from "./categories"
import type { CategorySummary, Entry, Subscription, Transaction } from "./types"

// ---------- dates ----------

/** "2026-10-02" -> "2026-10" */
export const monthKey = (isoDate: string) => isoDate.slice(0, 7)

/** Today as YYYY-MM-DD in the viewer's local timezone. */
export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/** Now as a local ISO datetime, YYYY-MM-DDTHH:MM:SS (no timezone suffix,
 *  so it compares correctly against todayISO() and other local dates). */
export function nowISO() {
  const d = new Date()
  const t = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":")
  return `${todayISO()}T${t}`
}

/** "2026-10" -> "2026-11" */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

const daysInMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number)
  return new Date(y, m, 0).getDate()
}

// ---------- recurring (subscriptions, loans, recurring income) ----------

const toDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d)
}
const fromDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** Every due date of a recurring item from its start through `through`
 *  (inclusive), stopping at its endDate if it has one. Monthly/yearly charges
 *  on the 29th–31st fall on the last day of shorter months. */
/** The regular schedule, ignoring any payments moved by hand. */
export function scheduleDates(sub: Subscription, through: string): string[] {
  const last = sub.endDate && sub.endDate < through ? sub.endDate : through
  const out: string[] = []
  if (sub.interval === "WEEKLY" || sub.interval === "BIWEEKLY") {
    const days = sub.interval === "WEEKLY" ? 7 : 14
    for (let d = toDate(sub.startDate); fromDate(d) <= last; d.setDate(d.getDate() + days)) out.push(fromDate(d))
    return out
  }
  const day = Number(sub.startDate.slice(8))
  const step = sub.interval === "MONTHLY" ? 1 : 12
  for (let m = monthKey(sub.startDate); ; m = addMonths(m, step)) {
    const date = `${m}-${String(Math.min(day, daysInMonth(m))).padStart(2, "0")}`
    if (date > last) break
    out.push(date)
  }
  return out
}

/** One payment: when it was scheduled, when it actually lands, and how much. */
export type Charge = { scheduled: string; date: string; amountCents: number }

/** Every payment through `through`, with single payments the user changed
 *  applied: moved ones (dateOverrides) at their new date and re-priced ones
 *  (amountOverrides) at their new amount. A loan's moved final payment still
 *  counts even if it now lands after the original final date. */
export function charges(sub: Subscription, through: string): Charge[] {
  const moved = sub.dateOverrides ?? {}
  const priced = sub.amountOverrides ?? {}
  const anyMoved = Object.keys(moved).length > 0
  return scheduleDates(sub, anyMoved ? (sub.endDate ?? through) : through)
    .map((scheduled) => ({
      scheduled,
      date: moved[scheduled] ?? scheduled,
      amountCents: priced[scheduled] ?? sub.amountCents,
    }))
    .filter((c) => c.date <= through)
    .sort((a, b) => a.date.localeCompare(b.date))
}

export const chargeDates = (sub: Subscription, through: string) => charges(sub, through).map((c) => c.date)

/** Every payment of something with an end date (a loan), changed ones included. */
export const allCharges = (sub: Subscription & { endDate: string }) => charges(sub, "9999-12-31")
export const allPayments = (sub: Subscription & { endDate: string }) => allCharges(sub).map((c) => c.date)

/** Next due date after `today`, or null if it has ended. */
export function nextChargeDate(sub: Subscription, today: string): string | null {
  const horizon = `${addMonths(monthKey(today), 13)}-01`
  return chargeDates(sub, horizon).find((d) => d > today) ?? null
}

function chargesThrough(sub: Subscription, throughMonth: string): Entry[] {
  return charges(sub, `${throughMonth}-${daysInMonth(throughMonth)}`).map(({ date, amountCents }) => ({
    id: `${sub.id}-${date}`,
    merchant: sub.merchant,
    amountCents,
    date,
    category: sub.category,
    accountId: sub.accountId,
    subscriptionId: sub.id,
    recurringAddedOn: sub.addedAt?.slice(0, 10),
  }))
}

/** Earlier parts of a recurring item that EDITs split off (oldest first). */
export function predecessors(sub: Subscription, all: Subscription[]): Subscription[] {
  const prev = all.find((s) => s.replacedBy === sub.id)
  return prev ? [...predecessors(prev, all), prev] : []
}

/** Rough monthly cost, for comparing weekly / biweekly / monthly / yearly side by side. */
export function monthlyEquivalent(sub: Subscription) {
  if (sub.interval === "WEEKLY") return Math.round((sub.amountCents * 52) / 12)
  if (sub.interval === "BIWEEKLY") return Math.round((sub.amountCents * 26) / 12)
  if (sub.interval === "YEARLY") return Math.round(sub.amountCents / 12)
  return sub.amountCents
}

export const INTERVAL_UNIT: Record<Subscription["interval"], string> = {
  WEEKLY: "WEEK",
  BIWEEKLY: "2 WEEKS",
  MONTHLY: "MONTH",
  YEARLY: "YEAR",
}

/** One-off transactions + every subscription charge, through `throughMonth`. */
export function allEntries(txns: Transaction[], subs: Subscription[], throughMonth: string): Entry[] {
  return [...txns, ...subs.flatMap((s) => chargesThrough(s, throughMonth))]
}

// ---------- month view ----------

/** Months the picker can show: anything with data, plus the current month. */
export function listMonths(txns: Transaction[], subs: Subscription[]): string[] {
  const set = new Set([...txns.map((t) => monthKey(t.date)), ...subs.map((s) => monthKey(s.startDate))])
  set.add(monthKey(todayISO()))
  const sorted = [...set].sort()
  // Fill gaps so the arrows step one month at a time.
  const out: string[] = []
  for (let m = sorted[0]; m <= sorted[sorted.length - 1]; m = addMonths(m, 1)) out.push(m)
  return out
}

/** Split a month's entries into spent (on or before today) and expected (after today). */
export function splitMonth(entries: Entry[], month: string, today = todayISO()) {
  const inMonth = entries.filter((e) => monthKey(e.date) === month)
  const byDate = (a: Entry, b: Entry) => b.date.localeCompare(a.date)
  return {
    spent: inMonth.filter((e) => e.date <= today).sort(byDate),
    expected: inMonth.filter((e) => e.date > today).sort((a, b) => a.date.localeCompare(b.date)),
  }
}

/** Per-category totals + entries (newest first). */
export function summarize(entries: Entry[]): CategorySummary[] {
  return CATEGORIES.map((category) => {
    const transactions = entries.filter((t) => t.category === category.id)
    const totalCents = transactions.reduce((sum, t) => sum + t.amountCents, 0)
    return { category, totalCents, transactions }
  })
}

export const sumCents = (entries: { amountCents: number }[]) => entries.reduce((s, e) => s + e.amountCents, 0)

/** Split into money out (spending categories) and money in (EARNED). */
export function inOut(entries: Entry[]) {
  const income = entries.filter(isIncome)
  const spending = entries.filter((e) => !isIncome(e))
  return { spending, income, out: sumCents(spending), in: sumCents(income) }
}

// ---------- balances ----------

/** Whether an entry moves this account's balance: same account, and either
 *  - a recurring charge dated on/after BOTH the day the account was added and
 *    the day the subscription/loan was added (backdated charges are history
 *    only — your typed-in balance already includes them), or
 *  - a one-off entered after the account was added. */
function affects(account: Account, e: Entry) {
  if (e.accountId !== account.id) return false
  if (e.subscriptionId) return e.date >= account.addedAt.slice(0, 10) && e.date >= (e.recurringAddedOn ?? "")
  return !!e.addedAt && e.addedAt >= account.addedAt
}

/** Debit: available after spending/deposits. Credit: owed after charges/payments. */
export function accountBalance(account: Account, entries: Entry[], through: string) {
  const mine = inOut(entries.filter((e) => e.date <= through && affects(account, e)))
  const charged = mine.out - mine.in
  const adjusted = (account.adjustments ?? [])
    .filter((a) => a.at.slice(0, 10) <= through)
    .reduce((sum, a) => sum + a.deltaCents, 0)
  return (account.type === "DEBIT" ? account.balanceCents - charged : account.balanceCents + charged) + adjusted
}

/** Totals across accounts counted in the total, as of a date: available (debit), owed (credit), net. */
export function balanceTotals(accounts: Account[], entries: Entry[], through: string) {
  let available = 0
  let owed = 0
  for (const a of accounts) {
    if (!a.includeInTotal) continue
    const b = accountBalance(a, entries, through)
    if (a.type === "DEBIT") available += b
    else owed += b
  }
  return { available, owed, net: available - owed }
}

/** Last day of the month containing `isoDate`. */
export const endOfMonth = (isoDate: string) => `${monthKey(isoDate)}-${daysInMonth(monthKey(isoDate))}`

// ---------- month-over-month ----------

/** Spending in `month` compared with the month before, as a whole percent.
 *  For the current month it compares like with like: this month so far vs
 *  last month through the same day. Null when last month had no spending. */
export function spendingChange(entries: Entry[], month: string, today = todayISO()) {
  const prev = addMonths(month, -1)
  const isCurrent = month === monthKey(today)
  const day = isCurrent ? Number(today.slice(8)) : 31
  const through = (m: string) => `${m}-${String(Math.min(day, daysInMonth(m))).padStart(2, "0")}`
  const spentIn = (m: string) =>
    sumCents(entries.filter((e) => !isIncome(e) && monthKey(e.date) === m && e.date <= through(m) && e.date <= today))
  const before = spentIn(prev)
  if (before === 0) return null
  return { pct: Math.round(((spentIn(month) - before) / before) * 100), prevMonth: prev, partial: isCurrent }
}

// ---------- formatting ----------

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
export const formatMoney = (cents: number) => usd.format(cents / 100)

/** "2026-10-02" -> "10/02/2026" (string math, so no timezone drift) */
export function formatDate(isoDate: string) {
  const [y, m, d] = isoDate.split("-")
  return `${m}/${d}/${y}`
}

/** "2026-10" -> "October 2026" */
export function formatMonth(month: string) {
  const [y, m] = month.split("-").map(Number)
  return new Date(y, m - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" })
}
