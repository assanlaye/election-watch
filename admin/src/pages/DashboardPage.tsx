import { useEffect, useState } from "react";
import { api } from "../lib/api";

type Dashboard = {
  election: {
    id: string;
    title: string;
    year: string;
    status: string;
    closesAt: string | null;
  } | null;
  pendingSubmissions: number;
  pendingAnnouncements: number;
  pendingOfficers: number;
  candidateCount: number;
  stationCount: number;
};

export function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Dashboard>("/api/admin/dashboard")
      .then(setData)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Failed to load"),
      );
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy">Dashboard</h1>
      <p className="mt-2 text-slate-600">
        Election status, pending submissions, and recent activity overview.
      </p>

      {error ? (
        <p className="mt-6 text-sm text-red-600">{error}</p>
      ) : null}

      {!data && !error ? (
        <p className="mt-6 text-sm text-slate-500">Loading…</p>
      ) : null}

      {data ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card
            label="Election"
            value={
              data.election
                ? `${data.election.title} ${data.election.year}`
                : "—"
            }
            hint={data.election ? `Status: ${data.election.status}` : undefined}
          />
          <Card
            label="Pending vote submissions"
            value={String(data.pendingSubmissions)}
          />
          <Card
            label="Pending announcements"
            value={String(data.pendingAnnouncements)}
          />
          <Card
            label="Pending officers"
            value={String(data.pendingOfficers)}
          />
          <Card label="Candidates" value={String(data.candidateCount)} />
          <Card label="Polling stations" value={String(data.stationCount)} />
        </div>
      ) : null}
    </div>
  );
}

function Card({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold text-navy">{value}</p>
      {hint ? <p className="mt-1 text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
}
