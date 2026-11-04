"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, ChartPie, Columns3, Radar as RadarIcon } from "lucide-react";

import { SearchableSelect } from "@/components/ui/searchable-select";
import { api } from "@/lib/adminClient";
import { cn } from "@/lib/utils";

type ElectionOption = {
  id: string;
  title: string;
  year: string;
  type: string;
  status: string;
};

type ResultCandidate = {
  id: string;
  name: string;
  position: string;
  party?: string;
  independentColor?: string;
  photo?: string;
  votes: number;
};

type LiveResponse = {
  election: {
    id: string;
    title: string;
    year: string;
    status: string;
    resultsPublishedAt: string | null;
  };
  live: {
    ballotCount: number;
    recordedTotalVotes: number;
    candidates: ResultCandidate[];
    positions: string[];
  };
};

type ChartView = "bars" | "compare" | "donut" | "radar";

const POSITION_RANK: Record<string, number> = {
  President: 1,
  "Vice President": 2,
  "Education & Research Minister": 3,
  "Finance Minister": 4,
  "Welfare & Culture Minister": 5,
  "Information & Communications Minister": 6,
  "Gender & Health": 7,
  "Gender & Health Minister": 7,
  "Agriculture & Environment Minister": 8,
  "Auditor General": 9,
  "Technical & Logistics Minister": 10,
  "Sports Minister": 11,
};

const INDEPENDENT_COLORS = [
  "#facc15",
  "#9ca3af",
  "#0f766e",
  "#7c3aed",
  "#ea580c",
] as const;

const INDEPENDENT_COLOR_MAP: Record<string, string> = {
  Gray: "#9ca3af",
  Turquoise: "#0f766e",
  Violet: "#7c3aed",
  Black: "#111827",
  Orange: "#ea580c",
  Brown: "#92400e",
  Pink: "#ec4899",
};

const ALLIANCE = "#d50000";
const COALITION = "#1565c0";

const CHART_VIEWS: {
  id: ChartView;
  label: string;
  icon: typeof BarChart3;
}[] = [
  { id: "bars", label: "Race bars", icon: BarChart3 },
  { id: "compare", label: "Compare", icon: Columns3 },
  { id: "donut", label: "Donut", icon: ChartPie },
  { id: "radar", label: "Radar", icon: RadarIcon },
];

function getPositionRank(position: string) {
  return POSITION_RANK[position] ?? 999;
}

function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

function shortPosition(position: string) {
  return position
    .replace(" Minister", "")
    .replace("Information & Communications", "Info & Comms")
    .replace("Agriculture & Environment", "Agri & Env")
    .replace("Education & Research", "Edu & Research")
    .replace("Welfare & Culture", "Welfare")
    .replace("Technical & Logistics", "Tech & Logistics")
    .replace("Gender & Health", "Gender");
}

function fadeGradient(hex: string) {
  const n = hex.replace("#", "");
  const full =
    n.length === 3
      ? n
          .split("")
          .map((c) => c + c)
          .join("")
      : n;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `linear-gradient(90deg, ${hex} 0%, rgba(${r},${g},${b},0.55) 55%, rgba(${r},${g},${b},0.08) 100%)`;
}

function getCandidateColor(
  candidate: ResultCandidate,
  positionCandidates: ResultCandidate[],
) {
  if (candidate.party === "Alliance") return ALLIANCE;
  if (candidate.party === "Coalition") return COALITION;
  if (
    candidate.independentColor &&
    candidate.independentColor in INDEPENDENT_COLOR_MAP
  ) {
    return INDEPENDENT_COLOR_MAP[candidate.independentColor];
  }
  const candidateIndex = positionCandidates.findIndex(
    (item) => item.id === candidate.id,
  );
  const independentIndex =
    positionCandidates
      .slice(0, candidateIndex + 1)
      .filter((item) => item.party === "Independent").length - 1;
  return INDEPENDENT_COLORS[
    Math.max(0, independentIndex) % INDEPENDENT_COLORS.length
  ];
}

function getCandidateBarGradient(
  candidate: ResultCandidate,
  positionCandidates: ResultCandidate[],
) {
  return fadeGradient(getCandidateColor(candidate, positionCandidates));
}

function ChartTooltipBox({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; payload?: Record<string, unknown> }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-soft">
      {label ? (
        <p className="mb-1 text-xs font-bold text-muted-foreground">{label}</p>
      ) : null}
      <div className="space-y-1">
        {payload.map((item, i) => (
          <p
            key={`${item.name}-${i}`}
            className="text-sm font-semibold tabular-nums"
            style={{ color: item.color || "#162B5A" }}
          >
            {item.name}: {(item.value ?? 0).toLocaleString()}
          </p>
        ))}
      </div>
    </div>
  );
}

export default function AdminResultsPage() {
  const searchParams = useSearchParams();
  const electionIdFromUrl = searchParams.get("electionId");

  const [elections, setElections] = useState<ElectionOption[]>([]);
  const [electionId, setElectionId] = useState("");
  const [data, setData] = useState<LiveResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPosition, setSelectedPosition] = useState("all");
  const [chartView, setChartView] = useState<ChartView>("bars");
  const [barsReady, setBarsReady] = useState(false);

  useEffect(() => {
    api<{ elections: ElectionOption[] }>("/api/admin/elections")
      .then((res) => {
        const list = res.elections;
        setElections(list);
        const preferred =
          electionIdFromUrl && list.some((el) => el.id === electionIdFromUrl)
            ? electionIdFromUrl
            : list[0]?.id || "";
        setElectionId(preferred);
      })
      .catch((e) => setError(e.message));
  }, [electionIdFromUrl]);

  useEffect(() => {
    if (!electionId) return;
    setError(null);
    api<LiveResponse>(
      `/api/admin/results/live?electionId=${encodeURIComponent(electionId)}`,
    )
      .then((res) => {
        setData(res);
        setSelectedPosition("all");
      })
      .catch((e) => setError(e.message));
  }, [electionId]);

  useEffect(() => {
    setBarsReady(false);
    const t = window.setTimeout(() => setBarsReady(true), 40);
    return () => window.clearTimeout(t);
  }, [electionId, selectedPosition, chartView, data?.election.id]);

  const orderedPositions = useMemo(() => {
    const positions = data?.live.positions ?? [];
    return [...positions].sort(
      (a, b) => getPositionRank(a) - getPositionRank(b),
    );
  }, [data?.live.positions]);

  const visiblePositions =
    selectedPosition === "all"
      ? orderedPositions
      : orderedPositions.filter((p) => p === selectedPosition);

  const chartCandidates = useMemo(() => {
    const all = data?.live.candidates ?? [];
    if (selectedPosition === "all") return all;
    return all.filter((c) => c.position === selectedPosition);
  }, [data?.live.candidates, selectedPosition]);

  const compareData = useMemo(() => {
    return orderedPositions
      .filter((p) => selectedPosition === "all" || p === selectedPosition)
      .map((position) => {
        const peers = (data?.live.candidates ?? []).filter(
          (c) => c.position === position,
        );
        const alliance = peers
          .filter((c) => c.party === "Alliance")
          .reduce((s, c) => s + c.votes, 0);
        const coalition = peers
          .filter((c) => c.party === "Coalition")
          .reduce((s, c) => s + c.votes, 0);
        return {
          position: shortPosition(position),
          fullPosition: position,
          Alliance: alliance,
          Coalition: coalition,
        };
      });
  }, [data?.live.candidates, orderedPositions, selectedPosition]);

  const donutData = useMemo(() => {
    const source =
      selectedPosition === "all"
        ? (data?.live.candidates ?? []).filter((c) => c.position === "President")
        : chartCandidates;
    const peers = source.length ? source : chartCandidates;
    return [...peers]
      .sort((a, b) => b.votes - a.votes)
      .map((c) => ({
        id: c.id,
        name: shortName(c.name),
        fullName: c.name,
        votes: c.votes,
        fill: getCandidateColor(c, peers),
        party: c.party || "Independent",
      }));
  }, [chartCandidates, data?.live.candidates, selectedPosition]);

  const radarData = useMemo(() => {
    return orderedPositions.map((position) => {
      const peers = (data?.live.candidates ?? []).filter(
        (c) => c.position === position,
      );
      const alliance = peers
        .filter((c) => c.party === "Alliance")
        .reduce((s, c) => s + c.votes, 0);
      const coalition = peers
        .filter((c) => c.party === "Coalition")
        .reduce((s, c) => s + c.votes, 0);
      return {
        position: shortPosition(position),
        Alliance: alliance,
        Coalition: coalition,
      };
    });
  }, [data?.live.candidates, orderedPositions]);

  const animationKey = `${electionId}-${selectedPosition}-${chartView}-${data?.live.recordedTotalVotes ?? 0}`;

  if (error && !data) {
    return (
      <p className="rounded-2xl border border-destructive/20 bg-card p-4 text-sm font-semibold text-destructive shadow-card">
        {error}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {data ? (
        <>
          <div className="flex flex-col gap-3 pt-2 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="w-full sm:w-[240px]">
                <SearchableSelect
                  label="Election"
                  value={electionId}
                  onChange={setElectionId}
                  options={elections.map((el) => ({
                    value: el.id,
                    label: `${el.title} ${el.year}${
                      el.status === "closed"
                        ? " (closed)"
                        : el.status === "open"
                          ? " (open)"
                          : " (draft)"
                    }`,
                  }))}
                />
              </div>
              <div className="w-full sm:w-[240px]">
                <SearchableSelect
                  label="Position"
                  value={selectedPosition}
                  onChange={setSelectedPosition}
                  options={[
                    { value: "all", label: "All Positions" },
                    ...orderedPositions.map((p) => ({ value: p, label: p })),
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1 rounded-2xl bg-muted p-1">
              {CHART_VIEWS.map((view) => {
                const Icon = view.icon;
                const active = chartView === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    onClick={() => setChartView(view.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition",
                      active
                        ? "bg-primary text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon size={14} strokeWidth={2.25} />
                    {view.label}
                  </button>
                );
              })}
            </div>
          </div>

          {chartView === "compare" ? (
            <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-election-navy">
                    Alliance vs Coalition
                  </h2>
                </div>
                <div className="flex gap-3 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: ALLIANCE }}
                    />
                    Alliance
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: COALITION }}
                    />
                    Coalition
                  </span>
                </div>
              </div>
              <div className="h-[360px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    key={animationKey}
                    data={compareData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 48 }}
                  >
                    <defs>
                      <linearGradient id="allianceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={ALLIANCE} stopOpacity={1} />
                        <stop offset="100%" stopColor={ALLIANCE} stopOpacity={0.35} />
                      </linearGradient>
                      <linearGradient id="coalitionGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={COALITION} stopOpacity={1} />
                        <stop offset="100%" stopColor={COALITION} stopOpacity={0.35} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                    <XAxis
                      dataKey="position"
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                      interval={0}
                      angle={-28}
                      textAnchor="end"
                      height={60}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<ChartTooltipBox />} cursor={{ fill: "rgba(22,43,90,0.04)" }} />
                    <Bar
                      dataKey="Alliance"
                      fill="url(#allianceGrad)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive
                      animationBegin={80}
                      animationDuration={1100}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="Coalition"
                      fill="url(#coalitionGrad)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive
                      animationBegin={220}
                      animationDuration={1100}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : null}

          {chartView === "donut" ? (
            <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
              <div className="mb-3">
                <h2 className="text-lg font-bold text-election-navy">
                  {selectedPosition === "all"
                    ? "President race share"
                    : `${selectedPosition} share`}
                </h2>
                <p className="text-xs text-muted-foreground">
                    Hover a slice to see exact vote counts
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="h-[340px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart key={animationKey}>
                      <Pie
                        data={donutData}
                        dataKey="votes"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={72}
                        outerRadius={118}
                        paddingAngle={2}
                        isAnimationActive
                        animationBegin={60}
                        animationDuration={1200}
                        animationEasing="ease-out"
                      >
                        {donutData.map((entry) => (
                          <Cell
                            key={entry.id}
                            fill={entry.fill}
                            stroke="#fff"
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const row = payload[0]?.payload as {
                            fullName?: string;
                            votes?: number;
                            party?: string;
                          };
                          return (
                            <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-soft">
                              <p className="text-sm font-bold">
                                {row.fullName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {row.party}
                              </p>
                              <p className="mt-1 text-sm font-extrabold tabular-nums text-election-navy">
                                {(row.votes ?? 0).toLocaleString()} votes
                              </p>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-col justify-center gap-2.5">
                  {donutData.map((entry, i) => {
                    const total = donutData.reduce((s, d) => s + d.votes, 0);
                    const pct = total
                      ? Math.round((entry.votes / total) * 1000) / 10
                      : 0;
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3 py-2.5"
                        style={{
                          animation: barsReady
                            ? `fadeRise 500ms ease-out ${i * 70}ms both`
                            : undefined,
                        }}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-sm"
                            style={{ backgroundColor: entry.fill }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold">
                              {entry.fullName}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {entry.party}
                            </p>
                          </div>
                        </div>
                        <p className="shrink-0 text-sm font-extrabold tabular-nums">
                          {pct}%
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : null}

          {chartView === "radar" ? (
            <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-election-navy">
                    Strength by position
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Radar compare across the full ballot
                  </p>
                </div>
                <div className="flex gap-3 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: ALLIANCE }}
                    />
                    Alliance
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: COALITION }}
                    />
                    Coalition
                  </span>
                </div>
              </div>
              <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart key={animationKey} data={radarData} cx="50%" cy="50%" outerRadius="72%">
                    <PolarGrid stroke="#E5E7EB" />
                    <PolarAngleAxis
                      dataKey="position"
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                    />
                    <Radar
                      name="Alliance"
                      dataKey="Alliance"
                      stroke={ALLIANCE}
                      fill={ALLIANCE}
                      fillOpacity={0.28}
                      isAnimationActive
                      animationBegin={100}
                      animationDuration={1300}
                      animationEasing="ease-out"
                    />
                    <Radar
                      name="Coalition"
                      dataKey="Coalition"
                      stroke={COALITION}
                      fill={COALITION}
                      fillOpacity={0.22}
                      isAnimationActive
                      animationBegin={260}
                      animationDuration={1300}
                      animationEasing="ease-out"
                    />
                    <Tooltip content={<ChartTooltipBox />} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : null}

          {chartView === "bars" ? (
            <div className="space-y-4">
              {visiblePositions.length === 0 ? (
                <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                  No candidates for this election yet.
                </p>
              ) : (
                visiblePositions.map((position, posIndex) => {
                  const positionCandidates = (data.live.candidates ?? [])
                    .filter((c) => c.position === position)
                    .sort((a, b) => b.votes - a.votes);
                  const totalVotes = positionCandidates.reduce(
                    (sum, c) => sum + c.votes,
                    0,
                  );
                  const maxVotes = positionCandidates[0]?.votes ?? 0;

                  return (
                    <section
                      key={position}
                      className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5"
                      style={{
                        animation: barsReady
                          ? `fadeRise 520ms ease-out ${posIndex * 60}ms both`
                          : undefined,
                      }}
                    >
                      <h2 className="mb-3 text-lg font-bold text-foreground">
                        {position}
                      </h2>
                      <div className="space-y-3">
                        {positionCandidates.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No candidates
                          </p>
                        ) : (
                          positionCandidates.map((candidate, i) => {
                            const fillWidth =
                              maxVotes > 0
                                ? (candidate.votes / maxVotes) * 100
                                : 0;
                            const pct =
                              totalVotes > 0
                                ? Math.round(
                                    (candidate.votes / totalVotes) * 100,
                                  )
                                : 0;
                            const barGradient = getCandidateBarGradient(
                              candidate,
                              positionCandidates,
                            );

                            return (
                              <div key={candidate.id} className="space-y-1.5">
                                <div className="flex items-baseline justify-between gap-3">
                                  <p className="truncate text-sm font-bold text-foreground">
                                    {candidate.name}
                                  </p>
                                  <p className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                                    {candidate.votes.toLocaleString()} votes
                                  </p>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <div className="h-4 min-w-0 flex-1 overflow-hidden rounded-none bg-muted/40">
                                    <div
                                      className="h-full rounded-none"
                                      style={{
                                        width: barsReady
                                          ? `${fillWidth}%`
                                          : "0%",
                                        backgroundImage: barGradient,
                                        transition:
                                          "width 900ms cubic-bezier(0.16, 1, 0.3, 1)",
                                        transitionDelay: `${i * 80 + posIndex * 40}ms`,
                                        minWidth:
                                          barsReady && fillWidth > 0
                                            ? 2
                                            : undefined,
                                      }}
                                    />
                                  </div>
                                  <span className="w-10 shrink-0 text-right text-sm font-bold tabular-nums text-foreground">
                                    {pct}%
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                      <p className="mt-3 text-sm font-medium text-muted-foreground">
                        Recorded total{" "}
                        {data.live.recordedTotalVotes.toLocaleString()}
                      </p>
                    </section>
                  );
                })
              )}
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Loading results…</p>
      )}

      {error && data ? (
        <p className="text-sm font-semibold text-destructive">{error}</p>
      ) : null}

      <style jsx global>{`
        @keyframes fadeRise {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
