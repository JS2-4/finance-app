"use client"

import Link from "next/link"
import { useLayoutEffect, useRef, useState } from "react"
import { useSmallBar } from "./useSmallBar"
import { TagIcon, TruckIcon, WalletIcon } from "./icons"

// On a phone, the way between the app's sections, as in the wardrobe app: a
// pill of glass floating over the bottom of the page with OVERVIEW and
// TRANSACTIONS, the add button in the middle, then SELLER HUB and TRACKING.
// SUBSCRIPTIONS, LOANS and ACCOUNTS light up OVERVIEW and are reached from ☰,
// which phones keep for them.
//
// The section you're on has a smaller pill behind its icon, which slides to
// the next one as you tap it, and the whole bar gives a little with it. The
// add button is the page's own add action (ADD TRANSACTION, ADD ITEM…). It's
// 15% smaller while you scroll down (./useSmallBar.ts).
//
// Header renders it on every page, so each page draws a new bar; module
// variables carry the pill and the give from one page's bar to the next.

export type NavSpot = "overview" | "transactions" | "seller" | "tracking"

const floats = "bottom-[max(10px,calc(env(safe-area-inset-bottom,0px)-14px))]"

const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-6 w-6">
    <path d="M9 6.5h11M9 12h11M9 17.5h11" />
    <circle cx="4.75" cy="6.5" r="0.9" />
    <circle cx="4.75" cy="12" r="0.9" />
    <circle cx="4.75" cy="17.5" r="0.9" />
  </svg>
)

// `at`: which of the bar's five places it has. The add button has the third.
const SPOTS: { spot: NavSpot; at: number; href: string; label: string; icon: React.ReactNode }[] = [
  { spot: "overview", at: 0, href: "/", label: "OVERVIEW", icon: <WalletIcon className="h-6 w-6" /> },
  { spot: "transactions", at: 1, href: "/transactions", label: "TRANSACTIONS", icon: <ListIcon /> },
  { spot: "seller", at: 3, href: "/seller-hub", label: "SELLER HUB", icon: <TagIcon className="h-6 w-6" /> },
  { spot: "tracking", at: 4, href: "/tracking", label: "TRACKING", icon: <TruckIcon className="h-6 w-6" /> },
]

const SLIDE = { duration: 380, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }

// Where the small pill was last seen, and how big the bar was, so the next
// page's bar carries on from there. Not on the first page of a visit.
let lastSeen: number | null = null
let lastSize = 1

// The bar's give as you go to another section: it swells and leans the way
// the pill's going, and settles, carried on by the next page's bar.
const GIVE = 640
let given: { at: number; way: 1 | -1; from: string } | null = null

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

function startGiving(bar: HTMLElement, way: 1 | -1) {
  given = { at: performance.now(), way, from: getComputedStyle(bar).transform }
  give(bar)
}

function give(bar: HTMLElement) {
  const since = given ? performance.now() - given.at : GIVE
  if (!given || since >= GIVE || still()) return
  const { way, from } = given
  for (const last of bar.getAnimations()) last.cancel()
  const drawn = bar.animate(
    [
      { transform: from, offset: 0 },
      { transform: `translateX(${4 * way}px) scale(1.03, 1.07)`, offset: 0.2 },
      { transform: `translateX(${-2.5 * way}px) scale(0.986, 0.965)`, offset: 0.45 },
      { transform: `translateX(${1.2 * way}px) scale(1.007, 1.015)`, offset: 0.7 },
      { transform: "none", offset: 1 },
    ].map((frame) => ({ ...frame, easing: "ease-in-out" })),
    { duration: GIVE },
  )
  drawn.currentTime = since
}

export function PhoneNav({ current, add }: { current: NavSpot; add?: { label: string; onClick?: () => void } }) {
  // The one that's been tapped, till its page is here: the pill sets off at once.
  const [going, setGoing] = useState<NavSpot | null>(null)
  const on = going ?? current
  const at = SPOTS.find(({ spot }) => spot === on)!.at

  const bar = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const drawn = pill.current
    const whole = bar.current
    if (!drawn || !whole) return
    give(whole)
    if (lastSize < 0.995 && !still()) {
      whole.animate({ scale: [`${lastSize}`, "1"], translate: [`0 ${(1 - lastSize) * 30}px`, "0 0"] }, { duration: 200, easing: "ease-out" })
    }
    const from = lastSeen === null ? 0 : lastSeen - drawn.getBoundingClientRect().left
    if (Math.abs(from) > 1 && !still()) drawn.animate({ translate: [`${from}px`, "0px"] }, SLIDE)
    return () => {
      // Nowhere, on a screen too wide for the bar.
      if (drawn.offsetWidth > 0) lastSeen = drawn.getBoundingClientRect().left
      lastSize = parseFloat(getComputedStyle(whole).scale) || 1
    }
  }, [])

  const [small, restore] = useSmallBar()

  function go(to: (typeof SPOTS)[number]) {
    setGoing(to.spot)
    if (to.at !== at && bar.current) startGiving(bar.current, to.at > at ? 1 : -1)
  }

  const spot = (to: (typeof SPOTS)[number]) => (
    <li key={to.spot}>
      <Link
        href={to.href}
        // Tapping the section you're on takes you back to its top.
        onClick={to.spot === current ? () => window.scrollTo({ top: 0, behavior: "smooth" }) : undefined}
        onNavigate={() => go(to)}
        aria-label={to.label}
        aria-current={to.spot === current ? "page" : undefined}
        className={`flex h-full w-full items-center justify-center rounded-full transition-colors duration-200 [-webkit-tap-highlight-color:transparent] ${
          to.spot === on ? "text-black dark:text-white" : "text-black/60 hover:text-black/80 dark:text-white/65 dark:hover:text-white/85"
        }`}
      >
        {to.icon}
      </Link>
    </li>
  )

  return (
    <nav
      ref={bar}
      aria-label="Sections"
      data-small={small || undefined}
      onPointerDown={restore}
      onClick={restore}
      onFocus={restore}
      className={`nav-glass fixed inset-x-4 z-30 h-[60px] rounded-full border sm:hidden ${floats}`}
    >
      {/* A fifth of the bar wide, as each place in it is, so moving it by its
          own width puts it on the next, however wide the phone. */}
      <span aria-hidden className="absolute inset-x-[6px] inset-y-[2px]">
        <span ref={pill} className="nav-slide relative block h-full w-1/5" style={{ transform: `translateX(${at * 100}%)` }}>
          <span className="nav-pill absolute inset-y-0 -inset-x-1 rounded-full" />
        </span>
      </span>
      <ul className="relative grid h-full grid-cols-5 px-[6px]">
        {SPOTS.slice(0, 2).map(spot)}
        <li className="flex items-center justify-center">
          <FloatingAddButton label={add?.label ?? "ADD"} onClick={add?.onClick} dimmed={!add} />
        </li>
        {SPOTS.slice(2).map(spot)}
      </ul>
    </nav>
  )
}

// The add button in the middle of the bar: black with a white + (white with a
// black one in dark mode). Dimmed with a solid grey on a page with nothing to add.
function FloatingAddButton({ label, onClick, dimmed }: { label: string; onClick?: () => void; dimmed: boolean }) {
  return (
    <button
      type="button"
      disabled={dimmed}
      aria-label={dimmed ? `${label} (nothing to add on this page)` : label}
      onClick={onClick}
      className={`flex h-11 w-[50px] shrink-0 items-center justify-center rounded-[14px] transition-opacity duration-150 max-[359px]:w-11 [-webkit-tap-highlight-color:transparent] ${
        dimmed
          ? "cursor-default bg-[#8c8c8c] text-white dark:bg-[#7a7a7a] dark:text-black"
          : "bg-black text-white active:opacity-80 dark:bg-white dark:text-black"
      }`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" className="h-[22px] w-[22px] opacity-90" aria-hidden="true">
        <path strokeLinecap="round" d="M12 5v14M5 12h14" />
      </svg>
    </button>
  )
}
