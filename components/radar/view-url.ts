"use client"

import * as React from "react"

import { createFilterIdFactory } from "@/components/reui/filters/filters-lib"
import { resolveFilterOperators } from "@/components/reui/filters/filters-operators"
import { createFilterGroup, createFilterQuery, createFilterRule } from "@/components/reui/filters/filters-query"
import type { FilterField, FilterGroupNode, FilterNode, FilterQuery, FilterRule } from "@/components/reui/filters/filters-types"
import {
  FIELDS,
  KPI_QUERIES,
  PRESETS,
  defaultQuery,
  type PresetId,
} from "@/components/radar/filters"
import { FAMILY_VIEWS, type FamilyView } from "@/lib/feed"
import { ROWS } from "@/lib/radar"

/**
 * The open view, stored in the query string and updated with history.replaceState
 * (the page does not navigate, and the back button is left alone).
 *
 * q — search text
 * role — designer | developer | pm | all; designer is the default and stays off the URL
 * company — the open company, when the name is one we have
 * filters — a JSON tree; the default "on the radar" query stays off the URL
 *
 * A group is ["and" | "or", ...nodes]. A rule is [field, operator, value?].
 * "!" before the operator means negated. An operator that takes no value omits it.
 * A value that doesn't fit a field is dropped; a param that isn't usable is ignored.
 */

const SEARCH = "q"
const ROLE = "role"
const COMPANY = "company"
const FILTERS = "filters"

const MAX_TEXT = 200
const MAX_FILTERS = 8_000
const MAX_NODES = 40
const MAX_DEPTH = 6
const CONTROL = /[\u0000-\u001F]/

const FIELD_BY_ID = new Map(FIELDS.map((field) => [field.id, field]))
const COMPANY_NAMES = new Set(ROWS.map((row) => row.name))
const ROLES = new Set(FAMILY_VIEWS.map((view) => view.value))

export type RadarLink = {
  search: string
  family: FamilyView
  company: string | null
  query: FilterQuery
}

export type ParsedRadarLink = {
  search?: string
  family?: FamilyView
  company?: string
  /** Set when `filters` was a usable tree, including an explicit empty one. */
  query?: FilterQuery
}

type KpiId = keyof typeof KPI_QUERIES

const invalid = Symbol("invalid")

export function readRadarSearch(search: string): ParsedRadarLink {
  const params = new URLSearchParams(search)
  const parsed: ParsedRadarLink = {}
  const text = readSearch(params.get(SEARCH))
  if (text !== undefined) parsed.search = text
  const family = params.get(ROLE)
  if (family && ROLES.has(family as FamilyView)) parsed.family = family as FamilyView
  const company = readCompany(params.get(COMPANY))
  if (company) parsed.company = company
  const query = readFilters(params.get(FILTERS))
  if (query) parsed.query = query
  return parsed
}

/** Which preset or KPI this query is, so a shared link lights the same chip. The resting query lights none. */
export function activeForQuery(query: FilterQuery): PresetId | KpiId | null {
  const key = encodeFilters(query)
  if (key === encodeFilters(defaultQuery())) return null
  for (const preset of PRESETS) {
    if (encodeFilters(preset.query()) === key) return preset.id
  }
  for (const id of Object.keys(KPI_QUERIES) as KpiId[]) {
    if (encodeFilters(KPI_QUERIES[id]()) === key) return id
  }
  return null
}

/** Path + query + hash for this view. Other params are kept. Default pieces are removed. */
export function radarPath(href: string, view: RadarLink): string {
  const url = new URL(href, "http://localhost")
  const params = url.searchParams
  const text = view.search.trim()
  put(params, SEARCH, text && text.length <= MAX_TEXT && !CONTROL.test(view.search) ? view.search : "")
  put(params, ROLE, view.family === "designer" ? "" : view.family)
  put(params, COMPANY, view.company && COMPANY_NAMES.has(view.company) ? view.company : "")
  const encoded = encodeFilters(view.query)
  put(params, FILTERS, encoded === encodeFilters(defaultQuery()) ? "" : encoded)
  return url.pathname + url.search + url.hash
}

export function useRadarLink(
  view: RadarLink,
  apply: {
    setSearch: (value: string) => void
    setFamily: (value: FamilyView) => void
    setCompany: (value: string | null) => void
    setQuery: (query: FilterQuery) => void
    setActive: (id: PresetId | KpiId | null) => void
  },
) {
  const [ready, setReady] = React.useState(false)
  const { search, family, company, query } = view

  // The address bar is the source of the first view. Apply it before paint, then `ready`
  // lets the writer run with that view — not the empty one — so a shared link is not wiped.
  React.useLayoutEffect(() => {
    const parsed = readRadarSearch(window.location.search)
    if (parsed.search !== undefined) apply.setSearch(parsed.search)
    if (parsed.family) apply.setFamily(parsed.family)
    if (parsed.company) apply.setCompany(parsed.company)
    if (parsed.query) {
      apply.setQuery(parsed.query)
      apply.setActive(activeForQuery(parsed.query))
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see the comment above
    setReady(true)
    // Read once. The setters are stable; listing them would re-read after the URL is rewritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useLayoutEffect(() => {
    if (!ready) return
    const next = radarPath(window.location.href, { search, family, company, query })
    const current = window.location.pathname + window.location.search + window.location.hash
    // Pass the current history entry through. Next.js skips its own navigation when that
    // entry is already one of its own, so this only rewrites the query string.
    if (next !== current) window.history.replaceState(window.history.state, "", next)
  }, [ready, search, family, company, query])
}

function put(params: URLSearchParams, key: string, value: string) {
  if (value) params.set(key, value)
  else params.delete(key)
}

function readSearch(raw: string | null): string | undefined {
  if (raw == null) return undefined
  if (!raw.trim() || raw.length > MAX_TEXT || CONTROL.test(raw)) return undefined
  return raw
}

function readCompany(raw: string | null): string | undefined {
  if (!raw) return undefined
  if (COMPANY_NAMES.has(raw)) return raw
  const trimmed = raw.trim()
  if (trimmed !== raw && COMPANY_NAMES.has(trimmed)) return trimmed
  return undefined
}

function readFilters(raw: string | null): FilterQuery | undefined {
  if (raw == null || raw.length > MAX_FILTERS) return undefined
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return undefined
  }
  const nextId = createFilterIdFactory("url")
  let count = 0
  const group = parseGroup(data, 0)
  return group ?? undefined

  function parseGroup(value: unknown, depth: number): FilterGroupNode | null {
    if (!Array.isArray(value) || value.length === 0 || depth > MAX_DEPTH) return null
    const combinator = value[0]
    if (combinator !== "and" && combinator !== "or") return null
    const rules: FilterNode[] = []
    let dropped = false
    for (let i = 1; i < value.length; i++) {
      const node = parseNode(value[i], depth + 1)
      if (node) rules.push(node)
      else dropped = true
    }
    // A param made only of bad rules is ignored. An explicit empty group is a real "no filters".
    if (rules.length === 0 && (dropped || depth > 0)) return null
    count += 1
    const id = depth === 0 ? "root" : nextId()
    return depth === 0
      ? createFilterQuery(rules, combinator, id)
      : createFilterGroup({ id, combinator, rules })
  }

  function parseNode(value: unknown, depth: number): FilterNode | null {
    if (!Array.isArray(value) || value.length === 0) return null
    if (value[0] === "and" || value[0] === "or") return parseGroup(value, depth)
    return parseRule(value)
  }

  function parseRule(value: unknown[]): FilterRule | null {
    if (value.length < 2 || value.length > 3) return null
    if (typeof value[0] !== "string" || typeof value[1] !== "string") return null
    const fieldId: string = value[0]
    let operator: string = value[1]
    const field = FIELD_BY_ID.get(fieldId)
    if (!field) return null
    let negated = false
    if (operator.startsWith("!")) {
      negated = true
      operator = operator.slice(1)
    }
    if (!operator) return null
    const spec = resolveFilterOperators(field).find((item) => item.value === operator)
    if (!spec) return null
    const arity = spec.arity ?? "one"
    if (arity === "none") {
      if (value.length !== 2) return null
    } else if (value.length !== 3) {
      return null
    }
    const parsed = arity === "none" ? undefined : parseValue(field, arity, value[2])
    if (parsed === invalid) return null
    if (count >= MAX_NODES) return null
    count += 1
    return createFilterRule({
      id: nextId(),
      path: [fieldId],
      operator,
      value: arity === "none" ? undefined : parsed,
      negated,
    })
  }
}

function parseValue(field: FilterField, arity: string, raw: unknown): unknown {
  if (arity === "many") {
    if (!Array.isArray(raw) || raw.length > 20) return invalid
    const allowed = optionSet(field)
    const values: string[] = []
    for (const item of raw) {
      if (typeof item !== "string" || item.length > MAX_TEXT || CONTROL.test(item)) return invalid
      if (allowed && !allowed.has(item)) continue
      values.push(item)
    }
    if (allowed && raw.length > 0 && values.length === 0) return invalid
    return values
  }
  if (arity === "range") {
    if (!Array.isArray(raw) || raw.length !== 2) return invalid
    const bounds = raw.map(parseBound)
    if (bounds.some((bound) => bound === invalid)) return invalid
    return bounds.map((bound) => (bound === null ? undefined : bound))
  }
  if (field.type === "boolean") return typeof raw === "boolean" ? raw : invalid
  if (field.type === "number") {
    const bound = parseBound(raw)
    return bound === null ? invalid : bound
  }
  if (typeof raw !== "string" || raw.length > MAX_TEXT || CONTROL.test(raw)) return invalid
  const allowed = optionSet(field)
  if (allowed && !allowed.has(raw)) return invalid
  return raw
}

function parseBound(raw: unknown): number | null | typeof invalid {
  if (raw === null) return null
  if (typeof raw === "number" && Number.isFinite(raw)) return raw
  return invalid
}

function optionSet(field: FilterField): Set<string> | null {
  if (!field.options?.length) return null
  return new Set(field.options.map((option) => option.value))
}

function encodeFilters(query: FilterQuery): string {
  return JSON.stringify(encodeNode(query))
}

function encodeNode(node: FilterNode): unknown {
  if (node.type === "rule") {
    const field = FIELD_BY_ID.get(node.path[0] ?? "")
    const spec = field ? resolveFilterOperators(field).find((item) => item.value === node.operator) : undefined
    const operator = (node.negated ? "!" : "") + node.operator
    const arity = spec?.arity ?? "one"
    if (arity === "none") return [node.path[0], operator]
    return [node.path[0], operator, encodeValue(node.value, arity)]
  }
  return [node.combinator, ...node.rules.map(encodeNode)]
}

function encodeValue(value: unknown, arity: string): unknown {
  if (arity === "many") {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
  }
  if (arity === "range") {
    const tuple = Array.isArray(value) ? value : []
    return [encodeBound(tuple[0]), encodeBound(tuple[1])]
  }
  if (typeof value === "boolean" || typeof value === "number") return value
  return value == null ? "" : String(value)
}

function encodeBound(value: unknown): number | null {
  if (value == null || value === "") return null
  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value !== "string" || value.trim() === "") return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}
