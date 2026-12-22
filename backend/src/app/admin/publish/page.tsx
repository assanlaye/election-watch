"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle,
  CircleNotch,
  LockSimple,
  PaperPlaneTilt,
} from "@phosphor-icons/react";

import { SidebarIcon } from "@/components/icons/SidebarIcon";
import { api } from "@/lib/adminClient";
import {
  readAdminViewCache,
  writeAdminViewCache,
} from "@/lib/adminViewCache";
import { adminToast } from "@/lib/adminToast";
import { effectiveElectionStatus } from "@/lib/electionIntegrity";
import { cn } from "@/lib/utils";

type StationRow = {
  id: string;
  name: string;
  liveBallots: number;
  publishedBallots: number;
  isPublished: boolean;
};

type LiveResponse = {
  election: {
    id: string;
    title: string;
    year: string;
    status: string;
    closesAt: string | null;
    resultsPublishedAt: string | null;
    resultsSnapshotHash: string | null;
  };
  live: {
    ballotCount: number;
    byStation: StationRow[];
  };
  published: {
    releaseId: string;
    createdAt: string;
    ballotCount: number;
    stationIds: string[];
    snapshotHash: string | null;
  } | null;
};

function formatWhen(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function PublishResultsPage() {
  const [data, setData] = useState<LiveResponse | null>(() =>
    readAdminViewCache<LiveResponse>("publish-live"),
  );
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const votingDeadline = Date.parse(data?.election.closesAt ?? "");
  const storedStatus = data?.election.status;

  async function load() {
    const res = await api<LiveResponse>("/api/admin/results/live");
    writeAdminViewCache("publish-live", res);
    setData(res);
  }

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const tick = () => {
      if (inFlight) return;
      inFlight = true;
      load()
        .catch((e) => {
          if (!cancelled) setError(e.message);
        })
        .finally(() => {
          inFlight = false;
        });
    };
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (storedStatus !== "open" || !Number.isFinite(votingDeadline) || votingDeadline <= now) {
      return;
    }
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(0, votingDeadline - Date.now()), 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [now, storedStatus, votingDeadline]);

  const publishedStationCount = useMemo(
    () => data?.live.byStation.filter((s) => s.isPublished).length ?? 0,
    [data],
  );

  const pendingCount = useMemo(
    () => data?.live.byStation.filter((s) => !s.isPublished).length ?? 0,
    [data],
  );

  function confirmPublication(scope: string) {
    if (!data) return null;
    if (effectiveElectionStatus(data.election.status, data.election.closesAt) !== "closed") {
      setError("Results can be published after the scheduled voting deadline.");
      return null;
    }
    if (data.live.ballotCount < 1) {
      setError("Cannot publish an empty result. No ballots have been cast.");
      return null;
    }
    const label = `${data.election.title} ${data.election.year}`;
    const confirmation = window.prompt(
      `You are about to permanently publish ${scope}.\n\nType "${label}" to continue.`,
    );
    if (confirmation == null) return null;
    if (confirmation.trim() !== label) {
      setError("The confirmation text did not match. Nothing was published.");
      return null;
    }
    return confirmation;
  }

  async function publishStation(stationId: string) {
    if (!data) return;
    const station = data.live.byStation.find((s) => s.id === stationId);
    if (!station || station.liveBallots < 1) {
      setError("Cannot publish a station with no ballots.");
      return;
    }
    const confirmation = confirmPublication(
      `results for ${station.name}`,
    );
    if (!confirmation) return;
    setBusyId(stationId);
    setError(null);
    try {
      const res = await api<{ ballotCount: number }>(
        "/api/admin/results/publish",
        {
          method: "POST",
          json: {
            electionId: data.election.id,
            stationId,
            confirmation,
          },
        },
      );
      adminToast.success({
        title: "Station published",
        description: `${station?.name ?? "Station"} · public total ${res.ballotCount.toLocaleString()}`,
      });
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          live: {
            ...prev.live,
            ballotCount: res.ballotCount,
            byStation: prev.live.byStation.map((s) =>
              s.id === stationId ? { ...s, isPublished: true } : s,
            ),
          },
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Publish failed";
      setError(msg);
      adminToast.error({ title: "Publish failed", description: msg });
    } finally {
      setBusyId(null);
    }
  }

  async function publishAll() {
    if (!data) return;
    const confirmation = confirmPublication("results for all stations");
    if (!confirmation) return;
    setBusyId("all");
    setError(null);
    try {
      const res = await api<{ ballotCount: number }>(
        "/api/admin/results/publish",
        {
          method: "POST",
          json: {
            electionId: data.election.id,
            all: true,
            confirmation,
          },
        },
      );
      adminToast.success({
        title: "All stations published",
        description: `${res.ballotCount.toLocaleString()} ballots are now public`,
      });
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          live: {
            ...prev.live,
            ballotCount: res.ballotCount,
            byStation: prev.live.byStation.map((s) => ({
              ...s,
              isPublished: true,
            })),
          },
        };
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Publish failed";
      setError(msg);
      adminToast.error({ title: "Publish failed", description: msg });
    } finally {
      setBusyId(null);
    }
  }

  if (!data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-sm text-muted-foreground">
          {error || "Loading…"}
        </p>
      </div>
    );
  }

  const busy = busyId != null;
  const stationTotal = data.live.byStation.length;
  const allPublished =
    stationTotal > 0 && data.live.byStation.every((s) => s.isPublished);
  const publicBallots = data.published?.ballotCount ?? 0;
  const liveBallots = data.live.ballotCount;
  const releasePct =
    liveBallots > 0
      ? Math.min(100, Math.round((publicBallots / liveBallots) * 1000) / 10)
      : allPublished
        ? 100
        : 0;
  const lastPublished = formatWhen(data.published?.createdAt);
  const electionStatus = effectiveElectionStatus(
    data.election.status,
    data.election.closesAt,
    now,
  );

  return (
    <div className="space-y-6">
      {/* Quiet page header + primary action */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">Publish results</p>
          <h1 className="text-2xl font-medium tracking-tight text-foreground md:text-[28px]">
            {data.election.title} {data.election.year}
          </h1>
          <p className="text-sm text-muted-foreground">
            {electionStatus === "open"
              ? `Voting ends ${formatWhen(data.election.closesAt) ?? "at the scheduled time"}`
              : electionStatus === "closed"
                ? "Voting closed"
                : "Draft"}
            {allPublished
              ? " · All stations public"
              : pendingCount > 0
                ? ` · ${pendingCount} station${pendingCount === 1 ? "" : "s"} held`
                : ""}
            {lastPublished ? ` · Last release ${lastPublished}` : ""}
          </p>
        </div>

        {!allPublished ? (
          <button
            type="button"
            disabled={
              busy ||
              stationTotal === 0 ||
              liveBallots === 0 ||
              electionStatus !== "closed"
            }
            onClick={() => void publishAll()}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-election-navy px-4 text-sm font-medium text-white transition-colors hover:bg-election-navy/90 disabled:opacity-50"
          >
            {busyId === "all" ? (
              <>
                <SidebarIcon
                  icon={CircleNotch}
                  size={16}
                  color="currentColor"
                  className="animate-spin"
                />
                Publishing
              </>
            ) : (
              <>
                <SidebarIcon
                  icon={PaperPlaneTilt}
                  size={16}
                  color="currentColor"
                />
                Publish all
              </>
            )}
          </button>
        ) : null}
      </header>

      {/* Moment: release progress */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-base font-medium text-foreground">
              Public share of live count
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Students only see what you have released
            </p>
          </div>
          <p className="font-mono text-4xl font-medium tabular-nums tracking-tight text-election-navy">
            {releasePct}
            <span className="text-lg text-muted-foreground">%</span>
          </p>
        </div>

        <div className="mt-6 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-election-navy transition-[width] duration-500 ease-out"
            style={{ width: `${releasePct}%` }}
          />
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-border pt-5">
          <div>
            <dt className="text-sm text-muted-foreground">Live</dt>
            <dd className="mt-1 font-mono text-xl font-medium tabular-nums text-foreground">
              {liveBallots.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Public</dt>
            <dd className="mt-1 font-mono text-xl font-medium tabular-nums text-election-navy">
              {publicBallots.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Stations</dt>
            <dd className="mt-1 font-mono text-xl font-medium tabular-nums text-foreground">
              {publishedStationCount}
              <span className="text-sm font-normal text-muted-foreground">
                /{stationTotal}
              </span>
            </dd>
          </div>
        </dl>

        {error ? (
          <p className="mt-5 text-sm text-destructive">{error}</p>
        ) : null}
      </section>

      {/* Quiet station list */}
      <section className="rounded-2xl border border-border bg-card shadow-card">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-base font-medium text-foreground">
            Polling stations
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Release one campus at a time, or use Publish all above
          </p>
        </div>

        {stationTotal === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            No polling stations for this election yet
          </p>
        ) : (
          <ul>
            {data.live.byStation.map((s, index) => {
              const rowBusy = busyId === s.id;
              const publicCount = s.isPublished ? s.publishedBallots : 0;
              const isLast = index === data.live.byStation.length - 1;
              return (
                <li
                  key={s.id}
                  className={cn(
                    "flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between",
                    !isLast && "border-b border-border",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-foreground">
                        {s.name}
                      </p>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-xs",
                          s.isPublished
                            ? "text-election-success"
                            : "text-muted-foreground",
                        )}
                      >
                        <SidebarIcon
                          icon={s.isPublished ? CheckCircle : LockSimple}
                          size={14}
                          color="currentColor"
                        />
                        {s.isPublished ? "Published" : "Held"}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                      Live {s.liveBallots.toLocaleString()}
                      <span className="mx-2 text-border">·</span>
                      Public {publicCount.toLocaleString()}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {s.isPublished ? (
                      <span className="inline-flex h-9 items-center text-xs text-muted-foreground">
                        Visible to students
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          busy ||
                          s.liveBallots === 0 ||
                          electionStatus !== "closed"
                        }
                        onClick={() => void publishStation(s.id)}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-election-navy px-3 text-xs font-medium text-white transition-colors hover:bg-election-navy/90 disabled:opacity-50"
                      >
                        {rowBusy ? (
                          <>
                            <SidebarIcon
                              icon={CircleNotch}
                              size={14}
                              color="currentColor"
                              className="animate-spin"
                            />
                            Publishing
                          </>
                        ) : (
                          <>
                            <SidebarIcon
                              icon={PaperPlaneTilt}
                              size={14}
                              color="currentColor"
                            />
                            Publish
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
