import { execFileSync } from "node:child_process"

import { expect, test } from "@playwright/test"

import { familyOf } from "@/lib/role-family.mjs"
import { addedSince } from "@/lib/seen"
import { rolePoints, seriesTone, sparklineLayout } from "@/lib/sparkline"
import { isDueThisWeek } from "@/lib/track"
import { mergeTrack, readTrackFile, trackToFile } from "@/lib/track-file"
import { fmtDay, updatedText } from "@/lib/feed"
import { ROWS, stageOf, type Company } from "@/lib/radar"

/** The rules behind the numbers. No page is opened here, and no test depends on the daily data. */

test.describe("role families", () => {
  const cases = [
    ["Senior Product Designer", "design"],
    ["Design Engineer", "design"],
    ["Data Engineer", "data"],
    ["Senior Product Manager", "product"],
    ["Product Marketing Manager", "other"],
    ["Backend Engineer (m/f/d)", "engineering"],
    ["Softwareentwickler", "other"],
    ["Sales Engineer", "other"],
    ["Working Student Product Design", "other"],
    ["Account Executive", "other"],
  ]
  for (const [title, family] of cases) {
    test(`${title} is ${family}`, () => expect(familyOf(title)).toBe(family))
  }
})

test.describe("chance score", () => {
  test("is the sum of its factors, each within its own limit", () => {
    for (const row of ROWS) {
      expect(row.score.factors.reduce((sum, factor) => sum + factor.value, 0), row.name).toBe(row.chance)
      for (const factor of row.score.factors) {
        expect(factor.value, `${row.name}: ${factor.label}`).toBeGreaterThanOrEqual(0)
        expect(factor.value, `${row.name}: ${factor.label}`).toBeLessThanOrEqual(factor.max)
      }
    }
  })

  test("the factor limits add up to 100", () => {
    expect(ROWS[0].score.factors.reduce((sum, factor) => sum + factor.max, 0)).toBe(100)
  })
})

test("round stage comes from the round text", () => {
  const stage = (round: string) => stageOf({ round } as Company)
  expect(stage("Pre-Seed")).toBe("seed")
  expect(stage("Series A (lead Example)")).toBe("a")
  expect(stage("Series B extension")).toBe("b")
  expect(stage("Series D")).toBe("cplus")
  expect(stage("Growth")).toBe("cplus")
  expect(stage("EIB loan")).toBe("strategic")
  expect(stage("")).toBe("tbc")
})

test.describe("follow-ups", () => {
  // 30 December 2026 is a Wednesday, so the week ends on Sunday, 3 January.
  const now = new Date(2026, 11, 30, 12)

  test("due up to this Sunday, overdue ones included", () => {
    expect(isDueThisWeek("2026-12-01", now)).toBe(true)
    expect(isDueThisWeek("2027-01-03", now)).toBe(true)
    expect(isDueThisWeek("2027-01-04", now)).toBe(false)
    expect(isDueThisWeek(undefined, now)).toBe(false)
  })

  test("on a Sunday the week ends that day", () => {
    const sunday = new Date(2027, 0, 3, 12)
    expect(isDueThisWeek("2027-01-03", sunday)).toBe(true)
    expect(isDueThisWeek("2027-01-04", sunday)).toBe(false)
  })
})

test.describe("tracking file", () => {
  const track = { Alpha: { status: "applied" as const, followUp: "2026-12-30", note: "Write to Ana" } }

  test("reads back what it wrote", () => {
    expect(readTrackFile(trackToFile(track))).toEqual({ track, skipped: 0 })
  })

  test("refuses files from elsewhere", () => {
    for (const text of ["", "not json", "[]", "null", '{"app":"other","version":1,"track":{}}', '{"app":"funding-radar","version":2,"track":{}}']) {
      expect(readTrackFile(text), text).toBeNull()
    }
  })

  test("counts entries it cannot read and drops impossible dates", () => {
    const text = JSON.stringify({
      app: "funding-radar",
      version: 1,
      track: { Alpha: { status: "applied", followUp: "2026-02-30" }, Beta: { status: "unknown" }, Gamma: null },
    })
    expect(readTrackFile(text)).toEqual({ track: { Alpha: { status: "applied" } }, skipped: 2 })
  })

  test("the file wins for its companies and the rest stay", () => {
    const merged = mergeTrack(
      { Alpha: { status: "saved" }, Beta: { status: "offer" }, Gamma: { status: "applied" } },
      { Alpha: { status: "applied" }, Gamma: { status: "applied" }, Delta: { status: "saved" } },
    )
    expect(merged).toEqual({
      next: {
        Alpha: { status: "applied" },
        Beta: { status: "offer" },
        Gamma: { status: "applied" },
        Delta: { status: "saved" },
      },
      added: 1,
      replaced: 1,
    })
  })
})

test.describe("open-role history", () => {
  const counts = { design: 1, engineering: 4, product: 2, data: 3 }

  test("one point per stored day, in order, and no invented days", () => {
    const history = [
      { date: "2026-12-03", total: 12 },
      { date: "2026-12-01", total: 10 },
      { date: "2026-12-03", total: 13 },
      { date: "2026-12-02", total: null },
      { date: "yesterday", total: 5 },
    ]
    expect(rolePoints(history, "all")).toEqual([
      { date: "2026-12-01", count: 10 },
      { date: "2026-12-03", count: 13 },
    ])
  })

  test("developer means engineering plus data, and needs both", () => {
    expect(rolePoints([{ date: "2026-12-01", counts }], "developer")).toEqual([{ date: "2026-12-01", count: 7 }])
    expect(rolePoints([{ date: "2026-12-01", counts: { engineering: 4 } }], "developer")).toEqual([])
  })

  test("the line needs two points, and its tone compares the ends", () => {
    const point = (date: string, count: number) => ({ date, count })
    expect(sparklineLayout([point("2026-12-01", 1)])).toBeNull()
    expect(sparklineLayout([point("2026-12-01", 1), point("2026-12-02", 1)])?.line).not.toContain("NaN")
    expect(seriesTone([{ count: 1 }, { count: 9 }, { count: 2 }])).toBe("up")
    expect(seriesTone([{ count: 2 }, { count: 2 }])).toBe("flat")
  })
})

test("new means later than the last visit, and a first visit marks nothing", () => {
  expect(addedSince("2026-12-02", "2026-12-01")).toBe(true)
  expect(addedSince("2026-12-01", "2026-12-01")).toBe(false)
  expect(addedSince("2026-12-02", null)).toBe(false)
  expect(addedSince(null, "2026-12-01")).toBe(false)
})

test("dates read the same everywhere", () => {
  expect(fmtDay("2026-12-03")).toBe("03.12.2026")
  expect(fmtDay(null)).toBe("[TBC]")
  expect(updatedText("2026-12-03", "2026-12-03")).toBe("Updated today")
  expect(updatedText("2026-12-03", null)).toBe("Updated 03.12.2026")
})

test("a refresh that only moved the date counts as no change", () => {
  const role = { title: "Product Designer", url: "https://example.com/1", loc: "Munich", published: null }
  const feed = (date: string, design: object[]) => ({
    generated: date,
    companies: {
      Alpha: { roles: { total: design.length, design, checked: date, history: [{ date, total: design.length, design: design.length }] } },
    },
  })
  // The refresh is a plain Node module, so Node runs it.
  const same = (a: object, b: object) =>
    execFileSync(process.execPath, [
      "--input-type=module",
      "-e",
      `import { sameContent } from "./scripts/refresh.mjs"; console.log(String(sameContent(${JSON.stringify(a)}, ${JSON.stringify(b)})))`,
    ])
      .toString()
      .trim()
  expect(same(feed("2026-12-01", [role]), feed("2026-12-02", [role]))).toBe("true")
  expect(same(feed("2026-12-01", [role]), feed("2026-12-02", []))).toBe("false")
})
