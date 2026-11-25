"use client"

import { useEffect, useState } from "react"

// Reads the class the pre-paint script in layout.tsx already set, and saves
// the choice to localStorage (per browser) when toggled.
export function useDarkMode() {
  const [dark, setDark] = useState(false)

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"))
  }, [])

  function set(next: boolean) {
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
    try {
      localStorage.setItem("darkMode", String(next))
    } catch {}
  }

  return [dark, set] as const
}
