import * as React from "react"

/** "[TBC]" gaps stay visible as gaps, never filled in. */
export function Tbc({ children }: { children: string }) {
  const parts = children.split(/(\[TBC[^\]]*\])/g)
  return (
    <>
      {parts.map((part, i) =>
        /^\[TBC/.test(part) ? (
          <span key={i} className="font-mono text-xs text-amber-600 dark:text-amber-400">
            {part}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}
