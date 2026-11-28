import type { CategoryId } from "./types"

// Turns OCR text from a receipt photo into transaction fields. Runs entirely on
// the device: rules, not AI, so every result is a suggestion to check.

export type ReceiptGuess = {
  merchant?: string
  amountCents?: number
  date?: string
  category?: CategoryId
  /** "cash" when the receipt says it was paid in cash; otherwise card words
   *  found (VISA, AMEX, CHASE…) for matching against your accounts. */
  paidWith?: string[]
}

// Money like 12.99, 1,204.50, $ 8.00. OCR often reads "." as "," or adds a
// space before the cents, so both are allowed.
const MONEY = /(?:\$\s?)?(\d{1,3}(?:,\d{3})+|\d{1,5})\s?[.,]\s?(\d{2})(?!\d)/g

export function amountsIn(line: string): number[] {
  return [...line.matchAll(MONEY)].map((m) => Number(m[1].replace(/,/g, "")) * 100 + Number(m[2]))
}

// Lines naming the final amount, strongest first. Each is checked against the
// lines that only look similar (SUBTOTAL, TOTAL SAVINGS…).
const TOTAL_WORDS = [/grand\s*total/, /(amount|balance|total)\s*due/, /\btotal\b/, /\bamount\b/, /\bpurchase\b/]
const NOT_TOTAL = /sub\s*-?\s*total|savings|saved|discount|tax|items?\b|qty|tip\s*suggest|change|tender|points/

export function findAmount(lines: string[]): number | undefined {
  for (const word of TOTAL_WORDS) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const l = lines[i].toLowerCase()
      if (!word.test(l) || NOT_TOTAL.test(l)) continue
      // The number may sit on the same line or wrap onto the next one.
      const found = amountsIn(lines[i]).at(-1) ?? amountsIn(lines[i + 1] ?? "").at(-1)
      if (found) return found
    }
  }
  // No TOTAL line read: fall back to the biggest amount that isn't cash handed
  // over or change given back.
  const all = lines.filter((l) => !/cash|change|tender/i.test(l)).flatMap(amountsIn)
  return all.length ? Math.max(...all) : undefined
}

export const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const pad = (n: number) => String(n).padStart(2, "0")

export function validDate(y: number, m: number, d: number): string | undefined {
  if (y < 100) y += 2000
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return
  const iso = `${y}-${pad(m)}-${pad(d)}`
  // Rejects 02/31 etc.
  return new Date(`${iso}T00:00:00`).getDate() === d ? iso : undefined
}

export function findDate(text: string, today: string): string | undefined {
  const found: string[] = []
  const t = text.toLowerCase()
  for (const m of t.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const d = validDate(+m[1], +m[2], +m[3]); if (d) found.push(d)
  }
  for (const m of t.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/g)) {
    // US receipts: month first. Fall back to day first if that can't be a date.
    const d = validDate(+m[3], +m[1], +m[2]) ?? validDate(+m[3], +m[2], +m[1]); if (d) found.push(d)
  }
  for (const m of t.matchAll(/\b([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) {
    const mi = MONTHS.indexOf(m[1]); const d = mi >= 0 ? validDate(+m[3], mi + 1, +m[2]) : undefined; if (d) found.push(d)
  }
  for (const m of t.matchAll(/\b(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})\b/g)) {
    const mi = MONTHS.indexOf(m[2]); const d = mi >= 0 ? validDate(+m[3], mi + 1, +m[1]) : undefined; if (d) found.push(d)
  }
  // A receipt can't be from the future; misreads often are.
  return found.find((d) => d <= today)
}

// Known names → [how to show it, category]. Checked first since a name is a
// much stronger signal than words on the receipt.
const MERCHANTS: [RegExp, string, CategoryId][] = [
  [/starbucks/, "Starbucks", "food"], [/mc\s?donald/, "McDonald's", "food"], [/chipotle/, "Chipotle", "food"],
  [/taco\s?bell/, "Taco Bell", "food"], [/in-?n-?out/, "In-N-Out", "food"], [/panda\s?express/, "Panda Express", "food"],
  [/subway/, "Subway", "food"], [/dunkin/, "Dunkin'", "food"], [/chick-?fil-?a/, "Chick-fil-A", "food"],
  [/trader\s?joe/, "Trader Joe's", "food"], [/whole\s?foods/, "Whole Foods", "food"], [/safeway/, "Safeway", "food"],
  [/save\s?mart/, "Save Mart", "food"], [/kroger/, "Kroger", "food"], [/aldi\b/, "Aldi", "food"],
  [/sprouts/, "Sprouts", "food"], [/raley/, "Raley's", "food"], [/smart\s?(&|and)\s?final/, "Smart & Final", "food"],
  [/doordash/, "DoorDash", "food"], [/uber\s?eats/, "Uber Eats", "food"], [/jack\s?in\s?the\s?box/, "Jack in the Box", "food"],
  [/shell\b/, "Shell", "transport"], [/chevron/, "Chevron", "transport"], [/\barco\b/, "ARCO", "transport"],
  [/exxon/, "Exxon", "transport"], [/mobil\b/, "Mobil", "transport"], [/valero/, "Valero", "transport"],
  [/\buber\b/, "Uber", "transport"], [/\blyft\b/, "Lyft", "transport"],
  [/\bamc\b/, "AMC", "entertainment"], [/regal/, "Regal", "entertainment"], [/cinemark/, "Cinemark", "entertainment"],
  [/ticketmaster/, "Ticketmaster", "entertainment"], [/gamestop/, "GameStop", "entertainment"],
  [/target/, "Target", "shopping"], [/walmart|wal-mart/, "Walmart", "shopping"], [/costco/, "Costco", "shopping"],
  [/amazon/, "Amazon", "shopping"], [/best\s?buy/, "Best Buy", "shopping"], [/\bnike\b/, "Nike", "shopping"],
  [/adidas/, "Adidas", "shopping"], [/uniqlo/, "Uniqlo", "shopping"], [/\bzara\b/, "Zara", "shopping"],
  [/\bh\s?&\s?m\b/, "H&M", "shopping"], [/nordstrom/, "Nordstrom", "shopping"], [/macy/, "Macy's", "shopping"],
  [/\bross\b/, "Ross", "shopping"], [/tj\s?maxx/, "TJ Maxx", "shopping"], [/marshalls/, "Marshalls", "shopping"],
  [/home\s?depot/, "Home Depot", "shopping"], [/\bikea\b/, "IKEA", "shopping"], [/apple\s?store/, "Apple Store", "shopping"],
  [/musinsa/, "Musinsa", "shopping"], [/ssense/, "SSENSE", "shopping"], [/grailed/, "Grailed", "shopping"],
  [/stockx/, "StockX", "shopping"], [/\bgoat\b/, "GOAT", "shopping"], [/\bkith\b/, "Kith", "shopping"],
  [/\bcvs\b/, "CVS", "shopping"], [/walgreens/, "Walgreens", "shopping"],
]

// Words that hint at a category when the store isn't one we know.
const HINTS: Record<Exclude<CategoryId, "other">, RegExp> = {
  food: /restaurant|cafe|caf[eé]|coffee|espresso|latte|pizza|burger|taco|burrito|grill|kitchen|bakery|deli|sushi|ramen|boba|\btea\b|grocery|market|produce|dine|server|table\s?#?\d|gratuity|\btip\b|meal|drink|soda|fries/g,
  transport: /\bgas\b|fuel|unleaded|diesel|gallon|\bgal\b|pump|parking|toll|transit|\bfare\b|car\s?wash|auto|tire|oil\s?change/g,
  entertainment: /cinema|theat(er|re)|movie|ticket|admission|concert|bowling|arcade|museum|\bgame\b|tickets/g,
  shopping: /\bstore\b|outlet|apparel|clothing|shoes|size\b|sku|return\s?policy|exchange|merchandise|\bdept\b/g,
}

export function findCategory(text: string): CategoryId | undefined {
  const t = text.toLowerCase()
  const known = MERCHANTS.find(([re]) => re.test(t))
  if (known) return known[2]
  let best: CategoryId | undefined, top = 0
  for (const [id, re] of Object.entries(HINTS)) {
    const n = t.match(re)?.length ?? 0
    if (n > top) { top = n; best = id as CategoryId }
  }
  return best
}

// "BOB'S SHOES" → "Bob's Shoes" (not "Bob'S").
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s&/-])([a-z])/g, (_, sep, c) => sep + c.toUpperCase())

export function findMerchant(lines: string[]): string | undefined {
  const all = lines.join("\n").toLowerCase()
  const known = MERCHANTS.find(([re]) => re.test(all))
  if (known) return known[1]
  // Otherwise the store name is usually the first real line at the top.
  for (const line of lines.slice(0, 6)) {
    const l = line.replace(/[^a-zA-Z0-9&' -]/g, " ").replace(/\s+/g, " ").trim()
    const letters = l.replace(/[^a-zA-Z]/g, "").length
    if (letters < 3 || letters < l.length * 0.6) continue // mostly numbers: address, phone, date
    if (/welcome|receipt|thank|store\s?#|www|\.com|tel|phone|order|cashier|^\d/i.test(l)) continue
    if (/\b(st|street|ave|avenue|blvd|rd|road|dr|drive|suite|ste|hwy)\b/i.test(l)) continue
    return titleCase(l).slice(0, 40)
  }
}

const CARD_WORDS = /\b(visa|mastercard|master\s?card|amex|american\s?express|discover|chase|capital\s?one|citi|wells\s?fargo|bank\s?of\s?america|apple\s?pay|debit|credit)\b/g

/** Card/payment words on the page, or ["cash"] if it was paid in cash. */
export function findPaidWith(text: string): string[] {
  const lower = text.toLowerCase()
  const cards = [...new Set([...lower.matchAll(CARD_WORDS)].map((m) => m[1].replace(/\s+/g, " ")))]
  return cards.length ? cards : /\bcash\b/.test(lower) ? ["cash"] : []
}

export const toLines = (text: string) => text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)

export function parseReceipt(text: string, today: string): ReceiptGuess {
  const lines = toLines(text)
  return {
    merchant: findMerchant(lines),
    amountCents: findAmount(lines),
    date: findDate(text, today),
    category: findCategory(text),
    paidWith: findPaidWith(text),
  }
}

/** Shrinks the photo and converts it to greyscale with more contrast, which
 *  makes OCR faster on phones and more reliable on dim or creased receipts. */
export async function prepareReceipt(file: File, maxSide = 1800): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // Greyscale, then stretch so the darkest ink is black and the paper white.
  // Done by hand because older iPhones' Safari ignores canvas filters.
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const px = img.data
  const grey = new Uint8ClampedArray(px.length / 4)
  const hist = new Uint32Array(256)
  for (let i = 0; i < grey.length; i++) {
    const g = (px[i * 4] * 299 + px[i * 4 + 1] * 587 + px[i * 4 + 2] * 114) / 1000
    grey[i] = g; hist[grey[i]]++
  }
  // Ignore the darkest/lightest 1% so a shadow or glare spot doesn't set the range.
  let lo = 0, hi = 255, seen = 0
  while (lo < 255 && (seen += hist[lo]) < grey.length * 0.01) lo++
  seen = 0
  while (hi > 0 && (seen += hist[hi]) < grey.length * 0.01) hi--
  const range = Math.max(1, hi - lo)
  // Dark-mode screenshots (light text on black) read better flipped to dark on light.
  let sum = 0
  for (let i = 0; i < grey.length; i++) sum += grey[i]
  const dark = sum / grey.length < 110
  for (let i = 0; i < grey.length; i++) {
    const s = ((grey[i] - lo) * 255) / range
    const v = dark ? 255 - s : s
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

/** Reads the text in a receipt photo. The OCR engine (~7 MB) downloads the
 *  first time and is cached by the browser after that. */
export async function readReceipt(file: File, onProgress: (p: number) => void): Promise<string> {
  const [{ createWorker }, image] = await Promise.all([import("tesseract.js"), prepareReceipt(file)])
  // Served from public/ocr (see scripts/copy-ocr.mjs), not a CDN.
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    logger: (m) => m.status === "recognizing text" && onProgress(m.progress),
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text
  } finally {
    await worker.terminate()
  }
}
