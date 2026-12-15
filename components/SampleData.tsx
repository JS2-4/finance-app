"use client"

import { useFinance } from "@/lib/store"

// OVERVIEW's offer of made-up data (lib/sample.ts). Shown only while the app
// is completely empty, so it never mixes into real records; once loaded, a
// slim bar says so and clears it in one tap.
const solid =
  "flex min-h-11 items-center justify-center rounded-full border border-black bg-black px-5 text-[10px] tracking-widest text-white transition-colors duration-150 hover:bg-white hover:text-black dark:border-white dark:bg-white dark:text-black dark:hover:bg-neutral-950 dark:hover:text-white"
const quiet =
  "flex min-h-11 items-center justify-center rounded-full border border-black/15 px-5 text-[10px] tracking-widest text-black/60 transition-colors duration-150 hover:border-black/40 hover:text-black dark:border-white/15 dark:text-white/60 dark:hover:border-white/40 dark:hover:text-white"

export function SampleData() {
  const { isEmpty, hasSample, loadSample, clearSample, openAddTransaction } = useFinance()

  if (isEmpty)
    return (
      <div className="animate-fade-in tile-spotlight mt-6 rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.02]">
        <p className="text-xs tracking-widest">NEW HERE?</p>
        <p className="mt-2 max-w-xl text-[10px] leading-relaxed tracking-widest text-black/50 dark:text-white/50">
          LOOK AROUND WITH MADE-UP DATA FIRST: THREE MONTHS OF SPENDING, A PAYCHECK, SUBSCRIPTIONS, TWO LOANS, A SELLER HUB AND
          PACKAGES ON THEIR WAY. IT STAYS IN THIS BROWSER AND CLEARS IN ONE TAP.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={loadSample} className={solid}>
            LOAD SAMPLE DATA
          </button>
          <button type="button" onClick={() => openAddTransaction()} className={quiet}>
            START WITH MY OWN
          </button>
        </div>
      </div>
    )

  if (hasSample)
    return (
      <div className="animate-fade-in mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-dashed border-black/15 px-4 py-2 dark:border-white/15">
        <p className="text-[10px] tracking-widest text-black/50 dark:text-white/50">SAMPLE DATA · MADE UP FOR LOOKING AROUND</p>
        <button type="button" onClick={clearSample} className="min-h-11 text-[10px] tracking-widest text-black/60 underline underline-offset-4 hover:text-black dark:text-white/60 dark:hover:text-white">
          CLEAR SAMPLE DATA
        </button>
      </div>
    )

  return null
}
