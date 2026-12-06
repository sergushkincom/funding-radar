"use client"

import * as React from "react"

import { Badge } from "@/components/ui/badge"
import { FEED, localISODate, updatedText } from "@/lib/feed"
import { cn } from "@/lib/utils"

const noop = () => () => {}

function clientLabel() {
  return updatedText(FEED.generated, localISODate())
}

function serverLabel() {
  return updatedText(FEED.generated, null)
}

/** "Updated today", or "Updated <date>" when the roles-and-news snapshot is older. */
export function UpdatedBadge() {
  const label = React.useSyncExternalStore(noop, clientLabel, serverLabel)
  const today = label === "Updated today"
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 gap-1.5 px-2 font-normal tracking-normal normal-case",
        today && "border-emerald-500/40 text-emerald-800 dark:text-emerald-200",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", today ? "bg-emerald-500" : "bg-muted-foreground/70")} />
      {label}
    </Badge>
  )
}
