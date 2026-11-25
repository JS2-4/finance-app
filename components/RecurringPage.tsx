"use client"

import { useEffect, useState } from "react"
import { useFinance } from "@/lib/store"
import { nextChargeDate, predecessors, todayISO } from "@/lib/finance"
import type { Subscription } from "@/lib/types"
import { accountName } from "./AccountCard"
import { RecurringCard } from "./RecurringCard"
import { PlusIcon } from "./icons"
import { RemoveAccountModal } from "./RemoveAccountModal"

export type Section = { title: string; items: Subscription[]; ended?: boolean }

type Props = {
  sections: Section[]
  addLabel: string
  onAdd: () => void
  /** ••• entries for an active / ended item. */
  activeActions: (s: Subscription) => { label: string; onClick: () => void; danger?: boolean }[]
  endedActions: (s: Subscription) => { label: string; onClick: () => void; danger?: boolean }[]
}

/** Active = has another charge coming. */
export const isActive = (s: Subscription, today = todayISO()) => nextChargeDate(s, today) !== null

// Sectioned grid of RecurringCards + a dashed ADD tile, shared by the
// SUBSCRIPTIONS and LOANS tabs.
export function RecurringSections({ sections, addLabel, onAdd, activeActions, endedActions }: Props) {
  const { accounts, subscriptions, removeSubscription } = useFinance()
  // Every card also gets DELETE (removes it and all its past charges).
  const [deleting, setDeleting] = useState<Subscription | null>(null)
  const today = todayISO()
  const [menuId, setMenuId] = useState<string | null>(null)
  // Loan card clicked open (page dimmed, payment schedule shown under it).
  const [openId, setOpenId] = useState<string | null>(null)
  useEffect(() => {
    if (!openId) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [openId])
  const accountNames = Object.fromEntries(accounts.map((a) => [a.id, accountName(a)]))
  const visible = sections.filter((s, i) => s.items.length > 0 || i === 0)

  return (
    <div className="mt-8 flex flex-col gap-8">
      <div
        aria-hidden
        onClick={() => setOpenId(null)}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 dark:bg-black/60 ${
          openId ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      {visible.map((section, si) => (
        <div key={section.title}>
          <p className="mb-3 text-[10px] tracking-widest text-black/40 dark:text-white/40">{section.title}</p>
          <ul className="grid grid-cols-1 gap-[22px] sm:grid-cols-2">
            {section.items.map((s, i) => (
              <RecurringCard
                key={s.id}
                sub={s}
                history={predecessors(s, subscriptions)}
                today={today}
                accountNames={accountNames}
                index={i}
                menuOpen={menuId === s.id}
                onMenuToggle={(open) => setMenuId(open ? s.id : null)}
                actions={[
                  ...(section.ended ? endedActions(s) : activeActions(s)),
                  { label: "DELETE", danger: true, onClick: () => setDeleting(s) },
                ].map((a) => ({
                  ...a,
                  onClick: () => {
                    setOpenId(null)
                    a.onClick()
                  },
                }))}
                dimmed={section.ended}
                expanded={openId === s.id}
                onExpand={(open) => setOpenId(open ? s.id : null)}
              />
            ))}
            {si === 0 && (
              <li>
                <button
                  type="button"
                  onClick={onAdd}
                  className="flex h-full min-h-[150px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/15 text-xs tracking-widest text-black/40 transition-colors duration-150 hover:border-black/30 hover:text-black/70 dark:border-white/15 dark:text-white/40 dark:hover:border-white/30 dark:hover:text-white/70"
                >
                  <PlusIcon className="h-6 w-6" />
                  {addLabel}
                </button>
              </li>
            )}
          </ul>
        </div>
      ))}
      {deleting && (
        <RemoveAccountModal
          name={deleting.merchant}
          title={deleting.isLoan ? "DELETE LOAN" : "DELETE"}
          body={`This removes ${deleting.merchant} and every past ${deleting.isLoan ? "payment" : "charge"} from your history, as if it never existed. To stop future ${deleting.isLoan ? "payments" : "charges"} but keep the history, use ${deleting.isLoan ? "MARK PAID OFF" : "END"} instead.`}
          confirmLabel="I UNDERSTAND ALL ITS HISTORY WILL BE DELETED"
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            removeSubscription(deleting.id)
            setDeleting(null)
          }}
        />
      )}
    </div>
  )
}
