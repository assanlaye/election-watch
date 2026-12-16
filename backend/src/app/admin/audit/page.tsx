"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";

import { FloatingField } from "@/components/ui/floating-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { api, getToken } from "@/lib/adminClient";

type AuditLog = {
  id: string;
  createdAt: string;
  actorUsername: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  ip: string | null;
};

function actionTone(action: string) {
  if (/publish|approve|open/i.test(action)) {
    return "bg-election-success/15 text-[#2F7A5B]";
  }
  if (/reject|delete|unpublish|close/i.test(action)) {
    return "bg-election-coral/15 text-[#C44B3A]";
  }
  if (/login|auth/i.test(action)) {
    return "bg-primary/15 text-primary";
  }
  return "bg-muted text-muted-foreground";
}

function formatAction(action: string) {
  return action.replace(/\./g, " · ");
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function relativeWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return "";
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [actorFilter, setActorFilter] = useState("all");
  const [exporting, setExporting] = useState(false);

  async function load(opts?: { soft?: boolean }) {
    const soft = Boolean(opts?.soft);
    if (soft) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await api<{ logs: AuditLog[] }>(
        "/api/admin/audit-logs?limit=300",
      );
      setLogs(res.logs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load audit logs");
    } finally {
      if (soft) setRefreshing(false);
      else setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actionOptions = useMemo(() => {
    const unique = [...new Set(logs.map((l) => l.action))].sort();
    return [
      { value: "all", label: "All actions" },
      ...unique.map((a) => ({ value: a, label: formatAction(a) })),
    ];
  }, [logs]);

  const actorOptions = useMemo(() => {
    const unique = [
      ...new Set(
        logs.map((l) => l.actorUsername).filter((v): v is string => Boolean(v)),
      ),
    ].sort();
    return [
      { value: "all", label: "All actors" },
      ...unique.map((a) => ({ value: a, label: a })),
    ];
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== "all" && l.action !== actionFilter) return false;
      if (actorFilter !== "all" && l.actorUsername !== actorFilter) return false;
      if (!q) return true;
      return (
        l.summary.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        (l.actorUsername || "").toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q) ||
        (l.entityId || "").toLowerCase().includes(q) ||
        (l.ip || "").toLowerCase().includes(q)
      );
    });
  }, [logs, query, actionFilter, actorFilter]);

  const stats = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const actors = new Set(
      logs.map((l) => l.actorUsername).filter(Boolean),
    ).size;
    const today = logs.filter(
      (l) => new Date(l.createdAt).getTime() >= todayStart.getTime(),
    ).length;
    return { total: logs.length, actors, today };
  }, [logs]);

  async function downloadCsv() {
    setExporting(true);
    try {
      const token = getToken();
      const res = await fetch("/api/admin/audit-logs?format=csv&limit=2000", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "audit-logs.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-election-navy">
              Audit log
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void load({ soft: true })}
              disabled={loading || refreshing}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-election-navy transition hover:bg-muted disabled:opacity-60"
            >
              <RefreshCw
                size={15}
                className={
                  loading || refreshing ? "animate-spin" : undefined
                }
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void downloadCsv()}
              disabled={exporting}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-election-navy px-3.5 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              <Download size={15} />
              {exporting ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/60 px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Loaded
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="rounded-xl bg-muted/60 px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Today
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums">
              {stats.today}
            </p>
          </div>
          <div className="rounded-xl bg-muted/60 px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Actors
            </p>
            <p className="mt-1 text-lg font-extrabold tabular-nums">
              {stats.actors}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <FloatingField
              label="Search logs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              showCheck={false}
            />
          </div>
          <div className="w-full lg:w-[220px]">
            <SearchableSelect
              label="Action"
              value={actionFilter}
              onChange={setActionFilter}
              options={actionOptions}
            />
          </div>
          <div className="w-full lg:w-[200px]">
            <SearchableSelect
              label="Actor"
              value={actorFilter}
              onChange={setActorFilter}
              options={actorOptions}
            />
          </div>
        </div>
      </section>

      {error ? (
        <p className="rounded-2xl border border-destructive/20 bg-card p-4 text-sm font-semibold text-destructive shadow-card">
          {error}
        </p>
      ) : null}

      <section className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-3 md:px-6">
          <p className="text-sm font-semibold text-muted-foreground">
            Showing{" "}
            <span className="font-extrabold text-foreground">
              {filtered.length}
            </span>{" "}
            of {logs.length} events
          </p>
        </div>

        {loading && logs.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground md:px-6">
            Loading audit logs…
          </p>
        ) : filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground md:px-6">
            No matching audit events.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3 md:px-6">When</th>
                  <th className="px-3 py-3">Actor</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Summary</th>
                  <th className="px-5 py-3 md:px-6">IP</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => {
                  const rel = relativeWhen(l.createdAt);
                  return (
                    <tr
                      key={l.id}
                      className="border-b border-border last:border-b-0"
                    >
                      <td className="px-5 py-3.5 align-top md:px-6">
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatWhen(l.createdAt)}
                        </p>
                        {rel ? (
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {rel}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <span className="font-semibold">
                          {l.actorUsername || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${actionTone(l.action)}`}
                        >
                          {formatAction(l.action)}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        <p className="font-medium text-foreground">
                          {l.summary}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {l.entityType}
                          {l.entityId
                            ? ` · ${
                                l.entityId.length > 14
                                  ? `${l.entityId.slice(0, 10)}…`
                                  : l.entityId
                              }`
                            : ""}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 align-top font-mono text-xs text-muted-foreground md:px-6">
                        {l.ip || "—"}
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
