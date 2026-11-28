"use client"

import { useMemo, useState } from "react"
import { useFinance } from "@/lib/store"
import { accountBalance, allEntries, balanceTotals, formatMoney, listMonths, nowISO, todayISO } from "@/lib/finance"
import { Header } from "@/components/Header"
import { AccountCard, accountName } from "@/components/AccountCard"
import { AddAccountModal } from "@/components/AddAccountModal"
import { ChangeCompanyModal } from "@/components/ChangeCompanyModal"
import { RemoveAccountModal } from "@/components/RemoveAccountModal"
import { AdjustBalanceModal } from "@/components/AdjustBalanceModal"
import { PlusIcon } from "@/components/icons"

export default function AccountsPage() {
  const { accounts, transactions, subscriptions, addAccount, updateAccount, removeAccount, addTransaction } = useFinance()
  const today = todayISO()
  const entries = useMemo(() => {
    const months = listMonths(transactions, subscriptions)
    return allEntries(transactions, subscriptions, months[months.length - 1])
  }, [transactions, subscriptions])
  const [adding, setAdding] = useState(false)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [changingId, setChangingId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [adjustingId, setAdjustingId] = useState<string | null>(null)
  const adjusting = accounts.find((a) => a.id === adjustingId)

  const changing = accounts.find((a) => a.id === changingId)
  const removing = accounts.find((a) => a.id === removingId)

  const { available, owed } = balanceTotals(accounts, entries, today)

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="ACCOUNTS" action={{ label: "ADD ACCOUNT", onClick: () => setAdding(true) }} />

      <section className="mx-auto w-full max-w-4xl px-4 pt-6 pb-14 sm:px-8">
        <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">YOUR ACCOUNTS</h1>
        <div className="mt-3 flex flex-wrap gap-x-12 gap-y-3">
          <div>
            <p className="text-3xl font-light tabular-nums">{formatMoney(available)}</p>
            <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">AVAILABLE</p>
          </div>
          <div>
            <p className="text-3xl font-light tabular-nums">{formatMoney(owed)}</p>
            <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">OWED ON CREDIT</p>
          </div>
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-[22px] sm:grid-cols-2">
          {accounts.map((a, i) => (
            <AccountCard
              key={a.id}
              account={a}
              balanceCents={accountBalance(a, entries, today)}
              index={i}
              menuOpen={menuId === a.id}
              onMenuToggle={(open) => setMenuId(open ? a.id : null)}
              onChangeCompany={() => setChangingId(a.id)}
              onAdjustBalance={() => setAdjustingId(a.id)}
              onToggleInclude={() => updateAccount(a.id, { includeInTotal: !a.includeInTotal })}
              onRemove={() => setRemovingId(a.id)}
            />
          ))}
          <li>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex h-full min-h-[160px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/15 text-xs tracking-widest text-black/40 transition-colors duration-150 hover:border-black/30 hover:text-black/70 dark:border-white/15 dark:text-white/40 dark:hover:border-white/30 dark:hover:text-white/70"
            >
              <PlusIcon className="h-6 w-6" />
              ADD ACCOUNT
            </button>
          </li>
        </ul>
      </section>

      {adding && (
        <AddAccountModal
          onClose={() => setAdding(false)}
          onAdd={(account) => {
            addAccount(account)
            setAdding(false)
          }}
        />
      )}

      {changing && (
        <ChangeCompanyModal
          account={changing}
          onClose={() => setChangingId(null)}
          onSave={(changes) => {
            updateAccount(changing.id, changes)
            setChangingId(null)
          }}
        />
      )}

      {adjusting && (
        <AdjustBalanceModal
          account={adjusting}
          name={accountName(adjusting)}
          currentCents={accountBalance(adjusting, entries, today)}
          onClose={() => setAdjustingId(null)}
          onSave={(delta) => {
            // Recorded as a transaction in OTHER. A positive amount is a charge,
            // negative a credit: debit balance down / credit owed up = charge.
            addTransaction({
              id: crypto.randomUUID(),
              merchant: "Balance adjustment",
              amountCents: adjusting.type === "DEBIT" ? -delta : delta,
              date: today,
              category: "other",
              accountId: adjusting.id,
              addedAt: nowISO(),
            })
            setAdjustingId(null)
          }}
        />
      )}

      {removing && (
        <RemoveAccountModal
          name={accountName(removing)}
          onClose={() => setRemovingId(null)}
          onConfirm={() => {
            removeAccount(removing.id)
            setRemovingId(null)
          }}
        />
      )}
    </main>
  )
}
