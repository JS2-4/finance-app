import type { Account } from "@/lib/accounts"
import { formatMoney } from "@/lib/finance"
import { institutionById } from "@/lib/institutions"
import { DotsIcon } from "./icons"
import { InstitutionLogo } from "./InstitutionLogo"

export function accountName(account: Account) {
  const inst = institutionById(account.institutionId)
  return account.institutionId === "other" ? account.customName || "Other" : inst?.name ?? "Unknown"
}

type Props = {
  account: Account
  /** Current balance after expenses/subscription charges. */
  balanceCents: number
  index: number
  menuOpen: boolean
  onMenuToggle: (open: boolean) => void
  onChangeCompany: () => void
  onAdjustBalance: () => void
  onToggleInclude: () => void
  onRemove: () => void
}

const menuItem = "block w-full px-3 py-2 text-left text-xs tracking-widest"

export function AccountCard({ account, balanceCents, index, menuOpen, onMenuToggle, onChangeCompany, onAdjustBalance, onToggleInclude, onRemove }: Props) {
  const institution = institutionById(account.institutionId)
  const name = accountName(account)

  return (
    <li
      className="animate-fade-in-up tile-spotlight relative flex flex-col sm:min-h-[160px] rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.02]"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {/* ••• menu — same button, catcher, and dropdown as the wardrobe closet tiles. */}
      <button
        type="button"
        onClick={() => onMenuToggle(!menuOpen)}
        aria-label={`Options for ${name}`}
        aria-expanded={menuOpen}
        className="absolute right-3 top-3 z-30 flex h-7 w-7 items-center justify-center rounded-full text-black/40 transition-colors duration-150 hover:bg-black/5 hover:text-black dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <DotsIcon />
      </button>

      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => onMenuToggle(false)}
            className="fixed inset-0 z-30 cursor-default"
          />
          <div className="animate-fade-in absolute right-3 top-11 z-40 w-48 overflow-hidden rounded-lg border border-black/10 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-neutral-900">
            <button
              type="button"
              onClick={() => {
                onMenuToggle(false)
                onChangeCompany()
              }}
              className={`${menuItem} text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white`}
            >
              CHANGE COMPANY
            </button>
            <button
              type="button"
              onClick={() => {
                onMenuToggle(false)
                onAdjustBalance()
              }}
              className={`${menuItem} text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white`}
            >
              ADJUST BALANCE
            </button>
            <button
              type="button"
              onClick={() => {
                onMenuToggle(false)
                onToggleInclude()
              }}
              className={`${menuItem} text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white`}
            >
              {account.includeInTotal ? "EXCLUDE FROM TOTAL" : "INCLUDE IN TOTAL"}
            </button>
            <button
              type="button"
              onClick={() => {
                onMenuToggle(false)
                onRemove()
              }}
              className={`${menuItem} text-red-500 hover:bg-red-500/10`}
            >
              REMOVE ACCOUNT
            </button>
          </div>
        </>
      )}

      <div className="flex items-start gap-5 pr-8">
        <InstitutionLogo institution={institution} name={name} size="md" />
        <div className="min-w-0">
          <p className="truncate text-xs tracking-widest uppercase">{name}</p>
          <p className="mt-2 text-2xl font-light tabular-nums">{formatMoney(balanceCents)}</p>
          <p className="mt-1 text-[10px] tracking-widest text-black/40 dark:text-white/40">
            {account.type === "CREDIT" ? "CREDIT · OWED" : "DEBIT · AVAILABLE"}
            {!account.includeInTotal && " · NOT IN TOTAL"}
          </p>
        </div>
      </div>
    </li>
  )
}
