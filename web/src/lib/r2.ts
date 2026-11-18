import {
  HeadObjectCommand,
  GetObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { apkRelease } from "@/lib/apkRelease";

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKey: string;
};

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const objectKey =
    process.env.R2_APK_OBJECT_KEY?.trim() ||
    "releases/election-watch-latest.apk";

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  return { accountId, accessKeyId, secretAccessKey, bucket, objectKey };
}

function createR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

/** Returns true when the configured latest APK object exists in R2. */
export async function apkObjectExists(config: R2Config): Promise<boolean> {
  const client = createR2Client(config);
  try {
    await client.send(
      new HeadObjectCommand({
        Bucket: config.bucket,
        Key: config.objectKey,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Short-lived signed GET URL so the browser downloads directly from R2
 * (keeps large APKs off Vercel response limits).
 */
export async function createApkSignedDownloadUrl(
  expiresInSeconds = 60,
): Promise<{ url: string; filename: string } | null> {
  const config = getR2Config();
  if (!config) return null;

  const exists = await apkObjectExists(config);
  if (!exists) return null;

  const client = createR2Client(config);
  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: config.objectKey,
    ResponseContentType: "application/vnd.android.package-archive",
    ResponseContentDisposition: `attachment; filename="${apkRelease.filename}"`,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });

  return { url, filename: apkRelease.filename };
}
