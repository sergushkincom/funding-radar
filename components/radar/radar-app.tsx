"use client"

import * as React from "react"
import { SearchIcon, XIcon } from "lucide-react"

import type { FilterQuery } from "@/components/reui/filters/filters-types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CompaniesGrid } from "@/components/radar/companies-grid"
import { CopyLink } from "@/components/radar/copy-link"
import { useRadarLink } from "@/components/radar/view-url"
import { KPI_QUERIES, PRESETS, defaultQuery, matches, type PresetId, type TrackedRow } from "@/components/radar/filters"
import { ChanceExplainer } from "@/components/radar/chance-explainer"
import { ChartLegend } from "@/components/radar/chart-legend"
import { RadarChart } from "@/components/radar/radar-chart"
import { RadarCount } from "@/components/radar/rolling-number"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { ThemeToggle } from "@/components/theme-toggle"
import { BACKGROUND, DATA_DATE, JOBS, RADAR, ROWS } from "@/lib/radar"
import { TrackFileActions } from "@/components/radar/track-file-actions"
import { UpdatedBadge } from "@/components/radar/updated-badge"
import { FAMILY_VIEWS, FEED, familyRoles, fmtDay, type FamilyView } from "@/lib/feed"
import { frontPageCopy } from "@/lib/front-page"
import { newSince, usePreviousVisit } from "@/lib/seen"
import { STATUSES, isDueThisWeek, useTrack, type Status } from "@/lib/track"

/** The company panel is closed on arrival, so its code comes after the page is ready. */
const loadSheet = () => import("@/components/radar/company-sheet")
const CompanySheet = React.lazy(() => loadSheet().then((m) => ({ default: m.CompanySheet })))

type KpiId = keyof typeof KPI_QUERIES

export function RadarApp() {
  const [selected, setSelected] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState<FilterQuery>(defaultQuery)
  const [search, setSearch] = React.useState("")
  // Which preset or KPI set the current filters; cleared as soon as the filters are edited by hand.
  const [active, setActive] = React.useState<PresetId | KpiId | null>(null)
  // True once the page has settled: the panel is then loaded and mounted closed, ready for the first click.
  const [sheetWanted, setSheetWanted] = React.useState(false)
  React.useEffect(() => {
    const timer = window.setTimeout(() => setSheetWanted(true), 1500)
    return () => window.clearTimeout(timer)
  }, [])
  const { track, update, replace } = useTrack()
  const since = usePreviousVisit()
  // Which roles the counts, bubbles and lists are about. The chance score is for the design profile only.
  const [family, setFamily] = React.useState<FamilyView>("designer")
  const view = FAMILY_VIEWS.find((f) => f.value === family)!

  useRadarLink(
    { search, family, company: selected, query },
    { setSearch, setFamily, setCompany: setSelected, setQuery, setActive },
  )

  const tracked = React.useMemo<TrackedRow[]>(
    () =>
      ROWS.map((r) => {
        const t = track[r.name]
        return {
          ...r,
          status: t?.status ?? "not_started",
          followUp: t?.followUp,
          note: t?.note,
          due: isDueThisWeek(t?.followUp),
          isNew: newSince(r, since),
          familyCount: familyRoles(r.name, family, JOBS[r.name])?.count ?? null,
        }
      }),
    [track, since, family],
  )

  const term = search.trim().toLowerCase()
  const filtered = React.useMemo(
    () => tracked.filter((r) => matches(r, query) && (!term || r.name.toLowerCase().includes(term))),
    [tracked, query, term],
  )
  const onChart = filtered.filter((r) => r.group !== "watch")
  const dueCount = tracked.filter((r) => r.due).length
  // Each chip shows how many companies it would leave (ignoring the search box).
  const presetCounts = React.useMemo(
    () => Object.fromEntries(PRESETS.map((p) => [p.id, tracked.filter((r) => matches(r, p.query())).length])),
    [tracked],
  )

  const apply = (id: PresetId | KpiId, q: FilterQuery) => {
    if (active === id) {
      setQuery(defaultQuery())
      setActive(null)
      return
    }
    setQuery(q)
    setActive(id)
  }
  const reset = () => {
    setQuery(defaultQuery())
    setSearch("")
    setActive(null)
  }
  const onStatus = React.useCallback((name: string, status: Status) => update(name, { status }), [update])

  const kpis: { id: KpiId; value: number; label: string }[] = [
    { id: "radar", value: RADAR.length, label: "companies on the radar" },
    { id: "roles", value: tracked.reduce((a, r) => a + (r.familyCount ?? 0), 0), label: `${view.kpi}*` },
    { id: "chance", value: ROWS.filter((r) => r.chance >= 70).length, label: "chance 70+" },
    {
      id: "fresh",
      value: ROWS.filter((r) => r.months !== null && r.months <= 3).length,
      label: "raised ≤ 3 months ago",
    },
    { id: "due", value: dueCount, label: "follow-ups due this week" },
  ]
  const copy = frontPageCopy({ roleCount: kpis[1].value, roleLabel: view.kpi })

  return (
    <div className="front-page mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 md:gap-10 md:px-8 md:py-12">
      <header className="flex flex-col gap-8">
        <div className="front-masthead">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="front-kicker">Funding radar</p>
            <p className="text-sm text-muted-foreground">
              rounds {DATA_DATE} · roles {fmtDay(FEED.generated)}
            </p>
            <UpdatedBadge />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {selected ? null : <CopyLink />}
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <h1 className="front-headline">{copy.headline}</h1>
          <p className="front-deck">{copy.deck}</p>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Further right: more recent round. Higher: better chance, 0–100 for the design profile. Size: round amount.
            Number: open {view.kpi.replace("open ", "")}. Colour and shape mark the group; the name sits beside the point.
          </p>
        </div>
        <ul className="front-stats">
          {kpis.map((k) => (
            <li key={k.id}>
              <button
                type="button"
                aria-pressed={active === k.id}
                onClick={() => apply(k.id, KPI_QUERIES[k.id]())}
                className="front-stat"
              >
                <span className="front-stat-value">{k.value}</span>
                <span className="front-stat-label">{k.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </header>

      <div className="front-tools">
        <ToggleGroup
          type="single"
          value={family}
          onValueChange={(v) => v && setFamily(v as FamilyView)}
          aria-label="Role family"
          className="w-full justify-start gap-3 sm:w-fit"
        >
          {FAMILY_VIEWS.map((f) => (
            <ToggleGroupItem
              key={f.value}
              value={f.value}
              className="front-tab h-auto min-w-0 rounded-none px-0 shadow-none hover:bg-transparent data-[state=on]:bg-transparent"
            >
              {f.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="relative min-w-40 flex-1 md:max-w-56 md:flex-none">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-0 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search companies"
            aria-label="Search companies by name"
            className="h-8 rounded-none border-0 border-b border-border bg-transparent px-0 pl-6 shadow-none focus-visible:border-foreground focus-visible:ring-0"
          />
        </div>
        <div role="group" aria-label="Quick filters" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={active === p.id}
              className="front-tab"
              onClick={() => apply(p.id, p.query())}
            >
              {p.label}{" "}
              <span className="tabular-nums text-muted-foreground">{presetCounts[p.id]}</span>
            </button>
          ))}
          {(active || term) && (
            <Button size="sm" variant="ghost" className="h-7 rounded-none px-1" onClick={reset}>
              <XIcon aria-hidden />
              Reset
            </Button>
          )}
        </div>
      </div>

      <section className="front-chart" aria-labelledby="chart-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="chart-title" className="front-section-title">
              Round date × chance
            </h2>
            <p className="text-sm text-muted-foreground">
              <RadarCount value={onChart.length} />
            </p>
          </div>
          <ChanceExplainer />
        </div>
        <RadarChart rows={onChart} selected={selected} onSelect={setSelected} family={family} />
        <ChartLegend />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 border-t border-[var(--front-rule)] pt-8">
          <h2 className="front-section-title">All companies</h2>
          <p className="text-sm text-muted-foreground">
            {RADAR.length} on the radar and {BACKGROUND.length} in the background (no round date, hidden by the default
            filter). Click a row for details. Status, follow-ups and notes are saved in this browser only.
            Export them to a file to keep a copy or move them to another browser.
          </p>
        </div>
        <TrackFileActions track={track} onReplace={replace} />
        <div className="front-table">
        <CompaniesGrid
          rows={filtered}
          query={query}
          onQueryChange={(q) => {
            setQuery(q)
            setActive(null)
          }}
          onReset={reset}
          selected={selected}
          onSelect={setSelected}
          onStatus={onStatus}
          family={family}
        />
        </div>
      </section>

      <footer className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
        <p>
          * Open roles from the public Ashby and Personio APIs, refreshed daily (last {fmtDay(FEED.generated)}). For
          companies without a careers feed the count is [TBC] (&quot;?&quot; on the bubble). Families come from
          job-title keyword rules: design = product design, design engineer, design manager (not brand/graphic, not
          research); Developer = engineering + data/ML; PM = product management; students and interns are not counted.
        </p>
        <p>
          Chance = an estimate from 5 rules (freshness 20 · role 35 · topic 25 · location 10 · team 10), not a forecast.
          Amounts are in the round&apos;s currency, not converted. Round stage &quot;C+&quot; includes growth rounds.
        </p>
        <p>
          News via Google News RSS, linking to the original sources. Roles from public Ashby and Personio job boards.
          Personal tracking (status, follow-ups, notes) stays in this browser.
        </p>
        <p className="flex flex-wrap gap-x-3">
          Status colours:
          {STATUSES.slice(1).map((s) => (
            <span key={s.value} className="flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </p>
      </footer>

      {sheetWanted || selected ? (
        <React.Suspense>
          <CompanySheet
            name={selected}
            onClose={() => setSelected(null)}
            entry={selected ? track[selected] : undefined}
            onUpdate={update}
            family={family}
          />
        </React.Suspense>
      ) : null}
    </div>
  )
}
