/**
 * Delete a Clerk user by email (test account cleanup).
 * Loads CLERK_SECRET_KEY from app/.env — never prints the key.
 */
import fs from "fs";
import path from "path";
import { createClerkClient } from "@clerk/backend";
import { fileURLToPath } from "url";

const EMAIL = "as22226129@utg.edu.gm";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");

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

loadEnv(path.join(root, "app", ".env"));
loadEnv(path.join(root, "backend", ".env"));

const secret = process.env.CLERK_SECRET_KEY || "";
if (!secret.startsWith("sk_")) {
  console.error("CLERK_SECRET_KEY missing or invalid");
  process.exit(1);
}

const clerk = createClerkClient({ secretKey: secret });

const list = await clerk.users.getUserList({
  emailAddress: [EMAIL],
  limit: 10,
});

const users = list.data ?? list;
if (!users.length) {
  console.log(JSON.stringify({ email: EMAIL, deleted: 0, note: "not found" }));
  process.exit(0);
}

const deleted = [];
for (const u of users) {
  await clerk.users.deleteUser(u.id);
  deleted.push({ id: u.id, email: EMAIL });
}

console.log(JSON.stringify({ email: EMAIL, deleted: deleted.length, users: deleted }, null, 2));
