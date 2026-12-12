// Package tracking for purchases (INCOMING) and Seller Hub sales (OUTGOING).
// The carrier is worked out from the tracking number itself; live status comes
// from /api/track (Ship24) when it's set up on the server.

export type TrackStatus = "label_created" | "in_transit" | "out_for_delivery" | "pickup" | "issue" | "delivered"

export type Tracking = {
  /** Tracking number, uppercased, spaces removed. */
  number: string
  /** Last status from the carrier; undefined until the first successful check. */
  status?: TrackStatus
  /** The carrier's own words for the latest scan, e.g. "Departed USPS facility". */
  detail?: string
  location?: string
  /** YYYY-MM-DD estimate, when the carrier gives one. */
  eta?: string
  /** YYYY-MM-DD, once delivered. */
  deliveredOn?: string
  /** ISO datetime of the last check (successful or not). */
  checkedAt?: string
}

/** A package tracked on its own, with no purchase or sale attached (yet).
 *  INCOMING = coming to you, OUTGOING = going to a buyer. */
export type TrackedPackage = {
  id: string
  direction: "incoming" | "outgoing"
  /** Optional label, e.g. "Charcoal hoodie". Used as the name if a purchase is recorded from it. */
  name?: string
  tracking: Tracking
  /** ISO datetime it was added. */
  addedAt: string
}

export type Carrier = { id: string; name: string; url: (n: string) => string }

const enc = encodeURIComponent
const CARRIERS = {
  ups: { id: "ups", name: "UPS", url: (n: string) => `https://www.ups.com/track?tracknum=${enc(n)}` },
  usps: { id: "usps", name: "USPS", url: (n: string) => `https://tools.usps.com/go/TrackConfirmAction?tLabels=${enc(n)}` },
  fedex: { id: "fedex", name: "FedEx", url: (n: string) => `https://www.fedex.com/fedextrack/?trknbr=${enc(n)}` },
  dhl: { id: "dhl", name: "DHL", url: (n: string) => `https://www.dhl.com/us-en/home/tracking/tracking-express.html?tracking-id=${enc(n)}` },
  amazon: { id: "amazon", name: "Amazon", url: (n: string) => `https://track.amazon.com/tracking/${enc(n)}` },
  other: { id: "other", name: "Carrier", url: (n: string) => `https://t.17track.net/en#nums=${enc(n)}` },
} satisfies Record<string, Carrier>

/** Best guess from the number's format. Ambiguous formats lean to the most
 *  common US carrier for that length. */
export function detectCarrier(number: string): Carrier {
  const n = number.toUpperCase()
  if (/^1Z[0-9A-Z]{16}$/.test(n)) return CARRIERS.ups
  if (/^TBA\d{9,15}$/.test(n)) return CARRIERS.amazon
  if (/^9[1-5]\d{18,24}$/.test(n) || /^(420\d{5,9})?9[1-5]\d{18,24}$/.test(n) || /^[A-Z]{2}\d{9}US$/.test(n)) return CARRIERS.usps
  if (/^(\d{12}|\d{15}|\d{20}|\d{22})$/.test(n)) return CARRIERS.fedex
  if (/^\d{10,11}$/.test(n) || /^JJD\d{18}$/.test(n)) return CARRIERS.dhl
  return CARRIERS.other
}

// Query parameters carriers use for the number in their tracking links.
const LINK_PARAMS = ["tracknum", "tLabels", "tLabel", "trknbr", "tracknumbers", "tracking-id", "trackingNumber", "tracking_number", "nums", "q"]

/** Takes what was typed or pasted (a number or a carrier link) and returns a
 *  clean tracking number, or null if it doesn't look like one. */
export function cleanTrackingNumber(input: string): string | null {
  let raw = input.trim()
  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw)
      const params = new URLSearchParams(url.hash.replace(/^#/, "")) // 17track uses #nums=
      raw =
        LINK_PARAMS.map((k) => url.searchParams.get(k) ?? params.get(k)).find(Boolean) ??
        url.pathname.split("/").filter(Boolean).at(-1) ??
        ""
      raw = raw.split(",")[0]
    } catch {
      return null
    }
  }
  const n = raw.replace(/[\s-]/g, "").toUpperCase()
  return /^[A-Z0-9]{8,40}$/.test(n) && /\d/.test(n) ? n : null
}

export const STATUS_LABEL: Record<TrackStatus, string> = {
  label_created: "Label Created",
  in_transit: "In Transit",
  out_for_delivery: "Out for Delivery",
  pickup: "Ready for Pickup",
  issue: "Delivery Issue",
  delivered: "Delivered",
}

/** Still with the carrier (anything but delivered). */
export const isActive = (t?: Tracking) => !!t && t.status !== "delivered"

/** Delivered in the last `days` days (shown dimmed under the active ones). */
export function deliveredWithin(t: Tracking | undefined, today: string, days: number) {
  if (!t || t.status !== "delivered") return false
  if (!t.deliveredOn) return true
  const d = new Date(`${today}T00:00:00`)
  d.setDate(d.getDate() - days)
  return t.deliveredOn >= d.toISOString().slice(0, 10)
}

/** Keeps only valid fields (backups are untrusted). */
export function safeTracking(t: unknown): Tracking | undefined {
  if (!t || typeof t !== "object") return
  const o = t as Record<string, unknown>
  const number = typeof o.number === "string" ? cleanTrackingNumber(o.number) : null
  if (!number) return
  const str = (v: unknown, max = 120) => (typeof v === "string" ? v.slice(0, max) : undefined)
  const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
  return {
    number,
    status: typeof o.status === "string" && o.status in STATUS_LABEL ? (o.status as TrackStatus) : undefined,
    detail: str(o.detail),
    location: str(o.location, 80),
    eta: date(o.eta),
    deliveredOn: date(o.deliveredOn),
    checkedAt: str(o.checkedAt, 40),
  }
}

/** Backups are untrusted: keeps only well-formed packages. */
export function safePackages(list: unknown): TrackedPackage[] {
  if (!Array.isArray(list)) return []
  return list.flatMap((p) => {
    if (!p || typeof p !== "object") return []
    const o = p as Record<string, unknown>
    const tracking = safeTracking(o.tracking)
    if (!tracking || typeof o.id !== "string") return []
    return [{
      id: o.id.slice(0, 64),
      direction: o.direction === "outgoing" ? "outgoing" : "incoming",
      name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 80) : undefined,
      tracking,
      addedAt: typeof o.addedAt === "string" ? o.addedAt.slice(0, 40) : new Date().toISOString(),
    } satisfies TrackedPackage]
  })
}

// ---------- checking status ----------

const PASSCODE_KEY = "finance-app:tracking-passcode"
export function getPasscode() {
  try { return localStorage.getItem(PASSCODE_KEY) ?? "" } catch { return "" }
}
export function setPasscode(v: string) {
  try { v ? localStorage.setItem(PASSCODE_KEY, v) : localStorage.removeItem(PASSCODE_KEY) } catch {}
}

export type CheckResult =
  | { ok: true; tracking: Omit<Tracking, "number" | "checkedAt"> }
  | { ok: false; reason: "not_configured" | "locked" | "not_found" | "limit" | "error" }

/** Asks the server for the latest status of one tracking number. */
export async function checkTracking(number: string): Promise<CheckResult> {
  try {
    const res = await fetch("/api/track", {
      method: "POST",
      headers: { "content-type": "application/json", "x-tracking-passcode": getPasscode() },
      body: JSON.stringify({ number, carrier: detectCarrier(number).id }),
    })
    if (res.status === 501) return { ok: false, reason: "not_configured" }
    if (res.status === 401) return { ok: false, reason: "locked" }
    if (res.status === 404) return { ok: false, reason: "not_found" }
    if (res.status === 429) return { ok: false, reason: "limit" }
    if (!res.ok) return { ok: false, reason: "error" }
    return { ok: true, tracking: await res.json() }
  } catch {
    return { ok: false, reason: "error" }
  }
}

/** How long to wait before checking a package again. */
export const RECHECK_MS = 30 * 60 * 1000
export const needsCheck = (t: Tracking, now = Date.now()) =>
  isActive(t) && (!t.checkedAt || now - new Date(t.checkedAt).getTime() > RECHECK_MS)
