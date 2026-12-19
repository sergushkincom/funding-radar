// Fails the build when a request would run on the server.
// Run after `next build`. Middleware is a file or a manifest entry.
// A dynamic route is one the build did not prerender (ƒ), unless its path is in cost-allowlist.json.
// Also refuses force-dynamic, Edge OG routes, and image optimization left on.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = new URL("../", import.meta.url)
const rootDir = fileURLToPath(ROOT)
const read = (path) => JSON.parse(readFileSync(new URL(path, ROOT), "utf8"))

const allowPath = new URL("cost-allowlist.json", ROOT)
const allow = existsSync(allowPath) ? read("cost-allowlist.json") : { middleware: false, routes: [] }
const allowMiddleware = allow.middleware === true
const allowRoutes = new Set(Array.isArray(allow.routes) ? allow.routes : [])

const dist = new URL(".next/", ROOT)
if (!existsSync(dist)) {
  console.error("cost guard: no .next directory. Run next build first.")
  process.exit(1)
}

const failures = []

const middlewareFiles = ["middleware", "proxy"].flatMap((name) =>
  ["", "src/"].flatMap((dir) => ["js", "jsx", "ts", "tsx", "mjs"].map((ext) => `${dir}${name}.${ext}`)),
)
for (const file of middlewareFiles) {
  if (existsSync(new URL(file, ROOT))) failures.push(`middleware file ${file}`)
}

const middlewareManifest = read(".next/server/middleware-manifest.json")
const functionsManifest = read(".next/server/functions-config-manifest.json")
const manifestMiddleware =
  Object.keys(middlewareManifest.middleware ?? {}).length > 0 ||
  (middlewareManifest.sortedMiddleware ?? []).length > 0 ||
  Boolean(functionsManifest.functions?.["/_middleware"])
if (manifestMiddleware) failures.push("middleware in the build (Proxy)")

if (allowMiddleware) {
  failures.splice(0, failures.length, ...failures.filter((f) => !f.startsWith("middleware")))
}

const SOURCE_EXT = /\.(js|jsx|ts|tsx|mjs|cjs)$/
const SKIP_DIRS = new Set(["node_modules", ".next", "out", ".git"])

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const path = join(dir, name)
    const st = statSync(path)
    if (st.isDirectory()) walk(path, acc)
    else if (SOURCE_EXT.test(name)) acc.push(path)
  }
  return acc
}

const sourceFiles = ["app", "src", "pages"].flatMap((dir) => walk(join(rootDir, dir)))
const ogName = /(?:^|\/)(opengraph-image|twitter-image)\./
const forceDynamic = /dynamic\s*=\s*["']force-dynamic["']/
const edgeRuntime = /runtime\s*=\s*["'](?:experimental-)?edge["']/

for (const file of sourceFiles) {
  const rel = relative(rootDir, file)
  const text = readFileSync(file, "utf8")
  if (forceDynamic.test(text)) failures.push(`force-dynamic in ${rel}`)
  if (edgeRuntime.test(text)) {
    failures.push(ogName.test(rel) ? `Edge OG route ${rel}` : `Edge runtime in ${rel}`)
  }
}

for (const [route, config] of Object.entries(functionsManifest.functions ?? {})) {
  if (config?.runtime === "edge") {
    const og = /opengraph-image|twitter-image/.test(route)
    failures.push(og ? `Edge OG route ${route}` : `Edge runtime on ${route}`)
  }
}

// ○ and ◐ are prerendered. ƒ is missing from the prerender manifest, or the
// prerender was empty / revalidate 0. That is a server render on demand.
const prerender = read(".next/prerender-manifest.json")
const appRoutes = [...new Set(Object.values(read(".next/app-path-routes-manifest.json")))].sort()

function onDemand(route) {
  const entry = prerender.routes?.[route] ?? prerender.dynamicRoutes?.[route]
  if (!entry) return true
  if (entry.initialRevalidateSeconds === 0) return true
  if (entry.response === "empty" || entry.compute === "blocking") return true
  return entry.compute !== "static" && entry.compute !== "resuming"
}

const dynamic = []
for (const route of appRoutes) {
  if (!onDemand(route)) continue
  dynamic.push(route)
  if (!allowRoutes.has(route)) failures.push(`dynamic route ${route} (ƒ)`)
}

// Cloudflare Pages publishes `out/`. functions/ or _worker.js there would run on requests.
const out = new URL("out/", ROOT)
if (!existsSync(out)) {
  failures.push("no out/ directory (static export did not run)")
} else {
  if (existsSync(new URL("functions", out))) failures.push("build output contains functions/")
  if (existsSync(new URL("_worker.js", out))) failures.push("build output contains _worker.js")
}

const configName = ["next.config.ts", "next.config.mjs", "next.config.js"].find((name) =>
  existsSync(new URL(name, ROOT)),
)
const configText = configName ? readFileSync(new URL(configName, ROOT), "utf8") : ""
if (!/output\s*:\s*["']export["']/.test(configText)) {
  failures.push("next.config is missing output: 'export'")
}
if (!/unoptimized\s*:\s*true/.test(configText)) {
  failures.push("image optimization is on (next.config needs images.unoptimized: true)")
}

if (failures.length) {
  console.error("cost guard: failed")
  for (const f of failures) console.error(`  ${f}`)
  if (failures.some((f) => f.startsWith("middleware") || f.startsWith("dynamic route"))) {
    console.error("  List an exception in cost-allowlist.json.")
  }
  process.exit(1)
}

const skipped = dynamic.filter((route) => allowRoutes.has(route))
console.log(`cost guard: ok (${appRoutes.length} routes, ${skipped.length} allowlisted)`)
