import path from "path";
import type { NextConfig } from "next";

/**
 * Two `next dev` processes on the same app (admin :4000 + perf :4010) used to
 * share `.next` and corrupt webpack chunks (`__webpack_modules__[id] is not a
 * function`, missing routes-manifest, bogus 404s). Give each port its own dir.
 */
function resolveDistDir() {
  if (process.env.NEXT_DIST_DIR?.trim()) {
    return process.env.NEXT_DIST_DIR.trim();
  }
  const argv = process.argv;
  const pIdx = argv.indexOf("-p");
  const portFromArg = pIdx >= 0 ? argv[pIdx + 1] : undefined;
  const port = portFromArg || process.env.PORT || "4000";
  if (port === "4010") return ".next-4010";
  return ".next";
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  distDir: resolveDistDir(),
  outputFileTracingRoot: path.join(__dirname),
  eslint: {
    // ESLint is not installed as a project dependency and no config file exists.
    // Keep build lint skipped until a compatible config is approved and added.
    ignoreDuringBuilds: true,
  },
  // Windows: webpack pack.gz rename races corrupt `.next/cache` and cause ENOENT
  // (`_document.js`, `routes-manifest.json`). Disable persistent webpack cache in dev.
  webpack: (config, { dev }) => {
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
