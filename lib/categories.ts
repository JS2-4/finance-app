import type { Category, EntryCategory } from "./types"

// Order here is the order of the bar, legend, and list. Each colour is used for
// the bar segment, legend swatch, icon, and icon outline.
export const CATEGORIES: Category[] = [
  { id: "food", label: "FOOD & DRINKS", shade: "#E4572E" },
  { id: "transport", label: "TRANSPORTATION", shade: "#2F6FDB" },
  { id: "entertainment", label: "ENTERTAINMENT", shade: "#2E9E5B" },
  { id: "shopping", label: "SHOPPING", shade: "#C9A227" },
  { id: "other", label: "OTHER", shade: "#7C5CDB" },
]

/** Money in. Not part of the spending bar; has its own row on OVERVIEW. */
export const EARNED: Category = { id: "earned", label: "EARNED", shade: "#0F8B8D" }

export const categoryMeta = (id: EntryCategory): Category =>
  id === "earned" ? EARNED : CATEGORIES.find((c) => c.id === id)!

export const isIncome = (e: { category: EntryCategory }) => e.category === "earned"

/** Money coming in: income, or a credit (negative amount) in a spending category. */
export const isMoneyIn = (e: { category: EntryCategory; amountCents: number }) => isIncome(e) || e.amountCents < 0
