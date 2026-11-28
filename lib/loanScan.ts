import { scheduleDates } from "./finance"
import { MONTHS, amountsIn, findCategory, findMerchant, findPaidWith, toLines, validDate } from "./receipt"
import type { CategoryId, Interval } from "./types"

// Reads a loan / pay-later screenshot (Affirm, Klarna, a lender's app…).
// Best case is a payment schedule — rows of "date … amount" — which gives the
// whole loan exactly. Otherwise it falls back to labels like "Monthly payment"
// and "Maturity date".

export type LoanGuess = {
  merchant?: string
  category?: CategoryId
  paidWith: string[]
  amountCents?: number
  startDate?: string
  endDate?: string
  interval: Interval
  /** Payments that land on a different day or amount than the regular schedule. */
  dateOverrides: Record<string, string>
  amountOverrides: Record<string, number>
  /** How many payments the schedule listed (0 = no schedule found). */
  payments: number
}

const MONTH_DATE = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/
const NUM_DATE = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?\b/

type Row = { m: number; d: number; y?: number; cents: number }

/** "September 1 … $33.71" → a row. Dates without a year get one later. */
function scheduleRows(lines: string[]): Row[] {
  const rows: Row[] = []
  for (const line of lines) {
    const l = line.toLowerCase()
    const cents = amountsIn(line).at(-1)
    if (!cents) continue
    const md = l.match(MONTH_DATE)
    const nd = md ? null : l.match(NUM_DATE)
    if (!md && !nd) continue
    const m = md ? MONTHS.indexOf(md[1]) + 1 : Number(nd![1])
    const d = Number(md ? md[2] : nd![2])
    const yy = md ? md[3] : nd![3]
    if (m < 1 || m > 12 || d < 1 || d > 31) continue
    rows.push({ m, d, y: yy ? (yy.length === 2 ? 2000 + Number(yy) : Number(yy)) : undefined, cents })
  }
  return rows
}

/** Fills in missing years, assuming the rows run in date order. */
function withYears(rows: Row[], today: string): string[] | null {
  const ys: (number | undefined)[] = rows.map((r) => r.y)
  let k = ys.findIndex((y) => y !== undefined)
  if (k < 0) {
    // No year anywhere: assume the first payment is the most recent one on or before today.
    const y = Number(today.slice(0, 4))
    const first = `${y}-${String(rows[0].m).padStart(2, "0")}-${String(rows[0].d).padStart(2, "0")}`
    ys[0] = first > today ? y - 1 : y
    k = 0
  }
  for (let i = k - 1; i >= 0; i--) ys[i] = ys[i + 1]! - (rows[i].m > rows[i + 1].m ? 1 : 0)
  for (let i = k + 1; i < rows.length; i++) ys[i] ??= ys[i - 1]! + (rows[i].m < rows[i - 1].m ? 1 : 0)
  const dates = rows.map((r, i) => validDate(ys[i]!, r.m, r.d))
  if (dates.some((d) => !d)) return null
  for (let i = 1; i < dates.length; i++) if (dates[i]! <= dates[i - 1]!) return null
  return dates as string[]
}

const days = (a: string, b: string) => Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 864e5)

function intervalFrom(dates: string[]): Interval {
  const gaps = dates.slice(1).map((d, i) => days(dates[i], d)).sort((a, b) => a - b)
  const g = gaps[Math.floor(gaps.length / 2)]
  return g <= 10 ? "WEEKLY" : g <= 20 ? "BIWEEKLY" : g <= 45 ? "MONTHLY" : "YEARLY"
}

/** Most common amount; on a tie, the one that comes last (later payments are the regular ones). */
function usualAmount(cents: number[]): number {
  const count = new Map<number, number>()
  for (const c of cents) count.set(c, (count.get(c) ?? 0) + 1)
  return [...count.entries()].reduce((best, e) => (e[1] >= best[1] ? e : best))[0]
}

function fromSchedule(rows: Row[], today: string) {
  const dates = withYears(rows, today)
  if (!dates) return null
  const interval = intervalFrom(dates)
  const amountCents = usualAmount(rows.map((r) => r.cents))
  const last = dates.at(-1)!
  // Monthly/yearly: run the regular schedule on the usual day of the month
  // (e.g. the 2nd), so only a one-off like a first payment on the 1st counts as moved.
  let startDate = dates[0]
  if (interval === "MONTHLY" || interval === "YEARLY") {
    const day = usualAmount(dates.map((d) => Number(d.slice(8))))
    const [y, m] = dates[0].split("-").map(Number)
    startDate = validDate(y, m, Math.min(day, new Date(y, m, 0).getDate())) ?? startDate
  }
  // Line the screenshot's payments up with the app's regular schedule and
  // record the ones that differ, so the loan matches the lender exactly.
  const regular = scheduleDates({ startDate, interval } as never, `${Number(last.slice(0, 4)) + 1}${last.slice(4)}`).slice(0, dates.length + 1)
  const dateOverrides: Record<string, string> = {}
  const amountOverrides: Record<string, number> = {}
  let endDate = last
  // Only if every payment is near its regular date; a row the reader skipped
  // would shift everything after it.
  const aligned = regular.length > dates.length && dates.every((d, i) => Math.abs(days(regular[i], d)) <= 5)
  if (aligned) {
    const n = dates.length
    // The final date must keep exactly n regular payments: at least the nth, before the (n+1)th.
    endDate = last >= regular[n - 1] && last < regular[n] ? last : regular[n - 1]
    dates.forEach((d, i) => {
      if (regular[i] !== d) dateOverrides[regular[i]] = d
      if (rows[i].cents !== amountCents) amountOverrides[regular[i]] = rows[i].cents
    })
  }
  return { amountCents, startDate: aligned ? startDate : dates[0], endDate, interval, dateOverrides, amountOverrides, payments: dates.length }
}

/** First money amount on a line matching `label`, or on the line after it. */
function labelled(lines: string[], label: RegExp, skip = /(?!)/): number | undefined {
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].toLowerCase()
    if (!label.test(l) || skip.test(l)) continue
    const c = amountsIn(lines[i])[0] ?? amountsIn(lines[i + 1] ?? "")[0]
    if (c) return c
  }
}

function labelledDate(lines: string[], label: RegExp, today: string): string | undefined {
  for (let i = 0; i < lines.length; i++) {
    if (!label.test(lines[i].toLowerCase())) continue
    for (const l of [lines[i], lines[i + 1] ?? ""]) {
      const rows = scheduleRows([`${l} 0.01`])
      if (!rows.length) continue
      const r = rows[0]
      if (r.y) return validDate(r.y, r.m, r.d)
      // No year: the next time that date comes around.
      const y = Number(today.slice(0, 4))
      const d = validDate(y, r.m, r.d)
      return d && d >= today ? d : validDate(y + 1, r.m, r.d)
    }
  }
}

const addMonthsISO = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number)
  const t = new Date(y, m - 1 + n, 1)
  const dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, dim)).padStart(2, "0")}`
}

function fromLabels(lines: string[], text: string, today: string) {
  const t = text.toLowerCase()
  const interval: Interval = /bi-?weekly|every\s*2\s*weeks/.test(t) ? "BIWEEKLY" : /\bweekly\b|every\s*week/.test(t) ? "WEEKLY" : "MONTHLY"
  const amountCents = labelled(lines, /(monthly|minimum|regular|scheduled|next|installment)\s*payment|payment\s*amount|amount\s*due|autopay|\bdue\b/, /balance|left|paid|interest|principal|total/)
  const startDate = labelledDate(lines, /next\s*payment|due\s*(date|on)?|autopay/, today)
  let endDate = labelledDate(lines, /maturity|payoff|final\s*payment|last\s*payment|loan\s*end|ends?\s*on/, today)
  // "12 payments left" / "Remaining term: 34 months".
  const left = t.match(/(\d{1,3})\s*(payments?|months?)\s*(left|remaining)|remaining\s*term:?\s*(\d{1,3})/)
  if (!endDate && startDate && left && interval === "MONTHLY") endDate = addMonthsISO(startDate, Number(left[1] ?? left[4]) - 1)
  return { amountCents, startDate, endDate, interval, dateOverrides: {}, amountOverrides: {}, payments: 0 }
}

export function parseLoan(text: string, today: string): LoanGuess {
  const lines = toLines(text)
  const rows = scheduleRows(lines)
  const plan = (rows.length >= 2 && fromSchedule(rows, today)) || fromLabels(lines, text, today)
  return { merchant: findMerchant(lines), category: findCategory(text), paidWith: findPaidWith(text), ...plan }
}

/** True when the text looks like a payment schedule rather than a receipt. */
export const looksLikeLoan = (text: string, today: string) => parseLoan(text, today).payments >= 3
