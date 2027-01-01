/**
 * Serves the static export in out/ the way a static host does:
 * clean URLs map to .html files, and unknown paths return 404.html.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";

const root = join(process.cwd(), "out");
const port = Number(process.env.PORT || 3000);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

if (!existsSync(root)) {
  console.error("out/ is missing. Run pnpm build first.");
  process.exit(1);
}

function isInside(file) {
  const resolved = normalize(file);
  return resolved === root || resolved.startsWith(root + sep);
}

function fileAt(relative) {
  const full = join(root, relative);
  if (!isInside(full)) return null;
  if (existsSync(full) && statSync(full).isFile()) return full;
  return null;
}

function resolvePath(urlPath) {
  let pathname = urlPath;
  try {
    pathname = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (pathname.includes("\0") || pathname.split("/").includes("..")) return null;
  const trimmed = pathname.replace(/\/+$/, "") || "/";
  const relative = trimmed.replace(/^\/+/, "");
  const candidates = relative === "" ? ["index.html"] : [relative, `${relative}.html`, join(relative, "index.html")];
  for (const candidate of candidates) {
    const file = fileAt(candidate);
    if (file) return { file, status: 200 };
  }
  const notFound = fileAt("404.html");
  if (notFound) return { file: notFound, status: 404 };
  return null;
}

const server = createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const hit = resolvePath(url.pathname);
  if (!hit) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  const type = TYPES[extname(hit.file).toLowerCase()] || "application/octet-stream";
  res.writeHead(hit.status, { "Content-Type": type, "Cache-Control": "no-cache" });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(hit.file).pipe(res);
});

server.listen(port, () => {
  console.log(`Serving out/ at http://127.0.0.1:${port}`);
});
