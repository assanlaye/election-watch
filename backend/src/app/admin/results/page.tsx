"use client";

import { Suspense, useEffect, useMemo, useState } from "react";

import { AdminPageLoading } from "@/components/AdminPageLoading";
import { ICON_STROKE } from "@/lib/iconography";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PieLabelRenderProps } from "recharts";
import {
  ChartBar,
  ChartBarHorizontal,
  ChartDonut,
} from "@phosphor-icons/react";

import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  SIDEBAR_ICON_WEIGHT,
  type SidebarIconComponent,
} from "@/components/icons/SidebarIcon";
import { api } from "@/lib/adminClient";
import {
  readAdminViewCache,
  writeAdminViewCache,
} from "@/lib/adminViewCache";
import { cn } from "@/lib/utils";
import {
  TEAM_BLUE,
  TEAM_RED,
  getPartyColor,
} from "../../../../../shared/partyRules";
import {
  getPositionRank,
  shortName,
  shortPosition,
} from "../../../../../shared/positions";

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

type ChartView = "bars" | "compare" | "donut";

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

const CHART_VIEWS: {
  id: ChartView;
  label: string;
  icon: SidebarIconComponent;
}[] = [
  { id: "bars", label: "Race bars", icon: ChartBarHorizontal },
  { id: "compare", label: "Compare", icon: ChartBar },
  { id: "donut", label: "Donut", icon: ChartDonut },
];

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

function pickTopCampCandidate(
  peers: ResultCandidate[],
  party: string,
): ResultCandidate | null {
  return (
    [...peers]
      .filter((c) => (c.party || "").trim() === party)
      .sort((a, b) => b.votes - a.votes)[0] ?? null
  );
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function CandidateFace({
  name,
  photo,
  ringColor,
  size = 32,
}: {
  name: string;
  photo?: string | null;
  ringColor: string;
  size?: number;
}) {
  const initials = initialsFromName(name);
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo}
      alt=""
      className="shrink-0 rounded-full object-cover border-2 bg-white"
      style={{ width: size, height: size, borderColor: ringColor }}
      title={name}
    />
  ) : (
    <span
      className="grid shrink-0 place-content-center rounded-full border-2 border-white text-[10px] font-bold text-white"
      style={{
        width: size,
        height: size,
        backgroundColor: ringColor,
      }}
      title={name}
    >
      {initials}
    </span>
  );
}

/** In-slice % labels — white figures with a soft shadow, like the reference donut. */
function DonutSlicePercentLabel(props: PieLabelRenderProps) {
  const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
  if (
    cx == null ||
    cy == null ||
    midAngle == null ||
    innerRadius == null ||
    outerRadius == null ||
    percent == null ||
    percent < 0.06
  ) {
    return null;
  }
  const radius =
    Number(innerRadius) + (Number(outerRadius) - Number(innerRadius)) * 0.5;
  const rad = (-Number(midAngle) * Math.PI) / 180;
  const x = Number(cx) + radius * Math.cos(rad);
  const y = Number(cy) + radius * Math.sin(rad);
  return (
    <text
      x={x}
      y={y}
      fill="#ffffff"
      textAnchor="middle"
      dominantBaseline="central"
      style={{
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: 0.2,
        paintOrder: "stroke",
        stroke: "rgba(15, 23, 42, 0.35)",
        strokeWidth: 2.5,
      }}
    >
      {(percent * 100).toFixed(1)}%
    </text>
  );
}

type CompareBarShapeProps = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: Record<string, unknown>;
  dataKey?: string;
  /** Which camp this series represents — resolves photo fields on the row. */
  side: "left" | "right";
  ringColor: string;
};

/** Rounded column + candidate portrait centered on the bar crown. */
function CompareBarWithPhoto(props: CompareBarShapeProps) {
  const x = Number(props.x) || 0;
  const y = Number(props.y) || 0;
  const width = Math.max(0, Number(props.width) || 0);
  const height = Math.max(0, Number(props.height) || 0);
  const fill = props.fill || "#162B5A";
  const payload = props.payload || {};
  const photo =
    props.side === "left"
      ? (payload.leftPhoto as string | null | undefined)
      : (payload.rightPhoto as string | null | undefined);
  const initials =
    props.side === "left"
      ? String(payload.leftInitials || "?")
      : String(payload.rightInitials || "?");
  const name =
    props.side === "left"
      ? String(payload.leftName || "")
      : String(payload.rightName || "");

  const avatar = Math.min(30, Math.max(20, width + 6));
  const gap = 10; // clear air between bar crown and portrait
  const cx = x + width / 2;
  const cy = y - avatar / 2 - gap;
  const clipId = `bar-photo-${props.side}-${String(payload.fullPosition || payload.position || "x").replace(/\W+/g, "-")}-${Math.round(x)}`;
  const radius = Math.min(6, width / 2);

  return (
    <g>
      <path
        d={`
          M${x},${y + height}
          L${x},${y + radius}
          Q${x},${y} ${x + radius},${y}
          L${x + width - radius},${y}
          Q${x + width},${y} ${x + width},${y + radius}
          L${x + width},${y + height}
          Z
        `}
        fill={fill}
      />
      {height > 2 || (Number(payload[props.dataKey || ""]) || 0) > 0 ? (
        <g>
          <defs>
            <clipPath id={clipId}>
              <circle cx={cx} cy={cy} r={avatar / 2} />
            </clipPath>
          </defs>
          <circle
            cx={cx}
            cy={cy}
            r={avatar / 2 + 1.5}
            fill="#ffffff"
            stroke={props.ringColor}
            strokeWidth={2}
          />
          {photo ? (
            <image
              href={photo}
              x={cx - avatar / 2}
              y={cy - avatar / 2}
              width={avatar}
              height={avatar}
              clipPath={`url(#${clipId})`}
              preserveAspectRatio="xMidYMid slice"
            >
              <title>{name}</title>
            </image>
          ) : (
            <>
              <circle cx={cx} cy={cy} r={avatar / 2} fill={props.ringColor} />
              <text
                x={cx}
                y={cy + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#ffffff"
                fontSize={avatar > 24 ? 10 : 8}
                fontWeight={700}
                fontFamily="Manrope, system-ui, sans-serif"
              >
                {initials}
              </text>
            </>
          )}
        </g>
      ) : null}
    </g>
  );
}

function ChartTooltipBox({
  active,
  payload,
  label,
  leftParty,
  rightParty,
}: {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    color?: string;
    dataKey?: string;
    payload?: Record<string, unknown>;
  }>;
  label?: string;
  leftParty?: string;
  rightParty?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-soft">
      {label ? (
        <p className="mb-1 text-xs font-bold text-muted-foreground">{label}</p>
      ) : null}
      <div className="space-y-1.5">
        {payload.map((item, i) => {
          const row = item.payload || {};
          const key = String(item.dataKey ?? item.name ?? "");
          const seriesIsLeft = key === leftParty;
          const seriesIsRight = key === rightParty;
          const who = seriesIsLeft
            ? String(row.leftName || item.name)
            : seriesIsRight
              ? String(row.rightName || item.name)
              : item.name;
          const photo = seriesIsLeft
            ? (row.leftPhoto as string | null)
            : seriesIsRight
              ? (row.rightPhoto as string | null)
              : null;
          const initials = seriesIsLeft
            ? String(row.leftInitials || "?")
            : seriesIsRight
              ? String(row.rightInitials || "?")
              : "?";

          return (
            <div key={`${item.name}-${i}`} className="flex items-center gap-2">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photo}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover ring-1 ring-border"
                />
              ) : (
                <span
                  className="grid h-6 w-6 place-content-center rounded-full text-[9px] font-bold text-white"
                  style={{ backgroundColor: item.color || "#162B5A" }}
                >
                  {initials}
                </span>
              )}
              <p
                className="text-sm font-semibold tabular-nums"
                style={{ color: item.color || "#162B5A" }}
              >
                {who}: {(item.value ?? 0).toLocaleString()}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AdminResultsPageInner() {
  const searchParams = useSearchParams();
  const electionIdFromUrl = searchParams.get("electionId");

  const cachedElections =
    readAdminViewCache<ElectionOption[]>("elections-options") ?? [];
  const preferredElectionId =
    electionIdFromUrl &&
    cachedElections.some((el) => el.id === electionIdFromUrl)
      ? electionIdFromUrl
      : cachedElections[0]?.id || "";
  const [elections, setElections] = useState<ElectionOption[]>(cachedElections);
  const [electionId, setElectionId] = useState(preferredElectionId);
  const [data, setData] = useState<LiveResponse | null>(() =>
    preferredElectionId
      ? readAdminViewCache<LiveResponse>(
          `results:${preferredElectionId}:all`,
        )
      : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [selectedPosition, setSelectedPosition] = useState("all");
  const [selectedStation, setSelectedStation] = useState("all");
  const [chartView, setChartView] = useState<ChartView>("bars");
  const [barsReady, setBarsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ elections: ElectionOption[] }>("/api/admin/elections")
      .then((res) => {
        if (cancelled) return;
        const list = res.elections;
        writeAdminViewCache("elections-options", list);
        setElections(list);
        const preferred =
          electionIdFromUrl && list.some((el) => el.id === electionIdFromUrl)
            ? electionIdFromUrl
            : list[0]?.id || "";
        setElectionId(preferred);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [electionIdFromUrl]);

  useEffect(() => {
    setSelectedStation("all");
    setSelectedPosition("all");
  }, [electionId]);

  useEffect(() => {
    if (!electionId) return;
    let cancelled = false;
    const requestElectionId = electionId;
    const requestStation = selectedStation;
    const cacheKey = `results:${requestElectionId}:${requestStation}`;
    const cached = readAdminViewCache<LiveResponse>(cacheKey);
    setError(null);
    if (cached && cached.election.id === requestElectionId) {
      setData(cached);
    } else {
      setData((current) =>
        current?.election.id === requestElectionId ? current : null,
      );
    }
    const params = new URLSearchParams({ electionId: requestElectionId });
    if (requestStation !== "all") {
      params.set("stationId", requestStation);
    }
    api<LiveResponse>(`/api/admin/results/live?${params.toString()}`)
      .then((res) => {
        if (cancelled) return;
        if (res.election.id !== requestElectionId) return;
        writeAdminViewCache(cacheKey, res);
        setData(res);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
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

  /** Top two camps for compare charts (UTGSU / ITCA / association slates). */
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
      ["Team Competences", "Team Salvation"],
      ["Team Red", "Team Blue"],
      ["Alliance", "Coalition"],
    ] as const;
    for (const [a, b] of preferred) {
      if (counts.has(a) && counts.has(b)) {
        return {
          left: a,
          right: b,
          leftColor: getPartyColor(a) || TEAM_RED,
          rightColor: getPartyColor(b) || TEAM_BLUE,
        };
      }
    }
    const left = ranked[0]?.[0] || "Team Dynamic";
    const right = ranked[1]?.[0] || "Innovation and Excellence";
    return {
      left,
      right,
      leftColor: getPartyColor(left) || TEAM_RED,
      rightColor: getPartyColor(right) || TEAM_BLUE,
    };
  }, [data?.live.candidates]);

  const compareData = useMemo(() => {
    return orderedPositions
      .filter((p) => selectedPosition === "all" || p === selectedPosition)
      .map((position) => {
        const peers = (data?.live.candidates ?? []).filter(
          (c) => c.position === position,
        );
        const leftCand = pickTopCampCandidate(peers, campPair.left);
        const rightCand = pickTopCampCandidate(peers, campPair.right);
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
          leftPhoto: leftCand?.photo || null,
          rightPhoto: rightCand?.photo || null,
          leftName: leftCand?.name || campPair.left,
          rightName: rightCand?.name || campPair.right,
          leftInitials: initialsFromName(leftCand?.name || campPair.left),
          rightInitials: initialsFromName(rightCand?.name || campPair.right),
        };
      });
  }, [
    campPair.left,
    campPair.right,
    data?.live.candidates,
    orderedPositions,
    selectedPosition,
  ]);

  const donutSections = useMemo(() => {
    const positions =
      selectedPosition === "all"
        ? orderedPositions
        : orderedPositions.filter((p) => p === selectedPosition);
    const all = data?.live.candidates ?? [];
    return positions
      .map((position) => {
        const peers = all
          .filter((c) => c.position === position)
          .sort((a, b) => b.votes - a.votes);
        return {
          position,
          title:
            selectedPosition === "all"
              ? `${position} race share`
              : `${position} share`,
          data: peers.map((c) => ({
            id: c.id,
            name: shortName(c.name),
            fullName: c.name,
            votes: c.votes,
            fill: getCandidateColor(c, peers),
            party: c.party || "Independent",
            photo: c.photo || null,
          })),
        };
      })
      .filter((section) => section.data.length > 0);
  }, [
    data?.live.candidates,
    orderedPositions,
    selectedPosition,
  ]);

  /** Face of each camp for compare legends (prefer President). */
  const campFaces = useMemo(() => {
    const all = data?.live.candidates ?? [];
    const presidents = all.filter((c) => c.position === "President");
    const pool = presidents.length ? presidents : all;
    return {
      left: pickTopCampCandidate(pool, campPair.left),
      right: pickTopCampCandidate(pool, campPair.right),
    };
  }, [campPair.left, campPair.right, data?.live.candidates]);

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
                    <Icon size={18} weight={SIDEBAR_ICON_WEIGHT} />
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
                  <span className="inline-flex items-center gap-2">
                    <CandidateFace
                      name={campFaces.left?.name || campPair.left}
                      photo={campFaces.left?.photo}
                      ringColor={campPair.leftColor}
                      size={28}
                    />
                    {campPair.left}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <CandidateFace
                      name={campFaces.right?.name || campPair.right}
                      photo={campFaces.right?.photo}
                      ringColor={campPair.rightColor}
                      size={28}
                    />
                    {campPair.right}
                  </span>
                </div>
              </div>
              <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    key={animationKey}
                    data={compareData}
                    margin={{ top: 44, right: 8, left: 0, bottom: 48 }}
                    barCategoryGap="18%"
                    barGap={6}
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
                    <Tooltip
                      content={
                        <ChartTooltipBox
                          leftParty={campPair.left}
                          rightParty={campPair.right}
                        />
                      }
                      cursor={{ fill: "rgba(22,43,90,0.04)" }}
                    />
                    <Bar
                      dataKey={campPair.left}
                      fill="url(#campLeftGrad)"
                      isAnimationActive
                      animationBegin={80}
                      animationDuration={1100}
                      animationEasing="ease-out"
                      shape={(barProps) => (
                        <CompareBarWithPhoto
                          {...barProps}
                          side="left"
                          ringColor={campPair.leftColor}
                        />
                      )}
                    />
                    <Bar
                      dataKey={campPair.right}
                      fill="url(#campRightGrad)"
                      isAnimationActive
                      animationBegin={220}
                      animationDuration={1100}
                      animationEasing="ease-out"
                      shape={(barProps) => (
                        <CompareBarWithPhoto
                          {...barProps}
                          side="right"
                          ringColor={campPair.rightColor}
                        />
                      )}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          ) : null}

          {chartView === "donut" ? (
            donutSections.length === 0 ? (
              <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                No candidates for this filter yet.
              </p>
            ) : (
              <div className="space-y-4">
                {donutSections.map((section) => {
                  const sectionTotal = section.data.reduce(
                    (s, d) => s + d.votes,
                    0,
                  );
                  return (
                    <section
                      key={section.position}
                      className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5"
                    >
                      <div className="mb-3">
                        <h2 className="text-lg font-bold text-election-navy">
                          {section.title}
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Hover a slice to see exact vote counts
                        </p>
                      </div>
                      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                        <div className="relative h-[340px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart
                              key={`${animationKey}-${section.position}`}
                            >
                              <Pie
                                data={section.data}
                                dataKey="votes"
                                nameKey="name"
                                cx="50%"
                                cy="50%"
                                innerRadius={78}
                                outerRadius={124}
                                paddingAngle={2}
                                isAnimationActive
                                animationBegin={60}
                                animationDuration={1200}
                                animationEasing="ease-out"
                                label={DonutSlicePercentLabel}
                                labelLine={false}
                              >
                                {section.data.map((entry) => (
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
                                    photo?: string | null;
                                    fill?: string;
                                  };
                                  return (
                                    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 shadow-soft">
                                      <CandidateFace
                                        name={row.fullName || "?"}
                                        photo={row.photo}
                                        ringColor={row.fill || "#162B5A"}
                                        size={36}
                                      />
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold">
                                          {row.fullName}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                          {row.party}
                                        </p>
                                        <p className="mt-0.5 text-sm font-extrabold tabular-nums text-election-navy">
                                          {(row.votes ?? 0).toLocaleString()}{" "}
                                          votes
                                        </p>
                                      </div>
                                    </div>
                                  );
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                            <p className="text-[13px] font-medium tracking-wide text-muted-foreground">
                              Total votes
                            </p>
                            <p className="mt-0.5 text-3xl font-bold tabular-nums tracking-tight text-slate-500">
                              {sectionTotal.toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col justify-center gap-2.5">
                          {section.data.map((entry, i) => {
                            const pct = sectionTotal
                              ? Math.round(
                                  (entry.votes / sectionTotal) * 1000,
                                ) / 10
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
                                  <CandidateFace
                                    name={entry.fullName}
                                    photo={entry.photo}
                                    ringColor={entry.fill}
                                    size={32}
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
                  );
                })}
              </div>
            )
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

                            const ring =
                              getCandidateColor(candidate, positionCandidates);
                            const initials = initialsFromName(candidate.name);

                            return (
                              <div key={candidate.id} className="space-y-1.5">
                                <div className="flex items-baseline justify-between gap-3 pl-11">
                                  <p className="truncate text-sm font-bold text-foreground">
                                    {candidate.name}
                                  </p>
                                  <p className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                                    {candidate.votes.toLocaleString()} votes
                                  </p>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  {candidate.photo ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={candidate.photo}
                                      alt=""
                                      className="h-8 w-8 shrink-0 rounded-full object-cover border-2 bg-white"
                                      style={{ borderColor: ring }}
                                      title={candidate.name}
                                    />
                                  ) : (
                                    <span
                                      className="grid h-8 w-8 shrink-0 place-content-center rounded-full border-2 border-white text-[10px] font-bold text-white"
                                      style={{ backgroundColor: ring }}
                                      title={candidate.name}
                                    >
                                      {initials}
                                    </span>
                                  )}
                                  {/* Clear gap between portrait and bar fill */}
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

export default function AdminResultsPage() {
  return (
    <Suspense fallback={<AdminPageLoading label="Loading results…" />}>
      <AdminResultsPageInner />
    </Suspense>
  );
}
