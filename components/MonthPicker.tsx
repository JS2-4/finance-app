import { formatMonth } from "@/lib/finance"
import { ChevronLeftIcon, ChevronRightIcon } from "./icons"

type Props = {
  months: string[]
  value: string
  onChange: (month: string) => void
}

const arrow =
  "px-2 py-2 text-black/60 transition-colors duration-200 hover:text-black disabled:text-black/15 dark:text-white/60 dark:hover:text-white dark:disabled:text-white/15"

export function MonthPicker({ months, value, onChange }: Props) {
  const i = months.indexOf(value)
  const prev = months[i - 1]
  const next = months[i + 1]

  return (
    <div className="flex items-center border border-black/10 dark:border-white/10">
      <button type="button" aria-label="Previous month" disabled={!prev} onClick={() => prev && onChange(prev)} className={arrow}>
        <ChevronLeftIcon className="h-4 w-4" />
      </button>
      <span className="w-36 text-center text-xs tracking-widest uppercase">{formatMonth(value)}</span>
      <button type="button" aria-label="Next month" disabled={!next} onClick={() => next && onChange(next)} className={arrow}>
        <ChevronRightIcon className="h-4 w-4" />
      </button>
    </div>
  )
}
