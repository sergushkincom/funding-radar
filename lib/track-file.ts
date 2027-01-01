import { STATUS_BY_VALUE, type Entry, type Track } from "@/lib/track"

/** The tracking as a file, to move it to another browser or keep a copy. */
export function trackToFile(track: Track, now = new Date()) {
  return JSON.stringify({ app: "funding-radar", version: 1, exported: now.toISOString(), track }, null, 2)
}

/** A real calendar day as YYYY-MM-DD; the date input shows nothing for anything else. */
function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

function readEntry(value: unknown): Entry | null {
  if (!value || typeof value !== "object") return null
  const { status, followUp, note } = value as Record<string, unknown>
  if (typeof status !== "string" || !Object.hasOwn(STATUS_BY_VALUE, status)) return null
  const entry: Entry = { status: status as Entry["status"] }
  if (isDay(followUp)) entry.followUp = followUp
  if (typeof note === "string" && note) entry.note = note
  return entry
}

/** Null when the text isn't a file this page exported. Entries it can't read are counted, not guessed. */
export function readTrackFile(text: string): { track: Track; skipped: number } | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== "object") return null
  const file = parsed as { app?: unknown; version?: unknown; track?: unknown }
  if (file.app !== "funding-radar" || file.version !== 1) return null
  if (!file.track || typeof file.track !== "object" || Array.isArray(file.track)) return null

  const all = Object.entries(file.track)
  const good = all.flatMap(([name, value]) => {
    const entry = readEntry(value)
    return entry ? [[name, entry] as const] : []
  })
  return { track: Object.fromEntries(good), skipped: all.length - good.length }
}

const same = (a: Entry, b: Entry) =>
  a.status === b.status && (a.followUp ?? "") === (b.followUp ?? "") && (a.note ?? "") === (b.note ?? "")

/** The file wins for the companies in it. Companies only in this browser stay. */
export function mergeTrack(current: Track, incoming: Track) {
  let added = 0
  let replaced = 0
  for (const [name, entry] of Object.entries(incoming)) {
    if (!Object.hasOwn(current, name)) added++
    else if (!same(current[name], entry)) replaced++
  }
  return { next: { ...current, ...incoming }, added, replaced }
}
