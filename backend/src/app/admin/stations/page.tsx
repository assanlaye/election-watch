"use client";

import { FormEvent, useEffect, useState } from "react";

import { PillArrowButton } from "@/components/ui/pill-arrow-button";
import { api } from "@/lib/adminClient";

type Election = { id: string; title: string; year: string };
type Station = { id: string; name: string; location: string };

export default function StationsPage() {
  const [elections, setElections] = useState<Election[]>([]);
  const [electionId, setElectionId] = useState("");
  const [stations, setStations] = useState<Station[]>([]);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("Faraba");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const el = await api<{ elections: Election[] }>("/api/admin/elections");
    setElections(el.elections);
    const id = electionId || el.elections[0]?.id || "";
    if (!electionId && id) setElectionId(id);
    if (!id) return;
    const st = await api<{ stations: Station[] }>(
      `/api/admin/stations?electionId=${id}`,
    );
    setStations(st.stations);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionId]);

  async function onCreateStation(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await api<{ station: Station }>("/api/admin/stations", {
        method: "POST",
        json: { electionId, name, location },
      });
      setName("");
      setStations((prev) => [...prev, created.station]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create station");
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <p className="text-sm text-muted-foreground">
          Stations are used when students pick where they vote online. Tallies
          come from app ballots; publish releases from the Publish results page.
        </p>
      </section>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <label className="grid max-w-sm gap-1 text-xs font-semibold text-muted-foreground">
          Election
          <select
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
            value={electionId}
            onChange={(e) => setElectionId(e.target.value)}
          >
            {elections.map((el) => (
              <option key={el.id} value={el.id}>
                {el.title} {el.year}
              </option>
            ))}
          </select>
        </label>
      </div>

      <form
        className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-sm"
        onSubmit={onCreateStation}
      >
        <h2 className="text-lg font-black">Add station</h2>
        <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
          Name
          <input
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
          Location
          <input
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </label>
        <PillArrowButton type="submit" label="Create station" compact />
      </form>

      {error ? (
        <p className="text-sm font-semibold text-destructive">{error}</p>
      ) : null}

      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h2 className="text-lg font-black">Stations</h2>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2">Name</th>
              <th className="py-2">Location</th>
            </tr>
          </thead>
          <tbody>
            {stations.map((s) => (
              <tr key={s.id} className="border-b border-border">
                <td className="py-2 font-semibold">{s.name}</td>
                <td className="py-2">{s.location}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
