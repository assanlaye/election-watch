const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOTS = [
  path.join("app", "assets", "candidates_profiles"),
  path.join("backend", "public", "candidates_profiles"),
];
const MAX_EDGE = 720;
const QUALITY = 75;
const EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

async function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) await walk(p, out);
    else if (EXTS.has(path.extname(ent.name).toLowerCase())) out.push(p);
  }
  return out;
}

async function compressFile(file) {
  const input = fs.readFileSync(file);
  const before = input.length;
  const ext = path.extname(file).toLowerCase();
  const img = sharp(input, { failOn: "none" }).rotate();
  const meta = await img.metadata();
  const w = meta.width || 0;
  const h = meta.height || 0;
  const long = Math.max(w, h);
  let pipeline = img;
  if (long > MAX_EDGE) {
    pipeline = pipeline.resize({
      width: w >= h ? MAX_EDGE : undefined,
      height: h > w ? MAX_EDGE : undefined,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  let buf;
  if (ext === ".png") {
    buf = await pipeline.png({ compressionLevel: 8 }).toBuffer();
  } else if (ext === ".webp") {
    buf = await pipeline.webp({ quality: QUALITY }).toBuffer();
  } else {
    buf = await pipeline.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer();
  }

  if (buf.length < before || long > MAX_EDGE) {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, file);
  }
  const after = fs.statSync(file).size;
  return { file, before, after, w, h };
}

(async () => {
  let totalBefore = 0;
  let totalAfter = 0;
  let count = 0;
  for (const root of ROOTS) {
    if (!fs.existsSync(root)) {
      console.log("missing", root);
      continue;
    }
    const files = await walk(root);
    for (const f of files) {
      const r = await compressFile(f);
      totalBefore += r.before;
      totalAfter += r.after;
      count++;
      const kb = (n) => Math.round(n / 1024);
      if (r.before !== r.after) {
        console.log(
          `${kb(r.before)}KB -> ${kb(r.after)}KB  ${path.relative(process.cwd(), f)}`,
        );
      }
    }
    console.log("done", root, "files", files.length);
  }
  console.log(
    JSON.stringify(
      {
        count,
        beforeMB: +(totalBefore / 1e6).toFixed(2),
        afterMB: +(totalAfter / 1e6).toFixed(2),
        savedMB: +((totalBefore - totalAfter) / 1e6).toFixed(2),
      },
      null,
      2,
    ),
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
