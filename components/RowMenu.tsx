"use client"

import { DotsIcon } from "./icons"

export type MenuAction = { label: string; onClick: () => void; danger?: boolean }

type Props = {
  label: string
  open: boolean
  onToggle: (open: boolean) => void
  actions: MenuAction[]
}

// ••• button + dropdown, same look as the wardrobe closet tiles' menu.
// Place inside a `relative` parent.
export function RowMenu({ label, open, onToggle, actions }: Props) {
  return (
    <span className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => onToggle(!open)}
        aria-label={label}
        aria-expanded={open}
        className="flex h-7 w-7 items-center justify-center rounded-full text-black/40 transition-colors duration-150 hover:bg-black/5 hover:text-black dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <DotsIcon />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close menu" onClick={() => onToggle(false)} className="fixed inset-0 z-30 cursor-default" />
          <div className="animate-fade-in absolute right-0 top-8 z-40 w-52 overflow-hidden rounded-lg border border-black/10 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-neutral-900">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  onToggle(false)
                  a.onClick()
                }}
                className={`block w-full px-3 py-2 text-left text-xs tracking-widest ${
                  a.danger
                    ? "text-red-500 hover:bg-red-500/10"
                    : "text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </>
      )}
    </span>
  )
}
