import { RADAR, type Row } from "@/lib/radar"

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"]

function countWord(n: number, cap = true): string {
  if (n >= 0 && n <= 10) {
    const w = WORDS[n]
    return cap ? w : w.toLowerCase()
  }
  return String(n)
}

function byChance(a: Row, b: Row) {
  return b.chance - a.chance || a.name.localeCompare(b.name)
}

/** Front-page headline and deck, from the radar rows and the live role counts. */
export function frontPageCopy(opts: { roleCount: number; roleLabel: string }): {
  headline: string
  deck: string
} {
  const rows = RADAR
  const high = rows.filter((r) => r.chance >= 70).sort(byChance)
  const lead = high[0] ?? [...rows].sort(byChance)[0]
  const fresh = rows.filter((r) => r.months !== null && r.months <= 3).length
  const hiring = rows.filter((r) => r.hasDesignRole).length
  const roleLabel = opts.roleLabel.replace(/\*$/, "")

  let headline: string
  if (!lead) {
    headline = "No companies on the radar"
  } else if (high.length === 0) {
    headline = `${lead.name} is the best chance on the radar, at ${lead.chance}`
  } else if (high.length === 1) {
    headline = `${lead.name} is the only company at 70 or above, scoring ${lead.chance}`
  } else {
    headline = `${countWord(high.length)} companies score 70 or higher. ${lead.name} leads at ${lead.chance}`
  }

  const freshBit =
    fresh === 0
      ? "no round is three months old or newer"
      : `${countWord(fresh, false)} ${fresh === 1 ? "round is" : "rounds are"} three months old or newer`
  const deck = `${countWord(rows.length)} companies raised in the last year. ${opts.roleCount} ${roleLabel} across ${hiring} hiring ${hiring === 1 ? "company" : "companies"}. ${freshBit[0].toUpperCase()}${freshBit.slice(1)}.`

  return { headline, deck }
}
