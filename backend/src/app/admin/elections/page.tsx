"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  CircleStop,
  Clock3,
  PlayCircle,
  RotateCcw,
  Trash2,
  Upload,
  UsersRound,
} from "lucide-react";

import { FloatingField } from "@/components/ui/floating-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api, getToken } from "@/lib/adminClient";
import { ELECTION_TYPES } from "@/lib/electionTypes";

type Election = {
  id: string;
  title: string;
  year: string;
  type: string;
  status: string;
  closesAt: string | null;
  resultsPublishedAt: string | null;
  resultsSnapshotHash: string | null;
  registeredVoters: number;
  requiresEligibleVoters?: boolean;
};

const DEFAULT_TYPES = [...ELECTION_TYPES];

function defaultClosesLocal() {
  const d = new Date(Date.now() + 12 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function VotingStatus({ status }: { status: string }) {
  if (status === "open") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22C55E]">
        <CircleCheck className="h-4 w-4" strokeWidth={2.25} />
        Voting Open
      </span>
    );
  }
  if (status === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
        <CircleMinus className="h-4 w-4" strokeWidth={2.25} />
        Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-election-navy">
      <CircleDashed className="h-4 w-4" strokeWidth={2.25} />
      Draft
    </span>
  );
}

function formatClosesAt(iso: string | null) {
  if (!iso) return "Not set";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function ElectionsPage() {
  const router = useRouter();
  const [elections, setElections] = useState<Election[]>([]);
  const [types, setTypes] = useState<string[]>(DEFAULT_TYPES);
  const [title, setTitle] = useState("UTGSU");
  const [year, setYear] = useState("2026");
  const [type, setType] = useState("UTGSU");
  const [closesAtLocal, setClosesAtLocal] = useState(defaultClosesLocal);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [editingClosesId, setEditingClosesId] = useState<string | null>(null);
  const [editClosesLocal, setEditClosesLocal] = useState("");

  const visibleElections = useMemo(() => elections, [elections]);

  function toLocalInputValue(iso: string | null) {
    const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000);
    if (Number.isNaN(d.getTime())) return defaultClosesLocal();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  async function load() {
    const res = await api<{ elections: Election[]; types: string[] }>(
      "/api/admin/elections",
    );
    setElections(res.elections);
    setTypes(res.types);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const closesAt = new Date(closesAtLocal).toISOString();
      const res = await api<{ election: Election }>("/api/admin/elections", {
        method: "POST",
        json: {
          title,
          year,
          type,
          registeredVoters: 5200,
          closesAt,
        },
      });
      router.push(
        `/admin/candidates?electionId=${encodeURIComponent(res.election.id)}&created=1`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
      setBusy(false);
    }
  }

  function endTimeIsPast(iso: string | null) {
    if (!iso) return true;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) || d.getTime() <= Date.now();
  }

  async function setStatus(
    id: string,
    status: string,
    opts?: { closesAt?: string },
  ) {
    setError(null);
    setActionBusy(`${id}:${status}`);
    try {
      await api(`/api/admin/elections/${id}/status`, {
        method: "PATCH",
        json: {
          status,
          ...(opts?.closesAt ? { closesAt: opts.closesAt } : {}),
        },
      });
      setEditingClosesId(null);
      await load();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not update status";
      // Guide the admin into setting a fresh end time instead of a dead end.
      if (status === "open" && /end time|closesAt|past/i.test(message)) {
        const el = elections.find((e) => e.id === id);
        setEditingClosesId(id);
        setEditClosesLocal(
          toLocalInputValue(
            endTimeIsPast(el?.closesAt ?? null) ? null : el?.closesAt ?? null,
          ),
        );
        setError(
          "Voting end time has passed. Choose a new end time below, then tap Save & open voting.",
        );
      } else {
        setError(message);
      }
    } finally {
      setActionBusy(null);
    }
  }

  async function saveClosesAt(id: string, andOpen = false) {
    setError(null);
    setActionBusy(`${id}:${andOpen ? "open" : "closes"}`);
    try {
      const next = new Date(editClosesLocal);
      if (Number.isNaN(next.getTime())) {
        throw new Error("Enter a valid end date and time");
      }
      if (next.getTime() <= Date.now()) {
        throw new Error("Pick an end time in the future");
      }
      if (andOpen) {
        await setStatus(id, "open", { closesAt: next.toISOString() });
        return;
      }
      await api(`/api/admin/elections/${id}`, {
        method: "PATCH",
        json: { closesAt: next.toISOString() },
      });
      setEditingClosesId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update end time");
      setActionBusy(null);
    }
  }

  async function resetBallots(el: Election) {
    const label = `${el.type || el.title} ${el.year}`;
    const ok = window.confirm(
      `Reset ballots for ${label}?\n\nThis deletes all cast votes and published results for this election only.\nCandidates and election settings are kept.`,
    );
    if (!ok) return;
    setError(null);
    setActionBusy(`${el.id}:reset`);
    try {
      const res = await api<{
        deletedBallots: number;
        deletedReleases: number;
        candidatesUntouched: number;
      }>(`/api/admin/elections/${el.id}/reset-ballots`, { method: "POST" });
      setError(null);
      await load();
      window.alert(
        `Cleared ${res.deletedBallots} ballot(s). ${res.candidatesUntouched} candidate(s) untouched.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset ballots");
    } finally {
      setActionBusy(null);
    }
  }

  async function uploadVoters(id: string, file: File) {
    setError(null);
    setActionBusy(`${id}:voters`);
    try {
      const form = new FormData();
      form.append("file", file);
      const token = getToken();
      const res = await fetch(`/api/admin/elections/${id}/voters`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Upload failed",
        );
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voter list upload failed");
    } finally {
      setActionBusy(null);
    }
  }

  async function deleteElection(el: Election) {
    const ok = window.confirm(
      `Delete ${el.title} ${el.year}?\n\nThis permanently removes candidates, stations, announcements, eligible voters, and all ballots for this election. This cannot be undone.`,
    );
    if (!ok) return;

    setError(null);
    setActionBusy(`${el.id}:delete`);
    try {
      await api(`/api/admin/elections/${el.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete election");
      await load().catch(() => undefined);
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <form
        className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6"
        onSubmit={onCreate}
      >
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-election-navy">
              Create election
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Set union, year, and voting end time. Testing build: IEC
              eligible-voter CSV is optional — you can open voting without a
              roster.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.5fr)_minmax(0,1fr)_auto] sm:items-center">
            <SearchableSelect
              label="Union / election"
              value={title}
              onChange={(next) => {
                setTitle(next);
                setType(next);
              }}
              options={types.map((t) => ({
                value: t,
                label: t,
              }))}
              placeholder="Select union"
            />
            <FloatingField
              label="Year"
              value={year}
              onChange={(e) =>
                setYear(e.target.value.replace(/[^\d]/g, "").slice(0, 4))
              }
              inputMode="numeric"
              placeholder="2026"
              required
              maxLength={4}
            />
            <FloatingField
              label="Voting ends"
              type="datetime-local"
              value={closesAtLocal}
              onChange={(e) => setClosesAtLocal(e.target.value)}
              required
            />
            <button
              type="submit"
              disabled={busy || year.length < 4 || !closesAtLocal}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-election-navy px-5 text-sm font-bold text-white transition hover:opacity-95 disabled:pointer-events-none disabled:opacity-70 sm:w-[132px]"
            >
              {busy ? "…" : "Create"}
            </button>
          </div>

          {error ? (
            <p className="text-sm font-semibold text-destructive">{error}</p>
          ) : null}
        </div>
      </form>

      <section className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4 md:px-6">
          <h2 className="text-lg font-extrabold tracking-tight text-election-navy">
            Elections
          </h2>
        </div>

        {visibleElections.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground md:px-6">
            No elections yet. Create one above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3 md:px-6">Election</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Voting ends</th>
                  <th className="px-3 py-3">Voters</th>
                  <th className="px-5 py-3 text-right md:px-6">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleElections.map((el) => (
                  <tr
                    key={el.id}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="px-5 py-3.5 md:px-6">
                      <p className="font-semibold text-foreground">
                        {el.title} {el.year}
                      </p>
                      <p className="text-xs text-muted-foreground">{el.type}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <VotingStatus status={el.status} />
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground">
                      {editingClosesId === el.id ? (
                        <div className="flex min-w-[240px] flex-col gap-2">
                          <input
                            type="datetime-local"
                            value={editClosesLocal}
                            onChange={(e) => setEditClosesLocal(e.target.value)}
                            className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-semibold text-foreground"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {el.status !== "open" ? (
                              <button
                                type="button"
                                disabled={
                                  actionBusy === `${el.id}:open` ||
                                  actionBusy === `${el.id}:closes`
                                }
                                onClick={() => void saveClosesAt(el.id, true)}
                                className="rounded-lg bg-election-navy px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                              >
                                Save & open voting
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={actionBusy === `${el.id}:closes`}
                                onClick={() => void saveClosesAt(el.id)}
                                className="rounded-lg bg-election-navy px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                              >
                                Save
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingClosesId(null)}
                              className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span
                          className={
                            endTimeIsPast(el.closesAt)
                              ? "font-semibold text-amber-700"
                              : undefined
                          }
                        >
                          {formatClosesAt(el.closesAt)}
                          {endTimeIsPast(el.closesAt) ? " · expired" : ""}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground">
                      {el.requiresEligibleVoters ? (
                        <span className="text-xs font-semibold text-foreground">
                          {el.registeredVoters.toLocaleString()} mats
                        </span>
                      ) : (
                        <span className="text-xs">Past / ungated</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 md:px-6">
                      <TooltipProvider delayDuration={200}>
                        <div className="flex items-center justify-end gap-1.5">
                          {el.requiresEligibleVoters ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <label
                                  aria-label="Upload eligible voters CSV"
                                  className={`grid h-9 w-9 cursor-pointer place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0] ${
                                    actionBusy === `${el.id}:voters`
                                      ? "pointer-events-none opacity-50"
                                      : ""
                                  }`}
                                >
                                  <Upload size={17} strokeWidth={2.1} />
                                  <input
                                    type="file"
                                    accept=".csv,text/csv,text/plain"
                                    className="sr-only"
                                    disabled={actionBusy === `${el.id}:voters`}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      e.target.value = "";
                                      if (file) void uploadVoters(el.id, file);
                                    }}
                                  />
                                </label>
                              </TooltipTrigger>
                              <TooltipContent side="top" sideOffset={8}>
                                Upload eligible voters (CSV of mat numbers)
                              </TooltipContent>
                            </Tooltip>
                          ) : null}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label="Adjust voting end time"
                                onClick={() => {
                                  setEditingClosesId(el.id);
                                  setEditClosesLocal(toLocalInputValue(el.closesAt));
                                }}
                                className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0]"
                              >
                                <Clock3 size={17} strokeWidth={2.1} />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Adjust voting end time
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Link
                                href={`/admin/candidates?electionId=${encodeURIComponent(el.id)}`}
                                aria-label="Candidates"
                                className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0]"
                              >
                                <UsersRound size={17} strokeWidth={2.1} />
                              </Link>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Candidates
                            </TooltipContent>
                          </Tooltip>
                          {el.status !== "open" ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  aria-label="Publish for voting"
                                  disabled={actionBusy === `${el.id}:open`}
                                  onClick={() => {
                                    if (endTimeIsPast(el.closesAt)) {
                                      setEditingClosesId(el.id);
                                      setEditClosesLocal(toLocalInputValue(null));
                                      setError(
                                        "Voting end time has passed. Choose a new end time, then tap Save & open voting.",
                                      );
                                      return;
                                    }
                                    void setStatus(el.id, "open");
                                  }}
                                  className="grid h-9 w-9 place-content-center rounded-full bg-election-navy text-white shadow-[0_2px_8px_rgba(22,43,90,0.2)] transition hover:opacity-95 disabled:opacity-50"
                                >
                                  <PlayCircle size={17} strokeWidth={2.1} />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top" sideOffset={8}>
                                {endTimeIsPast(el.closesAt)
                                  ? "Set a new end time, then publish"
                                  : "Publish for voting"}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  aria-label="Close voting"
                                  disabled={actionBusy === `${el.id}:closed`}
                                  onClick={() => void setStatus(el.id, "closed")}
                                  className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0] disabled:opacity-50"
                                >
                                  <CircleStop size={17} strokeWidth={2.1} />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top" sideOffset={8}>
                                Close voting
                              </TooltipContent>
                            </Tooltip>
                          )}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Link
                                href={`/admin/results?electionId=${encodeURIComponent(el.id)}`}
                                aria-label="Results"
                                className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0]"
                              >
                                <BarChart3 size={17} strokeWidth={2.1} />
                              </Link>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Results
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label="Reset ballots"
                                disabled={actionBusy === `${el.id}:reset`}
                                onClick={() => void resetBallots(el)}
                                className="grid h-9 w-9 place-content-center rounded-full border border-amber-200 bg-amber-50 text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                              >
                                <RotateCcw size={17} strokeWidth={2.1} />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Reset ballots (testing) - candidates kept
                            </TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label="Delete election"
                                disabled={actionBusy === `${el.id}:delete`}
                                onClick={() => void deleteElection(el)}
                                className="grid h-9 w-9 place-content-center rounded-full border border-destructive/20 bg-[#FEECEC] text-destructive transition hover:bg-[#FCDADA] disabled:opacity-50"
                              >
                                <Trash2 size={17} strokeWidth={2.1} />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Delete election
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </TooltipProvider>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
