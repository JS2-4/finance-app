"use client"

import { createPortal } from "react-dom"
import { useEscape } from "./useEscape"

type Props = {
  title: string
  onClose: () => void
  onSubmit?: (e: React.FormEvent) => void
  width?: string
  /** Shown at the right end of the title row. */
  headerRight?: React.ReactNode
  children: React.ReactNode
}

export const primaryBtn =
  "flex-1 rounded-lg bg-black py-2 text-xs tracking-widest text-white disabled:opacity-50 dark:bg-neutral-200 dark:text-black"
export const secondaryBtn = "flex-1 rounded-lg border border-black/10 py-2 text-xs tracking-widest dark:border-white/10"

// Panel styling matches the wardrobe app's ADD ITEM / DELETE ITEM dialogs.
// Click outside or Escape closes. Rendered into <body> via a portal so it's
// always full-screen, even when opened from inside the sliding ☰ drawer
// (a transformed parent would otherwise trap position:fixed inside it).
export function Modal({ title, onClose, onSubmit, width = "w-[480px]", headerRight, children }: Props) {
  useEscape(onClose)
  const id = `modal-${title.replace(/\s+/g, "-").toLowerCase()}`

  return createPortal(
    <div className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(e)
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={`flex max-h-full max-w-full flex-col gap-5 overflow-y-auto rounded-2xl bg-white p-5 sm:gap-6 sm:p-8 shadow-lg dark:bg-neutral-900 ${width}`}
      >
        <div className="flex min-h-7 items-center justify-between gap-4">
          <h2 id={id} className="text-xs tracking-widest">{title}</h2>
          {headerRight}
        </div>
        {children}
      </form>
    </div>,
    document.body,
  )
}
