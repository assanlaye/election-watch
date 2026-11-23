/**
 * Set registeredVoters on OPEN elections from current Clerk app accounts.
 * Historic/closed elections are left alone.
 *
 * - Open UTGSU: every @utg.edu.gm Clerk user
 * - Open association (e.g. ITCA): users whose homeUnit matches (Clerk metadata
 *   or DevicePushToken / WebPushSubscription)
 *
 * Also writes AppSignup audit markers so later +1s stay idempotent.
 *
 * Usage: node scripts/sync-registered-from-clerk.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createClerkClient } from "@clerk/backend";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const prisma = new PrismaClient();

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (!(k in process.env) || !process.env[k]) process.env[k] = v;
  }
}

// Prefer app/.env Clerk keys (same instance as the student PWA).
loadEnv(path.join(root, "backend", ".env"));
loadEnv(path.join(root, "app", ".env"));
// Force app Clerk secret when both files define one.
{
  const appEnv = path.join(root, "app", ".env");
  if (fs.existsSync(appEnv)) {
    for (const line of fs.readFileSync(appEnv, "utf8").split(/\r?\n/)) {
      if (!line.startsWith("CLERK_SECRET_KEY=")) continue;
      let v = line.slice("CLERK_SECRET_KEY=".length).trim();
      if (
        (v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))
      ) {
        v = v.slice(1, -1);
      }
      if (v.startsWith("sk_")) process.env.CLERK_SECRET_KEY = v;
    }
  }
}

const secret = process.env.CLERK_SECRET_KEY || "";
if (!secret.startsWith("sk_")) {
  console.error("CLERK_SECRET_KEY missing or invalid");
  process.exit(1);
}
console.log("Using Clerk key:", secret.slice(0, 8) + "…");

const clerk = createClerkClient({ secretKey: secret });

function primaryEmail(user) {
  const addrs = user.emailAddresses || [];
  const primary = addrs.find((e) => e.id === user.primaryEmailAddressId);
  return (primary?.emailAddress || addrs[0]?.emailAddress || "").toLowerCase();
}

function homeFromUser(user) {
  const meta = user.unsafeMetadata || user.publicMetadata || {};
  const raw = meta.homeUnit || meta.home_unit || meta.association || "";
  return String(raw || "")
    .trim()
    .toUpperCase();
}

async function listAllClerkUsers() {
  const out = [];
  let offset = 0;
  const limit = 100;
  for (;;) {
    const page = await clerk.users.getUserList({ limit, offset });
    const rows = Array.isArray(page) ? page : page?.data || [];
    const total = page?.totalCount;
    console.log(`  page offset=${offset} got=${rows.length} totalCount=${total ?? "?"}`);
    if (!rows.length) break;
    out.push(...rows);
    offset += rows.length;
    if (typeof total === "number" && offset >= total) break;
    if (rows.length < limit) break;
  }
  return out;
}

async function main() {
  const now = new Date();
  const openElections = await prisma.election.findMany({
    where: {
      status: "open",
      OR: [{ closesAt: null }, { closesAt: { gt: now } }],
    },
    select: {
      id: true,
      type: true,
      title: true,
      year: true,
      registeredVoters: true,
    },
  });

  if (!openElections.length) {
    console.log("No open elections.");
    return;
  }

  console.log("Fetching Clerk users…");
  const allUsers = await listAllClerkUsers();
  const appUsers = allUsers.filter((u) => {
    const email = primaryEmail(u);
    if (!email.endsWith("@utg.edu.gm")) return false;
    // Drop Clerk synthetic test aliases — not real student accounts.
    if (email.includes("+clerk_test@")) return false;
    return true;
  });

  console.log(
    `Clerk users: ${allUsers.length} total, ${appUsers.length} real @utg.edu.gm (excl. +clerk_test)`,
  );

  // Fallback homeUnit from push tokens / web push when Clerk metadata empty.
  const pushHomes = await prisma.devicePushToken.findMany({
    where: { clerkUserId: { not: null }, homeUnit: { not: null } },
    select: { clerkUserId: true, homeUnit: true },
  });
  const webHomes = await prisma.webPushSubscription.findMany({
    where: { homeUnit: { not: null } },
    select: { clerkUserId: true, homeUnit: true },
  });
  const homeByClerk = new Map();
  for (const row of [...pushHomes, ...webHomes]) {
    const id = row.clerkUserId?.trim();
    const home = String(row.homeUnit || "")
      .trim()
      .toUpperCase();
    if (id && home && !homeByClerk.has(id)) homeByClerk.set(id, home);
  }

  const usersWithHome = appUsers.map((u) => {
    const fromMeta = homeFromUser(u);
    const home = fromMeta || homeByClerk.get(u.id) || "";
    return { id: u.id, email: primaryEmail(u), home };
  });

  for (const election of openElections) {
    const type = (election.type || election.title || "").trim().toUpperCase();
    const isUtgsu = type === "UTGSU";
    const eligible = isUtgsu
      ? usersWithHome
      : usersWithHome.filter((u) => u.home === type);

    // Replace markers for this election, then set count.
    await prisma.auditLog.deleteMany({
      where: {
        action: "voter.app_signup",
        entityType: "AppSignup",
        entityId: { startsWith: `${election.id}:` },
      },
    });

    if (eligible.length) {
      await prisma.auditLog.createMany({
        data: eligible.map((u) => ({
          action: "voter.app_signup",
          entityType: "AppSignup",
          entityId: `${election.id}:${u.id}`,
          summary: `Synced app signup (${u.home || "UTGSU"})`,
          afterJson: JSON.stringify({
            clerkUserId: u.id,
            homeUnit: u.home || null,
            electionId: election.id,
            source: "sync-registered-from-clerk",
          }),
          unitCode: u.home || type,
        })),
        skipDuplicates: true,
      });
    }

    await prisma.election.update({
      where: { id: election.id },
      data: { registeredVoters: eligible.length },
    });

    console.log(
      `${type} ${election.year}: ${election.registeredVoters} → ${eligible.length}` +
        (isUtgsu
          ? " (all @utg.edu.gm)"
          : ` (homeUnit=${type}: ${eligible.map((u) => u.email).join(", ") || "none"})`),
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
