"use client"

import { useRef, useState } from "react"
import { looksLikeLoan, parseLoan } from "@/lib/loanScan"
import { parseReceipt, readReceipt } from "@/lib/receipt"
import { unrecordedSales, type SellerItem } from "@/lib/seller"
import type { Account } from "@/lib/accounts"
import { CATEGORIES, categoryMeta } from "@/lib/categories"
import { INTERVAL_UNIT, chargeDates, formatDate, formatMoney, nextChargeDate, nowISO, todayISO } from "@/lib/finance"
import { institutionById } from "@/lib/institutions"
import type { CategoryId, Interval, Subscription, Transaction } from "@/lib/types"
import { accountName } from "./AccountCard"
import { categoryIcons } from "./categoryIcons"
import { Checkbox } from "./Checkbox"
import { CameraIcon, ChevronDownIcon, ChevronRightIcon, PencilIcon, LoanIcon, PlusIcon, TagIcon, TruckIcon } from "./icons"
import { detectCarrier, STATUS_LABEL, type TrackedPackage } from "@/lib/tracking"
import { InstitutionLogo } from "./InstitutionLogo"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"
import { Segmented } from "./Segmented"
import { Switch } from "./Switch"
import { TrackingField, trackingFromInput } from "./TrackingParts"

export type TransactionPreset = {
  kind?: Kind; recurring?: boolean; loan?: boolean; category?: CategoryId
  /** Record a purchase for this TRACKING package (fills its name and number). */
  fromPackageId?: string
}
type Kind = "EXPENSE" | "INCOME"

type Props = {
  accounts: Account[]
  onClose: () => void
  onAddTransaction: (t: Transaction) => void
  onAddSubscription: (s: Subscription) => void
  /** Open with fields pre-set, e.g. from the LOANS tab's ADD LOAN. */
  preset?: TransactionPreset
  /** EDIT mode for an existing subscription / loan / recurring income. */
  editing?: Subscription
  onUpdateSubscription?: (id: string, changes: Partial<Subscription>) => void
  /** EDIT mode for an existing one-off transaction. */
  editingTransaction?: Transaction
  onUpdateTransaction?: (id: string, changes: Partial<Transaction>) => void
  /** SELLER HUB items; recent unrecorded sales can be picked to fill the form. */
  sellerItems?: SellerItem[]
  /** INCOMING packages with no purchase yet; one can be picked to fill the form. */
  packages?: TrackedPackage[]
  /** Called on save when a picked package became this purchase's tracking. */
  onUsePackage?: (id: string) => void
}

const label = "flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60"
const field =
  "border border-black/10 bg-white px-2 py-2 text-sm text-black dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:[color-scheme:dark]"
const CASH = "cash"


// ADD TRANSACTION: money out (EXPENSE, with a category) or money in (INCOME,
// filed under EARNED). Turning on SUBSCRIPTION / RECURRING makes it repeat;
// expenses can also be marked as a LOAN with a final payment date.
// With `editing`, the same form edits an existing recurring item.
export function AddTransactionModal({
  accounts, onClose, onAddTransaction, onAddSubscription, preset = {}, editing: ed, onUpdateSubscription, sellerItems = [],
  editingTransaction: et, onUpdateTransaction, packages = [], onUsePackage,
}: Props) {
  const today = todayISO()
  // Opened from a package's RECORD PURCHASE: start filled in from it.
  const startPkg = ed || et ? undefined : packages.find((p) => p.id === preset.fromPackageId)
  const [kind, setKind] = useState<Kind>(ed || et ? ((ed ?? et)!.category === "earned" ? "INCOME" : "EXPENSE") : (preset.kind ?? "EXPENSE"))
  const [category, setCategory] = useState<CategoryId | null>(() => {
    const src = ed ?? et
    return src && src.category !== "earned" ? src.category : (preset.category ?? null)
  })
  const [merchant, setMerchant] = useState(ed?.merchant ?? et?.merchant ?? startPkg?.name ?? "")
  const [amount, setAmount] = useState(ed || et ? (Math.abs((ed ?? et)!.amountCents) / 100).toFixed(2) : "")
  // Editing a credit (negative amount, e.g. an upward balance adjustment): the
  // form shows a positive amount and saves it back as a credit.
  const isCreditEdit = !!et && et.amountCents < 0 && et.category !== "earned"
  const [date, setDate] = useState(ed?.startDate ?? et?.date ?? today)
  const [accountId, setAccountId] = useState<string>(ed || et ? ((ed ?? et)!.accountId ?? CASH) : (accounts[0]?.id ?? CASH))
  const [recurring, setRecurring] = useState(ed ? true : (preset.recurring ?? preset.loan ?? false))
  const [interval, setRepeat] = useState<Interval>(ed?.interval ?? "MONTHLY")
  const [isLoan, setIsLoan] = useState(ed?.isLoan ?? preset.loan ?? false)
  const [endDate, setEndDate] = useState(ed?.isLoan ? (ed.endDate ?? "") : "")
  // Editing something that has already charged: by default the change applies
  // everywhere, past charges included. Ticking KEEP PAST CHARGES makes it start
  // from the next charge instead (e.g. a price increase).
  const [keepPast, setKeepPast] = useState(false)
  // Anything in SHOPPING (one-off, subscription or loan) can carry a tracking
  // number; it shows under TRACKING › INCOMING.
  const [trackingInput, setTrackingInput] = useState((et ?? ed)?.tracking?.number ?? startPkg?.tracking.number ?? "")
  // A TRACKING package this purchase is being recorded from.
  const waiting = ed || et ? [] : packages
  const [fromPackage, setFromPackage] = useState<TrackedPackage | null>(startPkg ?? null)
  const [packagesOpen, setPackagesOpen] = useState(false)
  function pickPackage(p: TrackedPackage) {
    setFromPackage(p)
    setKind("EXPENSE")
    setCategory("shopping")
    setFromSale(null)
    if (p.name) setMerchant(p.name)
    setTrackingInput(p.tracking.number)
    setPackagesOpen(false)
    setStep("form")
  }

  // Seller Hub sales from the last 30 days that haven't been recorded yet.
  const sales = ed || et ? [] : unrecordedSales(sellerItems, today)
  const [salesOpen, setSalesOpen] = useState(false)
  const [fromSale, setFromSale] = useState<SellerItem | null>(null)

  function pickSale(item: SellerItem) {
    setFromSale(item)
    setKind("INCOME")
    setRecurring(false)
    setMerchant(item.name)
    setAmount((item.priceCents! / 100).toFixed(2))
    setDate(item.soldOn!)
    setSalesOpen(false)
    setStep("form")
  }

  // SCAN RECEIPT: read a photo on the device and fill in what was found.
  const fileRef = useRef<HTMLInputElement>(null)
  const [scan, setScan] = useState<Scan | null>(null)
  // A fresh ADD TRANSACTION / ADD LOAN first asks how: scan or type it in.
  // Edits and ADD SUBSCRIPTION go straight to the form.
  const [step, setStep] = useState<"choose" | "form">(
    ed || et || preset.kind || startPkg || (preset.recurring && !preset.loan) ? "form" : "choose",
  )
  // A scanned loan's payments that differ from the regular schedule. Saved
  // with it only while the schedule fields still match what was scanned.
  const [loanPlan, setLoanPlan] = useState<{
    key: string; dateOverrides: Record<string, string>; amountOverrides: Record<string, number>
  } | null>(null)

  async function scanReceipt(file: File) {
    const photo = URL.createObjectURL(file)
    setScan({ state: "reading", photo, progress: 0 })
    try {
      const text = await readReceipt(file, (progress) => setScan((s) => (s?.state === "reading" ? { ...s, progress } : s)))
      const found: string[] = [], missed: string[] = []
      setKind("EXPENSE")
      setFromSale(null)
      setLoanPlan(null)
      if (preset.loan || looksLikeLoan(text, today)) {
        // Loan / pay-later screenshot.
        const l = parseLoan(text, today)
        setRecurring(true)
        setIsLoan(true)
        setRepeat(l.interval)
        if (l.merchant) { setMerchant(l.merchant); found.push("NAME") } else missed.push("NAME")
        if (l.amountCents) { setAmount((l.amountCents / 100).toFixed(2)); if (!l.payments) found.push("PAYMENT") } else missed.push("PAYMENT")
        if (l.startDate) setDate(l.startDate)
        if (l.endDate) setEndDate(l.endDate)
        if (l.payments) found.push(`${l.payments} ${l.interval} PAYMENTS`)
        else if (l.startDate && l.endDate) found.push("DATES")
        else missed.push(l.startDate ? "FINAL PAYMENT" : "DATES")
        if (l.category) { setCategory(l.category); found.push("CATEGORY") } else missed.push("CATEGORY")
        const acct = matchAccount(accounts, l.paidWith)
        if (acct) { setAccountId(acct); found.push("CARD") }
        if (l.amountCents && l.startDate && l.endDate && (Object.keys(l.dateOverrides).length || Object.keys(l.amountOverrides).length))
          setLoanPlan({
            key: planKey(l.amountCents, l.startDate, l.endDate, l.interval),
            dateOverrides: l.dateOverrides,
            amountOverrides: l.amountOverrides,
          })
        setScan({ state: "done", photo, found, missed })
        setStep("form")
        return
      }
      const g = parseReceipt(text, today)
      setRecurring(false)
      if (g.merchant) { setMerchant(g.merchant); found.push("NAME") } else missed.push("NAME")
      if (g.amountCents) { setAmount((g.amountCents / 100).toFixed(2)); found.push("AMOUNT") } else missed.push("AMOUNT")
      if (g.date) { setDate(g.date); found.push("DATE") } else missed.push("DATE")
      if (g.category) { setCategory(g.category); found.push("CATEGORY") } else missed.push("CATEGORY")
      const acct = matchAccount(accounts, g.paidWith ?? [])
      if (acct) { setAccountId(acct); found.push("CARD") }
      setScan({ state: "done", photo, found, missed })
      setStep("form")
    } catch {
      setScan({ state: "failed", photo })
    }
  }

  const income = kind === "INCOME"
  const loan = recurring && !income && isLoan
  const amountCents = Math.round(parseFloat(amount.replace(/[$,\s]/g, "")) * 100)
  const canTrack = !income && category === "shopping"
  const tracking = canTrack ? trackingFromInput(trackingInput, (et ?? ed)?.tracking ?? fromPackage?.tracking) : undefined
  // The picked package is used up only if its number is what gets saved.
  const usesPackage = !!fromPackage && !!tracking && tracking.number === fromPackage.tracking.number
  const valid =
    tracking !== null &&
    (income || !!category) &&
    !!merchant.trim() &&
    Number.isFinite(amountCents) &&
    amountCents > 0 &&
    !!date &&
    (!loan || (!!endDate && endDate >= date))

  const newCategory = income ? ("earned" as const) : category
  const newAccount = accountId === CASH ? undefined : accountId
  // Fields that change what past charges were (vs. just a rename / end date).
  const historyChanged =
    !!ed &&
    (amountCents !== ed.amountCents ||
      newCategory !== ed.category ||
      newAccount !== ed.accountId ||
      interval !== ed.interval ||
      date !== ed.startDate)
  const hasPastCharges = !!ed && chargeDates(ed, today).length > 0
  const askAboutPast = historyChanged && hasPastCharges

  function submitEdit() {
    if (!ed || !onUpdateSubscription) return
    const changes: Partial<Subscription> = {
      merchant: merchant.trim(),
      amountCents,
      category: newCategory!,
      accountId: newAccount,
      interval,
      startDate: date,
      isLoan: loan || undefined,
      endDate: loan ? endDate : ed.isLoan ? undefined : ed.endDate,
      tracking: tracking ?? undefined,
    }
    if (!askAboutPast || !keepPast) {
      onUpdateSubscription(ed.id, changes)
      return
    }
    // Split: the old one keeps everything charged through today; a new one
    // takes over from the next date on the new schedule.
    const next = chargeDates({ ...ed, ...changes, endDate: undefined } as Subscription, `${Number(today.slice(0, 4)) + 2}${today.slice(4)}`).find(
      (d) => d > today,
    )
    const id = crypto.randomUUID()
    const continues = !!next && (!changes.endDate || next <= changes.endDate)
    if (continues) onAddSubscription({ ...ed, ...changes, id, startDate: next, addedAt: nowISO() } as Subscription)
    onUpdateSubscription(ed.id, { endDate: today, ...(continues ? { replacedBy: id } : {}) })
  }

  function submit() {
    if (!valid) return
    if (ed) return submitEdit()
    if (et && onUpdateTransaction) {
      // Keep id and addedAt (addedAt decides whether it moves account balances).
      return onUpdateTransaction(et.id, {
        merchant: merchant.trim(),
        amountCents: isCreditEdit && !income ? -amountCents : amountCents,
        category: income ? "earned" : category!,
        accountId: accountId === CASH ? undefined : accountId,
        date,
        // A linked Seller Hub sale stays linked only while it's still income.
        sellerItemId: income ? et.sellerItemId : undefined,
        tracking: tracking ?? undefined,
      })
    }
    if (usesPackage) onUsePackage?.(fromPackage!.id)
    const base = {
      id: crypto.randomUUID(),
      merchant: merchant.trim(),
      amountCents,
      category: income ? ("earned" as const) : category!,
      accountId: accountId === CASH ? undefined : accountId,
    }
    if (recurring)
      onAddSubscription({
        ...base, startDate: date, interval, addedAt: nowISO(),
        ...(loan ? { isLoan: true, endDate } : {}),
        ...(tracking ? { tracking } : {}),
        // The scanned payments that land on another day or amount.
        ...(loan && loanPlan && loanPlan.key === planKey(amountCents, date, endDate, interval)
          ? { dateOverrides: loanPlan.dateOverrides, amountOverrides: loanPlan.amountOverrides }
          : {}),
      })
    else
      onAddTransaction({
        ...base,
        date,
        addedAt: nowISO(),
        ...(tracking ? { tracking } : {}),
        // Only counts as recording the sale if it's still income.
        ...(fromSale && income ? { sellerItemId: fromSale.id } : {}),
      })
  }

  const hint = recurring
    ? `REPEATS ${interval}${loan && endDate ? ` UNTIL ${formatDate(endDate)}` : ""} · UPCOMING ONES SHOW UNDER EXPECTED`
    : date > today
      ? "DATED IN THE FUTURE · WILL SHOW UNDER EXPECTED UNTIL THEN"
      : null

  return (
    <Modal
      title={
        ed
          ? ed.isLoan ? "EDIT LOAN" : ed.category === "earned" ? "EDIT RECURRING INCOME" : "EDIT SUBSCRIPTION"
          : et ? "EDIT TRANSACTION" : "ADD TRANSACTION"
      }
      onClose={onClose}
      onSubmit={submit}
      width="w-[520px]"
      headerRight={
        sales.length > 0 && (
          <button
            type="button"
            onClick={() => setSalesOpen((o) => !o)}
            aria-expanded={salesOpen}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] tracking-widest transition-colors duration-150 ${
              salesOpen
                ? "border-black bg-black text-white dark:border-neutral-200 dark:bg-neutral-200 dark:text-black"
                : "border-black/10 text-black/60 hover:text-black dark:border-white/10 dark:text-white/60 dark:hover:text-white"
            }`}
          >
            <TagIcon className="h-3 w-3" />
            SELLER HUB · {sales.length}
            <ChevronDownIcon className={`h-3 w-3 transition-transform duration-200 ${salesOpen ? "rotate-180" : ""}`} />
          </button>
        )
      }
    >
      {salesOpen && (
        <div className="animate-fade-in -mt-2 rounded-xl border border-black/10 dark:border-white/10">
          <p className="border-b border-black/10 px-4 py-2.5 text-[10px] tracking-widest text-black/40 dark:border-white/10 dark:text-white/40">
            SOLD IN THE LAST 30 DAYS · PICK ONE TO RECORD IT AS INCOME
          </p>
          <ul className="max-h-60 overflow-y-auto">
            {sales.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => pickSale(item)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-black/10 bg-white dark:border-white/10">
                    {item.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.photo} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <TagIcon className="h-4 w-4 text-black/20" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs tracking-widest uppercase">{item.name}</span>
                    <span className="mt-0.5 block text-[10px] tracking-widest text-black/40 dark:text-white/40">
                      SOLD {formatDate(item.soldOn!)}
                    </span>
                  </span>
                  <span className="text-sm tabular-nums" style={{ color: categoryMeta("earned").shade }}>
                    +{formatMoney(item.priceCents!)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {fromSale && (
        <div className="-mt-2 flex items-center justify-between gap-3 rounded-lg bg-black/[0.03] px-3 py-2 text-[10px] tracking-widest text-black/60 dark:bg-white/5 dark:text-white/60">
          <span className="flex min-w-0 items-center gap-2">
            <TagIcon className="h-3 w-3 shrink-0" />
            <span className="truncate">FROM SELLER HUB: {fromSale.name.toUpperCase()}</span>
          </span>
          <button
            type="button"
            onClick={() => setFromSale(null)}
            aria-label="Unlink sale"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
          >
            <PlusIcon className="h-3 w-3 rotate-45" />
          </button>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) scanReceipt(f)
        }}
      />

      {step === "choose" && (
        <>
          {scan && <ScanStatus scan={scan} onRetake={() => fileRef.current?.click()} onDismiss={() => setScan(null)} />}
          <div className="flex flex-col gap-3">
            {waiting.length > 0 && (
              <>
                <ChoiceButton
                  icon={<TruckIcon className="h-5 w-5" />}
                  title="FROM A TRACKED PACKAGE"
                  sub={`${waiting.length} WAITING · FILLS ITS NAME AND TRACKING NUMBER`}
                  disabled={scan?.state === "reading"}
                  onClick={() => setPackagesOpen((o) => !o)}
                />
                {packagesOpen && <PackagePicker packages={waiting} onPick={pickPackage} />}
              </>
            )}
            <ChoiceButton
              icon={<CameraIcon className="h-5 w-5" />}
              title={preset.loan ? "SCAN A SCREENSHOT" : "SCAN A RECEIPT"}
              sub={preset.loan ? "FROM YOUR LENDER OR PAY-LATER APP" : "PHOTO OF A RECEIPT, OR A LOAN SCREENSHOT"}
              disabled={scan?.state === "reading"}
              onClick={() => fileRef.current?.click()}
            />
            <ChoiceButton
              icon={<PencilIcon className="h-5 w-5" />}
              title="ENTER MANUALLY"
              sub="TYPE IN THE DETAILS YOURSELF"
              disabled={scan?.state === "reading"}
              onClick={() => { setScan(null); setStep("form") }}
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
          </div>
        </>
      )}

      {step === "form" && (
      <>
      {scan && <ScanStatus scan={scan} onRetake={() => fileRef.current?.click()} onDismiss={() => setScan(null)} />}

      {ed ? <EditingSummary sub={ed} today={today} /> : <Segmented options={["EXPENSE", "INCOME"] as const} value={kind} onChange={setKind} />}

      {!income && (
        <div className={label}>
          CATEGORY
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIES.map((c) => {
              const Icon = categoryIcons[c.id]
              const active = category === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id as CategoryId)}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-2 rounded-lg border px-2 py-3 text-[10px] tracking-widest transition-colors duration-150 ${
                    active ? "text-black dark:text-white" : "border-black/10 text-black/50 hover:text-black dark:border-white/10 dark:text-white/50 dark:hover:text-white"
                  }`}
                  style={active ? { borderColor: c.shade, background: `${c.shade}12` } : undefined}
                >
                  <span style={{ color: c.shade }}>
                    <Icon className="h-5 w-5" />
                  </span>
                  {c.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <label className={label}>
        {income ? "SOURCE" : "NAME"}
        <input
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          placeholder={income ? "e.g. Paycheck" : loan ? "e.g. Car loan" : "e.g. Trader Joe's"}
          className={`${field} placeholder:text-black/30 dark:placeholder:text-white/30`}
        />
      </label>

      <div className="grid grid-cols-2 gap-6">
        <label className={label}>
          AMOUNT{recurring && (loan ? " PER PAYMENT" : ` PER ${INTERVAL_UNIT[interval]}`)}
          <span className="flex items-center border-b border-black/20 dark:border-white/20">
            <span className="text-sm text-black/40 dark:text-white/40">{income ? "+$" : "$"}</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0.00"
              className="w-full bg-transparent py-2 pl-1 text-sm tabular-nums text-black outline-none placeholder:text-black/30 dark:text-white dark:placeholder:text-white/30"
            />
          </span>
        </label>
        <label className={label}>
          {recurring ? (loan ? "FIRST PAYMENT" : "FIRST CHARGE") : "DATE"}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
      </div>

      <div className={label}>
        {income ? "DEPOSITED TO" : "PAID WITH"}
        <ul role="listbox" aria-label={income ? "Deposited to" : "Paid with"} className="max-h-44 overflow-y-auto border border-black/10 dark:border-white/10">
          {accounts.map((a) => {
            const name = accountName(a)
            return (
              <AccountOption key={a.id} selected={accountId === a.id} onSelect={() => setAccountId(a.id)} sub={a.type}>
                <InstitutionLogo institution={institutionById(a.institutionId)} name={name} size="sm" />
                {name.toUpperCase()}
              </AccountOption>
            )
          })}
          <AccountOption selected={accountId === CASH} onSelect={() => setAccountId(CASH)}>
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-black/10 text-[9px] dark:border-white/10">$</span>
            CASH
          </AccountOption>
        </ul>
        {accounts.length === 0 && <span className="text-[10px] text-black/40 dark:text-white/40">ADD CARDS IN THE ACCOUNTS TAB</span>}
      </div>

      {canTrack && fromPackage && (
        <div className="-mb-2 flex items-center justify-between gap-3 rounded-lg bg-black/[0.03] px-3 py-2 text-[10px] tracking-widest text-black/60 dark:bg-white/5 dark:text-white/60">
          <span className="flex min-w-0 items-center gap-2">
            <TruckIcon className="h-3 w-3 shrink-0" />
            <span className="truncate">FROM TRACKING: {(fromPackage.name ?? fromPackage.tracking.number).toUpperCase()}</span>
          </span>
          <button
            type="button"
            onClick={() => setFromPackage(null)}
            aria-label="Unlink package"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
          >
            <PlusIcon className="h-3 w-3 rotate-45" />
          </button>
        </div>
      )}
      {canTrack && !fromPackage && waiting.length > 0 && (
        <div className="-mb-2 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setPackagesOpen((o) => !o)}
            aria-expanded={packagesOpen}
            className="flex items-center gap-1.5 self-start text-[10px] tracking-widest text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white"
          >
            <TruckIcon className="h-3 w-3" />
            USE A TRACKED PACKAGE · {waiting.length}
            <ChevronDownIcon className={`h-3 w-3 transition-transform duration-200 ${packagesOpen ? "rotate-180" : ""}`} />
          </button>
          {packagesOpen && <PackagePicker packages={waiting} onPick={pickPackage} />}
        </div>
      )}
      {canTrack && (
        <TrackingField value={trackingInput} onChange={setTrackingInput} hint="ADD IT TO FOLLOW THE PACKAGE UNDER TRACKING › INCOMING" />
      )}

      <div className="flex flex-col gap-3">
        {!ed && !et && (
          <Switch checked={recurring} onChange={setRecurring} className="justify-between">
            {income ? "RECURRING" : "SUBSCRIPTION"}
          </Switch>
        )}

        {recurring && (
          <div className="animate-fade-in flex flex-col gap-4 border-l border-black/10 pl-3 dark:border-white/10 sm:pl-4">
            {/* Stacks on phones so the four options fit the width. */}
            <div className="flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              REPEATS
              <Segmented options={["WEEKLY", "BIWEEKLY", "MONTHLY", "YEARLY"] as const} value={interval} onChange={setRepeat} small fill />
            </div>
            {!income && (
              <Checkbox checked={isLoan} onChange={setIsLoan}>
                LOAN
              </Checkbox>
            )}
            {loan && (
              <label className="animate-fade-in flex items-center justify-between gap-4 text-xs tracking-widest text-black/60 dark:text-white/60">
                FINAL PAYMENT
                <input type="date" value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} className={`${field} w-44`} />
              </label>
            )}
          </div>
        )}
      </div>

      {askAboutPast && (
        <div className="animate-fade-in flex flex-col gap-2">
          <Checkbox checked={keepPast} onChange={setKeepPast}>
            KEEP PAST CHARGES AS THEY WERE
          </Checkbox>
          <p className="pl-7 text-[10px] tracking-widest text-black/40 dark:text-white/40">
            {keepPast
              ? "CHANGES START FROM THE NEXT CHARGE · E.G. A PRICE INCREASE"
              : "CHANGES APPLY TO PAST CHARGES TOO · TICK FOR A PRICE CHANGE THAT STARTS NOW"}
          </p>
        </div>
      )}

      {isCreditEdit && !income && (
        <p className="-mt-2 text-[10px] tracking-widest text-black/40 dark:text-white/40">
          THIS IS A CREDIT · IT ADDS MONEY BACK AND LOWERS {categoryMeta(category ?? "other").label} SPENDING
        </p>
      )}

      {hint && <p className="-mt-2 text-[10px] tracking-widest text-black/40 dark:text-white/40">{hint}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={!valid} className={primaryBtn}>{ed || et ? "SAVE CHANGES" : "SAVE"}</button>
        <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
      </div>
      </>
      )}
    </Modal>
  )
}

const planKey = (cents: number, start: string, end: string, interval: Interval) => `${cents}|${start}|${end}|${interval}`

// Card words from the receipt (CHASE, AMEX, DEBIT…) → one of your accounts.
const ALIASES: Record<string, string> = { amex: "american express", "master card": "mastercard" }
function matchAccount(accounts: Account[], words: string[]): string | undefined {
  if (words.includes("cash")) return CASH
  for (const w of words.map((w) => ALIASES[w] ?? w)) {
    const hit = accounts.filter((a) => accountName(a).toLowerCase().includes(w))
    if (hit.length === 1) return hit[0].id
  }
  // Only "DEBIT" or "CREDIT" printed: fine if you have just one of that type.
  for (const type of ["debit", "credit"] as const) {
    if (!words.includes(type)) continue
    const hit = accounts.filter((a) => a.type.toLowerCase() === type)
    if (hit.length === 1) return hit[0].id
  }
}

/** INCOMING packages with no purchase yet, to record one from. */
function PackagePicker({ packages, onPick }: { packages: TrackedPackage[]; onPick: (p: TrackedPackage) => void }) {
  return (
    <ul className="animate-fade-in max-h-60 overflow-y-auto rounded-xl border border-black/10 dark:border-white/10">
      {packages.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onPick(p)}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/5"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs tracking-widest uppercase">{p.name ?? "PACKAGE"}</span>
              <span className="mt-0.5 block truncate text-[10px] tracking-widest text-black/40 dark:text-white/40">
                {detectCarrier(p.tracking.number).name.toUpperCase()} · {p.tracking.number}
              </span>
            </span>
            {p.tracking.status && (
              <span className="shrink-0 text-[10px] tracking-widest text-black/40 dark:text-white/40">
                {STATUS_LABEL[p.tracking.status].toUpperCase()}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  )
}

function ChoiceButton({
  icon, title, sub, disabled, onClick,
}: { icon: React.ReactNode; title: string; sub: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group flex w-full items-center gap-4 rounded-xl border border-black/10 p-4 text-left transition-colors duration-150 hover:border-black/30 hover:bg-black/[0.02] disabled:pointer-events-none disabled:opacity-40 dark:border-white/10 dark:hover:border-white/30 dark:hover:bg-white/[0.03]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-black/10 text-black/70 dark:border-white/10 dark:text-white/70">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs tracking-widest">{title}</span>
        <span className="mt-1 block text-[10px] tracking-widest text-black/40 dark:text-white/40">{sub}</span>
      </span>
      <ChevronRightIcon className="h-4 w-4 shrink-0 text-black/30 transition-transform duration-150 group-hover:translate-x-0.5 dark:text-white/30" />
    </button>
  )
}

type Scan =
  | { state: "reading"; photo: string; progress: number }
  | { state: "done"; photo: string; found: string[]; missed: string[] }
  | { state: "failed"; photo: string }

function ScanStatus({ scan, onRetake, onDismiss }: { scan: Scan; onRetake: () => void; onDismiss: () => void }) {
  const muted = "text-[10px] tracking-widest text-black/40 dark:text-white/40"
  return (
    <div className="animate-fade-in flex items-center gap-3 rounded-xl border border-black/10 bg-black/[0.02] p-3 dark:border-white/10 dark:bg-white/[0.03]">
      <span className="h-14 w-11 shrink-0 overflow-hidden rounded-md border border-black/10 bg-white dark:border-white/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={scan.photo} alt="Receipt" className="h-full w-full object-cover" />
      </span>
      <div className="min-w-0 flex-1">
        {scan.state === "reading" && (
          <>
            <p className="text-xs tracking-widest">READING PHOTO · {Math.round(scan.progress * 100)}%</p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
              <div className="h-full bg-black transition-[width] duration-300 dark:bg-white" style={{ width: `${Math.max(4, scan.progress * 100)}%` }} />
            </div>
            <p className={`mt-1.5 ${muted}`}>STAYS ON THIS DEVICE · FIRST SCAN TAKES LONGER</p>
          </>
        )}
        {scan.state === "done" && (
          <>
            <p className="text-xs tracking-widest">
              {scan.found.length ? `FILLED ${scan.found.join(", ")}` : "COULDN'T READ THIS ONE"}
            </p>
            <p className={`mt-1 ${muted}`}>
              {scan.missed.length ? `ADD ${scan.missed.join(", ")} YOURSELF · ` : ""}CHECK BEFORE SAVING
            </p>
          </>
        )}
        {scan.state === "failed" && (
          <>
            <p className="text-xs tracking-widest">COULDN&apos;T READ THE PHOTO</p>
            <p className={`mt-1 ${muted}`}>CHECK YOUR CONNECTION FOR THE FIRST SCAN, OR TRY ANOTHER PHOTO</p>
          </>
        )}
      </div>
      {scan.state !== "reading" && (
        <div className="flex shrink-0 flex-col items-end gap-1">
          <button type="button" onClick={onRetake} className="rounded-md px-2 py-1 text-[10px] tracking-widest text-black/60 hover:bg-black/5 hover:text-black dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white">
            RETAKE
          </button>
          <button type="button" onClick={onDismiss} aria-label="Dismiss scan" className="flex h-6 w-6 items-center justify-center rounded-full text-black/40 hover:bg-black/5 dark:text-white/40 dark:hover:bg-white/10">
            <PlusIcon className="h-3 w-3 rotate-45" />
          </button>
        </div>
      )}
    </div>
  )
}

function AccountOption({
  selected, onSelect, sub, children,
}: { selected: boolean; onSelect: () => void; sub?: string; children: React.ReactNode }) {
  return (
    <li role="option" aria-selected={selected}>
      <button
        type="button"
        onClick={onSelect}
        className={`flex w-full items-center gap-3 px-3 py-2 text-left text-xs tracking-widest transition-colors duration-150 ${
          selected
            ? "bg-black/5 text-black dark:bg-white/10 dark:text-white"
            : "text-black/70 hover:bg-black/[0.03] hover:text-black dark:text-white/70 dark:hover:bg-white/5 dark:hover:text-white"
        }`}
      >
        {children}
        {sub && <span className="ml-auto text-[10px] text-black/30 dark:text-white/30">{sub}</span>}
      </button>
    </li>
  )
}

/** Top of the EDIT form: what you're editing, as it is right now. */
function EditingSummary({ sub, today }: { sub: Subscription; today: string }) {
  const cat = categoryMeta(sub.category)
  const Icon = sub.isLoan ? LoanIcon : categoryIcons[sub.category]
  const charged = chargeDates(sub, today).length
  const next = nextChargeDate(sub, today)
  return (
    <div className="flex items-center gap-4 rounded-xl border border-black/10 bg-black/[0.02] p-4 dark:border-white/10 dark:bg-white/[0.03]">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-white dark:bg-neutral-900"
        style={{ color: cat.shade, borderColor: cat.shade }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs tracking-widest uppercase">
          {sub.merchant} · {formatMoney(sub.amountCents)} / {INTERVAL_UNIT[sub.interval]}
        </p>
        <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">
          {charged} {charged === 1 ? "CHARGE" : "CHARGES"} SO FAR · {next ? `NEXT ${formatDate(next)}` : "ENDED"}
        </p>
      </div>
    </div>
  )
}
