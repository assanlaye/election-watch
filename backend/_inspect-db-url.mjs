import fs from "fs";

const line = fs
  .readFileSync(".env", "utf8")
  .split(/\r?\n/)
  .find((l) => l.startsWith("DATABASE_URL="));

if (!line) {
  console.log("missing DATABASE_URL");
  process.exit(1);
}

let raw = line.slice("DATABASE_URL=".length).trim();
if (
  (raw.startsWith('"') && raw.endsWith('"')) ||
  (raw.startsWith("'") && raw.endsWith("'"))
) {
  raw = raw.slice(1, -1);
}

const normalized = raw.replace(/^postgres(ql)?:\/\//, "http://");
const u = new URL(normalized);

console.log(
  JSON.stringify(
    {
      protocol: raw.split(":")[0],
      host: u.hostname,
      port: u.port || "5432",
      db: u.pathname,
      params: Object.fromEntries(u.searchParams.entries()),
      hasUser: Boolean(u.username),
    },
    null,
    2,
  ),
);
