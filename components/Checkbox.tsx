import { CheckIcon } from "./icons"

type Props = {
  checked: boolean
  onChange: (checked: boolean) => void
  children: React.ReactNode
}

// Square black check, used by REMOVE ACCOUNT and ADD ACCOUNT.
export function Checkbox({ checked, onChange, children }: Props) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-xs tracking-widest text-black/70 dark:text-white/70">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center border transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-black/30 ${
          checked
            ? "border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
            : "border-black/30 dark:border-white/30"
        }`}
      >
        {checked && <CheckIcon className="h-3 w-3" />}
      </span>
      {children}
    </label>
  )
}
