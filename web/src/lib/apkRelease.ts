/**
 * Central release metadata for the Android APK.
 * Update this file whenever you publish a new APK to R2.
 * The public download URL stays /download — only R2 object + this metadata change.
 */
export const apkRelease = {
  /** Semver shown in the UI and Content-Disposition filename */
  version: "1.0.0",
  /** Suggested download filename (not the R2 object key) */
  filename: "ElectionWatch-1.0.0.apk",
  /** Human-readable size label */
  sizeLabel: "44.96 MB",
  /** Exact byte size when known (optional; used for UI) */
  sizeBytes: 47_136_768,
  /** ISO date of this release */
  releasedAt: "2026-11-17",
  /** Short release notes for operators / future UI */
  releaseNotes:
    "Latest Election Watch Android build for campus pilot testing.",
  /** SHA-256 of the APK file (hex). Update after each upload via `npm run apk:upload`. */
  sha256: "",
} as const;

export type ApkRelease = typeof apkRelease;

export function formatApkReleaseDate(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
