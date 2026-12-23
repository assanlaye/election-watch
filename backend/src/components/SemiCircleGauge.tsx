"use client";

export function SemiCircleGauge({
  value,
  votes,
  registeredVoters,
  emptyLabel = "No roster",
}: {
  value: number;
  votes: number;
  registeredVoters: number;
  /** Shown when there are no registered voters. */
  emptyLabel?: string;
}) {
  const safeValue = Math.max(0, Math.min(100, value));
  const radius = 90;
  const stroke = 12;
  const centerX = 110;
  const centerY = 104;
  const arcLength = Math.PI * radius;
  const strokeDashoffset = arcLength - (safeValue / 100) * arcLength;
  const arcPath = `M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 0 1 ${centerX + radius} ${centerY}`;

  return (
    <div className="relative mx-auto h-[132px] w-full max-w-[240px]">
      <svg
        viewBox="0 0 220 132"
        className="h-full w-full"
        aria-hidden="true"
      >
        <path
          d={arcPath}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <path
          d={arcPath}
          fill="none"
          stroke="hsl(var(--election-navy))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={arcLength}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-1 text-center">
        <p className="text-3xl font-extrabold leading-none text-election-navy">
          {registeredVoters > 0 ? `${Math.round(safeValue)}%` : "—"}
        </p>
        <p className="mt-1 text-xs font-semibold tabular-nums text-muted-foreground">
          {registeredVoters > 0
            ? `${votes.toLocaleString()}/${registeredVoters.toLocaleString()}`
            : `${votes.toLocaleString()} votes · ${emptyLabel}`}
        </p>
      </div>
    </div>
  );
}
