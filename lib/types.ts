import type { Tracking } from "./tracking"
/** Spending categories. */
export type CategoryId = "food" | "transport" | "entertainment" | "shopping" | "other"
/** Spending categories + EARNED (money in). An entry is income iff its category is "earned". */
export type EntryCategory = CategoryId | "earned"

export type Category = {
  id: EntryCategory
  label: string
  /** Category colour: bar segment, legend swatch, icon + icon outline. */
  shade: string
}

/** A one-off expense or income. Dated in the future = shows under EXPECTED until that day. */
export type Transaction = {
  id: string
  merchant: string
  /** Cents, so money math never touches floats. Negative in a spending
   *  category = a credit (money back, e.g. a refund or an upward balance
   *  adjustment): it lowers that category's spending. */
  amountCents: number
  /** YYYY-MM-DD */
  date: string
  category: EntryCategory
  /** Account it was paid with / deposited to; undefined = cash. */
  accountId?: string
  /** When it was entered (ISO datetime). Only expenses entered after an
   *  account was added move that account's balance — older ones are assumed
   *  to already be reflected in the balance you typed in. */
  addedAt?: string
  /** SHOPPING: the package on its way to you (shows under TRACKING › INCOMING). */
  tracking?: Tracking
  /** The SELLER HUB sale this income was recorded from. */
  sellerItemId?: string
}

export type Interval = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY"

/** Anything that repeats: a subscription, a loan payment, or recurring income
 *  (category "earned", e.g. a paycheck). Each due date becomes an entry
 *  automatically: past/today = spent/earned, later this month = expected. */
export type Subscription = {
  id: string
  merchant: string
  amountCents: number
  category: EntryCategory
  accountId?: string
  /** First charge, YYYY-MM-DD. Weekly/biweekly repeat every 7/14 days; monthly/yearly
   *  land on the same day (clamped to the month's last day). */
  startDate: string
  interval: Interval
  /** Loans show on the LOANS tab instead of SUBSCRIPTIONS. */
  isLoan?: boolean
  /** SHOPPING: the package on its way to you, e.g. a pay-later purchase
   *  (shows under TRACKING › INCOMING). */
  tracking?: Tracking
  /** Last charge (inclusive). Required for loans; set when a subscription is ended. */
  endDate?: string
  /** When it was entered (ISO datetime). Charges dated before this day are
   *  history only — they're already reflected in your account balances. */
  addedAt?: string
  /** Single payments moved to another day: scheduled date -> actual date. */
  dateOverrides?: Record<string, string>
  /** Single payments with a different amount: scheduled date -> cents. */
  amountOverrides?: Record<string, number>
  /** Set when an EDIT split this into an old part (past charges, kept for
   *  history) and a new one; the old part is hidden from the lists. */
  replacedBy?: string
}

/** A transaction or one charge of a subscription, ready to display. */
export type Entry = Transaction & {
  subscriptionId?: string
  /** For recurring charges: the day the recurring item was added. */
  recurringAddedOn?: string
}

export type CategorySummary = {
  category: Category
  totalCents: number
  transactions: Entry[]
}
