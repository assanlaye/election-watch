import {
  apkRelease,
  formatApkReleaseDate,
} from "@/lib/apkRelease";

type Props = {
  /** visual style matching Hero CTAs */
  variant?: "primary" | "outline";
  className?: string;
  showMeta?: boolean;
  fullWidth?: boolean;
};

/**
 * Site-styled link to the permanent /download route (latest APK via R2).
 */
export function DownloadAndroidButton({
  variant = "primary",
  className = "",
  showMeta = false,
  fullWidth = false,
}: Props) {
  const base =
    variant === "primary"
      ? "motion-cta inline-flex items-center justify-center rounded-full px-5 py-3.5 text-sm font-bold text-navy-ink lg:rounded-md lg:py-3"
      : "inline-flex items-center justify-center rounded-full border border-white/35 px-5 py-3.5 text-sm font-semibold text-white transition duration-300 hover:border-white/70 hover:bg-white/10 lg:rounded-md lg:py-3";

  return (
    <div className={fullWidth ? "w-full max-w-xs" : undefined}>
      <a
        href="/download"
        className={`${base} ${fullWidth ? "w-full" : ""} ${className}`.trim()}
      >
        Download for Android
      </a>
      {showMeta ? (
        <p className="mt-2 text-center text-[11px] leading-snug text-white/65 lg:text-left">
          v{apkRelease.version} · {apkRelease.sizeLabel} ·{" "}
          {formatApkReleaseDate(apkRelease.releasedAt)}
        </p>
      ) : null}
    </div>
  );
}
