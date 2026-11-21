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

type StationOption = {
  id: string;
  name: string;
  location?: string;
  liveBallots: number;
};

type LiveResponse = {
  election: {
    id: string;
    title: string;
    year: string;
    status: string;
    resultsPublishedAt: string | null;
  };
  stationId?: string | null;
  live: {
    ballotCount: number;
    recordedTotalVotes: number;
    candidates: ResultCandidate[];
    positions: string[];
    byStation?: StationOption[];
  };
};

type ChartView = "bars" | "compare" | "donut" | "radar";

const POSITION_RANK: Record<string, number> = {
  President: 1,
  "Vice President": 2,
  "Secretary General": 3,
  "Project Director": 4,
  "Education & Research Minister": 5,
  "Finance Minister": 6,
  "Welfare & Culture Minister": 7,
  "Information & Communications Minister": 8,
  "Gender & Health": 9,
  "Gender & Health Minister": 9,
  "Agriculture & Environment Minister": 10,
  "Auditor General": 11,
  "Technical & Logistics Minister": 12,
  "Sports Minister": 13,
  "Justice Minister": 14,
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
const TEAM_RED = "#d50000";
const TEAM_BLUE = "#1565c0";

const PARTY_COLORS: Record<string, string> = {
  Alliance: ALLIANCE,
  Coalition: COALITION,
  "Team Red": TEAM_RED,
  "Team Blue": TEAM_BLUE,
  "Team Dynamic": TEAM_RED,
  "Innovation and Excellence": TEAM_BLUE,
  "Innovation and Excellence Team": TEAM_BLUE,
};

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

function getPartyColor(party: string | undefined | null) {
  if (!party) return null;
  if (PARTY_COLORS[party]) return PARTY_COLORS[party]!;
  const key = Object.keys(PARTY_COLORS).find(
    (name) => name.toLowerCase() === party.trim().toLowerCase(),
  );
  if (key) return PARTY_COLORS[key]!;
  const lower = party.trim().toLowerCase();
  if (/\bred\b/.test(lower) || lower.includes("team red")) return TEAM_RED;
  if (/\bblue\b/.test(lower) || lower.includes("team blue")) return TEAM_BLUE;
  return null;
}

function getCandidateColor(
  candidate: ResultCandidate,
  positionCandidates: ResultCandidate[],
) {
  const fromParty = getPartyColor(candidate.party);
  if (fromParty) return fromParty;
  const accent = candidate.independentColor?.trim();
  if (accent) {
    if (accent.startsWith("#")) return accent;
    if (accent in INDEPENDENT_COLOR_MAP) {
      return INDEPENDENT_COLOR_MAP[accent];
    }
  }
  const candidateIndex = positionCandidates.findIndex(
    (item) => item.id === candidate.id,
  );
  const independentIndex =
    positionCandidates
      .slice(0, candidateIndex + 1)
      .filter((item) => {
        const p = (item.party || "").trim().toLowerCase();
        return p === "independent" || p.startsWith("independent");
      }).length - 1;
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
  const [selectedStation, setSelectedStation] = useState("all");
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
    setSelectedStation("all");
    setSelectedPosition("all");
  }, [electionId]);

  useEffect(() => {
    if (!electionId) return;
    setError(null);
    const params = new URLSearchParams({ electionId });
    if (selectedStation !== "all") {
      params.set("stationId", selectedStation);
    }
    api<LiveResponse>(`/api/admin/results/live?${params.toString()}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [electionId, selectedStation]);

  useEffect(() => {
    setBarsReady(false);
    const t = window.setTimeout(() => setBarsReady(true), 40);
    return () => window.clearTimeout(t);
  }, [
    electionId,
    selectedPosition,
    selectedStation,
    chartView,
    data?.election.id,
  ]);

  const stationOptions = useMemo(() => {
    const stations = data?.live.byStation ?? [];
    return [...stations].sort((a, b) => a.name.localeCompare(b.name));
  }, [data?.live.byStation]);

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

  /** Top two camps for compare/radar (UTGSU / ITCA / association slates). */
  const campPair = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of data?.live.candidates ?? []) {
      const party = (c.party || "").trim();
      if (!party || party === "Independent") continue;
      counts.set(party, (counts.get(party) || 0) + c.votes);
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const preferred = [
      ["Team Dynamic", "Innovation and Excellence"],
      ["Team Red", "Team Blue"],
      ["Alliance", "Coalition"],
    ] as const;
    for (const [a, b] of preferred) {
      if (counts.has(a) && counts.has(b)) {
        return {
          left: a,
          right: b,
          leftColor: getPartyColor(a) || ALLIANCE,
          rightColor: getPartyColor(b) || COALITION,
        };
      }
    }
    const left = ranked[0]?.[0] || "Team Dynamic";
    const right = ranked[1]?.[0] || "Innovation and Excellence";
    return {
      left,
      right,
      leftColor: getPartyColor(left) || ALLIANCE,
      rightColor: getPartyColor(right) || COALITION,
    };
  }, [data?.live.candidates]);

  const compareData = useMemo(() => {
    return orderedPositions
      .filter((p) => selectedPosition === "all" || p === selectedPosition)
      .map((position) => {
        const peers = (data?.live.candidates ?? []).filter(
          (c) => c.position === position,
        );
        const leftVotes = peers
          .filter((c) => c.party === campPair.left)
          .reduce((s, c) => s + c.votes, 0);
        const rightVotes = peers
          .filter((c) => c.party === campPair.right)
          .reduce((s, c) => s + c.votes, 0);
        return {
          position: shortPosition(position),
          fullPosition: position,
          [campPair.left]: leftVotes,
          [campPair.right]: rightVotes,
        };
      });
  }, [
    campPair.left,
    campPair.right,
    data?.live.candidates,
    orderedPositions,
    selectedPosition,
  ]);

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
      const leftVotes = peers
        .filter((c) => c.party === campPair.left)
        .reduce((s, c) => s + c.votes, 0);
      const rightVotes = peers
        .filter((c) => c.party === campPair.right)
        .reduce((s, c) => s + c.votes, 0);
      return {
        position: shortPosition(position),
        [campPair.left]: leftVotes,
        [campPair.right]: rightVotes,
      };
    });
  }, [campPair.left, campPair.right, data?.live.candidates, orderedPositions]);

  const animationKey = `${electionId}-${selectedPosition}-${selectedStation}-${chartView}-${data?.live.recordedTotalVotes ?? 0}`;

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
              <div className="w-full sm:w-[240px]">
                <SearchableSelect
                  label="Polling station"
                  value={selectedStation}
                  onChange={setSelectedStation}
                  options={[
                    { value: "all", label: "All stations" },
                    ...stationOptions.map((s) => ({
                      value: s.id,
                      label:
                        s.liveBallots > 0
                          ? `${s.name} (${s.liveBallots})`
                          : s.name,
                    })),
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
                    aria-label={view.label}
                    title={view.label}
                    className={cn(
                      "inline-flex h-9 w-9 items-center justify-center rounded-xl transition",
                      active
                        ? "bg-primary text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon size={16} strokeWidth={2.25} />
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
                    {campPair.left} vs {campPair.right}
                  </h2>
                </div>
                <div className="flex gap-3 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: campPair.leftColor }}
                    />
                    {campPair.left}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: campPair.rightColor }}
                    />
                    {campPair.right}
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
                      <linearGradient id="campLeftGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={campPair.leftColor} stopOpacity={1} />
                        <stop offset="100%" stopColor={campPair.leftColor} stopOpacity={0.35} />
                      </linearGradient>
                      <linearGradient id="campRightGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={campPair.rightColor} stopOpacity={1} />
                        <stop offset="100%" stopColor={campPair.rightColor} stopOpacity={0.35} />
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
                      dataKey={campPair.left}
                      fill="url(#campLeftGrad)"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive
                      animationBegin={80}
                      animationDuration={1100}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey={campPair.right}
                      fill="url(#campRightGrad)"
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
                      style={{ backgroundColor: campPair.leftColor }}
                    />
                    {campPair.left}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: campPair.rightColor }}
                    />
                    {campPair.right}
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
                      name={campPair.left}
                      dataKey={campPair.left}
                      stroke={campPair.leftColor}
                      fill={campPair.leftColor}
                      fillOpacity={0.28}
                      isAnimationActive
                      animationBegin={100}
                      animationDuration={1300}
                      animationEasing="ease-out"
                    />
                    <Radar
                      name={campPair.right}
                      dataKey={campPair.right}
                      stroke={campPair.rightColor}
                      fill={campPair.rightColor}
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
