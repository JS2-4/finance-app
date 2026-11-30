import type { Tracking } from "./tracking"
export type SellerStatus = "LISTED" | "SOLD"

/** One place an unsold item is listed: a price, a link, or both. */
export type Listing = {
  id: string
  priceCents?: number
  /** Full URL (https://…). */
  url?: string
}

export type SellerItem = {
  id: string
  name: string
  /** Downscaled JPEG data URL (see resizeImage), or undefined for no photo. */
  photo?: string
  /** What you paid / retail price. Cents. */
  retailCents: number
  /** SOLD: what it sold for. LISTED: the lowest asking price across
   *  `listings` (kept here so totals have one number to use). Cents. */
  priceCents?: number
  /** LISTED: every place it's listed, each with its own price and/or link. */
  listings?: Listing[]
  status: SellerStatus
  /** YYYY-MM-DD, when SOLD. */
  soldOn?: string
  /** ISO datetime it was added. */
  addedAt: string
  /** Set once this sale has been recorded as income through ADD TRANSACTION,
   *  so it isn't offered there again. */
  linkedTransactionId?: string
  /** Eye toggled off on ANALYTICS: left out of every total and the chart. */
  hiddenFromAnalytics?: boolean
  /** SOLD: the package on its way to the buyer (shows under TRACKING › OUTGOING). */
  tracking?: Tracking
}

/** Sold in the last 30 days and not yet recorded as income. */
export function unrecordedSales(items: SellerItem[], today: string) {
  const [y, m, d] = today.split("-").map(Number)
  const from = new Date(y, m - 1, d - 30)
  const fromISO = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`
  return items
    .filter((i) => i.status === "SOLD" && i.priceCents !== undefined && i.soldOn && i.soldOn >= fromISO && i.soldOn <= today && !i.linkedTransactionId)
    .sort((a, b) => b.soldOn!.localeCompare(a.soldOn!))
}

/** Sold price − retail, only once it's sold. Null = show "–". */
export const profitCents = (item: SellerItem) =>
  item.status === "SOLD" && item.priceCents !== undefined ? item.priceCents - item.retailCents : null

/** Shrink a photo to at most `max` px on its long side, as JPEG, so it can
 *  live in app state without bloating it. */
export function resizeImage(file: File, max = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext("2d")!
      ctx.fillStyle = "#fff" // transparent PNGs get a white ground, like the closet tiles
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL("image/jpeg", 0.85))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Couldn't read that image"))
    }
    img.src = url
  })
}

/** The date a listing is sorted by: when it sold, or when it was added if it hasn't. */
export const listingDate = (item: SellerItem) => item.soldOn ?? item.addedAt.slice(0, 10)

/** Newest first; same day → most recently added first. */
export const byListingDate = (a: SellerItem, b: SellerItem) =>
  listingDate(b).localeCompare(listingDate(a)) || b.addedAt.localeCompare(a.addedAt)

/** Asking prices of a listed item, lowest first (falls back to priceCents for
 *  items saved before multiple listings existed). */
export function askingPrices(item: SellerItem): number[] {
  const fromListings = (item.listings ?? []).map((l) => l.priceCents).filter((c): c is number => c !== undefined)
  const prices = fromListings.length ? fromListings : item.priceCents !== undefined ? [item.priceCents] : []
  return [...prices].sort((a, b) => a - b)
}

/** "https://www.ebay.com/itm/123" -> "EBAY". Falls back to the raw text. */
export function platformName(url: string) {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^m\./, "")
    const known: Record<string, string> = { "facebook.com": "FACEBOOK", "fb.com": "FACEBOOK", "posh.mk": "POSHMARK" }
    return (known[host] ?? host.split(".")[0]).toUpperCase()
  } catch {
    return url.toUpperCase()
  }
}

/** Accept "ebay.com/itm/1" as well as full URLs. Null if it isn't a URL. */
export function normalizeUrl(raw: string): string | null {
  const v = raw.trim()
  if (!v) return null
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`)
    return u.hostname.includes(".") ? u.toString() : null
  } catch {
    return null
  }
}

/** Only ordinary web links (http/https) are ever used as a link target, so a
 *  "javascript:" or similar link can't run code even if it got into the data
 *  (e.g. from an imported backup someone else made). */
export function safeUrl(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    const u = new URL(url)
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : undefined
  } catch {
    return undefined
  }
}

/** Photos are only ever images embedded by the app itself (data:image/…),
 *  never outside addresses. */
export const safePhoto = (photo: string | undefined) =>
  typeof photo === "string" && photo.startsWith("data:image/") ? photo : undefined
