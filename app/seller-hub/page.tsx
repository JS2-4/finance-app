"use client"

import { useEffect, useState } from "react"
import { useFinance } from "@/lib/store"
import { byListingDate, type SellerItem } from "@/lib/seller"
import { Header } from "@/components/Header"
import { SellerItemCard } from "@/components/SellerItemCard"
import { SellerItemModal } from "@/components/SellerItemModal"
import { RemoveAccountModal } from "@/components/RemoveAccountModal"

// SELLER HUB › LISTINGS: just the products, as a grid of large vertical tiles
// (the wardrobe closet grid, with fewer, bigger columns), newest first by sold
// date (or added date for unsold ones). Totals live on ANALYTICS.
export default function ListingsPage() {
  const { sellerItems, addSellerItem, updateSellerItem, removeSellerItem } = useFinance()
  const [editing, setEditing] = useState<SellerItem | "new" | null>(null)
  const [removing, setRemoving] = useState<SellerItem | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  // The tile clicked open (page dimmed, details shown under it).
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    if (!openId) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [openId])

  return (
    <main className="flex min-h-screen flex-col bg-white text-black dark:bg-neutral-950 dark:text-white">
      <Header active="LISTINGS" action={{ label: "ADD ITEM", onClick: () => setEditing("new") }} />

      {/* Dims everything except the opened tile (which sits above at z-50). */}
      <div
        aria-hidden
        onClick={() => setOpenId(null)}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 dark:bg-black/60 ${
          openId ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <ul className="grid grid-cols-1 gap-[22px] px-4 pt-6 pb-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-3 2xl:grid-cols-4">
        {[...sellerItems].sort(byListingDate).map((item, i) => (
          <SellerItemCard
            key={item.id}
            item={item}
            index={i}
            menuOpen={menuId === item.id}
            onMenuToggle={(open) => setMenuId(open ? item.id : null)}
            onEdit={() => {
              setOpenId(null)
              setEditing(item)
            }}
            onRemove={() => {
              setOpenId(null)
              setRemoving(item)
            }}
            expanded={openId === item.id}
            onExpand={(open) => setOpenId(open ? item.id : null)}
          />
        ))}

        {/* Dashed ADD tile, same as the closet grid's: big plus, label at the bottom. */}
        <li>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="group flex h-full min-h-80 w-full flex-col rounded-xl border border-dashed border-black/15 p-4 transition-colors duration-150 hover:border-black/30 dark:border-white/15 dark:hover:border-white/30"
          >
            <span className="flex aspect-square w-full items-center justify-center">
              <span className="relative flex h-[22%] w-[22%] items-center justify-center">
                <span className="absolute h-full w-[8%] rounded-full bg-neutral-500 transition-colors group-hover:bg-neutral-700 dark:group-hover:bg-neutral-300" />
                <span className="absolute h-[8%] w-full rounded-full bg-neutral-500 transition-colors group-hover:bg-neutral-700 dark:group-hover:bg-neutral-300" />
              </span>
            </span>
            <span className="mt-4 w-full text-center text-sm tracking-widest text-black/40 dark:text-white/40">ADD ITEM</span>
          </button>
        </li>
      </ul>

      {editing && (
        <SellerItemModal
          item={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(item) => {
            if (editing === "new") addSellerItem(item)
            else updateSellerItem(item.id, item)
            setEditing(null)
          }}
        />
      )}

      {removing && (
        <RemoveAccountModal
          name={removing.name}
          title="REMOVE ITEM"
          body={`This will remove ${removing.name} from your listings. This can't be undone.`}
          confirmLabel="I UNDERSTAND THIS ITEM WILL BE REMOVED"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            removeSellerItem(removing.id)
            setRemoving(null)
          }}
        />
      )}
    </main>
  )
}
