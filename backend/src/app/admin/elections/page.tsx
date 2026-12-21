"use client";

import Link from "next/link";
import { ICON_STROKE } from "@/lib/iconography";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  CircleStop,
  Loader2,
  PlayCircle,
  UsersRound,
} from "lucide-react";

import { AdminPageLoading } from "@/components/AdminPageLoading";
import { DateTimeField } from "@/components/ui/datetime-field";
import { FloatingField } from "@/components/ui/floating-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { api, getStoredUser } from "@/lib/adminClient";
import {
  readAdminViewCache,
  writeAdminViewCache,
} from "@/lib/adminViewCache";
import { adminToast } from "@/lib/adminToast";

type Election = {
  id: string;
  title: string;
  year: string;
  type: string;
  status: string;
  closesAt: string | null;
  resultsPublishedAt: string | null;
  resultsSnapshotHash: string | null;
  showLiveResultsToPublic?: boolean;
  registeredVoters: number;
  eligibleVoterCount?: number;
  candidateCount?: number;
  requiresEligibleVoters?: boolean;
};

function defaultClosesLocal() {
  const d = new Date(Date.now() + 12 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function VotingStatus({ status }: { status: string }) {
  if (status === "open") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22C55E]">
        <CircleCheck className="h-4 w-4" strokeWidth={ICON_STROKE} />
        Voting Open
      </span>
    );
  }
  if (status === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
        <CircleMinus className="h-4 w-4" strokeWidth={ICON_STROKE} />
        Closed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-election-navy">
      <CircleDashed className="h-4 w-4" strokeWidth={ICON_STROKE} />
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
  const cachedList = readAdminViewCache<{
    elections: Election[];
    types: string[];
  }>("elections");
  const [elections, setElections] = useState<Election[]>(
    cachedList?.elections ?? [],
  );
  const [types, setTypes] = useState<string[]>(cachedList?.types ?? []);
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [type, setType] = useState("");
  const [closesAtLocal, setClosesAtLocal] = useState(defaultClosesLocal);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [listReady, setListReady] = useState(Boolean(cachedList));

  const visibleElections = useMemo(() => elections, [elections]);

  async function load() {
    const res = await api<{ elections: Election[]; types: string[] }>(
      "/api/admin/elections",
    );
    writeAdminViewCache("elections", {
      elections: res.elections,
      types: res.types,
    });
    setElections(res.elections);
    setTypes(res.types);
    const storedUnit =
      getStoredUser()?.activeUnitCode ||
      getStoredUser()?.assignments?.[0]?.unitCode ||
      "";
    const nextType =
      (storedUnit && res.types.includes(storedUnit) ? storedUnit : null) ||
      res.types[0] ||
      "";
    setTitle((prev) => (prev && res.types.includes(prev) ? prev : nextType));
    setType((prev) => (prev && res.types.includes(prev) ? prev : nextType));
    setListReady(true);
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await api<{ elections: Election[]; types: string[] }>(
          "/api/admin/elections",
        );
        if (cancelled) return;
        writeAdminViewCache("elections", {
          elections: res.elections,
          types: res.types,
        });
        setElections(res.elections);
        setTypes(res.types);
        const storedUnit =
          getStoredUser()?.activeUnitCode ||
          getStoredUser()?.assignments?.[0]?.unitCode ||
          "";
        const nextType =
          (storedUnit && res.types.includes(storedUnit) ? storedUnit : null) ||
          res.types[0] ||
          "";
        setTitle((prev) => (prev && res.types.includes(prev) ? prev : nextType));
        setType((prev) => (prev && res.types.includes(prev) ? prev : nextType));
        setListReady(true);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load elections");
        setListReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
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
          registeredVoters: 0,
          closesAt,
        },
      });
      adminToast.success({
        title: "Election created",
        description: `${res.election.title} ${res.election.year} is ready for candidates.`,
      });
      router.push(
        `/admin/candidates?electionId=${encodeURIComponent(res.election.id)}&created=1`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Create failed";
      setError(msg);
      adminToast.error({ title: "Could not create election", description: msg });
      setBusy(false);
    }
  }

  function endTimeIsPast(iso: string | null) {
    if (!iso) return true;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) || d.getTime() <= Date.now();
  }

  async function setStatus(id: string, status: string) {
    const el = elections.find((e) => e.id === id);
    const label = el ? `${el.title} ${el.year}` : "Election";
    const confirmation = window.prompt(
      `Type "${label}" to confirm this status change.`,
    );
    if (confirmation == null) return;
    if (confirmation.trim() !== label) {
      adminToast.error({
        title: "Status change cancelled",
        description: "The confirmation text did not match.",
      });
      return;
    }
    let reason: string | undefined;
    if (
      status === "closed" &&
      el?.closesAt &&
      new Date(el.closesAt).getTime() > Date.now()
    ) {
      const entered = window.prompt(
        "Voting is being closed early. Enter the reason for the audit log.",
      );
      if (entered == null) return;
      reason = entered.trim();
      if (!reason) {
        adminToast.error({
          title: "Status change cancelled",
          description: "An early-close reason is required.",
        });
        return;
      }
    }
    setError(null);
    setActionBusy(`${id}:${status}`);
    try {
      await api(`/api/admin/elections/${id}/status`, {
        method: "PATCH",
        json: { status, confirmation, reason },
      });
      setElections((prev) =>
        prev.map((row) => (row.id === id ? { ...row, status } : row)),
      );
      const statusLabel =
        status === "open" ? "opened" : status === "closed" ? "closed" : "set to draft";
      adminToast.success({
        title: `Election ${statusLabel}`,
        description: label,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not update status";
      setError(msg);
      adminToast.error({ title: "Status update failed", description: msg });
    } finally {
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
      adminToast.success({
        title: "Ballots reset",
        description: `Cleared ${res.deletedBallots} ballot${res.deletedBallots === 1 ? "" : "s"} · ${res.candidatesUntouched} candidate${res.candidatesUntouched === 1 ? "" : "s"} kept.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not reset ballots";
      setError(msg);
      adminToast.error({ title: "Reset failed", description: msg });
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
      setElections((prev) => prev.filter((row) => row.id !== el.id));
      adminToast.success({
        title: "Election deleted",
        description: `${el.title} ${el.year} was removed permanently.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not delete election";
      setError(msg);
      adminToast.error({ title: "Delete failed", description: msg });
      await load().catch(() => undefined);
    } finally {
      setActionBusy(null);
    }
  }

  if (!listReady) {
    return <AdminPageLoading label="Loading elections…" />;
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
            <DateTimeField
              label="Voting ends"
              value={closesAtLocal}
              onChange={setClosesAtLocal}
              required
              disabled={busy}
            />
            <button
              type="submit"
              disabled={busy || !type || year.length < 4 || !closesAtLocal}
              aria-busy={busy}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-election-navy px-5 text-sm font-bold text-white transition hover:bg-election-navy/90 active:bg-election-navy/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/30 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-70 sm:w-[148px]"
            >
              {busy ? (
                <>
                  <Loader2
                    size={16}
                    strokeWidth={ICON_STROKE}
                    className="animate-spin"
                    aria-hidden
                  />
                  Creating
                </>
              ) : (
                "Create"
              )}
            </button>
          </div>

          <p className="rounded-2xl border border-border bg-muted/30 px-4 py-3.5 text-sm text-muted-foreground">
            Candidate totals stay hidden until voting is closed and results are deliberately published.
          </p>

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
            No elections yet.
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
                      <p className="text-xs text-muted-foreground">
                        {el.type}
                        {el.resultsPublishedAt
                          ? " · results published"
                          : " · results withheld"}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <VotingStatus status={el.status} />
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground">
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
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground">
                      <span className="text-xs font-semibold text-foreground">
                        {(el.eligibleVoterCount ?? 0) > 0
                          ? `${(el.eligibleVoterCount ?? 0).toLocaleString()} on roster`
                          : `${el.registeredVoters.toLocaleString()} registered`}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 md:px-6">
                      <TooltipProvider delayDuration={200}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Link
                                href={`/admin/candidates?electionId=${encodeURIComponent(el.id)}`}
                                aria-label="Candidates"
                                className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0]"
                              >
                                <UsersRound size={17} strokeWidth={ICON_STROKE} />
                              </Link>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Candidates
                            </TooltipContent>
                          </Tooltip>
                          {el.status === "draft" ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Link
                                  href={`/admin/elections/${encodeURIComponent(el.id)}/launch`}
                                  aria-label="Continue setup"
                                  className="grid h-9 w-9 place-content-center rounded-full bg-election-navy text-white shadow-[0_2px_8px_rgba(22,43,90,0.2)] transition hover:opacity-95"
                                >
                                  <PlayCircle size={17} strokeWidth={ICON_STROKE} />
                                </Link>
                              </TooltipTrigger>
                              <TooltipContent side="top" sideOffset={8}>
                                {(el.eligibleVoterCount ?? 0) > 0
                                  ? "Review & start"
                                  : "Continue setup"}
                              </TooltipContent>
                            </Tooltip>
                          ) : el.status === "open" ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  aria-label="Close voting"
                                  disabled={actionBusy === `${el.id}:closed`}
                                  onClick={() => void setStatus(el.id, "closed")}
                                  className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0] disabled:opacity-50"
                                >
                                  <CircleStop size={17} strokeWidth={ICON_STROKE} />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="top" sideOffset={8}>
                                Close voting
                              </TooltipContent>
                            </Tooltip>
                          ) : null}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Link
                                href={`/admin/results?electionId=${encodeURIComponent(el.id)}`}
                                aria-label="Results"
                                className="grid h-9 w-9 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0]"
                              >
                                <BarChart3 size={17} strokeWidth={ICON_STROKE} />
                              </Link>
                            </TooltipTrigger>
                            <TooltipContent side="top" sideOffset={8}>
                              Results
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
