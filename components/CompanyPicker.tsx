"use client"

import { useMemo, useState } from "react"
import type { AccountType } from "@/lib/accounts"
import { INSTITUTIONS } from "@/lib/institutions"
import { InstitutionLogo } from "./InstitutionLogo"

type Props = {
  type: AccountType
  value: string | null
  onChange: (id: string) => void
}

// Search + scrolling list of companies, filtered to the ones that offer `type`.
// Shared by ADD ACCOUNT and CHANGE COMPANY.
export function CompanyPicker({ type, value, onChange }: Props) {
  const [search, setSearch] = useState("")

  const options = useMemo(() => {
    const q = search.trim().toLowerCase()
    return INSTITUTIONS.filter((i) => (type === "CREDIT" ? i.credit : i.debit)).filter(
      (i) => !q || i.name.toLowerCase().includes(q),
    )
  }, [type, search])

  return (
    <div className="flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60">
      COMPANY
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="SEARCH"
        className="border border-black/10 bg-white px-2 py-2 text-sm text-black placeholder:text-xs placeholder:tracking-widest placeholder:text-black/30 dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:placeholder:text-white/30"
      />
      <ul role="listbox" aria-label="Company" className="max-h-56 overflow-y-auto border border-black/10 dark:border-white/10">
        {options.map((i) => (
          <li key={i.id} role="option" aria-selected={i.id === value}>
            <button
              type="button"
              onClick={() => onChange(i.id)}
              className={`flex w-full items-center gap-3 px-3 py-2 text-left text-xs tracking-widest transition-colors duration-150 ${
                i.id === value
                  ? "bg-black/5 text-black dark:bg-white/10 dark:text-white"
                  : "text-black/70 hover:bg-black/[0.03] hover:text-black dark:text-white/70 dark:hover:bg-white/5 dark:hover:text-white"
              }`}
            >
              <InstitutionLogo institution={i} name={i.name} size="sm" />
              {i.name.toUpperCase()}
            </button>
          </li>
        ))}
        {options.length === 0 && <li className="px-3 py-3 text-xs tracking-widest text-black/40">NO MATCHES</li>}
      </ul>
    </div>
  )
}

/** True if `id` is offered for `type` (used to clear a selection when TYPE changes). */
export const offersType = (id: string, type: AccountType) =>
  INSTITUTIONS.some((i) => i.id === id && (type === "CREDIT" ? i.credit : i.debit))
