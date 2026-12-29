import type { Metadata, Viewport } from "next"
import "./globals.css"
import { FinanceProvider } from "@/lib/store"

export const metadata: Metadata = {
  title: "Finances",
  description: "Your spending, by category",
  // iPhone "Add to Home Screen": open full-screen with this name.
  // (app/icon.png and app/apple-icon.png are picked up automatically.)
  appleWebApp: { capable: true, title: "Finances", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  // Browser/status bar colour follows light or dark mode.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the script below adds "dark" before React hydrates.
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* Runs before first paint so a dark-mode reload never flashes white.
            Saved choice wins; with none saved, follow the system setting.
            Same approach as the wardrobe app. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try {
              var s = localStorage.getItem("darkMode");
              if (s === "true" || (s === null && matchMedia("(prefers-color-scheme: dark)").matches)) {
                document.documentElement.classList.add("dark");
              }
            } catch (e) {}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-white dark:bg-neutral-950">
        <FinanceProvider>{children}</FinanceProvider>
      </body>
    </html>
  )
}
