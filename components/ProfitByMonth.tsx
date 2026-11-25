"use client"

import { useState } from "react"
import { formatMoney } from "@/lib/finance"

export type MonthProfit = { month: string; label: string; profitCents: number; sold: number }

const signed = (c: number) => `${c > 0 ? "+" : c < 0 ? "−" : ""}${formatMoney(Math.abs(c))}`

// Single-series bar chart, so one ink colour and no legend (the title names
// it). Losses hang below a zero baseline. Hover/tap a column for a tooltip;
// the hit target is the whole column, not just the bar.
export function ProfitByMonth({ data }: { data: MonthProfit[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const H = 180
  const maxPos = Math.max(0, ...data.map((d) => d.profitCents))
  const maxNeg = Math.max(0, ...data.map((d) => -d.profitCents))
  const span = maxPos + maxNeg || 1
  const posH = (maxPos / span) * H
  const hasData = data.some((d) => d.sold > 0)

  return (
    <div>
      <div className="relative" style={{ height: H }}>
        {/* zero baseline */}
        <div className="absolute inset-x-0 h-px bg-black/15 dark:bg-white/15" style={{ top: hasData ? posH : H }} />
        {!hasData && (
          <p className="absolute inset-0 flex items-center justify-center text-[10px] tracking-widest text-black/30 dark:text-white/30">
            NO SALES YET
          </p>
        )}
        <div className="absolute inset-0 flex">
          {data.map((d, i) => {
            const h = (Math.abs(d.profitCents) / span) * H
            const up = d.profitCents >= 0
            return (
              <div
                key={d.month}
                className="relative flex-1"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setHover(hover === i ? null : i)}
              >
                {d.profitCents !== 0 && (
                  <div
                    className={`absolute left-1/2 w-[38%] max-w-12 -translate-x-1/2 transition-opacity ${
                      up ? "rounded-t-[4px]" : "rounded-b-[4px]"
                    } ${hover !== null && hover !== i ? "opacity-40" : ""} bg-neutral-800 dark:bg-neutral-200`}
                    style={up ? { top: posH - h, height: h } : { top: posH, height: h }}
                  />
                )}
                {hover === i && (
                  <div
                    className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-[10px] tracking-widest shadow-md dark:border-white/10 dark:bg-neutral-900"
                    style={{ top: Math.max(0, (up ? posH - h : posH) - 44) }}
                  >
                    <p className="text-black/50 dark:text-white/50">{d.label}</p>
                    <p className="mt-0.5 tabular-nums">
                      {signed(d.profitCents)} · {d.sold} SOLD
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-2 flex">
        {data.map((d, i) => (
          <p
            key={d.month}
            className={`flex-1 text-center text-[10px] tracking-widest ${hover === i ? "text-black dark:text-white" : "text-black/40 dark:text-white/40"}`}
          >
            {d.label.split(" ")[0]}
          </p>
        ))}
      </div>
    </div>
  )
}
