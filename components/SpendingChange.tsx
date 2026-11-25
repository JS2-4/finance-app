import { formatMonth } from "@/lib/finance"
import { TrendDownIcon, TrendUpIcon } from "./icons"

type Props = { change: { pct: number; prevMonth: string; partial: boolean } | null }

// Under SPENT: down vs last month = green ↘, up = red ↗, no last-month data = grey "–".
export function SpendingChange({ change }: Props) {
  if (!change) {
    return (
      <p className="mt-1 text-[10px] tracking-widest text-black/30 dark:text-white/30" title="No spending last month to compare">
        –
      </p>
    )
  }
  const { pct, prevMonth, partial } = change
  const prevName = formatMonth(prevMonth).split(" ")[0].slice(0, 3).toUpperCase()
  const title = partial ? `Compared with ${formatMonth(prevMonth)} through the same day` : `Compared with ${formatMonth(prevMonth)}`
  const tone = pct < 0 ? "text-green-600 dark:text-green-500" : pct > 0 ? "text-red-500" : "text-black/40 dark:text-white/40"
  const Icon = pct < 0 ? TrendDownIcon : TrendUpIcon

  return (
    <p className="mt-1 flex items-center gap-1.5 text-[10px] tracking-widest" title={title}>
      <span className={`flex items-center gap-1 tabular-nums ${tone}`}>
        {pct !== 0 && <Icon className="h-3.5 w-3.5" />}
        {Math.abs(pct)}%
      </span>
      <span className="text-black/40 dark:text-white/40">VS {prevName}</span>
    </p>
  )
}
