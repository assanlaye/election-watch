"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileSpreadsheet,
  Loader2,
  Upload,
  Users,
} from "lucide-react";

import { DateTimeField, toLocalDateTimeValue } from "@/components/ui/datetime-field";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { ICON_STROKE } from "@/lib/iconography";
import { api, getToken } from "@/lib/adminClient";
import { adminToast } from "@/lib/adminToast";
import { cn } from "@/lib/utils";

type CandidateRow = {
  id: string;
  name: string;
  position: string;
  party: string;
  photoUrl: string | null;
};

type ElectionDetail = {
  id: string;
  title: string;
  year: string;
  type: string;
  status: string;
  closesAt: string | null;
  showLiveResultsToPublic?: boolean;
  registeredVoters: number;
  requiresEligibleVoters: boolean;
  eligibleVoterCount?: number;
  _count?: { candidates: number; eligibleVoters: number };
  candidates?: CandidateRow[];
};

type RosterState = {
  count: number;
  preview: { matNumber: string; name?: string }[] | string[];
  invalidCount?: number;
};

type Step = "roster" | "confirm" | "review" | "start";

const STEPS: { id: Step; label: string }[] = [
  { id: "roster", label: "Roster" },
  { id: "confirm", label: "Confirm" },
  { id: "review", label: "Review" },
  { id: "start", label: "Start" },
];

function formatClosesAt(iso: string | null) {
  if (!iso) return "Not set";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function ElectionLaunchPage() {
  const params = useParams<{ id: string }>();
  const electionId = params.id;
  const router = useRouter();

  const [election, setElection] = useState<ElectionDetail | null>(null);
  const [roster, setRoster] = useState<RosterState | null>(null);
  const [step, setStep] = useState<Step>("roster");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [closesLocal, setClosesLocal] = useState("");
  const [starting, setStarting] = useState(false);

  const load = useCallback(async (opts?: { soft?: boolean }) => {
    const soft = Boolean(opts?.soft);
    // Soft refresh updates data in place — never blank the wizard UI.
    if (!soft) setLoading(true);
    setError(null);
    try {
      const [elRes, votersRes] = await Promise.all([
        api<{ election: ElectionDetail }>(`/api/admin/elections/${electionId}`),
        api<{
          count: number;
          preview: string[];
          registeredVoters: number;
        }>(`/api/admin/elections/${electionId}/voters`),
      ]);
      setElection(elRes.election);
      setRoster({
        count: votersRes.count,
        preview: votersRes.preview,
      });
      if (elRes.election.closesAt) {
        setClosesLocal(toLocalDateTimeValue(new Date(elRes.election.closesAt)));
      }
      // Only choose the starting step on the initial hard load.
      if (!soft) {
        if (elRes.election.status !== "draft") {
          setStep("review");
        } else if (votersRes.count > 0) {
          setStep("confirm");
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load election");
    } finally {
      if (!soft) setLoading(false);
    }
  }, [electionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const rosterCount =
    roster?.count ??
    election?.eligibleVoterCount ??
    election?._count?.eligibleVoters ??
    0;
  const candidateCount =
    election?.candidates?.length ?? election?._count?.candidates ?? 0;
  const isDraft = election?.status === "draft";

  const partySummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of election?.candidates ?? []) {
      map.set(c.party, (map.get(c.party) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [election?.candidates]);

  const canAdvanceFromRoster = rosterCount > 0;
  const canAdvanceFromConfirm =
    Boolean(election?.closesAt) && candidateCount > 0;
  const canStart =
    isDraft &&
    canAdvanceFromRoster &&
    canAdvanceFromConfirm &&
    !endTimeIsPast(election?.closesAt ?? null);

  async function uploadFile(file: File) {
    if (!isDraft) {
      setError("Roster is locked after the election has started.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const token = getToken();
      const res = await fetch(`/api/admin/elections/${electionId}/voters`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: form,
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        count?: number;
        preview?: { matNumber: string; name?: string }[];
        invalidCount?: number;
      };
      if (!res.ok) {
        throw new Error(
          typeof json.error === "string" ? json.error : "Upload failed",
        );
      }
      setRoster({
        count: json.count ?? 0,
        preview: json.preview ?? [],
        invalidCount: json.invalidCount,
      });
      setElection((prev) =>
        prev
          ? {
              ...prev,
              registeredVoters: json.count ?? prev.registeredVoters,
              eligibleVoterCount: json.count ?? prev.eligibleVoterCount,
              _count: {
                candidates:
                  prev._count?.candidates ?? prev.candidates?.length ?? 0,
                eligibleVoters: json.count ?? 0,
              },
            }
          : prev,
      );
      adminToast.success({
        title: "Roster uploaded",
        description: `${json.count?.toLocaleString() ?? 0} eligible voters`,
      });
      // Soft sync only — keep current step and avoid full-page loading state.
      await load({ soft: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function onFileInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void uploadFile(file);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  }

  async function saveClosesAt() {
    if (!closesLocal) {
      setError("Set a voting end time");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const d = new Date(closesLocal);
      const res = await api<{ election: ElectionDetail }>(
        `/api/admin/elections/${electionId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ closesAt: d.toISOString() }),
        },
      );
      // Patch local state only — do not remount the wizard via load()/loading.
      setElection((prev) =>
        prev
          ? {
              ...prev,
              ...res.election,
              candidates: res.election.candidates ?? prev.candidates,
            }
          : res.election,
      );
      if (res.election.closesAt) {
        setClosesLocal(
          toLocalDateTimeValue(new Date(res.election.closesAt)),
        );
      }
      adminToast.success({
        title: "Schedule saved",
        description: "Voting end time updated",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save end time");
    } finally {
      setBusy(false);
    }
  }

  async function saveLiveResults(next: boolean) {
    if (!election || election.status !== "draft") return;
    const previous = Boolean(election.showLiveResultsToPublic);
    setElection((prev) =>
      prev ? { ...prev, showLiveResultsToPublic: next } : prev,
    );
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ election: ElectionDetail }>(
        `/api/admin/elections/${electionId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ showLiveResultsToPublic: next }),
        },
      );
      setElection((prev) =>
        prev
          ? {
              ...prev,
              ...res.election,
              candidates: res.election.candidates ?? prev.candidates,
            }
          : res.election,
      );
      adminToast.success({
        title: next ? "Live results on" : "Live results off",
        description: next
          ? "Students will see vote counts while voting is open"
          : "Results stay hidden until you publish them",
      });
    } catch (e) {
      setElection((prev) =>
        prev ? { ...prev, showLiveResultsToPublic: previous } : prev,
      );
      setError(
        e instanceof Error ? e.message : "Could not update live results",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startElection() {
    if (!canStart) return;
    setStarting(true);
    setError(null);
    try {
      await api(`/api/admin/elections/${electionId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "open" }),
      });
      adminToast.success({
        title: "Election open",
        description: "Students on the roster can vote now",
      });
      router.push("/admin/elections");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start election");
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" strokeWidth={ICON_STROKE} />
      </div>
    );
  }

  if (!election) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-destructive">{error || "Election not found"}</p>
        <Link href="/admin/elections" className="text-sm font-semibold text-election-navy">
          Back to elections
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/admin/elections"
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-election-navy"
          >
            <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
            Elections
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-election-navy md:text-3xl">
            Launch {election.title} {election.year}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload the voter roster, confirm details, then start voting.
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide",
            election.status === "draft"
              ? "bg-[#EEF1F6] text-election-navy"
              : election.status === "open"
                ? "bg-[#E8F8EE] text-election-success"
                : "bg-muted text-muted-foreground",
          )}
        >
          {election.status}
        </span>
      </div>

      <nav aria-label="Launch steps">
        <ol className="flex items-center gap-2">
          {STEPS.map((s, i) => {
            const idx = STEPS.findIndex((x) => x.id === step);
            const active = s.id === step;
            const done = i < idx;
            return (
              <li key={s.id} className="flex flex-1 items-center gap-2">
                <button
                  type="button"
                  disabled={!isDraft && s.id !== "review"}
                  onClick={() => {
                    if (s.id === "confirm" && !canAdvanceFromRoster) return;
                    if (s.id === "review" && !canAdvanceFromConfirm) return;
                    if (s.id === "start" && !canStart) return;
                    setStep(s.id);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition",
                    active
                      ? "border-election-navy bg-election-navy text-white"
                      : done
                        ? "border-election-success/30 bg-[#F0FAF4] text-election-success"
                        : "border-border bg-card text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-6 w-6 place-content-center rounded-full text-xs",
                      active ? "bg-white/20" : done ? "bg-election-success/15" : "bg-muted",
                    )}
                  >
                    {done ? <Check size={12} strokeWidth={ICON_STROKE} /> : i + 1}
                  </span>
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {error ? (
        <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      {step === "roster" ? (
        <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
          <div>
            <h2 className="text-lg font-extrabold text-election-navy">
              Eligible voter roster
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload an Excel file with columns <strong>Student Name</strong> and{" "}
              <strong>MAT</strong> (8-digit mat numbers).
            </p>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition",
              dragOver
                ? "border-election-navy bg-[#EEF3FB]"
                : "border-border bg-[#F7F8FA] hover:border-election-navy/40",
              !isDraft && "pointer-events-none opacity-60",
            )}
          >
            <input
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              className="sr-only"
              disabled={!isDraft || busy}
              onChange={onFileInput}
            />
            {busy ? (
              <Loader2 className="h-8 w-8 animate-spin text-election-navy" strokeWidth={ICON_STROKE} />
            ) : (
              <Upload className="h-8 w-8 text-election-navy" strokeWidth={ICON_STROKE} />
            )}
            <div>
              <p className="font-bold text-election-navy">
                Drop spreadsheet here or browse
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                .xlsx preferred · replaces any previous roster
              </p>
            </div>
          </label>

          {rosterCount > 0 ? (
            <div className="rounded-xl border border-election-success/20 bg-[#F0FAF4] p-4">
              <div className="flex items-center gap-2 text-election-success">
                <Users size={18} strokeWidth={ICON_STROKE} />
                <p className="font-bold">
                  {rosterCount.toLocaleString()} eligible voters
                </p>
              </div>
              {roster?.invalidCount ? (
                <p className="mt-1 text-xs text-amber-700">
                  {roster.invalidCount} row(s) skipped (invalid mat length)
                </p>
              ) : null}
              <ul className="mt-3 max-h-40 space-y-1 overflow-auto text-sm text-foreground/80">
                {(roster?.preview ?? []).slice(0, 12).map((row) => {
                  const mat =
                    typeof row === "string" ? row : row.matNumber;
                  const name =
                    typeof row === "string" ? undefined : row.name;
                  return (
                    <li key={mat} className="flex justify-between gap-3 font-mono text-xs">
                      <span className="truncate font-sans text-sm">
                        {name || "—"}
                      </span>
                      <span>{mat}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-[#F7F8FA] px-4 py-3 text-sm text-muted-foreground">
              <FileSpreadsheet size={18} strokeWidth={ICON_STROKE} />
              No roster yet. Upload before you can continue.
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!canAdvanceFromRoster}
              onClick={() => setStep("confirm")}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-election-navy px-5 text-sm font-bold text-white disabled:opacity-40"
            >
              Continue
              <ArrowRight size={16} strokeWidth={ICON_STROKE} />
            </button>
          </div>
        </section>
      ) : null}

      {step === "confirm" ? (
        <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
          <div>
            <h2 className="text-lg font-extrabold text-election-navy">
              Confirm schedule & candidates
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              You can still edit candidates while the election is draft.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground">Voting ends</p>
            <DateTimeField
              label="Voting end time"
              value={closesLocal}
              onChange={setClosesLocal}
              disabled={!isDraft || busy}
            />
            {isDraft ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveClosesAt()}
                className="inline-flex h-10 items-center rounded-xl border border-border px-4 text-sm font-bold text-election-navy hover:bg-[#EEF1F6]"
              >
                Save end time
              </button>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Current: {formatClosesAt(election.closesAt)}
            </p>
          </div>

          <div className="rounded-xl border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-election-navy">
                  {candidateCount} candidates
                </p>
                <p className="text-xs text-muted-foreground">
                  {partySummary.map(([p, n]) => `${p}: ${n}`).join(" · ") || "—"}
                </p>
              </div>
              <Link
                href={`/admin/candidates?electionId=${encodeURIComponent(election.id)}&tab=view`}
                className="text-sm font-bold text-election-navy underline-offset-2 hover:underline"
              >
                Edit candidates
              </Link>
            </div>
          </div>

          <div className="flex justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep("roster")}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-bold text-election-navy"
            >
              <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
              Back
            </button>
            <button
              type="button"
              disabled={!canAdvanceFromConfirm}
              onClick={() => setStep("review")}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-election-navy px-5 text-sm font-bold text-white disabled:opacity-40"
            >
              Continue to review
              <ArrowRight size={16} strokeWidth={ICON_STROKE} />
            </button>
          </div>
        </section>
      ) : null}

      {step === "review" || step === "start" ? (
        <section className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
          <div>
            <h2 className="text-lg font-extrabold text-election-navy">
              Short review
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Confirm everything before starting. After Start, this election is locked.
            </p>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            <ReviewCard label="Election" value={`${election.title} ${election.year}`} />
            <ReviewCard label="Type" value={election.type} />
            <ReviewCard label="Voting ends" value={formatClosesAt(election.closesAt)} />
            <ReviewCard
              label="Eligible voters"
              value={rosterCount.toLocaleString()}
            />
            <ReviewCard label="Candidates" value={String(candidateCount)} />
            {!isDraft ? (
              <ReviewCard
                label="Live results"
                value={
                  election.showLiveResultsToPublic
                    ? "Visible to students"
                    : "Withheld until publish"
                }
              />
            ) : null}
          </dl>

          {isDraft ? (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-[#F7F8FA] px-4 py-3.5">
              <div className="min-w-0">
                <p className="text-sm font-bold text-election-navy">
                  Show live vote counts to students
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  When off, results stay hidden until you publish them.
                </p>
              </div>
              <Switch
                checked={Boolean(election.showLiveResultsToPublic)}
                onCheckedChange={(checked) => void saveLiveResults(checked)}
                disabled={busy || starting}
                aria-label="Show live vote counts to students"
                className="data-[state=checked]:bg-election-navy"
              />
            </div>
          ) : null}

          <div className="flex justify-between gap-3">
            {isDraft ? (
              <button
                type="button"
                onClick={() => setStep("confirm")}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-bold text-election-navy"
              >
                <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
                Back
              </button>
            ) : (
              <span />
            )}
            {isDraft ? (
              <button
                type="button"
                disabled={!canStart}
                onClick={() => setStep("start")}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-election-navy px-5 text-sm font-bold text-white disabled:opacity-40"
              >
                Ready to start
                <ArrowRight size={16} strokeWidth={ICON_STROKE} />
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      <Dialog
        open={step === "start" && isDraft}
        onOpenChange={(open) => {
          if (!open && !starting) setStep("review");
        }}
      >
        <DialogContent
          className={cn(
            "max-w-md gap-0 overflow-hidden rounded-2xl border-border p-0 shadow-[0_24px_64px_rgba(15,23,42,0.22)] sm:rounded-2xl",
            "[&>button]:right-3 [&>button]:top-3 [&>button]:rounded-md [&>button]:text-muted-foreground",
          )}
        >
          <div className="bg-gradient-to-b from-[#F4F7FB] to-white px-6 py-10 text-center md:px-8 md:py-12">
            <DialogTitle className="text-2xl font-extrabold tracking-tight text-election-navy">
              Start {election.title} {election.year}?
            </DialogTitle>
            <DialogDescription className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Students on the roster will see this election and can vote until{" "}
              {formatClosesAt(election.closesAt)}. Candidates, roster, and
              schedule cannot be changed after you start.
            </DialogDescription>

            <button
              type="button"
              disabled={!canStart || starting}
              onClick={() => void startElection()}
              className="group relative mx-auto mt-8 flex h-32 w-32 flex-col items-center justify-center rounded-full bg-election-navy text-white shadow-[0_16px_40px_rgba(22,43,90,0.28)] transition hover:scale-[1.03] active:scale-[0.98] disabled:opacity-50"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-full ring-4 ring-election-success/35 ring-offset-4 ring-offset-[#F4F7FB] transition group-hover:ring-election-success/55"
              />
              {starting ? (
                <Loader2
                  className="h-8 w-8 animate-spin"
                  strokeWidth={ICON_STROKE}
                />
              ) : (
                <span className="text-xl font-extrabold tracking-tight">
                  Start
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={starting}
              onClick={() => setStep("review")}
              className="mt-6 text-sm font-semibold text-muted-foreground transition hover:text-election-navy disabled:opacity-50"
            >
              Back to review
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-[#F7F8FA] px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-bold text-election-navy">{value}</dd>
    </div>
  );
}

function endTimeIsPast(iso: string | null) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && t <= Date.now();
}
