"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { SellerItem } from "./seller"
import { checkTracking, isActive, needsCheck, RECHECK_MS, type TrackedPackage, type Tracking } from "./tracking"
import type { Subscription, Transaction } from "./types"
import { isSample } from "./sample"

export type TrackingIssue = "not_configured" | "locked" | "limit" | null

type Setter<T> = (fn: (prev: T[]) => T[]) => void
type Job = { list: "txn" | "sub" | "seller" | "pkg"; id: string; number: string }

/** Keeps package statuses current: checks when the app opens, when you come
 *  back to it, every 30 minutes while it's open, and right after a tracking
 *  number is added. Delivered packages aren't checked again. */
export function useTrackingRefresh(
  ready: boolean,
  transactions: Transaction[],
  subscriptions: Subscription[],
  sellerItems: SellerItem[],
  packages: TrackedPackage[],
  setTransactions: Setter<Transaction>,
  setSubscriptions: Setter<Subscription>,
  setSellerItems: Setter<SellerItem>,
  setPackages: Setter<TrackedPackage>,
) {
  const [issue, setIssue] = useState<TrackingIssue>(null)
  const [checking, setChecking] = useState(false)
  // A subscription/loan split by an edit keeps its tracking on both parts;
  // only the current part is checked.
  const currentSubs = subscriptions.filter((s) => !s.replacedBy)
  const latest = useRef({ transactions, subscriptions: currentSubs, sellerItems, packages })
  latest.current = { transactions, subscriptions: currentSubs, sellerItems, packages }
  const running = useRef(false)
  // No API key on the server: stop asking for the rest of this visit.
  const off = useRef(false)

  const run = useCallback(
    async (force = false) => {
      if (running.current || off.current) return
      const want = (t?: Tracking) => !!t && (force ? isActive(t) : needsCheck(t))
      const jobs: Job[] = [
        ...latest.current.transactions.filter((t) => want(t.tracking)).map((t) => ({ list: "txn" as const, id: t.id, number: t.tracking!.number })),
        ...latest.current.subscriptions.filter((s) => want(s.tracking)).map((s) => ({ list: "sub" as const, id: s.id, number: s.tracking!.number })),
        ...latest.current.packages.filter((p) => want(p.tracking)).map((p) => ({ list: "pkg" as const, id: p.id, number: p.tracking.number })),
        ...latest.current.sellerItems.filter((i) => want(i.tracking)).map((i) => ({ list: "seller" as const, id: i.id, number: i.tracking!.number })),
        // Sample data's tracking numbers are made up: never send them to the carrier service.
      ].filter((job) => !isSample(job.id))
      if (!jobs.length) return
      running.current = true
      setChecking(true)
      try {
        for (const job of jobs) {
          const r = await checkTracking(job.number)
          if (!r.ok && (r.reason === "not_configured" || r.reason === "locked" || r.reason === "limit")) {
            if (r.reason === "not_configured") off.current = true
            setIssue(r.reason)
            break
          }
          if (r.ok) setIssue(null)
          const checkedAt = new Date().toISOString()
          // Only update if the number wasn't changed while we were checking.
          const patch = (t?: Tracking): Tracking | undefined =>
            t && t.number === job.number ? (r.ok ? { number: t.number, ...r.tracking, checkedAt } : { ...t, checkedAt }) : t
          if (job.list === "txn") setTransactions((prev) => prev.map((t) => (t.id === job.id ? { ...t, tracking: patch(t.tracking) } : t)))
          else if (job.list === "pkg") setPackages((prev) => prev.map((p) => (p.id === job.id ? { ...p, tracking: patch(p.tracking) ?? p.tracking } : p)))
          else if (job.list === "sub") setSubscriptions((prev) => prev.map((s) => (s.id === job.id ? { ...s, tracking: patch(s.tracking) } : s)))
          else setSellerItems((prev) => prev.map((i) => (i.id === job.id ? { ...i, tracking: patch(i.tracking) } : i)))
        }
      } finally {
        running.current = false
        setChecking(false)
      }
    },
    [setTransactions, setSubscriptions, setSellerItems, setPackages],
  )

  // On open, on coming back to the app, and every 30 minutes while open.
  useEffect(() => {
    if (!ready) return
    run()
    const onVisible = () => document.visibilityState === "visible" && run()
    document.addEventListener("visibilitychange", onVisible)
    const timer = setInterval(() => run(), RECHECK_MS)
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      clearInterval(timer)
    }
  }, [ready, run])

  // A newly added number gets checked right away.
  const unchecked = [...transactions.map((t) => t.tracking), ...currentSubs.map((s) => s.tracking), ...sellerItems.map((i) => i.tracking), ...packages.map((p) => p.tracking)]
    .filter((t) => t && !t.checkedAt)
    .map((t) => t!.number)
    .join(",")
  useEffect(() => {
    if (ready && unchecked) run()
  }, [ready, unchecked, run])

  return {
    trackingIssue: issue,
    checkingTracking: checking,
    refreshTracking: () => {
      off.current = false
      run(true)
    },
  }
}
