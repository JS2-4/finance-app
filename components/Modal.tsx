"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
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
  "flex-1 rounded-lg bg-black py-2 text-xs tracking-widest text-white transition-opacity active:opacity-80 disabled:opacity-50 dark:bg-neutral-200 dark:text-black"
export const secondaryBtn =
  "flex-1 rounded-lg border border-black/10 py-2 text-xs tracking-widest transition-colors hover:bg-black/[0.03] dark:border-white/10 dark:hover:bg-white/5"

const LEAVE_MS = 200
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

// The wardrobe app's popups, for every dialog here (globals.css: .popup-*).
//  · On a computer the page dims and the card rises a little past its size
//    and settles; its lines follow one after another.
//  · On a phone it's a sheet that rises from the bottom edge, with a grabber
//    along its top: dragging it down a little way, or flicking it, closes it.
//  · Its height glides when what's in it changes (e.g. ADD TRANSACTION going
//    from its choices to the form).
//  · Closed from outside it, with Escape, or by the drag, it sinks and fades
//    (on a phone, slides back down) rather than vanishing.
// Rendered into <body> via a portal so it's always full-screen, even when
// opened from inside the sliding ☰ drawer.
export function Modal({ title, onClose, onSubmit, width = "w-[480px]", headerRight, children }: Props) {
  const id = `modal-${title.replace(/\s+/g, "-").toLowerCase()}`
  const [leaving, setLeaving] = useState(false)
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current) }, [])

  function dismiss() {
    if (timer.current !== null) return
    if (still()) return onClose()
    setLeaving(true)
    timer.current = window.setTimeout(onClose, LEAVE_MS)
  }
  useEscape(dismiss)
  const drag = useSheetDrag(dismiss)

  return createPortal(
    <div
      data-leaving={leaving || undefined}
      className="popup-ground fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center sm:p-4"
      onClick={dismiss}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit?.(e)
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        // Full width on a phone; from 640px, the width asked for (e.g. w-[520px]).
        style={{ ...drag.style, ["--card-w" as string]: width.match(/^w-\[(.+)\]$/)?.[1] ?? "480px" }}
        className="popup-card flex max-h-[88dvh] w-full flex-col overflow-y-auto overscroll-contain rounded-t-[28px] bg-white shadow-lg sm:max-h-full sm:w-[var(--card-w)] sm:max-w-full sm:rounded-2xl dark:bg-neutral-900"
      >
        {/* Grabber + drag area on a phone. */}
        <div {...drag.handle} className="flex shrink-0 touch-none justify-center pt-2.5 pb-1 sm:hidden">
          <span aria-hidden className="block h-[5px] w-10 rounded-full bg-black/15 dark:bg-white/20" />
        </div>
        <SmoothHeight>
          <div className="popup-items flex flex-col gap-5 px-5 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:gap-6 sm:p-8">
            <div {...drag.handle} className="flex min-h-7 items-center justify-between gap-4">
              <h2 id={id} className="text-xs tracking-widest">{title}</h2>
              {headerRight}
            </div>
            {children}
          </div>
        </SmoothHeight>
      </form>
    </div>,
    document.body,
  )
}

/**
 * Dragging a phone's sheet down by its top closes it: past 120px, or flicked.
 * It follows the finger while held and springs back if let go short. Not from
 * a button or field (a tap there is still a tap), and not on a wider screen.
 */
function useSheetDrag(onClose: () => void) {
  const [offset, setOffset] = useState(0)
  const start = useRef<{ y: number; at: number } | null>(null)
  const end = (y: number) => {
    const from = start.current
    start.current = null
    setOffset(0)
    if (!from) return
    const moved = y - from.y
    const flicked = moved > 24 && moved / Math.max(1, performance.now() - from.at) > 0.6
    if (moved > 120 || flicked) onClose()
  }
  return {
    style: offset > 0 ? { translate: `0 ${offset}px`, transition: "none" } : undefined,
    handle: {
      onPointerDown(event: React.PointerEvent<HTMLElement>) {
        if (window.matchMedia("(min-width: 640px)").matches) return
        if ((event.target as Element).closest("button, a, input, select, textarea")) return
        start.current = { y: event.clientY, at: performance.now() }
        event.currentTarget.setPointerCapture(event.pointerId)
      },
      onPointerMove(event: React.PointerEvent<HTMLElement>) {
        if (start.current) setOffset(Math.max(0, event.clientY - start.current.y))
      },
      onPointerUp(event: React.PointerEvent<HTMLElement>) {
        end(event.clientY)
      },
      onPointerCancel() {
        start.current = null
        setOffset(0)
      },
    },
  }
}

/** Glides to its new height when what's in it changes. */
function SmoothHeight({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const [outside, inside] = [box.current, inner.current]
    if (!outside || !inside || typeof ResizeObserver === "undefined") return
    let height = inside.offsetHeight
    let gliding: Animation | null = null
    const watch = new ResizeObserver(() => {
      const next = inside.offsetHeight
      if (next === height) return
      // From wherever it's got to, if it's gliding already.
      const now = gliding?.playState === "running" ? outside.offsetHeight : height
      height = next
      gliding?.cancel()
      if (still()) return
      gliding = outside.animate([{ height: `${now}px` }, { height: `${next}px` }], { duration: 340, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" })
    })
    watch.observe(inside)
    return () => {
      watch.disconnect()
      gliding?.cancel()
    }
  }, [])
  return (
    <div ref={box} className="shrink-0 overflow-clip">
      <div ref={inner}>{children}</div>
    </div>
  )
}
