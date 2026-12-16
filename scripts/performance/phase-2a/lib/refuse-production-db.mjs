/**
 * Refuse DATABASE_URL values that look like hosted/production databases.
 */
export function assertIsolatedDatabaseUrl(url, { allowEmbedded = true } = {}) {
  if (!url || typeof url !== "string") {
    throw new Error("DATABASE_URL is missing");
  }
  const u = url.trim();
  const lower = u.toLowerCase();
  const blocked = [
    "neon.tech",
    "amazonaws.com",
    "supabase.co",
    "render.com",
    "railway.app",
    "azure.com",
    "digitalocean.com",
    "cockroachlabs.cloud",
  ];
  for (const host of blocked) {
    if (lower.includes(host)) {
      throw new Error(
        `Refusing to run Phase 2A against hosted DB host matching "${host}". Use local/embedded Postgres only.`,
      );
    }
  }
  if (
    allowEmbedded &&
    (/localhost|127\.0\.0\.1/.test(lower) || lower.includes("embedded"))
  ) {
    return;
  }
  if (!/localhost|127\.0\.0\.1/.test(lower)) {
    throw new Error(
      "DATABASE_URL must target localhost/127.0.0.1 for Phase 2A benchmarks.",
    );
  }
}
