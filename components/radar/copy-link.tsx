"use client"

import * as React from "react"
import { CheckIcon, LinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const SHOW_MS = 1600

/** Copies the current URL. The label flips for a moment so the click has a result. */
export function CopyLink() {
  const [notice, setNotice] = React.useState<"copied" | "failed" | null>(null)
  const timer = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  const onCopy = async () => {
    const ok = await copyText(window.location.href)
    setNotice(ok ? "copied" : "failed")
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNotice(null), SHOW_MS)
  }

  const label = notice === "copied" ? "Copied" : notice === "failed" ? "Copy failed" : "Copy link"

  return (
    <span className="inline-flex shrink-0">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onCopy}
        className={cn(
          notice === "copied" && "border-emerald-600/30 text-emerald-700 dark:text-emerald-400",
          notice === "failed" && "text-destructive",
        )}
      >
        {notice === "copied" ? <CheckIcon aria-hidden /> : <LinkIcon aria-hidden />}
        {label}
      </Button>
      <span className="sr-only" role="status">
        {notice === "copied" ? "Link copied" : notice === "failed" ? "Couldn't copy the link" : ""}
      </span>
    </span>
  )
}

async function copyText(text: string): Promise<boolean> {
  let timer = 0
  try {
    await Promise.race([
      navigator.clipboard.writeText(text),
      new Promise((_, reject) => {
        timer = window.setTimeout(() => reject(new Error("clipboard")), 1000)
      }),
    ])
    return true
  } catch {
    try {
      const area = document.createElement("textarea")
      area.value = text
      area.setAttribute("readonly", "")
      area.style.position = "fixed"
      area.style.left = "0"
      area.style.top = "0"
      area.style.opacity = "0"
      // A modal focus trap ignores a node outside the dialog, so the fallback lives in it.
      const parent = document.activeElement?.closest("[role='dialog']") ?? document.body
      parent.appendChild(area)
      area.focus()
      area.select()
      const ok = document.execCommand("copy")
      area.remove()
      return ok
    } catch {
      return false
    }
  } finally {
    window.clearTimeout(timer)
  }
}
