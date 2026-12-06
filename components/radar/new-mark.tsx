"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/** A small dot for something added since the last visit. The word is for screen readers. */
export function NewMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <span className="sr-only">New</span>
      <span aria-hidden className="size-1.5 rounded-full bg-sky-500" />
    </span>
  )
}

/**
 * Adds the brief highlight once the row is actually on screen.
 * Off-screen rows wait, so the wash is not spent while the panel is still opening.
 * Reduced motion never adds it: the dot is the final state.
 */
export function useHighlightOnView(enabled: boolean) {
  const anchorRef = React.useRef<HTMLAnchorElement>(null)
  const [on, setOn] = React.useState(false)
  React.useEffect(() => {
    if (!enabled) return
    const el = anchorRef.current
    if (!el) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setOn(true)
        io.disconnect()
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [enabled])
  return [anchorRef, on] as const
}
