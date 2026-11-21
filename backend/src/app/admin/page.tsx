"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { SemiCircleGauge } from "@/components/SemiCircleGauge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { api } from "@/lib/adminClient";

type Dashboard = {
  election: {
    id: string;
    title: string;
    year: string;
    status: string;
    resultsPublishedAt: string | null;
    resultsSnapshotHash: string | null;
    closesAt: string | null;
  };
  metrics: {
    recordedTotalVotes: number;
    publishedVotes: number;
    recordedInvalidVotes: number;
    registeredVoters: number;
    pendingAnnouncements: number;
    stationCount: number;
    candidateCount: number;
  };
  topCandidates: {
    id: string;
    name: string;
    position: string;
    party?: string;
    photo?: string;
    votes: number;
    share: number;
  }[];
  recentAudit: {
    id: string;
    summary: string;
    createdAt: string;
    actorUsername: string | null;
  }[];
};

function Donut({
  published,
  unpublished,
  registered,
}: {
  published: number;
  unpublished: number;
  registered: number;
}) {
  const cast = published + unpublished;
  const remaining = Math.max(0, registered - cast);
  const total = Math.max(registered, cast, 1);
  const r = 54;
  const c = 2 * Math.PI * r;
  const pubLen = (published / total) * c;
  const heldLen = (unpublished / total) * c;
  const remLen = (remaining / total) * c;

  // Draw segments clockwise from 12 o'clock: published → held → remaining.
  const heldOffset = -pubLen;
  const remOffset = -(pubLen + heldLen);

  return (
    <svg viewBox="0 0 140 140" className="h-[132px] w-[132px] shrink-0">
      <circle
        cx="70"
        cy="70"
        r={r}
        fill="none"
        stroke="hsl(var(--muted))"
        strokeWidth="16"
      />
      {published > 0 ? (
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="hsl(var(--election-success))"
          strokeWidth="16"
          strokeDasharray={`${pubLen} ${c - pubLen}`}
          strokeDashoffset={0}
          strokeLinecap="butt"
          transform="rotate(-90 70 70)"
        />
      ) : null}
      {unpublished > 0 ? (
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="hsl(var(--election-coral))"
          strokeWidth="16"
          strokeDasharray={`${heldLen} ${c - heldLen}`}
          strokeDashoffset={heldOffset}
          strokeLinecap="butt"
          transform="rotate(-90 70 70)"
        />
      ) : null}
      {remaining > 0 ? (
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="16"
          strokeDasharray={`${remLen} ${c - remLen}`}
          strokeDashoffset={remOffset}
          strokeLinecap="butt"
          transform="rotate(-90 70 70)"
        />
      ) : null}
      <text
        x="70"
        y="66"
        textAnchor="middle"
        className="fill-foreground text-[22px] font-extrabold"
      >
        {cast.toLocaleString()}
      </text>
      <text
        x="70"
        y="86"
        textAnchor="middle"
        className="fill-muted-foreground text-[11px] font-semibold uppercase tracking-wide"
      >
        cast
      </text>
    </svg>
  );
}

function Avatar({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  if (photo && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        onError={() => setFailed(true)}
        className="h-10 w-10 rounded-full object-cover ring-2 ring-white"
      />
    );
  }
  return (
    <div className="grid h-10 w-10 place-content-center rounded-full bg-primary/15 text-[11px] font-bold text-primary ring-2 ring-white">
      {initials}
    </div>
  );
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function getCountdown(
  closesAt: string | null,
  now: Date,
  status?: string | null,
) {
  if (status === "closed" || status === "draft") {
    return { hours: "00", minutes: "00", seconds: "00", closed: true };
  }
  if (!closesAt) {
    return { hours: "00", minutes: "00", seconds: "00", closed: true };
  }
  const end = new Date(closesAt);
  if (Number.isNaN(end.getTime())) {
    return { hours: "00", minutes: "00", seconds: "00", closed: true };
  }
  const diff = end.getTime() - now.getTime();
  if (diff <= 0) {
    return { hours: "00", minutes: "00", seconds: "00", closed: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  return {
    hours: pad(Math.floor(totalSeconds / 3600)),
    minutes: pad(Math.floor((totalSeconds % 3600) / 60)),
    seconds: pad(totalSeconds % 60),
    closed: false,
  };
}

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState("All");
  const [positionFilter, setPositionFilter] = useState("All");
  const [now, setNow] = useState(() => new Date());
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [closesLocal, setClosesLocal] = useState("");
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [adjustMsg, setAdjustMsg] = useState<string | null>(null);

  function toLocalInputValue(iso: string | null) {
    const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000);
    if (Number.isNaN(d.getTime())) {
      return toLocalInputValue(null);
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  async function reloadDashboard() {
    const d = await api<Dashboard>("/api/admin/dashboard");
    setData(d);
    return d;
  }

  async function saveClosesAt(nextIso: string) {
    if (!data?.election.id) return;
    setAdjustBusy(true);
    setAdjustMsg(null);
    setError(null);
    try {
      await api(`/api/admin/elections/${data.election.id}`, {
        method: "PATCH",
        json: { closesAt: nextIso },
      });
      const d = await reloadDashboard();
      setClosesLocal(toLocalInputValue(d.election.closesAt));
      setAdjustMsg("Voting end time updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update end time");
    } finally {
      setAdjustBusy(false);
    }
  }

  async function extendVoting(ms: number) {
    const baseMs = data?.election.closesAt
      ? Math.max(Date.now(), new Date(data.election.closesAt).getTime())
      : Date.now();
    await saveClosesAt(new Date(baseMs + ms).toISOString());
  }

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const load = () => {
      if (inFlight) return;
      inFlight = true;
      api<Dashboard>("/api/admin/dashboard")
        .then((d) => {
          if (!cancelled) setData(d);
        })
        .catch((e) => {
          if (!cancelled) setError(e.message);
        })
        .finally(() => {
          inFlight = false;
        });
    };
    load();
    const id = window.setInterval(load, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (data?.election.status === "closed" || data?.election.status === "draft") {
      return;
    }
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [data?.election.status]);

  const turnout = useMemo(() => {
    if (!data?.metrics.registeredVoters) return 0;
    return Math.round(
      (data.metrics.recordedTotalVotes / data.metrics.registeredVoters) * 1000,
    ) / 10;
  }, [data]);

  const unpublished = useMemo(() => {
    if (!data) return 0;
    return Math.max(
      0,
      data.metrics.recordedTotalVotes - data.metrics.publishedVotes,
    );
  }, [data]);

  const countdown = useMemo(
    () =>
      getCountdown(
        data?.election.closesAt ?? null,
        now,
        data?.election.status,
      ),
    [data?.election.closesAt, data?.election.status, now],
  );

  const positionOptions = useMemo(() => {
    const positions = [
      ...new Set(
        (data?.topCandidates ?? []).map((c) => c.position).filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));
    return ["All", ...positions];
  }, [data?.topCandidates]);

  const filteredCandidates = useMemo(() => {
    const candidates = data?.topCandidates ?? [];
    const list =
      positionFilter === "All"
        ? candidates
        : candidates.filter((c) => c.position === positionFilter);
    const totalVotes = list.reduce((sum, c) => sum + c.votes, 0);
    return list.map((c) => ({
      ...c,
      share:
        totalVotes > 0
          ? Math.round((c.votes / totalVotes) * 1000) / 10
          : 0,
    }));
  }, [data?.topCandidates, positionFilter]);

  if (error) {
    const noElection = /no election/i.test(error);
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-card">
        <p className="text-sm font-semibold text-foreground">
          {noElection
            ? "No election yet for this organization."
            : error}
        </p>
        {noElection ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Create an election, then add candidates before opening voting or
            publishing results.
          </p>
        ) : null}
        {noElection ? (
          <Link
            href="/admin/elections"
            className="mt-4 inline-flex rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-white"
          >
            Create election
          </Link>
        ) : null}
      </div>
    );
  }
  if (!data) {
    return (
      <p className="p-2 text-sm text-muted-foreground">Loading dashboard…</p>
    );
  }

  const leadingCandidates = data.topCandidates.slice(0, 3);

  // Party totals from the President race only — summing every post
  // multiplies ballots (one ballot casts one vote per position).
  const presidentRace = data.topCandidates.filter(
    (c) => c.position === "President",
  );
  const partyVoteSource =
    presidentRace.length > 0 ? presidentRace : data.topCandidates;
  const resolvePartyColor = (name: string) => {
    const key = name.trim();
    const known: Record<string, string> = {
      Alliance: "#d50000",
      Coalition: "#1565c0",
      "Team Red": "#d50000",
      "Team Blue": "#1565c0",
      "Team Dynamic": "#d50000",
      "Team Alliance": "#d50000",
      "Innovation and Excellence": "#1565c0",
      "Innovation and Excellence Team": "#1565c0",
    };
    if (known[key]) return known[key]!;
    const lower = key.toLowerCase();
    if (/\bred\b/.test(lower) || lower.includes("team red")) return "#d50000";
    if (/\bblue\b/.test(lower) || lower.includes("team blue")) return "#1565c0";
    if (lower.includes("dynamic") || lower.includes("alliance")) return "#d50000";
    if (lower.includes("innovation") || lower.includes("excellence")) {
      return "#1565c0";
    }
    return "#162B5A";
  };

  const partyTotals = partyVoteSource.reduce(
    (acc, c) => {
      const party = (c.party || "").trim();
      if (!party || party === "Independent") return acc;
      acc[party] = (acc[party] || 0) + c.votes;
      return acc;
    },
    {} as Record<string, number>,
  );

  // How many positions each party currently leads.
  const seatsLeading = data.topCandidates.reduce(
    (acc, c) => {
      const peers = data.topCandidates.filter((p) => p.position === c.position);
      const leader = [...peers].sort((a, b) => b.votes - a.votes)[0];
      if (!leader || leader.id !== c.id) return acc;
      const party = (c.party || "").trim();
      if (!party || party === "Independent") return acc;
      acc[party] = (acc[party] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const partyRows = Object.keys({ ...partyTotals, ...seatsLeading })
    .map((name) => ({
      name,
      votes: partyTotals[name] || 0,
      seats: seatsLeading[name] || 0,
      color: resolvePartyColor(name),
    }))
    .sort((a, b) => b.votes - a.votes || b.seats - a.seats);

  return (
    <div className="space-y-4 md:space-y-5">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]">
        <section className="relative overflow-hidden rounded-3xl bg-election-navy shadow-soft">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/utg-faraba2.jpeg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-election-navy/95 via-election-navy/80 to-election-navy/35" />
          {data.election.status === "open" ? (
            <span
              className="absolute right-4 top-4 z-10 flex h-3 w-3"
              aria-label="Live open election"
              title="Live"
            >
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-70" />
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/50 [animation-delay:0.35s]" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.85)]" />
            </span>
          ) : null}
          <div className="relative flex min-h-0 flex-col justify-between gap-3 p-3.5 md:p-4">
            <div className="flex flex-col items-start gap-2.5">
              <div>
                <h1 className="max-w-lg text-lg font-extrabold tracking-tight text-white md:text-xl">
                  {data.election.title} Elections {data.election.year}.
                </h1>
              </div>
              <div className="px-0 py-1">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-white/65">
                  {countdown.closed
                    ? "Ended"
                    : data.election.closesAt
                      ? "Ends in"
                      : "No end time set"}
                </p>
                <div className="flex gap-4">
                  {[
                    { label: "Hours", value: countdown.hours },
                    { label: "Minutes", value: countdown.minutes },
                    { label: "Seconds", value: countdown.seconds },
                  ].map((cell) => (
                    <div
                      key={cell.label}
                      className="min-w-[64px] text-center"
                    >
                      <p className="font-mono text-3xl font-extrabold tabular-nums leading-none text-white md:text-4xl">
                        {cell.value}
                      </p>
                      <p className="mt-1.5 text-[11px] font-bold uppercase tracking-wide text-white/65">
                        {cell.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {data.metrics.candidateCount > 0 ? (
                <Link
                  href="/admin/publish"
                  className="rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-white shadow-lg shadow-primary/30 transition hover:brightness-110"
                >
                  Publish results
                </Link>
              ) : (
                <Link
                  href="/admin/candidates"
                  className="rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-white shadow-lg shadow-primary/30 transition hover:brightness-110"
                >
                  Add candidates
                </Link>
              )}
              <Link
                href="/admin/elections"
                className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Manage election
              </Link>
              <button
                type="button"
                onClick={() => {
                  setAdjustOpen((v) => !v);
                  setAdjustMsg(null);
                  setClosesLocal(toLocalInputValue(data.election.closesAt));
                }}
                className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                {adjustOpen ? "Hide end time" : "Adjust end time"}
              </button>
            </div>
            {adjustOpen ? (
              <div className="mt-3 rounded-2xl border border-white/20 bg-black/25 p-3 backdrop-blur-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                  Extend voting
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    { label: "+15 min", ms: 15 * 60 * 1000 },
                    { label: "+1 hour", ms: 60 * 60 * 1000 },
                    { label: "+3 hours", ms: 3 * 60 * 60 * 1000 },
                    { label: "+1 day", ms: 24 * 60 * 60 * 1000 },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      disabled={adjustBusy}
                      onClick={() => void extendVoting(chip.ms)}
                      className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <label className="mt-3 block">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Or set exact end
                  </span>
                  <input
                    type="datetime-local"
                    value={closesLocal}
                    onChange={(e) => setClosesLocal(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white outline-none ring-0 placeholder:text-white/40"
                  />
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={adjustBusy || !closesLocal}
                    onClick={() => {
                      const next = new Date(closesLocal);
                      if (Number.isNaN(next.getTime())) {
                        setError("Enter a valid end date and time");
                        return;
                      }
                      void saveClosesAt(next.toISOString());
                    }}
                    className="rounded-xl bg-primary px-3.5 py-2 text-sm font-bold text-white shadow-lg shadow-primary/30 transition hover:brightness-110 disabled:opacity-50"
                  >
                    {adjustBusy ? "Saving…" : "Save end time"}
                  </button>
                  {adjustMsg ? (
                    <p className="text-xs font-semibold text-emerald-300">
                      {adjustMsg}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-3.5 shadow-card md:p-4">
          <div>
            <h2 className="text-base font-extrabold">Ballot release</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Live vs published to the app
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between gap-6">
            <Donut
              published={data.metrics.publishedVotes}
              unpublished={unpublished}
              registered={data.metrics.registeredVoters}
            />
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-3.5 pl-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-election-success" />
                  <p className="text-xs text-muted-foreground">Published</p>
                </div>
                <p className="text-base font-extrabold tabular-nums">
                  {data.metrics.publishedVotes.toLocaleString()}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-election-coral" />
                  <p className="text-xs text-muted-foreground">Held back</p>
                </div>
                <p className="text-base font-extrabold tabular-nums">
                  {unpublished.toLocaleString()}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                  <p className="text-xs text-muted-foreground">Not cast yet</p>
                </div>
                <p className="text-base font-extrabold tabular-nums">
                  {Math.max(
                    0,
                    data.metrics.registeredVoters -
                      data.metrics.recordedTotalVotes,
                  ).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-4 shadow-card">
          <h3 className="text-lg font-extrabold text-election-navy">
            Votes Received
          </h3>
          <div className="mt-2">
            <SemiCircleGauge
              value={turnout}
              votes={data.metrics.recordedTotalVotes}
              registeredVoters={data.metrics.registeredVoters}
            />
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-card">
          <h3 className="text-lg font-extrabold text-election-navy">
            Top Party
          </h3>
          <p className="mt-0.5 text-[11px] font-semibold text-muted-foreground">
            President race votes
          </p>
          <div className="mt-3 space-y-3">
            {partyRows.map((party) => (
              <div
                key={party.name}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="grid h-10 w-10 place-content-center rounded-full"
                    style={{ backgroundColor: `${party.color}18` }}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-sm"
                      style={{ backgroundColor: party.color }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">
                      {party.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Leading {party.seats}{" "}
                      {party.seats === 1 ? "position" : "positions"}
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                  {party.votes.toLocaleString()} Votes
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-card">
          <h3 className="text-lg font-extrabold text-election-navy">
            Top Candidates
          </h3>
          {leadingCandidates.length > 0 ? (
            <div className="mt-4 space-y-3">
              {leadingCandidates.map((c, i) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-4 shrink-0 text-xs font-bold tabular-nums text-muted-foreground">
                      {i + 1}
                    </span>
                    <Avatar name={c.name} photo={c.photo} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold">{c.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {c.position}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                    {c.votes.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-sm text-muted-foreground">No votes yet</p>
          )}
        </section>
      </div>

      <section className="rounded-3xl border border-border bg-card p-4 shadow-card md:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">All candidates</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full min-w-[200px] sm:w-[260px]">
              <SearchableSelect
                label="Position"
                value={positionFilter}
                onChange={setPositionFilter}
                options={positionOptions.map((item) => ({
                  value: item,
                  label: item === "All" ? "All positions" : item,
                }))}
                searchable={positionOptions.length > 6}
              />
            </div>
            <div className="flex flex-wrap gap-1 rounded-2xl bg-muted p-1">
              {["All", "2h", "4h", "8h", "24h"].map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRange(item)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    range === item
                      ? "bg-primary text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                <th className="pb-3 pr-2">S/N</th>
                <th className="pb-3 pr-2">Name</th>
                <th className="pb-3 pr-2">Share</th>
                <th className="pb-3 pr-2">Party</th>
                <th className="pb-3 pr-2">Position</th>
                <th className="pb-3 text-right">Votes</th>
              </tr>
            </thead>
            <tbody>
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No candidates for this position.
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((c, i) => (
                  <tr
                    key={c.id}
                    className="border-b border-border/70 last:border-0"
                  >
                    <td className="py-3 pr-2 text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </td>
                    <td className="py-3 pr-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={c.name} photo={c.photo} />
                        <span className="font-semibold">{c.name}</span>
                      </div>
                    </td>
                    <td className="py-3 pr-2 font-bold tabular-nums text-primary">
                      {c.share}%
                    </td>
                    <td className="py-3 pr-2 text-muted-foreground">
                      {c.party || "Independent"}
                    </td>
                    <td className="py-3 pr-2">{c.position}</td>
                    <td className="py-3 text-right font-extrabold tabular-nums">
                      {c.votes.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
