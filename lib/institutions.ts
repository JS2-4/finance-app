// Banks and card issuers offered in ADD ACCOUNT. `logo` points at an official
// brand SVG in public/logos (from simple-icons); companies without one render
// as a monogram tile. `credit` / `debit` control which TYPE each shows under.
export type Institution = {
  id: string
  name: string
  logo?: string
  credit: boolean
  debit: boolean
}

const both = { credit: true, debit: true }
const creditOnly = { credit: true, debit: false }
const debitOnly = { credit: false, debit: true }

export const INSTITUTIONS: Institution[] = [
  // National banks
  { id: "chase", name: "Chase", logo: "/logos/chase.svg", ...both },
  { id: "bankofamerica", name: "Bank of America", logo: "/logos/bankofamerica.svg", ...both },
  { id: "wellsfargo", name: "Wells Fargo", logo: "/logos/wellsfargo.svg", ...both },
  { id: "citi", name: "Citi", ...both },
  { id: "usbank", name: "U.S. Bank", ...both },
  { id: "pnc", name: "PNC", ...both },
  { id: "truist", name: "Truist", ...both },
  { id: "capitalone", name: "Capital One", ...both },
  { id: "td", name: "TD Bank", ...both },
  { id: "fifththird", name: "Fifth Third", ...both },
  { id: "citizens", name: "Citizens", ...both },
  { id: "keybank", name: "KeyBank", ...both },
  { id: "huntington", name: "Huntington", ...both },
  { id: "mt", name: "M&T Bank", ...both },
  { id: "regions", name: "Regions", ...both },
  { id: "usaa", name: "USAA", ...both },
  { id: "navyfederal", name: "Navy Federal", ...both },
  { id: "golden1", name: "Golden 1", ...both },

  // Card issuers
  { id: "amex", name: "American Express", logo: "/logos/amex.svg", ...both },
  { id: "discover", name: "Discover", logo: "/logos/discover.svg", ...both },
  { id: "applecard", name: "Apple Card", logo: "/logos/applecard.svg", ...creditOnly },
  { id: "barclays", name: "Barclays", logo: "/logos/barclays.svg", ...creditOnly },
  { id: "synchrony", name: "Synchrony", ...creditOnly },
  { id: "bread", name: "Bread Financial", ...creditOnly },
  { id: "creditone", name: "Credit One", ...creditOnly },
  { id: "bilt", name: "Bilt", ...creditOnly },

  // Online banks + apps
  { id: "chime", name: "Chime", ...both },
  { id: "sofi", name: "SoFi", ...both },
  { id: "ally", name: "Ally", ...debitOnly },
  { id: "varo", name: "Varo", ...both },
  { id: "current", name: "Current", ...debitOnly },
  { id: "cashapp", name: "Cash App", logo: "/logos/cashapp.svg", ...debitOnly },
  { id: "paypal", name: "PayPal", logo: "/logos/paypal.svg", ...both },
  { id: "venmo", name: "Venmo", logo: "/logos/venmo.svg", ...both },
  { id: "robinhood", name: "Robinhood", logo: "/logos/robinhood.svg", ...both },

  { id: "other", name: "Other", ...both },
]

export const institutionById = (id: string) => INSTITUTIONS.find((i) => i.id === id)

/** "Bank of America" -> "BA", "Chase" -> "CH" */
export function monogram(name: string) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, " ").split(" ").filter((w) => w && w !== "of")
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase()
}
