/**
 * Upload / overwrite the "latest" APK in Cloudflare R2.
 *
 * Usage (from web/):
 *   node --env-file=.env.local scripts/upload-apk.mjs path/to/ElectionWatch.apk
 *
 * Requires R2_* vars from .env.example. Optionally computes SHA-256 and prints
 * values to paste into src/lib/apkRelease.ts.
 */
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const apkPath = process.argv[2];
if (!apkPath) {
  console.error("Usage: node --env-file=.env.local scripts/upload-apk.mjs <apk-path>");
  process.exit(1);
}

const accountId = process.env.R2_ACCOUNT_ID?.trim();
const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
const bucket = process.env.R2_BUCKET_NAME?.trim();
const objectKey =
  process.env.R2_APK_OBJECT_KEY?.trim() ||
  "releases/election-watch-latest.apk";

if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
  console.error("Missing R2_* environment variables.");
  process.exit(1);
}

const abs = resolve(apkPath);
const body = readFileSync(abs);
const sizeBytes = statSync(abs).size;
const sha256 = createHash("sha256").update(body).digest("hex");
const sizeLabel = `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;

const client = new S3Client({
  region: "auto",
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey },
});

await client.send(
  new PutObjectCommand({
    Bucket: bucket,
    Key: objectKey,
    Body: body,
    ContentType: "application/vnd.android.package-archive",
  }),
);

console.log("Uploaded:", objectKey);
console.log("Bytes:", sizeBytes);
console.log("Size label:", sizeLabel);
console.log("SHA-256:", sha256);
console.log("Suggested filename:", basename(abs));
console.log("\nUpdate src/lib/apkRelease.ts with version, sizeLabel, sizeBytes, sha256, releasedAt.");
