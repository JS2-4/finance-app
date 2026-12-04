import type { MetadataRoute } from "next"

// Lets "Add to Home Screen" install it like an app: own name, icon, and no
// browser bars. Icons are a white wallet on a dark full-bleed square; phones
// round the corners themselves.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Finances",
    short_name: "Finances",
    description: "Spending, accounts, subscriptions, loans, and a resale tracker.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  }
}
