import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required("DATABASE_URL", "file:./dev.db"),
  jwtSecret: required("JWT_SECRET", "dev-only-change-me-election-watch-jwt"),
  superadminUsername: required("SUPERADMIN_USERNAME", "admin"),
  superadminPassword: required("SUPERADMIN_PASSWORD", "admin123"),
  corsOrigins: (process.env.CORS_ORIGINS ??
    "http://localhost:5173,http://localhost:8081,http://localhost:19006")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
};
