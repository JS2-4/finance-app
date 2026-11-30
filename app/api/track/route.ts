import type { TrackStatus } from "@/lib/tracking"

// POST /api/track  { number }  →  the package's latest status, from Ship24.
//
// Setup (Vercel → Project → Settings → Environment Variables):
//   SHIP24_API_KEY     your Ship24 API key (required; without it this returns 501
//                      and the app just shows TRACK links)
//   TRACKING_PASSCODE  optional; when set, the app must send the same passcode,
//                      so strangers who find the site can't use up your quota.

export const dynamic = "force-dynamic"

const MILESTONES: Record<string, TrackStatus> = {
  pending: "label_created",
  info_received: "label_created",
  in_transit: "in_transit",
  out_for_delivery: "out_for_delivery",
  available_for_pickup: "pickup",
  failed_attempt: "issue",
  exception: "issue",
  delivered: "delivered",
}

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined)
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)

export async function POST(req: Request) {
  const key = process.env.SHIP24_API_KEY
  if (!key) return Response.json({ error: "not_configured" }, { status: 501 })
  const pass = process.env.TRACKING_PASSCODE
  if (pass && req.headers.get("x-tracking-passcode") !== pass) return Response.json({ error: "locked" }, { status: 401 })

  let number = ""
  try {
    const body = await req.json()
    number = String(body?.number ?? "").toUpperCase()
  } catch {}
  if (!/^[A-Z0-9]{8,40}$/.test(number)) return Response.json({ error: "bad_number" }, { status: 400 })

  // Creates the tracker the first time and returns its results; later calls
  // for the same number reuse it.
  const res = await fetch("https://api.ship24.com/public/v1/trackers/track", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ trackingNumber: number }),
    cache: "no-store",
  })
  if (res.status === 403 || res.status === 429) return Response.json({ error: "limit" }, { status: 429 })
  if (!res.ok) return Response.json({ error: "upstream" }, { status: 502 })

  const data = await res.json()
  const t = data?.data?.trackings?.[0]
  const shipment = t?.shipment
  const latest = Array.isArray(t?.events) ? t.events[0] : undefined
  if (!shipment) return Response.json({ error: "not_found" }, { status: 404 })

  const status = MILESTONES[shipment.statusMilestone] ?? (latest ? "in_transit" : "label_created")
  const delivery = shipment.delivery ?? {}
  return Response.json(
    {
      status,
      detail: text(latest?.status, 120),
      location: text(latest?.location, 80),
      eta: day(delivery.estimatedDeliveryDate) ?? day(delivery.courierEstimatedDeliveryDate?.to),
      deliveredOn:
        status === "delivered"
          ? day(t?.statistics?.timestamps?.deliveredDatetime) ?? day(latest?.occurrenceDatetime)
          : undefined,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
