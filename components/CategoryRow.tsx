import { formatDate, formatMoney } from "@/lib/finance"
import { EARNED, categoryMeta, isIncome, isMoneyIn } from "@/lib/categories"
import type { Entry } from "@/lib/types"
import { ChevronDownIcon, RepeatIcon } from "./icons"
import { categoryIcons } from "./categoryIcons"

type Props = {
  id: string
  label: string
  color: string
  Icon: (p: { className?: string }) => React.ReactNode
  /** Right-hand total, already formatted. */
  total: React.ReactNode
  entries: Entry[]
  index: number
  open: boolean
  onToggle: () => void
  /** Map account id -> display name, for the "paid with" column. */
  accountNames: Record<string, string>
  /** EXPECTED mixes categories, so each entry shows its category icon. */
  showEntryCategory?: boolean
  emptyLabel?: string
  /** Click an entry to edit it. */
  onEntryClick?: (e: Entry) => void
}

/** "+$800.00" for income or a credit, "$12.00" for spending. */
export const signedMoney = (e: Entry) => `${isMoneyIn(e) ? "+" : ""}${formatMoney(Math.abs(e.amountCents))}`

// Card treatment is the closet tile's: rounded-xl, hairline black/10 border,
// 2% fill, and the same tile-spotlight gradient.
export function CategoryRow({
  id, label, color, Icon, total, entries, index, open, onToggle, accountNames, showEntryCategory, emptyLabel = "NO TRANSACTIONS", onEntryClick,
}: Props) {
  const panelId = `panel-${id}`

  return (
    <li
      id={`row-${id}`}
      className="animate-fade-in-up tile-spotlight rounded-xl border border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.02]"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-4 px-4 py-4 text-left sm:px-5"
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-white dark:bg-neutral-900"
          style={{ color, borderColor: color }}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <span className="flex-1 truncate text-xs tracking-widest">{label}</span>
        <span className="text-sm tabular-nums">{total}</span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-black/40 transition-transform duration-200 dark:text-white/40 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul id={panelId} className="animate-fade-in border-t border-black/10 px-4 py-2 dark:border-white/10 sm:px-5">
          {entries.length === 0 && (
            <li className="py-3 text-xs tracking-widest text-black/40 dark:text-white/40 sm:pl-[3.25rem]">{emptyLabel}</li>
          )}
          {entries.map((t) => {
            const cat = categoryMeta(t.category)
            const CatIcon = categoryIcons[t.category]
            const paidWith = t.accountId ? (accountNames[t.accountId] ?? "REMOVED ACCOUNT") : "CASH"
            return (
              <li
                key={t.id}
                onClick={onEntryClick ? () => onEntryClick(t) : undefined}
                title={onEntryClick ? "Click to edit" : undefined}
                className={`grid grid-cols-[1fr_auto_auto] items-center gap-6 py-2.5 sm:pl-[3.25rem] ${
                  onEntryClick ? "-mx-2 cursor-pointer rounded-md px-2 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/5" : ""
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {showEntryCategory && (
                    <span title={cat.label} style={{ color: cat.shade }}>
                      <CatIcon className="h-3.5 w-3.5" />
                    </span>
                  )}
                  <span className="truncate text-xs tracking-widest uppercase text-black/70 dark:text-white/70">
                    {t.merchant}
                  </span>
                  {t.subscriptionId && (
                    <span title="Repeats" className="text-black/40 dark:text-white/40">
                      <RepeatIcon className="h-3 w-3" />
                    </span>
                  )}
                  <span className="hidden truncate text-[10px] tracking-widest uppercase text-black/30 dark:text-white/30 sm:inline">
                    · {paidWith}
                  </span>
                </span>
                <span className="text-[13px] tabular-nums" style={isIncome(t) ? { color: cat.shade } : isMoneyIn(t) ? { color: EARNED.shade } : undefined}>
                  {signedMoney(t)}
                </span>
                <span className="w-20 text-right text-xs tabular-nums text-black/40 dark:text-white/40">
                  {formatDate(t.date)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}
