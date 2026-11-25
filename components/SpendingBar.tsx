import { formatMoney } from "@/lib/finance"

export type Segment = {
  id: string
  label: string
  color: string
  cents: number
  /** Drawn hatched — used for EXPECTED, which isn't spent yet. */
  striped?: boolean
}

type Props = {
  segments: Segment[]
  onSelect: (id: string) => void
}

const fill = (s: Segment) =>
  s.striped ? `repeating-linear-gradient(135deg, ${s.color} 0 3px, transparent 3px 6px)` : s.color

export function SpendingBar({ segments, onSelect }: Props) {
  const total = segments.reduce((sum, s) => sum + s.cents, 0)
  const pct = (cents: number) => (total ? (cents / total) * 100 : 0)

  return (
    <div>
      <div className="flex h-2.5 w-full gap-[3px] overflow-hidden rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
        {segments
          .filter((s) => s.cents > 0)
          .map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s.id)}
              title={`${s.label} · ${formatMoney(s.cents)}`}
              aria-label={`${s.label}, ${formatMoney(s.cents)}`}
              className="h-full transition-[width,opacity] duration-300 first:rounded-l-full last:rounded-r-full hover:opacity-80"
              style={{ width: `${pct(s.cents)}%`, background: fill(s) }}
            />
          ))}
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-10 gap-y-2">
        {segments.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onSelect(s.id)}
              className="flex items-center gap-2 text-[10px] tracking-widest text-black/60 transition-colors duration-200 hover:text-black dark:text-white/60 dark:hover:text-white"
            >
              <span className="h-2 w-2 rounded-[2px]" style={{ background: fill(s), outline: s.striped ? `1px solid ${s.color}` : undefined }} />
              {s.label}
              <span className="tabular-nums text-black/40 dark:text-white/40">{Math.round(pct(s.cents))}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
