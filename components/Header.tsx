"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useDarkMode } from "@/lib/useDarkMode"
import { MenuIcon, PlusIcon, TagIcon, TruckIcon, WalletIcon } from "./icons"
import { Switch } from "./Switch"
import { BackupControls } from "./BackupControls"

// The app has two sections, switched from the ☰ menu; each has its own tabs.
// Tabs with an href are live pages; the rest are placeholders for now.
const FINANCE_TABS = [
  { key: "OVERVIEW", href: "/" },
  { key: "TRANSACTIONS", href: "/transactions" },
  { key: "SUBSCRIPTIONS", href: "/subscriptions" },
  { key: "LOANS", href: "/loans" },
  { key: "ACCOUNTS", href: "/accounts" },
] as const
const SELLER_TABS = [
  { key: "LISTINGS", href: "/seller-hub" },
  { key: "ANALYTICS", href: "/seller-hub/analytics" },
] as const
const TRACKING_TABS = [
  { key: "INCOMING", href: "/tracking" },
  { key: "OUTGOING", href: "/tracking/outgoing" },
] as const
const SECTIONS = [
  { key: "FINANCES", href: "/", Icon: WalletIcon, tabs: FINANCE_TABS },
  { key: "SELLER HUB", href: "/seller-hub", Icon: TagIcon, tabs: SELLER_TABS },
  { key: "TRACKING", href: "/tracking", Icon: TruckIcon, tabs: TRACKING_TABS },
] as const
export type Tab =
  | (typeof FINANCE_TABS)[number]["key"]
  | (typeof SELLER_TABS)[number]["key"]
  | (typeof TRACKING_TABS)[number]["key"]

type Props = {
  active: Tab
  /** The round + on the right; omit for none. */
  action?: { label: string; onClick?: () => void }
}

const muted =
  "text-black/60 hover:text-black dark:text-white/60 dark:hover:text-white transition-colors duration-200"

// Mirrors the wardrobe app header: 72px tall, ☰ on the left, text tabs
// centred with a 1px underline that scales in, and a round + action on the
// right that slides its label out on hover. ☰ opens a drawer from the left edge with both sections (FINANCES,
// SELLER HUB) and their tabs, BACKUP export/import, and DARK MODE.
export function Header({ active, action }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [dark, setDark] = useDarkMode()
  const section = SECTIONS.find((sec) => sec.tabs.some((t) => t.key === active))!
  const TABS: readonly ({ key: Tab; href: string } | { key: Tab })[] = section.tabs

  // Escape closes the drawer; lock page scroll while it's open.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false)
    window.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [menuOpen])

  return (
    <header className="relative grid h-[72px] grid-cols-[1fr_auto] items-center px-4 sm:px-8 lg:grid-cols-[1fr_auto_1fr]">
      <div className="flex items-center">
        <button type="button" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)} className={muted}>
          <MenuIcon />
        </button>
      </div>

      <nav className="hidden gap-8 lg:flex xl:gap-12">
        {TABS.map((tab) => {
          const isActive = tab.key === active
          const cls = `relative pb-1 text-xs tracking-widest transition-colors duration-200 ${
            isActive
              ? "text-black font-medium dark:text-white"
              : "text-black/30 hover:text-black/60 dark:text-white/30 dark:hover:text-white/60"
          }`
          const underline = (
            <span
              className={`absolute inset-x-0 -bottom-0.5 h-px origin-center bg-black transition-transform duration-300 dark:bg-white ${
                isActive ? "scale-x-100" : "scale-x-0"
              }`}
            />
          )
          return "href" in tab ? (
            <Link key={tab.key} href={tab.href} className={cls} aria-current={isActive ? "page" : undefined}>
              {tab.key}
              {underline}
            </Link>
          ) : (
            <button key={tab.key} type="button" className={cls}>
              {tab.key}
              {underline}
            </button>
          )
        })}
      </nav>

      <div className="flex items-center justify-end gap-8">
        {/* Black circle with a white +. On hover (or keyboard focus) the colours
            invert and the label slides out to the left as one pill. */}
        {action && <button
          type="button"
          onClick={action.onClick}
          aria-label={action.label}
          className="group flex h-10 items-center rounded-full border border-black bg-black pl-0 text-white transition-[background-color,color,padding] duration-300 ease-out hover:bg-white hover:pl-4 hover:text-black focus-visible:bg-white focus-visible:pl-4 focus-visible:text-black focus-visible:outline-none dark:border-white dark:bg-white dark:text-black dark:hover:bg-neutral-950 dark:hover:text-white dark:focus-visible:bg-neutral-950 dark:focus-visible:text-white"
        >
          <span
            aria-hidden="true"
            className="max-w-0 overflow-hidden whitespace-nowrap text-xs tracking-widest opacity-0 transition-[max-width,opacity] duration-300 ease-out group-hover:max-w-[220px] group-hover:opacity-100 group-focus-visible:max-w-[220px] group-focus-visible:opacity-100"
          >
            {action.label}
          </span>
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center">
            <PlusIcon className="h-4 w-4" />
          </span>
        </button>}
      </div>

      {/* Drawer that slides in from the left edge. Always mounted so the
          slide and the backdrop fade can animate both ways. */}
      <div
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-50 bg-black/30 transition-opacity duration-300 ${menuOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        aria-label="Menu"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl transition-transform duration-300 ease-out dark:bg-neutral-900 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[72px] shrink-0 items-center px-6">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className={muted}>
            <PlusIcon className="h-5 w-5 rotate-45" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-6 pb-6">
          {SECTIONS.map((sec) => {
            const current = sec === section
            return (
              <div key={sec.key} className="mb-8">
                <Link
                  href={sec.href}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-2.5 text-xs tracking-widest transition-colors ${
                    current ? "text-black font-medium dark:text-white" : "text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white"
                  }`}
                >
                  <sec.Icon className="h-4 w-4" />
                  {sec.key}
                </Link>
                <ul className="mt-3 flex flex-col border-l border-black/10 pl-4 dark:border-white/10" style={{ marginLeft: 7 }}>
                  {sec.tabs.map((tab) => (
                    <li key={tab.key}>
                      <Link
                        href={tab.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={tab.key === active ? "page" : undefined}
                        className={`block py-1.5 text-[11px] tracking-widest transition-colors ${
                          tab.key === active
                            ? "text-black dark:text-white"
                            : "text-black/40 hover:text-black dark:text-white/40 dark:hover:text-white"
                        }`}
                      >
                        {tab.key}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>

        <div className="border-t border-black/10 px-6 py-5 dark:border-white/10">
          <BackupControls />
        </div>
        <div className="border-t border-black/10 px-6 py-5 dark:border-white/10">
          <Switch checked={dark} onChange={setDark} className="justify-between">
            DARK MODE
          </Switch>
        </div>
      </aside>
    </header>
  )
}
