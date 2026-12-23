"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileSpreadsheet,
  Loader2,
  Upload,
  Users,
} from "lucide-react";

import { DateTimeField, toLocalDateTimeValue } from "@/components/ui/datetime-field";
import { AdminPageLoading } from "@/components/AdminPageLoading";
import {
  LAUNCH_STEPS,
  LaunchWizardNav,
  isLaunchStep,
  type LaunchStepId,
} from "@/components/admin/LaunchWizardNav";
import { VoterAccessChoice } from "@/components/admin/VoterAccessChoice";
import { ResultsVisibilitySwitch, resultsVisibilityLabel } from "@/components/admin/ResultsVisibilitySwitch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  requiresEligibleVoters: boolean;
  registeredVoters?: number;
  /** ITCA, ECOMANSA and SoSHSA: may be open to all their students. */
  offersRosterChoice?: boolean;
  eligibleVoterCount?: number;
  _count?: { candidates: number; eligibleVoters: number };
  candidates?: CandidateRow[];
};

function openToAssociation(election: ElectionDetail | null) {
  return Boolean(election?.offersRosterChoice) && !election?.requiresEligibleVoters;
}

type RosterState = {
  count: number;
  preview: { matNumber: string; name?: string }[] | string[];
  invalidCount?: number;
};

type Step = LaunchStepId;
const STEPS = LAUNCH_STEPS;

const STEP_INDEX = Object.fromEntries(
  STEPS.map((wizardStep, index) => [wizardStep.id, index]),
) as Record<Step, number>;

type SavedWizardProgress = {
  step: Step;
  furthestStep: number;
};

function progressStorageKey(electionId: string) {
  return `election-watch:launch-progress:${electionId}`;
}

function readSavedProgress(electionId: string): SavedWizardProgress | null {
  try {
    const raw = window.localStorage.getItem(progressStorageKey(electionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWizardProgress>;
    if (
      !STEPS.some((wizardStep) => wizardStep.id === parsed.step) ||
      typeof parsed.furthestStep !== "number"
    ) {
      return null;
    }
    return {
      step: parsed.step as Step,
      furthestStep: Math.max(
        0,
        Math.min(STEPS.length - 1, Math.trunc(parsed.furthestStep)),
      ),
    };
  } catch {
    return null;
  }
}

function writeSavedProgress(
  electionId: string,
  progress: SavedWizardProgress,
) {
  try {
    window.localStorage.setItem(
      progressStorageKey(electionId),
      JSON.stringify(progress),
    );
  } catch {
    // The database-backed setup remains intact if browser storage is unavailable.
  }
}

function clearSavedProgress(electionId: string) {
  try {
    window.localStorage.removeItem(progressStorageKey(electionId));
  } catch {
    // Launch success must never depend on browser storage cleanup.
  }
}

function formatClosesAt(iso: string | null) {
  if (!iso) return "Not set";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function ElectionLaunchPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense fallback={<AdminPageLoading label="Loading launch…" />}>
      <ElectionLaunchWorkspace key={id} electionId={id} />
    </Suspense>
  );
}

function ElectionLaunchWorkspace({ electionId }: { electionId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [initialStep] = useState(() => searchParams.get("step"));

  const [election, setElection] = useState<ElectionDetail | null>(null);
  const [roster, setRoster] = useState<RosterState | null>(null);
  const [step, setStep] = useState<Step>("roster");
  const [furthestStep, setFurthestStep] = useState(0);
  const [progressReady, setProgressReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [closesLocal, setClosesLocal] = useState("");
  const [starting, setStarting] = useState(false);
  const [launchDialogOpen, setLaunchDialogOpen] = useState(false);
  const [showLaunchConfirmation, setShowLaunchConfirmation] = useState(false);
  const [launchConfirmation, setLaunchConfirmation] = useState("");
  const [launchError, setLaunchError] = useState<string | null>(null);

  const load = useCallback(async (opts?: { soft?: boolean }) => {
    const soft = Boolean(opts?.soft);
    // Soft refresh updates data in place and never blanks the wizard.
    if (!soft) {
      setLoading(true);
      setProgressReady(false);
    }
    setError(null);
    try {
      const [elRes, votersRes] = await Promise.all([
        api<{ election: ElectionDetail }>(`/api/admin/elections/${electionId}`),
        api<{
          count: number;
          preview: string[];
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

      if (!soft) {
        const fetchedCandidateCount =
          elRes.election.candidates?.length ??
          elRes.election._count?.candidates ??
          0;
        const openToAll = openToAssociation(elRes.election);
        const rosterComplete = openToAll || votersRes.count > 0;
        const detailsComplete =
          Boolean(elRes.election.closesAt) && fetchedCandidateCount > 0;
        const launchAvailable =
          elRes.election.status === "draft" &&
          rosterComplete &&
          detailsComplete &&
          !endTimeIsPast(elRes.election.closesAt);
        const maximumReachable = launchAvailable
          ? STEP_INDEX.start
          : detailsComplete && rosterComplete
            ? STEP_INDEX.review
            : rosterComplete
              ? STEP_INDEX.confirm
              : STEP_INDEX.roster;
        const defaultStep: Step =
          elRes.election.status !== "draft"
            ? "review"
            : detailsComplete && rosterComplete
              ? "review"
              : rosterComplete
                ? "confirm"
                : "roster";
        const saved = readSavedProgress(electionId);
        // Nothing had to be uploaded, so make sure the admin sees the choice once.
        const openingStep = openToAll && !saved ? "roster" : defaultStep;
        const restoredFurthest = Math.min(
          maximumReachable,
          Math.max(STEP_INDEX[defaultStep], saved?.furthestStep ?? 0),
        );
        const restoredStep = [initialStep, saved?.step].find(
          (candidate): candidate is Step =>
            isLaunchStep(candidate) && STEP_INDEX[candidate] <= restoredFurthest,
        ) ?? openingStep;

        setStep(elRes.election.status === "draft" ? restoredStep : "review");
        setFurthestStep(
          elRes.election.status === "draft"
            ? restoredFurthest
            : STEP_INDEX.start,
        );
        setProgressReady(true);
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load election",
      );
    } finally {
      if (!soft) setLoading(false);
    }
  }, [electionId, initialStep]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!progressReady) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("step") === step) return;
    params.set("step", step);
    router.replace(`?${params.toString()}${window.location.hash}`, {
      scroll: false,
    });
  }, [progressReady, router, step]);

  useEffect(() => {
    if (
      !progressReady ||
      !election ||
      election.id !== electionId ||
      election.status !== "draft"
    ) {
      return;
    }
    writeSavedProgress(
      electionId,
      { step, furthestStep } satisfies SavedWizardProgress,
    );
  }, [election, electionId, furthestStep, progressReady, step]);

  const rosterCount =
    roster?.count ??
    election?.eligibleVoterCount ??
    election?._count?.eligibleVoters ??
    0;
  const candidateCount =
    election?.candidates?.length ?? election?._count?.candidates ?? 0;
  const isDraft = election?.status === "draft";

  const partySummary = useMemo(() => {
    const summary = new Map<string, number>();
    for (const candidate of election?.candidates ?? []) {
      summary.set(candidate.party, (summary.get(candidate.party) ?? 0) + 1);
    }
    return [...summary.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [election?.candidates]);

  const openToAll = openToAssociation(election);
  const voterCount = openToAll ? (election?.registeredVoters ?? 0) : rosterCount;
  const voterCountLabel = openToAll ? "Registered voters" : "Eligible voters";
  const canAdvanceFromRoster = !savingAccess && (openToAll || rosterCount > 0);
  const canAdvanceFromConfirm =
    Boolean(election?.closesAt) && candidateCount > 0;
  const canStart =
    isDraft &&
    !savingVisibility &&
    canAdvanceFromRoster &&
    canAdvanceFromConfirm &&
    !endTimeIsPast(election?.closesAt ?? null);

  const stepPrerequisites: Record<Step, boolean> = {
    roster: true,
    confirm: canAdvanceFromRoster,
    review: canAdvanceFromRoster && canAdvanceFromConfirm,
    start: canStart,
  };

  function canNavigateTo(target: Step) {
    if (!isDraft) return target === "review";
    return stepPrerequisites[target] && STEP_INDEX[target] <= furthestStep;
  }

  function isStepCompleted(target: Step) {
    if (target === "roster") {
      return canAdvanceFromRoster && furthestStep > STEP_INDEX.roster;
    }
    if (target === "confirm") {
      return (
        canAdvanceFromRoster &&
        canAdvanceFromConfirm &&
        furthestStep > STEP_INDEX.confirm
      );
    }
    if (target === "review") {
      return canStart && furthestStep > STEP_INDEX.review;
    }
    return !isDraft;
  }

  function navigateTo(target: Step) {
    if (!stepPrerequisites[target]) return;
    const targetIndex = STEP_INDEX[target];
    setFurthestStep((current) => Math.max(current, targetIndex));
    setStep(target);
  }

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
      const response = await fetch(
        `/api/admin/elections/${electionId}/voters`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: form,
        },
      );
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
        count?: number;
        preview?: { matNumber: string; name?: string }[];
        invalidCount?: number;
      };
      if (!response.ok) {
        throw new Error(
          typeof json.error === "string" ? json.error : "Upload failed",
        );
      }

      setRoster({
        count: json.count ?? 0,
        preview: json.preview ?? [],
        invalidCount: json.invalidCount,
      });
      setElection((current) =>
        current
          ? {
              ...current,
              eligibleVoterCount:
                json.count ?? current.eligibleVoterCount,
              _count: {
                candidates:
                  current._count?.candidates ??
                  current.candidates?.length ??
                  0,
                eligibleVoters: json.count ?? 0,
              },
            }
          : current,
      );
      adminToast.success({
        title: "Roster uploaded",
        description: `${json.count?.toLocaleString() ?? 0} eligible voters`,
      });
      await load({ soft: true });
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Upload failed",
      );
    } finally {
      setBusy(false);
    }
  }

  function onFileInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void uploadFile(file);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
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
      const date = new Date(closesLocal);
      const response = await api<{ election: ElectionDetail }>(
        `/api/admin/elections/${electionId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ closesAt: date.toISOString() }),
        },
      );
      // Patch local state only so the wizard never remounts or flickers.
      setElection((current) =>
        current
          ? {
              ...current,
              ...response.election,
              candidates:
                response.election.candidates ?? current.candidates,
            }
          : response.election,
      );
      if (response.election.closesAt) {
        setClosesLocal(
          toLocalDateTimeValue(new Date(response.election.closesAt)),
        );
      }
      adminToast.success({
        title: "Schedule saved",
        description: "Voting end time updated",
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save end time",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveVoterAccess(usesRoster: boolean) {
    if (!isDraft || savingAccess || busy) return;
    setSavingAccess(true);
    setError(null);
    try {
      const { election: saved } = await api<{ election: ElectionDetail }>(
        `/api/admin/elections/${electionId}`,
        { method: "PATCH", json: { requiresEligibleVoters: usesRoster } },
      );
      setElection((current) =>
        current?.id === saved.id
          ? {
              ...current,
              requiresEligibleVoters: saved.requiresEligibleVoters,
              registeredVoters: saved.registeredVoters,
            }
          : current,
      );
      // Later steps must be reviewed again for the new group of voters.
      setFurthestStep(STEP_INDEX.roster);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Could not save who can vote",
      );
    } finally {
      setSavingAccess(false);
    }
  }

  async function saveResultsVisibility(showLive: boolean) {
    if (!isDraft || savingVisibility) return;
    setSavingVisibility(true);
    setError(null);
    try {
      const { election: savedElection } = await api<{ election: ElectionDetail }>(
        `/api/admin/elections/${electionId}`,
        { method: "PATCH", json: { showLiveResultsToPublic: showLive } },
      );
      setElection((current) =>
        current?.id === savedElection.id
          ? { ...current, showLiveResultsToPublic: savedElection.showLiveResultsToPublic }
          : current,
      );
      adminToast.success({ title: "Results visibility saved" });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save results visibility");
    } finally {
      setSavingVisibility(false);
    }
  }

  async function startElection(confirmation: string) {
    if (!canStart || !election || starting) return;
    const label = `${election.title} ${election.year}`;
    if (confirmation.trim() !== label) {
      setLaunchError(
        "The confirmation text does not match the election name.",
      );
      return;
    }

    setStarting(true);
    setError(null);
    setLaunchError(null);
    try {
      await api(`/api/admin/elections/${electionId}/status`, {
        method: "PATCH",
        json: {
          status: "open",
          confirmation,
          expectedShowLiveResultsToPublic: Boolean(election.showLiveResultsToPublic),
          expectedRequiresEligibleVoters: election.requiresEligibleVoters,
        },
      });
      clearSavedProgress(electionId);
      adminToast.success({
        title: "Election open",
        description: "Students can vote now and are being notified",
      });
      router.push("/admin/elections");
    } catch (startError) {
      const message =
        startError instanceof Error
          ? startError.message
          : "Could not start election";
      setError(message);
      setLaunchError(message);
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
        <p className="text-sm text-destructive">
          {error || "Election not found"}
        </p>
        <Link
          href="/admin/elections"
          className="text-sm font-semibold text-election-navy"
        >
          Back to elections
        </Link>
      </div>
    );
  }

  const launchConfirmationLabel = `${election.title} ${election.year}`;
  const launchConfirmationMatches =
    launchConfirmation.trim() === launchConfirmationLabel;

  return (
    <div className="mx-auto max-w-6xl pb-16">
      <header className="border-b border-border pb-6">
        <Link
          href="/admin/elections"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-election-navy"
        >
          <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
          Elections
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-election-navy md:text-3xl">
              Launch {election.title} {election.year}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
              Complete each setup step, review the election, and then open it
              for voting.
            </p>
          </div>
          <p className="pt-1 text-sm text-muted-foreground">
            Status:{" "}
            <span className="font-bold capitalize text-election-navy">
              {election.status}
            </span>
          </p>
        </div>
      </header>

      <div className="mt-7 md:grid md:grid-cols-[232px_minmax(0,1fr)] md:items-start md:gap-10">
        <LaunchWizardNav
          step={step}
          canReach={canNavigateTo}
          isComplete={isStepCompleted}
          onSelect={setStep}
          firstStepLabel={election.offersRosterChoice ? "Who can vote" : undefined}
        />

        <main className="min-w-0 max-w-3xl">
          {error ? (
            <p
              role="alert"
              className="mb-6 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          ) : null}

          {step === "roster" ? (
            <section aria-labelledby="roster-step-title">
              <StepHeading
                number={1}
                id="roster-step-title"
                title={
                  election.offersRosterChoice
                    ? "Choose who can vote"
                    : "Add the eligible voter roster"
                }
              >
                {openToAll ? (
                  "You can change this until the election starts."
                ) : (
                  <>
                    Upload an Excel file with columns{" "}
                    <strong>Student Name</strong> and <strong>MAT</strong>{" "}
                    (8-digit mat numbers).
                  </>
                )}
              </StepHeading>

              {election.offersRosterChoice ? (
                <div className="mt-7" aria-busy={savingAccess}>
                  <VoterAccessChoice
                    association={election.type || election.title}
                    usesRoster={election.requiresEligibleVoters}
                    disabled={!isDraft || savingAccess || busy}
                    onChange={(usesRoster) => void saveVoterAccess(usesRoster)}
                  />
                </div>
              ) : null}

              {openToAll ? (
                <div className="mt-5 flex items-center gap-2 border-y border-border py-4 text-election-navy">
                  <Users size={18} strokeWidth={ICON_STROKE} />
                  <p className="text-sm font-bold">
                    {voterCount.toLocaleString()} registered so far
                  </p>
                </div>
              ) : (
              <div className="mt-7 space-y-5">
                <label
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center transition-colors",
                    dragOver
                      ? "border-election-navy bg-[#F5F7FA]"
                      : "border-border bg-white hover:border-election-navy/50",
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
                    <Loader2
                      className="h-6 w-6 animate-spin text-election-navy"
                      strokeWidth={ICON_STROKE}
                    />
                  ) : (
                    <Upload
                      className="h-6 w-6 text-election-navy"
                      strokeWidth={ICON_STROKE}
                    />
                  )}
                  <div>
                    <p className="text-sm font-bold text-election-navy">
                      Drop spreadsheet here or browse
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      .xlsx preferred · replaces any previous roster
                    </p>
                  </div>
                </label>

                {rosterCount > 0 ? (
                  <div className="border-y border-border py-4">
                    <div className="flex items-center gap-2 text-election-success">
                      <Users size={18} strokeWidth={ICON_STROKE} />
                      <p className="text-sm font-bold">
                        {rosterCount.toLocaleString()} eligible voters
                      </p>
                    </div>
                    {roster?.invalidCount ? (
                      <p className="mt-1 text-xs text-amber-700">
                        {roster.invalidCount} row(s) skipped (invalid mat
                        length)
                      </p>
                    ) : null}
                    <ul className="mt-3 max-h-40 divide-y divide-border overflow-auto text-foreground/80">
                      {(roster?.preview ?? []).slice(0, 12).map((row) => {
                        const mat =
                          typeof row === "string" ? row : row.matNumber;
                        const name =
                          typeof row === "string" ? undefined : row.name;
                        return (
                          <li
                            key={mat}
                            className="flex justify-between gap-3 py-1.5 font-mono text-xs"
                          >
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
                  <div className="flex items-start gap-3 border-y border-border py-4 text-sm text-muted-foreground">
                    <FileSpreadsheet size={18} strokeWidth={ICON_STROKE} />
                    No roster yet. Upload one before continuing.
                  </div>
                )}
              </div>
              )}

              <WizardFooter>
                <span />
                <PrimaryButton
                  disabled={!canAdvanceFromRoster}
                  onClick={() => navigateTo("confirm")}
                >
                  Continue
                  <ArrowRight size={16} strokeWidth={ICON_STROKE} />
                </PrimaryButton>
              </WizardFooter>
            </section>
          ) : null}

          {step === "confirm" ? (
            <section aria-labelledby="confirm-step-title">
              <StepHeading
                number={2}
                id="confirm-step-title"
                title="Confirm schedule and candidates"
              >
                Verify when voting ends and confirm the candidate list. These
                details remain editable while the election is a draft.
              </StepHeading>

              <div className="mt-7 max-w-2xl space-y-7">
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-foreground">
                    Voting ends
                  </p>
                  <DateTimeField
                    label="Voting end time"
                    value={closesLocal}
                    onChange={setClosesLocal}
                    disabled={!isDraft || busy}
                  />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {isDraft ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveClosesAt()}
                        className="inline-flex h-10 items-center rounded-md border border-border bg-white px-4 text-sm font-bold text-election-navy transition-colors hover:bg-[#F5F7FA] disabled:opacity-40"
                      >
                        Save end time
                      </button>
                    ) : null}
                    <p className="text-xs text-muted-foreground">
                      Saved: {formatClosesAt(election.closesAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-5 border-y border-border py-4">
                  <div>
                    <p className="text-sm font-bold text-election-navy">
                      {candidateCount} candidates
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {partySummary
                        .map(([party, count]) => `${party}: ${count}`)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  <Link
                    href={`/admin/candidates?electionId=${encodeURIComponent(election.id)}&tab=view`}
                    className="shrink-0 text-sm font-bold text-election-navy underline-offset-2 hover:underline"
                  >
                    Edit candidates
                  </Link>
                </div>
              </div>

              <WizardFooter>
                <SecondaryButton onClick={() => setStep("roster")}>
                  <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
                  Back
                </SecondaryButton>
                <PrimaryButton
                  disabled={!canAdvanceFromConfirm}
                  onClick={() => navigateTo("review")}
                >
                  Continue to review
                  <ArrowRight size={16} strokeWidth={ICON_STROKE} />
                </PrimaryButton>
              </WizardFooter>
            </section>
          ) : null}

          {step === "review" ? (
            <section aria-labelledby="review-step-title">
              <StepHeading
                number={3}
                id="review-step-title"
                title="Review the election"
              >
                Verify the schedule,{" "}
                {election.offersRosterChoice ? "who can vote" : "voter roster"},
                candidates, and results visibility before continuing.
              </StepHeading>

              <dl className="mt-7 grid border-t border-border sm:grid-cols-2">
                <ReviewItem
                  label="Election"
                  value={`${election.title} ${election.year}`}
                />
                <ReviewItem label="Type" value={election.type} />
                <ReviewItem
                  label="Voting ends"
                  value={formatClosesAt(election.closesAt)}
                />
                {election.offersRosterChoice ? (
                  <ReviewItem
                    label="Who can vote"
                    value={
                      openToAll
                        ? `All ${election.type || election.title} students`
                        : "Students on the roster"
                    }
                  />
                ) : null}
                <ReviewItem
                  label={voterCountLabel}
                  value={voterCount.toLocaleString()}
                />
                <ReviewItem label="Candidates" value={String(candidateCount)} />
              </dl>

              <div className="mt-6 max-w-xl" aria-busy={savingVisibility}>
                {isDraft ? (
                  <ResultsVisibilitySwitch
                    showLive={Boolean(election.showLiveResultsToPublic)}
                    disabled={savingVisibility}
                    onChange={(showLive) => void saveResultsVisibility(showLive)}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Results visibility: {resultsVisibilityLabel(Boolean(election.showLiveResultsToPublic))}
                  </p>
                )}
              </div>

              <WizardFooter>
                {isDraft ? (
                  <SecondaryButton onClick={() => setStep("confirm")}>
                    <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
                    Back
                  </SecondaryButton>
                ) : (
                  <span />
                )}
                {isDraft ? (
                  <PrimaryButton
                    id="review-continue-button"
                    disabled={!canStart}
                    onClick={() => navigateTo("start")}
                  >
                    Continue to launch
                    <ArrowRight size={16} strokeWidth={ICON_STROKE} />
                  </PrimaryButton>
                ) : null}
              </WizardFooter>
            </section>
          ) : null}

          {step === "start" ? (
            <section aria-labelledby="launch-step-title">
              <StepHeading
                number={4}
                id="launch-step-title"
                title="Launch the election"
              />

              <dl className="mt-7 max-w-2xl space-y-4 border-t border-border pt-5">
                <LaunchDetail
                  label="Voting closes"
                  value={formatClosesAt(election.closesAt)}
                />
                <LaunchDetail
                  label={voterCountLabel}
                  value={voterCount.toLocaleString()}
                />
                <LaunchDetail
                  label="Candidates"
                  value={String(candidateCount)}
                />
                <LaunchDetail
                  label="Results visibility"
                  value={resultsVisibilityLabel(Boolean(election.showLiveResultsToPublic))}
                />
              </dl>

              <WizardFooter>
                <SecondaryButton
                  disabled={starting}
                  onClick={() => setStep("review")}
                >
                  <ArrowLeft size={16} strokeWidth={ICON_STROKE} />
                  Back
                </SecondaryButton>
                <PrimaryButton
                  id="launch-dialog-trigger"
                  aria-haspopup="dialog"
                  disabled={!canStart || starting}
                  onClick={() => {
                    setShowLaunchConfirmation(false);
                    setLaunchConfirmation("");
                    setLaunchError(null);
                    setLaunchDialogOpen(true);
                  }}
                >
                  Launch election
                </PrimaryButton>
              </WizardFooter>
            </section>
          ) : null}
        </main>
      </div>

      <Dialog
        open={launchDialogOpen}
        onOpenChange={(open) => {
          if (starting && !open) return;
          setLaunchDialogOpen(open);
        }}
      >
        <DialogContent
          className={cn(
            "max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md gap-0 overflow-y-auto rounded-2xl border-border p-0 shadow-[0_24px_64px_rgba(15,23,42,0.22)] sm:rounded-2xl",
            "[&>button]:right-3 [&>button]:top-3 [&>button]:rounded-md [&>button[data-state=open]]:bg-transparent",
          )}
          onCloseAutoFocus={(event) => {
            const returnTarget = document.getElementById(
              step === "review" ? "review-continue-button" : "launch-dialog-trigger",
            );
            if (returnTarget) {
              event.preventDefault();
              returnTarget.focus({ preventScroll: true });
            }
          }}
          onEscapeKeyDown={(event) => {
            if (starting) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (starting) event.preventDefault();
          }}
        >
          <div className="bg-gradient-to-b from-[#F4F7FB] to-white px-6 py-10 text-center md:px-8 md:py-12">
            <DialogTitle className="text-2xl font-extrabold tracking-tight text-election-navy">
              Start {launchConfirmationLabel}?
            </DialogTitle>
            <DialogDescription className="mx-auto mt-3 max-w-sm text-sm leading-relaxed">
              {openToAll
                ? `All ${election.type || election.title} students`
                : "Students on the roster"}{" "}
              will see this election and can vote until{" "}
              {formatClosesAt(election.closesAt)}. Candidates,{" "}
              {openToAll ? "who can vote" : "roster"}, and schedule cannot be
              changed after you start.
              <span className="mt-2 block font-semibold">
                {election.showLiveResultsToPublic
                  ? "Students will see unofficial counts as ballots are cast."
                  : "Students will see counts after you publish the official results."}
              </span>
            </DialogDescription>

            {showLaunchConfirmation ? (
              <form
                aria-busy={starting}
                className="mx-auto mt-7 max-w-sm space-y-3 text-left"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (launchConfirmationMatches) {
                    void startElection(launchConfirmation);
                  }
                }}
              >
                <Label htmlFor="launch-confirmation" className="leading-5">
                  Type <strong>{launchConfirmationLabel}</strong> to confirm
                </Label>
                <Input
                  id="launch-confirmation"
                  name="launch-confirmation"
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  value={launchConfirmation}
                  disabled={starting}
                  onChange={(event) => {
                    setLaunchConfirmation(event.target.value);
                    if (launchError) setLaunchError(null);
                  }}
                  className="h-11 border-border bg-white focus-visible:ring-election-navy"
                />
                {launchError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {launchError}
                  </p>
                ) : null}
                <PrimaryButton
                  type="submit"
                  className="w-full"
                  disabled={!canStart || !launchConfirmationMatches || starting}
                >
                  {starting ? (
                    <Loader2
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                      strokeWidth={ICON_STROKE}
                    />
                  ) : null}
                  {starting ? "Starting election…" : "Start election"}
                </PrimaryButton>
              </form>
            ) : (
              <button
                type="button"
                disabled={!canStart}
                onClick={() => setShowLaunchConfirmation(true)}
                className="group relative mx-auto mt-8 flex h-32 w-32 items-center justify-center rounded-full bg-election-navy text-xl font-extrabold tracking-tight text-white shadow-[0_16px_40px_rgba(22,43,90,0.28)] transition-colors hover:bg-election-navy-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-election-navy disabled:opacity-50"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full ring-4 ring-election-success/35 ring-offset-4 ring-offset-[#F4F7FB] transition-colors group-hover:ring-election-success/55"
                />
                Start
              </button>
            )}

            <button
              type="button"
              disabled={starting}
              onClick={() => {
                setLaunchDialogOpen(false);
                setStep("review");
              }}
              className="mt-6 text-sm font-semibold text-muted-foreground transition-colors hover:text-election-navy focus-visible:outline-election-navy disabled:opacity-50"
            >
              Back to review
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StepHeading({
  number,
  id,
  title,
  children,
}: {
  number: number;
  id: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
        Step {number} of {STEPS.length}
      </p>
      <h2
        id={id}
        className="mt-2 text-xl font-extrabold text-election-navy"
      >
        {title}
      </h2>
      {children && (
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {children}
        </p>
      )}
    </div>
  );
}

function WizardFooter({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
      {children}
    </div>
  );
}

function PrimaryButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md bg-election-navy px-5 text-sm font-bold text-white transition-colors hover:bg-election-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function SecondaryButton({
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-white px-4 text-sm font-bold text-election-navy transition-colors hover:bg-[#F5F7FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-border py-4 pr-6 sm:min-h-[78px]">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-bold text-election-navy">{value}</dd>
    </div>
  );
}

function LaunchDetail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[160px_1fr] sm:gap-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-bold text-election-navy">{value}</dd>
    </div>
  );
}

function endTimeIsPast(iso: string | null) {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return !Number.isNaN(time) && time <= Date.now();
}
