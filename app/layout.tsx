import type { Metadata } from "next"
import { Geist_Mono, Inter, Newsreader } from "next/font/google"

import "./globals.css"
import { SiteFooter } from "@/components/site-footer"
import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", style: ["normal", "italic"] })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })

const title = "Funding radar"
const description = "Who just raised, and my chances: Munich-area companies with recent rounds and open design roles."

const siteUrl = "https://funding-radar.sergushkin.dev"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: "/" },
  robots: { index: false, follow: false },
  openGraph: {
    title,
    description,
    url: siteUrl,
    siteName: title,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("h-full antialiased font-sans", inter.variable, newsreader.variable, geistMono.variable)}>
      <body className="h-dvh overflow-hidden bg-background text-foreground">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {/* Viewport shell: page content scrolls, the project footer stays on screen. */}
          <div className="flex h-dvh flex-col">
            <main className="min-h-0 flex-1 overflow-y-auto">
              <TooltipProvider>{children}</TooltipProvider>
            </main>
            <SiteFooter />
          </div>
        </ThemeProvider>
      </body>
    </html>
  )
}
