type Props = {
  checked: boolean
  onChange: (checked: boolean) => void
  children: React.ReactNode
  className?: string
}

// Same switch as the wardrobe app's ADD ITEM toggle.
export function Switch({ checked, onChange, children, className = "" }: Props) {
  return (
    <label className={`flex cursor-pointer items-center gap-3 text-xs tracking-widest text-black/60 dark:text-white/60 ${className}`}>
      {children}
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-black/30 ${
          checked ? "bg-black dark:bg-neutral-200" : "bg-black/15 dark:bg-white/15"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 dark:bg-neutral-900 ${
            checked ? "translate-x-4" : ""
          }`}
        />
      </span>
    </label>
  )
}
