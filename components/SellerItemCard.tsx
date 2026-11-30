import { TrackingLink, TrackingStatus } from "./TrackingParts"
import { formatDate, formatMoney } from "@/lib/finance"
import { askingPrices, platformName, profitCents, safeUrl, type SellerItem } from "@/lib/seller"
import { DotsIcon, ExternalIcon, TagIcon } from "./icons"

type Props = {
  item: SellerItem
  index: number
  menuOpen: boolean
  onMenuToggle: (open: boolean) => void
  onEdit: () => void
  onRemove: () => void
  /** Clicked open: lifted above the dimmed page with details underneath. */
  expanded: boolean
  onExpand: (open: boolean) => void
}

const colLabel = "text-[10px] tracking-widest text-black/40 dark:text-white/40"
const dash = <span className="text-black/30 dark:text-white/30">–</span>

function Money({ cents }: { cents?: number }) {
  return cents === undefined ? dash : <>{formatMoney(cents)}</>
}

/** "$60.00" or "$60.00–$75.00" */
function priceRange(prices: number[]) {
  if (prices.length === 0) return dash
  const lo = prices[0]
  const hi = prices[prices.length - 1]
  return lo === hi ? formatMoney(lo) : `${formatMoney(lo)}–${formatMoney(hi)}`
}

// One product as a vertical tile, like the wardrobe closet cards (same
// surface, spotlight and ••• menu) but larger: photo on top, then name +
// status, then RETAIL / SELLING|SOLD / EARNINGS. Clicking it lifts it above a
// dimmed page and shows its listing links (unsold) or sold date (sold) below.
export function SellerItemCard({ item, index, menuOpen, onMenuToggle, onEdit, onRemove, expanded, onExpand }: Props) {
  const profit = profitCents(item)
  const sold = item.status === "SOLD"
  const prices = askingPrices(item)
  const links = (item.listings ?? []).filter((l) => safeUrl(l.url))

  return (
    <li
      role="button"
      tabIndex={0}
      aria-expanded={expanded}
      aria-label={`${item.name}, ${expanded ? "hide" : "show"} details`}
      onClick={() => onExpand(!expanded)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onExpand(!expanded)
        }
      }}
      className={`animate-fade-in-up tile-spotlight relative flex cursor-pointer flex-col rounded-xl border border-black/10 p-4 outline-none transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-black/30 dark:border-white/10 ${
        expanded
          ? "z-50 rounded-b-none bg-neutral-100 shadow-xl dark:bg-neutral-900"
          : "bg-black/[0.02] hover:scale-[1.01] dark:bg-white/[0.02]"
      }`}
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      <div className="flex aspect-square w-full items-center justify-center overflow-hidden">
        {item.photo ? (
          // Photos are shot on white; multiply lets that white sink into the
          // tile so the product sits on the card like the closet images.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.photo} alt={item.name} className="h-[85%] w-[85%] object-contain mix-blend-multiply dark:mix-blend-normal dark:rounded-lg" />
        ) : (
          <TagIcon className="h-10 w-10 text-black/15 dark:text-white/15" />
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm tracking-widest uppercase">{item.name}</p>
        <p className={`flex shrink-0 items-center gap-1.5 ${colLabel}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${sold ? "bg-green-600 dark:bg-green-500" : "bg-black/30 dark:bg-white/30"}`} />
          {sold ? "SOLD" : links.length ? `LISTED · ${links.length} ${links.length === 1 ? "LINK" : "LINKS"}` : "LISTED"}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3 border-t border-black/10 pt-3 dark:border-white/10">
        <div>
          <p className={colLabel}>RETAIL</p>
          <p className="mt-1 text-sm tabular-nums">{formatMoney(item.retailCents)}</p>
        </div>
        <div>
          <p className={colLabel}>{sold ? "SOLD" : "SELLING"}</p>
          <p className="mt-1 truncate text-sm tabular-nums" title={sold ? undefined : prices.map(formatMoney).join(" · ")}>
            {sold ? <Money cents={item.priceCents} /> : priceRange(prices)}
          </p>
        </div>
        <div>
          <p className={colLabel}>EARNINGS</p>
          <p
            className={`mt-1 text-sm tabular-nums ${
              profit === null ? "" : profit > 0 ? "text-green-600 dark:text-green-500" : profit < 0 ? "text-red-500" : ""
            }`}
          >
            {profit === null ? dash : `${profit > 0 ? "+" : profit < 0 ? "−" : ""}${formatMoney(Math.abs(profit))}`}
          </p>
        </div>
      </div>

      {/* Clicks inside the ••• menu shouldn't open/close the tile. */}
      <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => onMenuToggle(!menuOpen)}
        aria-label={`Options for ${item.name}`}
        aria-expanded={menuOpen}
        className="absolute right-3 top-3 z-30 flex h-7 w-7 items-center justify-center rounded-full text-black/40 transition-colors duration-150 hover:bg-black/5 hover:text-black dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <DotsIcon />
      </button>
      {menuOpen && (
        <>
          <button type="button" aria-label="Close menu" onClick={() => onMenuToggle(false)} className="fixed inset-0 z-30 cursor-default" />
          <div className="animate-fade-in absolute right-3 top-11 z-40 w-40 overflow-hidden rounded-lg border border-black/10 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-neutral-900">
            <button
              type="button"
              onClick={() => {
                onMenuToggle(false)
                onEdit()
              }}
              className="block w-full px-3 py-2 text-left text-xs tracking-widest text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
            >
              {sold ? "EDIT" : "EDIT / MARK SOLD"}
            </button>
            <button
              type="button"
              onClick={() => {
                onMenuToggle(false)
                onRemove()
              }}
              className="block w-full px-3 py-2 text-left text-xs tracking-widest text-red-500 hover:bg-red-500/10"
            >
              REMOVE
            </button>
          </div>
        </>
      )}
      </span>

      {expanded && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="animate-extend absolute -inset-x-px top-full z-50 cursor-default rounded-b-xl border border-t-0 border-black/10 bg-neutral-100 px-4 pb-4 pt-3 shadow-[0_28px_40px_-16px_rgba(0,0,0,0.45)] dark:border-white/10 dark:bg-neutral-900"
        >
          {sold ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-4">
                <p className={colLabel}>SOLD ON</p>
                <p className="text-sm tabular-nums">{item.soldOn ? formatDate(item.soldOn) : "–"}</p>
              </div>
              {item.tracking ? (
                <div className="flex flex-col gap-2 border-t border-black/5 pt-3 dark:border-white/5">
                  <div className="flex items-center justify-between gap-4">
                    <TrackingStatus tracking={item.tracking} />
                    <span className="shrink-0 text-[10px] tracking-widest text-black/40 dark:text-white/40">
                      {item.tracking.deliveredOn ? formatDate(item.tracking.deliveredOn) : item.tracking.eta ? `ARRIVES ${formatDate(item.tracking.eta)}` : ""}
                    </span>
                  </div>
                  {item.tracking.detail && (
                    <p className="text-[10px] tracking-widest text-black/40 dark:text-white/40">
                      {item.tracking.detail.toUpperCase()}
                      {item.tracking.location ? ` · ${item.tracking.location.toUpperCase()}` : ""}
                    </p>
                  )}
                  <TrackingLink tracking={item.tracking} />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 border-t border-black/5 pt-3 dark:border-white/5">
                  <p className={colLabel}>NOT SHIPPED YET</p>
                  <button type="button" onClick={onEdit} className="text-[10px] tracking-widest text-black/60 underline-offset-4 hover:text-black hover:underline dark:text-white/60 dark:hover:text-white">
                    ADD TRACKING
                  </button>
                </div>
              )}
            </div>
          ) : (item.listings ?? []).length === 0 ? (
            <div className="flex items-center justify-between gap-4">
              <p className={colLabel}>NO LISTINGS YET</p>
              <button type="button" onClick={onEdit} className="text-[10px] tracking-widest text-black/60 underline-offset-4 hover:text-black hover:underline dark:text-white/60 dark:hover:text-white">
                ADD ONE
              </button>
            </div>
          ) : (
            <>
              <p className={colLabel}>LISTINGS</p>
              <ul className="mt-2 divide-y divide-black/5 dark:divide-white/5">
                {item.listings!.map((l) => ({ ...l, url: safeUrl(l.url) })).map((l) => (
                  <li key={l.id} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs tracking-widest">{l.url ? platformName(l.url) : "LISTING"}</span>
                    <span className="text-sm tabular-nums">
                      <Money cents={l.priceCents} />
                    </span>
                    {l.url ? (
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1 text-[10px] tracking-widest text-black/70 transition-colors hover:border-black/30 hover:text-black dark:border-white/10 dark:text-white/70 dark:hover:border-white/30 dark:hover:text-white"
                      >
                        OPEN
                        <ExternalIcon className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="w-[4.6rem] text-center text-[10px] tracking-widest text-black/30 dark:text-white/30">NO LINK</span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </li>
  )
}
