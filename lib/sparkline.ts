// Daily open-role counts for the company sheet. The chart draws only these points.
// A day the refresh did not store is left out: nothing is interpolated into the series.

export type RolePoint = { date: string; count: number }

export type SparkFamily = "designer" | "developer" | "pm" | "all"

export type StoredDay = {
  date: string
  total?: number | null
  design?: number | null
  counts?: {
    design?: number | null
    engineering?: number | null
    product?: number | null
    data?: number | null
  } | null
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

const num = (v: number | null | undefined): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)

/** The open-role count for one family on one stored day, or null when that count was not stored. */
export function historyCount(row: StoredDay, family: SparkFamily): number | null {
  if (family === "all") return num(row.total)
  if (family === "designer") return num(row.counts?.design) ?? num(row.design)
  const counts = row.counts
  if (!counts) return null
  if (family === "developer") {
    const engineering = num(counts.engineering)
    const data = num(counts.data)
    if (engineering === null || data === null) return null
    return engineering + data
  }
  return num(counts.product)
}

/**
 * One point per stored day, oldest first. A repeated date keeps the later count.
 * Days without a count for this family are skipped, not filled in.
 */
export function rolePoints(history: readonly StoredDay[] | null | undefined, family: SparkFamily): RolePoint[] {
  const byDate = new Map<string, number>()
  for (const row of history ?? []) {
    if (!row || !DATE.test(row.date)) continue
    const count = historyCount(row, family)
    if (count === null) continue
    byDate.set(row.date, count)
  }
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }))
}

export type SeriesTone = "up" | "down" | "flat"

/** End against start. The chart still shows every point in between. */
export function seriesTone(points: readonly { count: number }[]): SeriesTone {
  if (points.length < 2) return "flat"
  const delta = points[points.length - 1].count - points[0].count
  return delta > 0 ? "up" : delta < 0 ? "down" : "flat"
}

export type SparkLayout = {
  /** Stroke through the stored points, in a 0–100 viewBox. Two points are a straight segment. */
  line: string
  /** Fill under the stroke. Omitted for a two-point line and for a flat series. */
  area: string | null
  /** Latest point, in viewBox units (also the percentage position of the marker). */
  last: { x: number; y: number }
}

// Inset so the end marker is not clipped when the viewBox is stretched to the row.
const PAD_X = 6
const PAD_Y = 22

const fmt = (n: number) => (Math.round(n * 100) / 100).toString()

/**
 * Place stored counts on a 0–100 square. X is the real date, so a missing day is a gap
 * in the line, not an extra point. Y is scaled to the counts in this series.
 */
export function sparklineLayout(points: readonly RolePoint[]): SparkLayout | null {
  if (points.length < 2) return null
  const min = Math.min(...points.map((p) => p.count))
  const max = Math.max(...points.map((p) => p.count))
  const t0 = Date.parse(`${points[0].date}T00:00:00Z`)
  const t1 = Date.parse(`${points[points.length - 1].date}T00:00:00Z`)
  const span = t1 - t0
  const xy = points.map((p, i) => {
    const t = Date.parse(`${p.date}T00:00:00Z`)
    const xRatio = span > 0 ? (t - t0) / span : i / (points.length - 1)
    const yRatio = min === max ? 0.5 : 1 - (p.count - min) / (max - min)
    return {
      x: PAD_X + xRatio * (100 - PAD_X * 2),
      y: PAD_Y + yRatio * (100 - PAD_Y * 2),
    }
  })
  const line = xy.length === 2 ? straight(xy[0], xy[1]) : monotone(xy)
  const last = xy[xy.length - 1]
  const flat = min === max
  const area = xy.length >= 3 && !flat ? `${line} L ${fmt(last.x)} 100 L ${fmt(xy[0].x)} 100 Z` : null
  return { line, area, last }
}

function straight(a: { x: number; y: number }, b: { x: number; y: number }) {
  return `M ${fmt(a.x)} ${fmt(a.y)} L ${fmt(b.x)} ${fmt(b.y)}`
}

/**
 * Monotone cubic through every point (Fritsch–Carlson). The curve stays between
 * the two readings of each segment, so it does not add a peak the data does not have.
 */
function monotone(points: { x: number; y: number }[]): string {
  const n = points.length
  const m: number[] = []
  const dx: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1].x - points[i].x
    const dy = points[i + 1].y - points[i].y
    m[i] = dx[i] === 0 ? 0 : dy / dx[i]
  }
  const t = new Array<number>(n)
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) {
    t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2
  }
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-12) {
      t[i] = 0
      t[i + 1] = 0
      continue
    }
    const a = t[i] / m[i]
    const b = t[i + 1] / m[i]
    const h = a * a + b * b
    if (h > 9) {
      const scale = 3 / Math.sqrt(h)
      t[i] = scale * a * m[i]
      t[i + 1] = scale * b * m[i]
    }
  }
  let d = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`
  for (let i = 0; i < n - 1; i++) {
    const c1x = points[i].x + dx[i] / 3
    const c1y = points[i].y + (t[i] * dx[i]) / 3
    const c2x = points[i + 1].x - dx[i] / 3
    const c2y = points[i + 1].y - (t[i + 1] * dx[i]) / 3
    d += ` C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(points[i + 1].x)} ${fmt(points[i + 1].y)}`
  }
  return d
}
