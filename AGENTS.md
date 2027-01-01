<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Cost rules

A visit should cost nothing. The page is static files.

- Static first. No server work for a request.
- No middleware, and no `proxy.ts`. Next 16 renamed middleware to proxy. Both run on every request.
- Don't read the query string on the server. The open view is in the URL, and the browser reads it.
- Remote images stay unoptimized. The image optimizer is a function.
- Outside data comes from the scheduled GitHub Action. `scripts/refresh.mjs` writes `data/feed.json`, and the workflow commits it only when the roles or news changed. The check dates (`generated`, `checked`, `newsChecked`) don't count. The site keeps the date of the last real change.
- After `next build`, `pnpm cost-guard` has to pass. It fails if middleware is present or a route is server-rendered on demand (ƒ), unless that path is listed in `cost-allowlist.json`. It also fails on `force-dynamic`, an Edge OG route, image optimization left on, `out/` containing `functions/` or `_worker.js`, or `next.config` dropping `output: 'export'`. The `cost-guard` GitHub Action runs that check on every pull request.

## Hosting

Cloudflare Pages at https://funding-radar.sergushkin.dev. Static only. Build command `pnpm build`, output directory `out`. No server code: no API routes, middleware, proxy, server actions, Pages Functions (`functions/`), or `_worker.js`. Cache Components and Partial Prefetching stay off, because static export needs `dynamic = "force-static"` on the Open Graph image and Cache Components rejects that.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm build`, then `pnpm test:e2e` on the build. `e2e/rules.spec.ts` covers the rules behind the numbers, `e2e/radar.spec.ts` what a visitor does, `e2e/accessibility.spec.ts` runs axe. Expected numbers come from `data/`, which changes every day, so no test holds a fixed count.
