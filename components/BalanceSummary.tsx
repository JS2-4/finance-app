import { formatMoney } from "@/lib/finance"

export type Totals = { available: number; owed: number; net: number }
export type BalanceView = "BALANCE" | "WHAT-IF"

type Props = {
  view: BalanceView
  onViewChange: (view: BalanceView) => void
  current: Totals
  /** Only used in WHAT-IF: the balance the scenario starts from, and the result. */
  whatIf: { start: number; startLabel: string; result: number; count: number }
  hasAccounts: boolean
}

const tab = (active: boolean) =>
  `relative pb-1 text-[10px] tracking-widest transition-colors duration-200 ${
    active ? "text-black dark:text-white" : "text-black/30 hover:text-black/60 dark:text-white/30 dark:hover:text-white/60"
  }`

// Net balance = debit available − credit owed, across accounts marked
// "include in total". WHAT-IF swaps in the scenario result; its controls live
// in <WhatIfPanel> below the header row.
export function BalanceSummary({ view, onViewChange, current, whatIf, hasAccounts }: Props) {
  const net = view === "BALANCE" ? current.net : whatIf.result

  return (
    <div>
      <div className="flex gap-5">
        {(["BALANCE", "WHAT-IF"] as const).map((v) => (
          <button key={v} type="button" onClick={() => onViewChange(v)} aria-pressed={view === v} className={tab(view === v)}>
            {v}
            <span
              className={`absolute inset-x-0 -bottom-0.5 h-px origin-center bg-black transition-transform duration-300 dark:bg-white ${
                view === v ? "scale-x-100" : "scale-x-0"
              }`}
            />
          </button>
        ))}
      </div>
      <p className="mt-3 text-2xl font-light tabular-nums sm:text-3xl">{formatMoney(net)}</p>
      <p className="mt-1 text-[10px] tracking-widest uppercase text-black/40 dark:text-white/40">
        {view === "BALANCE" ? (
          hasAccounts ? (
            <>{formatMoney(current.available)} available · {formatMoney(current.owed)} owed</>
          ) : (
            "Add an account to track your balance"
          )
        ) : (
          <>
            From {formatMoney(whatIf.start)} {whatIf.startLabel}
            {whatIf.count > 0 && <> · {formatMoney(whatIf.result - whatIf.start)} what-if</>}
          </>
        )}
      </p>
    </div>
  )
}
