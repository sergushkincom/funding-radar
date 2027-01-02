// Which group a company belongs to. No data imports here, so the rule can be tested on its own.

export type Group = "apply" | "check" | "warm" | "watch"

/**
 * `openRoles` is the number of design roles open now (the daily snapshot where that fetch worked).
 * `researched` says the research once found a design role there. When that role has closed since,
 * the company stays on the radar as a warm intro: there is nothing to apply to.
 */
export function groupOf({ fit, openRoles, researched }: { fit: string; openRoles: number; researched: boolean }): Group {
  if (openRoles > 0) return fit === "A" ? "apply" : "check"
  if (researched || fit === "B-warm") return "warm"
  return "watch"
}
