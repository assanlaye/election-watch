import { PrismaClient } from "@prisma/client";

type GlobalPrisma = {
  prisma?: PrismaClient;
};

const globalForPrisma = globalThis as unknown as GlobalPrisma;

function resolveDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) {
    throw new Error("DATABASE_URL is not set");
  }

  // Keep non-postgres URLs untouched (legacy sqlite etc.).
  if (!/^postgres(ql)?:\/\//i.test(raw)) {
    return raw;
  }

  const url = new URL(raw);
  if (!url.searchParams.has("sslmode")) {
    url.searchParams.set("sslmode", "require");
  }
  // Render closes idle/direct connections aggressively — keep the pool small
  // and fail/reconnect instead of hanging the admin UI.
  if (!url.searchParams.has("connect_timeout")) {
    url.searchParams.set("connect_timeout", "15");
  }
  if (!url.searchParams.has("pool_timeout")) {
    url.searchParams.set("pool_timeout", "20");
  }
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set("connection_limit", "3");
  }
  return url.toString();
}

function createPrismaClient() {
  return new PrismaClient({
    datasources: { db: { url: resolveDatabaseUrl() } },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
    // Warm the first socket so the initial admin/app request is not a cold TLS hit.
    void globalForPrisma.prisma.$connect().catch(() => undefined);
  }
  return globalForPrisma.prisma;
}

export async function resetPrisma(): Promise<PrismaClient> {
  const previous = globalForPrisma.prisma;
  globalForPrisma.prisma = undefined;
  if (previous) {
    await previous.$disconnect().catch(() => undefined);
  }
  globalForPrisma.prisma = createPrismaClient();
  return globalForPrisma.prisma;
}

export function isTransientDbError(err: unknown): boolean {
  const e = err as { code?: string; message?: string; name?: string };
  const msg = `${e?.message ?? ""} ${e?.name ?? ""}`;
  return (
    e?.code === "P1001" ||
    e?.code === "P1017" ||
    e?.code === "P2024" ||
    /Can't reach database|ConnectionReset|ECONNRESET|10054|Timed out fetching a new connection|Server has closed the connection|Connection terminated/i.test(
      msg,
    )
  );
}

/** Run a DB operation with reconnect retry for Render connection drops. */
export async function withDb<T>(
  fn: (db: PrismaClient) => Promise<T>,
  attempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn(getPrisma());
    } catch (err) {
      lastError = err;
      if (!isTransientDbError(err) || attempt === attempts - 1) {
        throw err;
      }
      await resetPrisma();
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * Back-compat singleton. Prefer `withDb` for request handlers that must
 * survive Render forcibly closing idle sockets.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
