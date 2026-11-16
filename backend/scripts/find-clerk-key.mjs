import fs from "fs";

const paths = [
  "backend/.env",
  "app/.env",
  ".env",
  "backend/.env.local",
  "app/.env.local",
];

for (const p of paths) {
  if (!fs.existsSync(p)) {
    console.log(`${p}: missing`);
    continue;
  }
  const lines = fs
    .readFileSync(p, "utf8")
    .split(/\r?\n/)
    .filter((l) => /clerk/i.test(l) && !l.trim().startsWith("#"));
  for (const l of lines) {
    const i = l.indexOf("=");
    const k = i >= 0 ? l.slice(0, i) : l;
    let v = i >= 0 ? l.slice(i + 1) : "";
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    console.log(
      `${p}: ${k} len=${v.length} starts=${v.slice(0, 3) || "(empty)"}`,
    );
  }
}
