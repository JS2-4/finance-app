"use client"

import { useRef, useState } from "react"
import { formatMoney, nowISO, todayISO } from "@/lib/finance"
import { normalizeUrl, platformName, resizeImage, type Listing, type SellerItem, type SellerStatus } from "@/lib/seller"
import { Modal, primaryBtn, secondaryBtn } from "./Modal"
import { Segmented } from "./Segmented"
import { PlusIcon } from "./icons"
import { TrackingField, trackingFromInput } from "./TrackingParts"

type Props = {
  /** Editing an existing item; omit to add a new one. */
  item?: SellerItem
  onClose: () => void
  onSave: (item: SellerItem) => void
}

const label = "flex flex-col gap-2 text-xs tracking-widest text-black/60 dark:text-white/60"
const field =
  "border border-black/10 bg-white px-2 py-2 text-sm text-black placeholder:text-black/30 dark:border-white/10 dark:bg-neutral-900 dark:text-white dark:placeholder:text-white/30"

const toCents = (v: string) => Math.round(parseFloat(v.replace(/[$,\s]/g, "")) * 100)
const fromCents = (c?: number) => (c === undefined ? "" : (c / 100).toFixed(2))

function MoneyInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <span className="flex items-center border-b border-black/20 dark:border-white/20">
      <span className="text-sm text-black/40 dark:text-white/40">$</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        placeholder="0.00"
        className="w-full bg-transparent py-2 pl-1 text-sm tabular-nums text-black outline-none placeholder:text-black/30 dark:text-white dark:placeholder:text-white/30"
      />
    </span>
  )
}

export function SellerItemModal({ item, onClose, onSave }: Props) {
  const [photo, setPhoto] = useState(item?.photo)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [name, setName] = useState(item?.name ?? "")
  const [status, setStatus] = useState<SellerStatus>(item?.status ?? "LISTED")
  const [retail, setRetail] = useState(fromCents(item?.retailCents))
  // SOLD: one sold price.
  const [price, setPrice] = useState(fromCents(item?.status === "SOLD" ? item.priceCents : undefined))
  // LISTED: any number of listings, each a price and/or a link.
  type Row = { id: string; price: string; url: string }
  const blankRow = (): Row => ({ id: crypto.randomUUID(), price: "", url: "" })
  const [rows, setRows] = useState<Row[]>(() => {
    if (item?.listings?.length) return item.listings.map((l) => ({ id: l.id, price: fromCents(l.priceCents), url: l.url ?? "" }))
    if (item?.priceCents !== undefined) return [{ ...blankRow(), price: fromCents(item.priceCents) }]
    return [blankRow()]
  })
  const updateRow = (id: string, changes: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...changes } : r)))
  const [soldOn, setSoldOn] = useState(item?.soldOn ?? todayISO())
  // SOLD: the package on its way to the buyer (TRACKING › OUTGOING).
  const [trackingInput, setTrackingInput] = useState(item?.tracking?.number ?? "")
  const fileRef = useRef<HTMLInputElement>(null)

  const retailCents = toCents(retail)
  const priceCents = price.trim() ? toCents(price) : undefined
  const sold = status === "SOLD"

  // Parse listing rows; blank rows are ignored.
  const parsed = rows.map((r) => {
    const p = r.price.trim() ? toCents(r.price) : undefined
    const u = r.url.trim() ? normalizeUrl(r.url) : undefined
    return {
      row: r,
      priceCents: p,
      url: u ?? undefined,
      badPrice: p !== undefined && !(Number.isFinite(p) && p >= 0),
      badUrl: u === null,
    }
  })
  const listings: Listing[] = parsed
    .filter((x) => x.priceCents !== undefined || x.url)
    .map((x) => ({ id: x.row.id, priceCents: x.priceCents, url: x.url }))
  const listingsValid = parsed.every((x) => !x.badPrice && !x.badUrl)
  const lowest = listings.reduce<number | undefined>(
    (min, l) => (l.priceCents === undefined ? min : min === undefined ? l.priceCents : Math.min(min, l.priceCents)),
    undefined,
  )

  const tracking = sold ? trackingFromInput(trackingInput, item?.tracking) : undefined
  const valid =
    tracking !== null &&
    !!name.trim() &&
    Number.isFinite(retailCents) && retailCents >= 0 &&
    (sold ? priceCents !== undefined && Number.isFinite(priceCents) && priceCents >= 0 && !!soldOn : listingsValid)
  const profit = sold && priceCents !== undefined && Number.isFinite(retailCents) ? priceCents - retailCents : null

  async function pick(file?: File) {
    if (!file) return
    setPhotoError(null)
    try {
      setPhoto(await resizeImage(file))
    } catch {
      setPhotoError("COULDN'T READ THAT IMAGE")
    }
  }

  function submit() {
    if (!valid) return
    onSave({
      id: item?.id ?? crypto.randomUUID(),
      addedAt: item?.addedAt ?? nowISO(),
      name: name.trim(),
      photo,
      retailCents,
      // Sold: the sold price. Listed: the lowest asking price, for totals.
      priceCents: sold ? priceCents : lowest,
      // Keep the listings after it sells, so its links stay on record.
      listings: sold ? item?.listings : listings,
      status,
      soldOn: sold ? soldOn : undefined,
      linkedTransactionId: item?.linkedTransactionId,
      hiddenFromAnalytics: item?.hiddenFromAnalytics,
      tracking: tracking ?? undefined,
    })
  }

  return (
    <Modal title={item ? "EDIT ITEM" : "ADD ITEM"} onClose={onClose} onSubmit={submit}>
      <div className="flex items-start gap-5">
        {/* Photo picker: click or drop an image. */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            pick(e.dataTransfer.files[0])
          }}
          aria-label={photo ? "Change photo" : "Add photo"}
          className={`group relative flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl ${
            photo ? "border border-black/10 bg-white dark:border-white/10" : "border border-dashed border-black/15 hover:border-black/30 dark:border-white/15 dark:hover:border-white/30"
          }`}
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-full w-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-[10px] tracking-widest text-black/40 dark:text-white/40">
              <PlusIcon className="h-5 w-5" />
              PHOTO
            </span>
          )}
          {photo && (
            <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-[9px] tracking-widest text-white opacity-0 transition-opacity group-hover:opacity-100">
              CHANGE
            </span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <label className={label}>
            NAME
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jordan 4 Bred" className={field} />
          </label>
          <div className={label}>
            STATUS
            <Segmented options={["LISTED", "SOLD"] as const} value={status} onChange={setStatus} small />
          </div>
        </div>
      </div>
      {photoError && <p className="-mt-3 text-[10px] tracking-widest text-red-500">{photoError}</p>}
      {photo && (
        <button type="button" onClick={() => setPhoto(undefined)} className="-mt-3 self-start text-[10px] tracking-widest text-black/40 hover:text-black dark:text-white/40 dark:hover:text-white">
          REMOVE PHOTO
        </button>
      )}

      <div className="grid grid-cols-2 gap-6">
        <label className={label}>
          RETAIL PRICE
          <MoneyInput value={retail} onChange={setRetail} />
        </label>
        {sold && (
          <label className={label}>
            SOLD PRICE
            <MoneyInput value={price} onChange={setPrice} />
          </label>
        )}
      </div>

      {!sold && (
        <div className={label}>
          <span className="flex items-baseline justify-between">
            LISTINGS
            <span className="text-[10px] text-black/30 dark:text-white/30">PRICE AND/OR LINK · OPTIONAL</span>
          </span>
          <ul className="flex flex-col gap-2">
            {parsed.map(({ row, badUrl, url }) => (
              <li key={row.id} className="flex items-start gap-2">
                <span className="flex w-28 shrink-0 items-center border border-black/10 bg-white px-2 dark:border-white/10 dark:bg-neutral-900">
                  <span className="text-sm text-black/40 dark:text-white/40">$</span>
                  <input
                    value={row.price}
                    onChange={(e) => updateRow(row.id, { price: e.target.value })}
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-label="Selling price"
                    className="w-full bg-transparent py-2 pl-1 text-sm tabular-nums text-black outline-none placeholder:text-black/30 dark:text-white dark:placeholder:text-white/30"
                  />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <input
                    value={row.url}
                    onChange={(e) => updateRow(row.id, { url: e.target.value })}
                    inputMode="url"
                    placeholder="Link, e.g. ebay.com/itm/…"
                    aria-label="Listing link"
                    className={`${field} ${badUrl ? "border-red-500 dark:border-red-500" : ""}`}
                  />
                  {badUrl ? (
                    <span className="text-[10px] tracking-widest text-red-500">THAT DOESN&apos;T LOOK LIKE A LINK</span>
                  ) : (
                    url && <span className="text-[10px] tracking-widest text-black/40 dark:text-white/40">{platformName(url)}</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.id !== row.id) : [blankRow()]))}
                  aria-label="Remove listing"
                  className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-black/30 hover:bg-black/5 hover:text-black dark:text-white/30 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <PlusIcon className="h-3.5 w-3.5 rotate-45" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, blankRow()])}
            className="flex items-center gap-1.5 self-start text-[10px] tracking-widest text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white"
          >
            <PlusIcon className="h-3 w-3" />
            ADD ANOTHER LISTING
          </button>
        </div>
      )}

      {sold && (
        <label className="flex items-center justify-between gap-4 text-xs tracking-widest text-black/60 dark:text-white/60">
          SOLD ON
          <input type="date" value={soldOn} onChange={(e) => setSoldOn(e.target.value)} className={`${field} w-44`} />
        </label>
      )}

      {sold && (
        <TrackingField value={trackingInput} onChange={setTrackingInput} hint="ADD IT ONCE SHIPPED TO FOLLOW IT UNDER TRACKING › OUTGOING" />
      )}

      <p className="-mt-2 text-[10px] tracking-widest text-black/40 dark:text-white/40">
        {profit !== null ? (
          <>
            EARNINGS{" "}
            <span className={profit > 0 ? "text-green-600 dark:text-green-500" : profit < 0 ? "text-red-500" : ""}>
              {profit > 0 ? "+" : profit < 0 ? "−" : ""}
              {formatMoney(Math.abs(profit))}
            </span>
          </>
        ) : sold ? (
          "ENTER THE SOLD PRICE TO SEE EARNINGS"
        ) : (
          "EARNINGS SHOW ONCE IT'S SOLD"
        )}
      </p>

      <div className="flex gap-3">
        <button type="submit" disabled={!valid} className={primaryBtn}>SAVE</button>
        <button type="button" onClick={onClose} className={secondaryBtn}>CANCEL</button>
      </div>
    </Modal>
  )
}
