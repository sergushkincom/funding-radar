import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static files only. Cloudflare Pages serves `out/` with no server runtime.
  output: "export",
  // The image optimizer is a function. Remote images stay as plain URLs.
  images: { unoptimized: true },
  // Cache Components and Partial Prefetching stay off. Static export needs
  // `dynamic = "force-static"` on the Open Graph route, and Cache Components rejects that config.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
