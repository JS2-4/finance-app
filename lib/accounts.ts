export type AccountType = "CREDIT" | "DEBIT"

export type Account = {
  id: string
  institutionId: string
  /** Only used when institutionId is "other". */
  customName?: string
  type: AccountType
  /** Balance typed in when the account was added. Debit: available. Credit: owed. Cents. */
  balanceCents: number
  /** ISO datetime the account was added. */
  addedAt: string
  /** Counted in the OVERVIEW balance. Off for accounts you want to track
   *  but keep separate (e.g. savings you don't spend from). */
  includeInTotal: boolean
  /** Corrections from ADJUST BALANCE: on `at` (ISO datetime) the balance was
   *  moved by `deltaCents` so it matched the bank. Positive = higher balance
   *  (more available for debit, more owed for credit). */
  adjustments?: { at: string; deltaCents: number }[]
}

// Starts empty — everything comes from ADD ACCOUNT.
export const ACCOUNTS: Account[] = []
