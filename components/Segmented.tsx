// Joined button group (EXPENSE | INCOME, WEEKLY | MONTHLY | YEARLY, …).
export function Segmented<T extends string>({
  options, value, onChange, small, fill,
}: { options: readonly T[]; value: T; onChange: (v: T) => void; small?: boolean; /** Stretch to the row's width (phones). */ fill?: boolean }) {
  return (
    <div className={`flex ${fill ? "w-full sm:w-auto" : ""}`}>
      {options.map((o, i) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          aria-pressed={value === o}
          className={`border ${small ? "px-3 py-1.5 text-[10px]" : "px-4 py-2 text-xs"} ${
            // fill: share the row's width, with tighter letter spacing on phones so long labels fit
            fill ? "min-w-0 flex-1 !px-1 tracking-wide sm:flex-none sm:!px-3 sm:tracking-widest" : "tracking-widest"
          } transition-colors duration-150 ${i > 0 ? "-ml-px" : ""} ${i === 0 ? "rounded-l-lg" : ""} ${i === options.length - 1 ? "rounded-r-lg" : ""} ${
            value === o
              ? "relative z-10 border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
              : "border-black/10 text-black/60 hover:text-black dark:border-white/10 dark:text-white/60 dark:hover:text-white"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  )
}
