"use client";

import { useEffect, useMemo, useState } from "react";

import { api } from "@/lib/adminClient";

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

export default function PublishResultsPage() {
  const [data, setData] = useState<LiveResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await api<LiveResponse>("/api/admin/results/live");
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

  const publishedStationCount = useMemo(
    () => data?.live.byStation.filter((s) => s.isPublished).length ?? 0,
    [data],
  );

  async function publishStation(stationId: string) {
    if (!data) return;
    setBusyId(stationId);
    setError(null);
    setMessage(null);
    try {
      const res = await api<{ ballotCount: number }>(
        "/api/admin/results/publish",
        {
          method: "POST",
          json: {
            electionId: data.election.id,
            stationId,
          },
        },
      );
      const station = data.live.byStation.find((s) => s.id === stationId);
      setMessage(
        `Published ${station?.name ?? "station"} — public total now ${res.ballotCount} ballot(s).`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setBusyId(null);
    }
  }

  async function publishAll() {
    if (!data) return;
    setBusyId("all");
    setError(null);
    setMessage(null);
    try {
      const res = await api<{ ballotCount: number }>(
        "/api/admin/results/publish",
        {
          method: "POST",
          json: {
            electionId: data.election.id,
            all: true,
          },
        },
      );
      setMessage(
        `Published all stations — ${res.ballotCount} ballot(s) are public.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setBusyId(null);
    }
  }

  if (!data) {
    return (
      <p className="text-sm text-muted-foreground">
        {error || "Loading live ballots…"}
      </p>
    );
  }

  const busy = busyId != null;
  const allPublished =
    data.live.byStation.length > 0 &&
    data.live.byStation.every((s) => s.isPublished);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-election-navy">
              Publish results
            </h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Release {data.election.title} {data.election.year} station by
              station. Once published, results stay public and cannot be
              unpublished.
            </p>
          </div>
          {!allPublished ? (
            <button
              type="button"
              disabled={busy || data.live.byStation.length === 0}
              onClick={() => void publishAll()}
              className="inline-flex h-10 items-center justify-center rounded-full bg-election-navy px-4 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-50"
            >
              {busyId === "all" ? "Publishing…" : "Publish all"}
            </button>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-background px-3 py-3">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">
              Live ballots
            </p>
            <p className="text-2xl font-black">{data.live.ballotCount}</p>
          </div>
          <div className="rounded-xl border border-border bg-background px-3 py-3">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">
              Public ballots
            </p>
            <p className="text-2xl font-black text-election-info">
              {data.published?.ballotCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background px-3 py-3">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">
              Stations published
            </p>
            <p className="text-2xl font-black">
              {publishedStationCount}
              <span className="text-base font-semibold text-muted-foreground">
                /{data.live.byStation.length}
              </span>
            </p>
          </div>
        </div>

        {error ? (
          <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>
        ) : null}
        {message ? (
          <p className="mt-3 text-sm font-semibold text-election-success">
            {message}
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h3 className="text-lg font-black text-election-navy">Stations</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Publish when a station is ready. Published stations stay public.
        </p>

        {data.live.byStation.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">
            No polling stations for this election yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="pb-3 pr-2">Station</th>
                  <th className="pb-3 pr-2">Live votes</th>
                  <th className="pb-3 pr-2">Public votes</th>
                  <th className="pb-3 pr-2">Status</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.live.byStation.map((s, index) => {
                  const isLast = index === data.live.byStation.length - 1;
                  const rowBusy = busyId === s.id;
                  return (
                    <tr
                      key={s.id}
                      className={
                        isLast ? undefined : "border-b border-border/70"
                      }
                    >
                      <td className="py-3 pr-2 font-semibold">{s.name}</td>
                      <td className="py-3 pr-2">{s.liveBallots}</td>
                      <td className="py-3 pr-2 text-election-info">
                        {s.isPublished ? s.publishedBallots : 0}
                      </td>
                      <td className="py-3 pr-2">
                        {s.isPublished ? (
                          <span className="inline-flex rounded-full bg-election-success/10 px-2.5 py-1 text-xs font-bold text-election-success">
                            Published
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">
                            Not published
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {s.isPublished ? (
                          <span className="text-xs font-semibold text-muted-foreground">
                            —
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void publishStation(s.id)}
                            className="rounded-full bg-election-navy px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-95 disabled:opacity-50"
                          >
                            {rowBusy ? "…" : "Publish"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
