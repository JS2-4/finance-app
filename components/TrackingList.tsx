"use client"

import Link from "next/link"
import { useState } from "react"
import { formatDate, todayISO } from "@/lib/finance"
import { useFinance } from "@/lib/store"
import { deliveredWithin, getPasscode, isActive, setPasscode, type Tracking, type TrackStatus } from "@/lib/tracking"
import { categoryMeta } from "@/lib/categories"
import { categoryIcons } from "./categoryIcons"
import { RefreshIcon, TagIcon, TruckIcon } from "./icons"
import { TrackingDetails, TrackingLink, TrackingStatus } from "./TrackingParts"

export type Package = {
  id: string
  name: string
  /** "BOUGHT 11/24/2026 · $89.99" */
  sub: string
  photo?: string
  tracking: Tracking
  /** EDIT on the card. */
  onEdit?: () => void
  editHref?: string
  /** Thumbnail when there's no photo: a shopping bag, a sale tag, or a box (package only). */
  icon?: "shop" | "sale" | "package"
  /** Extra button under the tracking link, e.g. RECORD PURCHASE. */
  action?: { label: string; onClick: () => void }
}

// Most urgent first.
const ORDER: Record<TrackStatus | "none", number> = {
  out_for_delivery: 0, issue: 1, pickup: 2, in_transit: 3, label_created: 4, none: 5, delivered: 6,
}

/** INCOMING / OUTGOING: everything still with a carrier, plus the last week's
 *  deliveries (dimmed) so you can see it arrived. */
export function TrackingList({ title, packages, empty }: { title: string; packages: Package[]; empty: React.ReactNode }) {
  const { trackingIssue, checkingTracking, refreshTracking } = useFinance()
  const today = todayISO()
  const onTheWay = packages
    .filter((p) => isActive(p.tracking))
    .sort((a, b) => ORDER[a.tracking.status ?? "none"] - ORDER[b.tracking.status ?? "none"] || (a.tracking.eta ?? "9").localeCompare(b.tracking.eta ?? "9"))
  const delivered = packages
    .filter((p) => deliveredWithin(p.tracking, today, 7))
    .sort((a, b) => (b.tracking.deliveredOn ?? "").localeCompare(a.tracking.deliveredOn ?? ""))
  const outForDelivery = onTheWay.filter((p) => p.tracking.status === "out_for_delivery").length
  const lastCheck = packages.map((p) => p.tracking.checkedAt ?? "").sort().at(-1)

  return (
    <section className="mx-auto w-full max-w-4xl px-4 pt-6 pb-14 sm:px-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xs tracking-widest text-black/60 dark:text-white/60">{title}</h1>
          <div className="mt-3 flex flex-wrap gap-x-14 gap-y-3">
            <div>
              <p className="text-2xl font-light tabular-nums sm:text-3xl">{onTheWay.length}</p>
              <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">ON THE WAY</p>
            </div>
            <div>
              <p className="text-2xl font-light tabular-nums sm:text-3xl">{outForDelivery}</p>
              <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">OUT FOR DELIVERY</p>
            </div>
          </div>
        </div>
        {trackingIssue !== "not_configured" && onTheWay.length > 0 && (
          <button
            type="button"
            onClick={refreshTracking}
            disabled={checkingTracking}
            className="flex shrink-0 items-center gap-2 rounded-full border border-black/10 px-3 py-1.5 text-[10px] tracking-widest text-black/60 transition-colors hover:border-black/30 hover:text-black disabled:opacity-50 dark:border-white/10 dark:text-white/60 dark:hover:border-white/30 dark:hover:text-white"
          >
            <RefreshIcon className={`h-3 w-3 ${checkingTracking ? "animate-spin" : ""}`} />
            {checkingTracking ? "CHECKING" : lastCheck ? `UPDATED ${since(lastCheck)}` : "REFRESH"}
          </button>
        )}
      </div>

      <IssueBanner />

      <ul className="mt-8 grid grid-cols-1 gap-[22px] sm:grid-cols-2">
        {onTheWay.map((p) => <PackageCard key={p.id} pkg={p} />)}
        {onTheWay.length === 0 && (
          <li className="flex min-h-[140px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/15 px-6 py-8 text-center text-[10px] tracking-widest text-black/40 dark:border-white/15 dark:text-white/40 sm:col-span-2">
            {empty}
          </li>
        )}
      </ul>

      {delivered.length > 0 && (
        <>
          <p className="mt-10 mb-3 text-[10px] tracking-widest text-black/40 dark:text-white/40">DELIVERED THIS WEEK</p>
          <ul className="grid grid-cols-1 gap-[22px] opacity-60 sm:grid-cols-2">
            {delivered.map((p) => <PackageCard key={p.id} pkg={p} />)}
          </ul>
        </>
      )}
    </section>
  )
}

function since(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  return min < 1 ? "JUST NOW" : min < 60 ? `${min} MIN AGO` : min < 1440 ? `${Math.round(min / 60)} HR AGO` : `${Math.round(min / 1440)} DAYS AGO`
}

function PackageCard({ pkg }: { pkg: Package }) {
  const t = pkg.tracking
  const ShopIcon = categoryIcons.shopping
  const edit = "text-[10px] tracking-widest text-black/40 underline-offset-4 hover:text-black hover:underline dark:text-white/40 dark:hover:text-white"
  return (
    <li className="animate-fade-in-up tile-spotlight flex flex-col gap-3 rounded-xl border border-black/10 p-4 dark:border-white/10">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/10 bg-white dark:border-white/10 dark:bg-neutral-900">
          {pkg.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pkg.photo} alt="" className="h-full w-full object-contain" />
          ) : pkg.icon === "sale" ? (
            <TagIcon className="h-5 w-5 text-black/30 dark:text-white/30" />
          ) : pkg.icon === "package" ? (
            <TruckIcon className="h-5 w-5 text-black/30 dark:text-white/30" />
          ) : (
            <span style={{ color: categoryMeta("shopping").shade }}><ShopIcon className="h-5 w-5" /></span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs tracking-widest uppercase">{pkg.name}</p>
          <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">{pkg.sub}</p>
        </div>
        {pkg.onEdit ? (
          <button type="button" onClick={pkg.onEdit} className={edit}>EDIT</button>
        ) : pkg.editHref ? (
          <Link href={pkg.editHref} className={edit}>EDIT</Link>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-3">
        <TrackingStatus tracking={t} />
        <span className="shrink-0 text-[10px] tracking-widest text-black/40 dark:text-white/40">
          {t.deliveredOn ? formatDate(t.deliveredOn) : t.eta ? `ARRIVES ${formatDate(t.eta)}` : ""}
        </span>
      </div>
      <TrackingLink tracking={t} />
      <TrackingDetails tracking={t} />
      {pkg.action && (
        <button
          type="button"
          onClick={pkg.action.onClick}
          className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-black/20 py-2 text-[10px] tracking-widest text-black/50 transition-colors hover:border-black/40 hover:text-black dark:border-white/20 dark:text-white/50 dark:hover:border-white/40 dark:hover:text-white"
        >
          {pkg.action.label}
        </button>
      )}
    </li>
  )
}

function IssueBanner() {
  const { trackingIssue, refreshTracking } = useFinance()
  const [code, setCode] = useState(getPasscode)
  if (!trackingIssue) return null
  const box = "mt-6 rounded-xl border border-black/10 bg-black/[0.02] px-4 py-3 text-[10px] tracking-widest text-black/60 dark:border-white/10 dark:bg-white/[0.03] dark:text-white/60"
  if (trackingIssue === "not_configured")
    return <p className={box}>LIVE STATUS ISN&apos;T SET UP YET · TAP TRACK TO SEE A PACKAGE ON THE CARRIER&apos;S SITE</p>
  if (trackingIssue === "limit")
    return <p className={box}>THIS MONTH&apos;S FREE TRACKING LIMIT IS USED UP · TAP TRACK TO SEE A PACKAGE ON THE CARRIER&apos;S SITE</p>
  return (
    <form
      className={`${box} flex flex-wrap items-center gap-3`}
      onSubmit={(e) => {
        e.preventDefault()
        setPasscode(code.trim())
        refreshTracking()
      }}
    >
      <span className="flex-1">ENTER YOUR TRACKING PASSCODE TO SEE LIVE STATUS</span>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        type="password"
        aria-label="Tracking passcode"
        className="w-36 border border-black/10 bg-white px-2 py-1.5 text-sm text-black dark:border-white/10 dark:bg-neutral-900 dark:text-white"
      />
      <button type="submit" className="rounded-lg bg-black px-3 py-1.5 text-white dark:bg-white dark:text-black">UNLOCK</button>
    </form>
  )
}

