"use client"

import * as React from "react"

import { sparklineLayout, type RolePoint } from "@/lib/sparkline"
import { cn } from "@/lib/utils"

/**
 * Open roles per day, without axes. The wash under the line and the marked latest
 * point follow the evilcharts area style (legions-developer/evilcharts, MIT).
 * Two stored days are a straight segment. One day is not drawn.
 */
export function RolesSparkline({ points, className }: { points: readonly RolePoint[]; className?: string }) {
  const gradId = React.useId().replace(/:/g, "")
  const layout = sparklineLayout(points)
  if (!layout) return null
  const { line, area, last } = layout
  return (
    <div aria-hidden className={cn("relative h-8 min-w-24", className)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
        {area && (
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.38" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
        )}
        {area && <path d={area} fill={`url(#${gradId})`} stroke="none" />}
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden
        className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current opacity-25"
        style={{ left: `${last.x}%`, top: `${last.y}%` }}
      />
      <span
        aria-hidden
        className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
        style={{ left: `${last.x}%`, top: `${last.y}%` }}
      />
    </div>
  )
}
