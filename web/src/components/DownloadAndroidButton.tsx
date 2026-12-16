import { APP_URL } from "@/lib/social";

type Props = {
  /** visual style matching Hero CTAs */
  variant?: "primary" | "outline";
  className?: string;
  fullWidth?: boolean;
};

/**
 * Opens the live Election Watch app (same destination as iPhone).
 */
export function DownloadAndroidButton({
  variant = "primary",
  className = "",
  fullWidth = false,
}: Props) {
  const base =
    variant === "primary"
      ? "motion-cta inline-flex items-center justify-center rounded-full px-5 py-3.5 text-sm font-bold text-navy-ink lg:rounded-md lg:py-3"
      : "inline-flex items-center justify-center rounded-full border border-white/35 px-5 py-3.5 text-sm font-semibold text-white transition duration-300 hover:border-white/70 hover:bg-white/10 lg:rounded-md lg:py-3";

  return (
    <div className={fullWidth ? "w-full max-w-xs" : undefined}>
      <a
        href={APP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={`${base} ${fullWidth ? "w-full" : ""} ${className}`.trim()}
      >
        Open on Android
      </a>
    </div>
  );
}
