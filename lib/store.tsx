"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import { ACCOUNTS, type Account } from "./accounts"
import type { SellerItem } from "./seller"
import { SUBSCRIPTIONS, TRANSACTIONS } from "./data"
import { loadState, saveState, type SavedState } from "./persist"
import { nowISO, predecessors, todayISO } from "./finance"
import { isEmptyState, isSample, makeSample } from "./sample"
import { useTrackingRefresh, type TrackingIssue } from "./useTrackingRefresh"
import type { TrackedPackage } from "./tracking"
import { PackageModal } from "@/components/PackageModal"
import type { Entry, EntryCategory, Subscription, Transaction } from "./types"
import { AddTransactionModal, type TransactionPreset } from "@/components/AddExpenseModal"

// One store for every tab, so an expense added on OVERVIEW shows up in the
// ACCOUNTS balances and vice versa. Lives in the root layout, so it survives
// switching tabs, and every change is saved to this browser (lib/persist.ts)
// so it survives reloads too.
type Store = {
  transactions: Transaction[]
  subscriptions: Subscription[]
  accounts: Account[]
  addTransaction: (t: Transaction) => void
  updateTransaction: (id: string, changes: Partial<Transaction>) => void
  /** Also frees its Seller Hub sale (if any) to be recorded again. */
  removeTransaction: (id: string) => void
  /** Removes it and every charge it made, including earlier parts split off by edits. */
  removeSubscription: (id: string) => void
  /** Open the ADD TRANSACTION form in EDIT mode for a one-off transaction. */
  openEditTransaction: (t: Transaction) => void
  /** Edit whatever produced this entry: the transaction, or its (current) subscription/loan. */
  openEditEntry: (e: Entry) => void
  addSubscription: (s: Subscription) => void
  updateSubscription: (id: string, changes: Partial<Subscription>) => void
  addAccount: (a: Account) => void
  updateAccount: (id: string, changes: Partial<Account>) => void
  removeAccount: (id: string) => void
  sellerItems: SellerItem[]
  addSellerItem: (item: SellerItem) => void
  updateSellerItem: (id: string, changes: Partial<SellerItem>) => void
  removeSellerItem: (id: string) => void
  /** Everything that gets saved, for a backup file. */
  snapshot: () => SavedState
  /** Replace ALL data with a backup's contents. */
  restore: (state: SavedState) => void
  /** Open the shared ADD TRANSACTION form (any tab's header button). */
  openAddTransaction: (preset?: TransactionPreset) => void
  /** Open the same form in EDIT mode for a subscription / loan / recurring income. */
  openEditSubscription: (sub: Subscription) => void
  /** Package tracking: why live status isn't available (null = fine). */
  trackingIssue: TrackingIssue
  checkingTracking: boolean
  /** Check every package still on its way, now. */
  refreshTracking: () => void
  /** TRACKING packages with no transaction attached. */
  packages: TrackedPackage[]
  removePackage: (id: string) => void
  /** Open ADD PACKAGE (or EDIT PACKAGE with an existing one). */
  openPackage: (direction: TrackedPackage["direction"], pkg?: TrackedPackage) => void
  /** Last thing saved through that form, so OVERVIEW can jump to it. */
  lastSaved: { date: string; category: EntryCategory; n: number } | null
  /** Nothing saved at all: OVERVIEW offers sample data. */
  isEmpty: boolean
  /** Some of what's shown is made-up sample data (lib/sample.ts). */
  hasSample: boolean
  /** Fill an empty app with made-up data to look around. */
  loadSample: () => void
  /** Remove the sample data, keeping anything you added yourself. */
  clearSample: () => void
}

const FinanceContext = createContext<Store | null>(null)

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [transactions, setTransactions] = useState(TRANSACTIONS)
  const [subscriptions, setSubscriptions] = useState(SUBSCRIPTIONS)
  const [accounts, setAccounts] = useState(ACCOUNTS)
  const [sellerItems, setSellerItems] = useState<SellerItem[]>([])
  const [packages, setPackages] = useState<TrackedPackage[]>([])
  const [packageForm, setPackageForm] = useState<{ direction: TrackedPackage["direction"]; pkg?: TrackedPackage } | null>(null)
  const [addPreset, setAddPreset] = useState<TransactionPreset | null>(null)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(t)
  }, [toast])
  const [lastSaved, setLastSaved] = useState<Store["lastSaved"]>(null)
  const saved = (date: string, category: EntryCategory) => {
    setAddPreset(null)
    setLastSaved((prev) => ({ date, category, n: (prev?.n ?? 0) + 1 }))
  }

  // Load saved data before showing anything. This also keeps rendering
  // client-only, which matters because everything depends on "today" in the
  // viewer's timezone — a build-time prerender would bake in the build date.
  const [mounted, setMounted] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // If loading failed, never save: an empty state must not overwrite real data.
  const canSave = useRef(false)
  // Set when state was just replaced by another tab's save, so we don't echo it back.
  const fromOtherTab = useRef(false)
  const channel = useRef<BroadcastChannel | null>(null)

  function apply(saved: Awaited<ReturnType<typeof loadState>>) {
    if (!saved) return
    setTransactions(saved.transactions ?? [])
    setSubscriptions(saved.subscriptions ?? [])
    setAccounts(saved.accounts ?? [])
    setSellerItems(saved.sellerItems ?? [])
    setPackages(saved.packages ?? [])
  }

  useEffect(() => {
    loadState()
      .then((saved) => {
        apply(saved)
        canSave.current = true
      })
      .catch(() => setSaveError("COULDN'T LOAD YOUR SAVED DATA · CHANGES WON'T BE SAVED UNTIL YOU RELOAD"))
      .finally(() => setMounted(true))

    // Keep other open tabs of the app in sync.
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("finance-app")
      channel.current.onmessage = () => {
        loadState().then((saved) => {
          fromOtherTab.current = true
          apply(saved)
        })
      }
    }
    return () => channel.current?.close()
  }, [])

  useEffect(() => {
    if (!mounted || !canSave.current) return
    if (fromOtherTab.current) {
      fromOtherTab.current = false
      return
    }
    saveState({ version: 1, transactions, subscriptions, accounts, sellerItems, packages })
      .then(() => {
        setSaveError(null)
        channel.current?.postMessage("saved")
      })
      .catch(() => setSaveError("COULDN'T SAVE · YOUR BROWSER STORAGE MAY BE FULL"))
  }, [mounted, transactions, subscriptions, accounts, sellerItems, packages])

  const tracking = useTrackingRefresh(
    mounted, transactions, subscriptions, sellerItems, packages,
    setTransactions, setSubscriptions, setSellerItems, setPackages,
  )

  const store: Store = {
    ...tracking,
    snapshot: () => ({ version: 1, transactions, subscriptions, accounts, sellerItems, packages }),
    restore: (state) => {
      apply(state)
      setToast("BACKUP RESTORED")
    },
    transactions,
    subscriptions,
    accounts,
    addTransaction: (t) => setTransactions((prev) => [...prev, t]),
    updateTransaction: (id, changes) => setTransactions((prev) => prev.map((t) => (t.id === id ? { ...t, ...changes } : t))),
    removeTransaction: (id) => {
      const t = transactions.find((x) => x.id === id)
      setTransactions((prev) => prev.filter((x) => x.id !== id))
      if (t?.sellerItemId) {
        setSellerItems((prev) => prev.map((i) => (i.id === t.sellerItemId ? { ...i, linkedTransactionId: undefined } : i)))
      }
      setToast("TRANSACTION DELETED")
    },
    removeSubscription: (id) => {
      const sub = subscriptions.find((x) => x.id === id)
      if (!sub) return
      const ids = new Set([id, ...predecessors(sub, subscriptions).map((p) => p.id)])
      setSubscriptions((prev) => prev.filter((x) => !ids.has(x.id)))
      setToast(sub.isLoan ? "LOAN DELETED" : "DELETED")
    },
    openEditTransaction: (t) => setEditingTxn(t),
    openEditEntry: (e) => {
      if (!e.subscriptionId) {
        const t = transactions.find((x) => x.id === e.id)
        if (t) setEditingTxn(t)
        return
      }
      // Earlier parts split off by edits point at the current one via replacedBy.
      let sub = subscriptions.find((x) => x.id === e.subscriptionId)
      while (sub?.replacedBy) sub = subscriptions.find((x) => x.id === sub!.replacedBy)
      if (sub) setEditingSub(sub)
    },
    addSubscription: (s) => setSubscriptions((prev) => [...prev, s]),
    updateSubscription: (id, changes) =>
      setSubscriptions((prev) => prev.map((s) => (s.id === id ? { ...s, ...changes } : s))),
    addAccount: (a) => setAccounts((prev) => [...prev, a]),
    updateAccount: (id, changes) => setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, ...changes } : a))),
    // Expenses paid with a removed account stay in your history, just unlinked.
    removeAccount: (id) => setAccounts((prev) => prev.filter((a) => a.id !== id)),
    sellerItems,
    addSellerItem: (item) => setSellerItems((prev) => [item, ...prev]),
    updateSellerItem: (id, changes) => setSellerItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...changes } : i))),
    removeSellerItem: (id) => setSellerItems((prev) => prev.filter((i) => i.id !== id)),
    openAddTransaction: (preset = {}) => setAddPreset(preset),
    openEditSubscription: (sub) => setEditingSub(sub),
    packages,
    removePackage: (id) => setPackages((prev) => prev.filter((p) => p.id !== id)),
    openPackage: (direction, pkg) => setPackageForm({ direction, pkg }),
    lastSaved,
    isEmpty: isEmptyState({ transactions, subscriptions, accounts, sellerItems, packages }),
    hasSample: [transactions, subscriptions, accounts, sellerItems, packages].some((list) => list.some((x) => isSample(x.id))),
    loadSample: () => {
      if (!isEmptyState({ transactions, subscriptions, accounts, sellerItems, packages })) return
      apply({ version: 1, ...makeSample(todayISO(), nowISO()) })
      setToast("SAMPLE DATA LOADED")
    },
    clearSample: () => {
      const keep = <T extends { id: string }>(list: T[]) => list.filter((x) => !isSample(x.id))
      setTransactions(keep)
      setSubscriptions(keep)
      setAccounts(keep)
      setPackages(keep)
      // Your own Seller Hub sales recorded on a sample transaction become unrecorded again.
      setSellerItems((prev) =>
        keep(prev).map((i) => (i.linkedTransactionId && isSample(i.linkedTransactionId) ? { ...i, linkedTransactionId: undefined } : i)),
      )
      setToast("SAMPLE DATA CLEARED")
    },
  }

  if (!mounted) return null
  return (
    <FinanceContext.Provider value={store}>
      {children}
      {toast && !saveError && (
        <div role="status" className="above-phone-nav animate-fade-in-up fixed inset-x-4 bottom-4 z-[60] mx-auto w-fit rounded-full bg-black px-5 py-2.5 text-[10px] tracking-widest text-white shadow-lg dark:bg-neutral-200 dark:text-black">
          {toast}
        </div>
      )}
      {saveError && (
        <div role="alert" className="above-phone-nav animate-fade-in fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-md rounded-lg bg-red-500 px-4 py-3 text-center text-[10px] tracking-widest text-white shadow-lg">
          {saveError}
        </div>
      )}
      {editingTxn && (
        <AddTransactionModal
          accounts={accounts}
          editingTransaction={editingTxn}
          onClose={() => setEditingTxn(null)}
          onAddTransaction={() => {}}
          onAddSubscription={() => {}}
          onUpdateTransaction={(id, changes) => {
            store.updateTransaction(id, changes)
            // Switched away from income: free the Seller Hub sale to be recorded again.
            if (editingTxn.sellerItemId && !changes.sellerItemId) {
              store.updateSellerItem(editingTxn.sellerItemId, { linkedTransactionId: undefined })
            }
            setEditingTxn(null)
            setToast("CHANGES SAVED")
          }}
        />
      )}
      {editingSub && (
        <AddTransactionModal
          accounts={accounts}
          editing={editingSub}
          onClose={() => setEditingSub(null)}
          onAddTransaction={() => {}}
          onAddSubscription={(sub) => store.addSubscription(sub)}
          onUpdateSubscription={(id, changes) => {
            store.updateSubscription(id, changes)
            // A rename also renames earlier parts split off by past edits.
            if (changes.merchant && !changes.replacedBy) {
              for (const prev of predecessors(subscriptions.find((x) => x.id === id)!, subscriptions)) {
                store.updateSubscription(prev.id, { merchant: changes.merchant })
              }
            }
            setEditingSub(null)
            setToast("CHANGES SAVED")
          }}
        />
      )}
      {addPreset && (
        <AddTransactionModal
          accounts={accounts}
          preset={addPreset}
          onClose={() => setAddPreset(null)}
          sellerItems={sellerItems}
          packages={packages.filter((p) => p.direction === "incoming")}
          // Recorded as a purchase: the package now lives on that transaction.
          onUsePackage={(id) => setPackages((prev) => prev.filter((p) => p.id !== id))}
          onAddTransaction={(t) => {
            store.addTransaction(t)
            if (t.sellerItemId) store.updateSellerItem(t.sellerItemId, { linkedTransactionId: t.id })
            saved(t.date, t.category)
          }}
          onAddSubscription={(sub) => {
            store.addSubscription(sub)
            saved(sub.startDate, sub.category)
          }}
        />
      )}
      {packageForm && (
        <PackageModal
          pkg={packageForm.pkg}
          direction={packageForm.direction}
          onClose={() => setPackageForm(null)}
          onSave={(p) => {
            setPackages((prev) => (prev.some((x) => x.id === p.id) ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev]))
            setPackageForm(null)
            setToast(packageForm.pkg ? "CHANGES SAVED" : "PACKAGE ADDED")
          }}
          onRemove={(id) => {
            setPackages((prev) => prev.filter((p) => p.id !== id))
            setPackageForm(null)
            setToast("PACKAGE REMOVED")
          }}
        />
      )}
    </FinanceContext.Provider>
  )
}

export function useFinance() {
  const ctx = useContext(FinanceContext)
  if (!ctx) throw new Error("useFinance must be used inside <FinanceProvider>")
  return ctx
}
