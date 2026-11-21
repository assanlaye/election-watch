"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import {
  ALL_FACULTIES,
  getAllMajors,
  getFacultyMajors,
  getMajorFaculty,
} from "@/marble-admin/admin/faculty";
import { Check, ChevronRight } from "lucide-react";

import { FileDropzone } from "@/components/ui/file-dropzone";
import { FloatingField } from "@/components/ui/floating-field";
import { PillArrowButton } from "@/components/ui/pill-arrow-button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { positions as POSITION_OPTIONS } from "@/data/mockData";
import { api, getStoredUser } from "@/lib/adminClient";
import {
  UNKNOWN_AVATAR,
  resolveCandidatePhotoUrl,
} from "@/lib/candidatePhotos";
import {
  ASSOCIATION_PARTIES,
  associationConfigFor,
  facultiesForElection,
  isAssociationElection,
  isIndependentParty,
  partiesForElection,
  canonicalizePosition,
  positionsForElection,
  positionsMatch,
  UTGSU_PARTIES,
} from "@/lib/electionRules";
import {
  PARTY_PREVIEW_COLORS,
  partyProfileSrc,
} from "@/marble-admin/admin/candidateFormUtils";

type Election = {
  id: string;
  title: string;
  year: string;
  type?: string;
  status?: string;
};

type Candidate = {
  id: string;
  name: string;
  position: string;
  party: string;
  gender: string;
  faculty: string;
  department: string;
  yearLevel: string;
  shortManifesto: string;
  manifesto: string;
  photoUrl: string | null;
  bannerImageUrl: string | null;
  manifestoPdfName: string | null;
  achievementsJson: string;
};

type Achievement = {
  year: string;
  tag: string;
  title: string;
  description: string;
};

type PartyCamp = {
  id: string;
  name: string;
  shortName?: string;
  color?: string;
  logoDataUrl?: string | null;
  isActive?: boolean;
};

const YEAR_LEVELS = ["2nd year", "3rd year", "4th year"] as const;
const GENDERS = ["Male", "Female"] as const;

const emptyAchievement = (): Achievement => ({
  year: "",
  tag: "",
  title: "",
  description: "",
});

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function fieldClass() {
  return "w-full rounded-xl border border-border bg-muted/40 px-3 py-2.5 text-sm outline-none transition focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-primary/10";
}

function labelClass() {
  return "mb-1.5 block text-xs font-semibold text-muted-foreground";
}

export default function CandidatesPage() {
  const searchParams = useSearchParams();
  const electionIdFromUrl = searchParams.get("electionId");
  const [tab, setTab] = useState<"add" | "view">("add");
  const [elections, setElections] = useState<Election[]>([]);
  const [electionId, setElectionId] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [partyCamps, setPartyCamps] = useState<PartyCamp[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isChair, setIsChair] = useState(false);
  const [search, setSearch] = useState("");
  const [partyFilter, setPartyFilter] = useState<string>("all");

  const [name, setName] = useState("");
  const [position, setPosition] = useState(POSITION_OPTIONS[0] ?? "President");
  const [faculty, setFaculty] = useState("");
  const [department, setDepartment] = useState("");
  const [yearLevel, setYearLevel] = useState<string>(YEAR_LEVELS[0]);
  const [gender, setGender] = useState<"Male" | "Female" | "">("");
  const [party, setParty] = useState<string>("");
  const [independentColor, setIndependentColor] = useState<string | null>(null);
  const [manifesto, setManifesto] = useState("");
  const [shortManifesto, setShortManifesto] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(null);
  const [manifestoPdfDataUrl, setManifestoPdfDataUrl] = useState<string | null>(
    null,
  );
  const [manifestoPdfName, setManifestoPdfName] = useState<string | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([
    emptyAchievement(),
  ]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  /** Pick a party card first, then fill that party's slate in the form. */
  const [addPhase, setAddPhase] = useState<"pick-party" | "form">("pick-party");
  /** Blocks accidental submit when Next swaps into the Achievements step. */
  const ignoreSubmitRef = useRef(false);

  const FORM_STEPS = [
    { id: 1 as const, label: "Details" },
    { id: 2 as const, label: "Manifesto" },
    { id: 3 as const, label: "Achievements" },
  ];

  useEffect(() => {
    setIsChair(
      getStoredUser()?.role === "chairman" ||
        getStoredUser()?.role === "unit_admin",
    );
  }, []);

  async function loadElections() {
    const res = await api<{ elections: Election[] }>("/api/admin/elections");
    setElections(res.elections);
    const preferred =
      electionIdFromUrl &&
      res.elections.some((el) => el.id === electionIdFromUrl)
        ? electionIdFromUrl
        : electionId || res.elections[0]?.id || "";
    if (preferred) setElectionId(preferred);
    if (electionIdFromUrl && preferred === electionIdFromUrl) {
      setTab("add");
    }
  }

  async function loadCandidates(id: string) {
    if (!id) return [] as Candidate[];
    const res = await api<{ candidates: Candidate[] }>(
      `/api/admin/candidates?electionId=${id}`,
    );
    setCandidates(res.candidates);
    return res.candidates;
  }

  async function loadPartyCamps(id: string) {
    if (!id) {
      setPartyCamps([]);
      return;
    }
    const res = await api<{ camps: PartyCamp[] }>(
      `/api/admin/camps?electionId=${id}`,
    );
    setPartyCamps(res.camps ?? []);
  }

  function resolvePartyAvatar(partyName: string) {
    const camp = partyCamps.find(
      (c) => c.name.trim().toLowerCase() === partyName.trim().toLowerCase(),
    );
    if (camp?.logoDataUrl?.trim()) return camp.logoDataUrl.trim();
    return partyProfileSrc(partyName);
  }

  useEffect(() => {
    loadElections().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionIdFromUrl]);

  useEffect(() => {
    loadCandidates(electionId).catch((e) => setError(e.message));
    loadPartyCamps(electionId).catch(() => setPartyCamps([]));
    setAddPhase("pick-party");
    setEditingId(null);
    setFormStep(1);
  }, [electionId]);

  const selectedElection = useMemo(
    () => elections.find((el) => el.id === electionId) ?? null,
    [elections, electionId],
  );

  const associationElection = isAssociationElection(selectedElection ?? {});
  const associationConfig = associationConfigFor(selectedElection ?? {});
  const lockedFaculty = associationConfig?.allowedFaculty ?? null;
  /** Active DB camps first; fall back to this election's party family only. */
  const campParties = useMemo(() => {
    const active = partyCamps
      .filter((c) => c.isActive !== false)
      .map((c) => c.name.trim())
      .filter(Boolean);
    if (active.length) return active;
    return partiesForElection(selectedElection ?? {});
  }, [partyCamps, selectedElection]);
  /** Only parties that exist as camps (Independent must be added on Parties). */
  const allowedParties = campParties;
  const slateParties = campParties;
  const partyOptions = useMemo(
    () =>
      allowedParties.map((value) => ({
        value,
        color:
          PARTY_PREVIEW_COLORS[value] ??
          partyCamps.find((c) => c.name === value)?.color ??
          (isIndependentParty(value)
            ? independentColor || "#64748B"
            : "#6B7280"),
      })),
    [allowedParties, independentColor, partyCamps],
  );
  const facultyOptions = useMemo(() => {
    const locked = facultiesForElection(selectedElection ?? {});
    return locked ?? ALL_FACULTIES;
  }, [selectedElection]);

  useEffect(() => {
    if (!selectedElection) return;
    const nextParties = partiesForElection(selectedElection);
    if (!nextParties.includes(party)) {
      setParty(nextParties[0] ?? "");
    }
    const locked = facultiesForElection(selectedElection)?.[0];
    if (locked) {
      setFaculty(locked);
      if (department && !getFacultyMajors(locked).includes(department)) {
        setDepartment("");
      }
    }
    if (partyFilter !== "all" && !nextParties.includes(partyFilter)) {
      setPartyFilter("all");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedElection?.id, selectedElection?.type, selectedElection?.title]);

  const majors = useMemo(
    () =>
      faculty
        ? getFacultyMajors(faculty)
        : lockedFaculty
          ? getFacultyMajors(lockedFaculty)
          : getAllMajors(),
    [faculty, lockedFaculty],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (partyFilter !== "all" && c.party !== partyFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.party.toLowerCase().includes(q) ||
        c.position.toLowerCase().includes(q) ||
        c.faculty.toLowerCase().includes(q)
      );
    });
  }, [candidates, search, partyFilter]);

  function normParty(value: string) {
    const v = value.trim().toLowerCase();
    const match = allowedParties.find((p) => p.toLowerCase() === v);
    if (match) return match;
    if (v === "coalition") return "Coalition";
    if (
      v.includes("blue") ||
      v.includes("innovation") ||
      v.includes("excellence")
    ) {
      return ASSOCIATION_PARTIES[1];
    }
    if (v.includes("red") || v.includes("dynamic") || v.includes("alliance")) {
      return ASSOCIATION_PARTIES[0];
    }
    return allowedParties[0] ?? partiesForElection(selectedElection ?? {})[0] ?? "";
  }

  function campColorForParty(partyName: string) {
    return (
      partyCamps.find((c) => c.name === partyName)?.color ||
      PARTY_PREVIEW_COLORS[partyName] ||
      "#64748B"
    );
  }

  function partyOwnsPosition(positionName: string, partyName: string) {
    const want = normParty(partyName);
    return candidates.some(
      (c) =>
        positionsMatch(c.position, positionName) &&
        normParty(c.party) === want &&
        c.id !== editingId,
    );
  }

  const positionOptions = useMemo(() => {
    const allowed = positionsForElection(
      selectedElection ?? {},
      POSITION_OPTIONS,
    );
    return allowed.map((p) => ({
      value: p,
      label: p,
      disabled: partyOwnsPosition(p, party),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    candidates,
    editingId,
    party,
    selectedElection?.type,
    selectedElection?.title,
  ]);

  const openPositions = useMemo(
    () => positionOptions.filter((o) => !o.disabled).map((o) => o.value),
    [positionOptions],
  );

  const electionSeats = useMemo(
    () =>
      positionsForElection(selectedElection ?? {}, POSITION_OPTIONS),
    [selectedElection?.type, selectedElection?.title],
  );

  function partyFilledCount(
    partyName: string,
    list: Candidate[] = candidates,
  ) {
    const want = normParty(partyName).toLowerCase();
    const filledSeats = new Set<string>();
    for (const c of list) {
      if (normParty(c.party).toLowerCase() !== want) continue;
      filledSeats.add(canonicalizePosition(c.position).toLowerCase());
    }
    return electionSeats.filter((pos) =>
      filledSeats.has(canonicalizePosition(pos).toLowerCase()),
    ).length;
  }

  function partySlateComplete(
    partyName: string,
    list: Candidate[] = candidates,
  ) {
    // Each Independent party camp allows exactly one candidate.
    if (isIndependentParty(partyName)) {
      return partyFilledCount(partyName, list) >= 1;
    }
    if (electionSeats.length === 0) return false;
    return partyFilledCount(partyName, list) >= electionSeats.length;
  }

  function beginPartySlate(partyName: string) {
    if (partySlateComplete(partyName)) return;
    const nextParty = normParty(partyName);
    setEditingId(null);
    setFormStep(1);
    setError(null);
    setMessage(null);
    setName("");
    setFaculty(lockedFaculty ?? "");
    setDepartment("");
    setYearLevel(YEAR_LEVELS[0]);
    setGender("");
    setManifesto("");
    setShortManifesto("");
    setPhotoUrl(null);
    setBannerImageUrl(null);
    setManifestoPdfDataUrl(null);
    setManifestoPdfName(null);
    setAchievements([emptyAchievement()]);
    setParty(nextParty);
    setIndependentColor(
      isIndependentParty(nextParty) ? campColorForParty(nextParty) : null,
    );
    const nextPosition =
      electionSeats.find(
        (p) =>
          !candidates.some(
            (c) =>
              positionsMatch(c.position, p) &&
              normParty(c.party) === nextParty,
          ),
      ) ?? "";
    setPosition(nextPosition);
    setAddPhase("form");
  }

  function backToPartyPicker() {
    setEditingId(null);
    setFormStep(1);
    setAddPhase("pick-party");
    setError(null);
  }

  /** Current seat stays valid while editing that nominee (testing + production). */
  function positionIsAssignable(positionName: string) {
    if (!positionName) return false;
    if (openPositions.some((p) => positionsMatch(p, positionName))) return true;
    if (!editingId) return false;
    const self = candidates.find((c) => c.id === editingId);
    return (
      Boolean(self) &&
      positionsMatch(self!.position, positionName) &&
      normParty(self!.party) === normParty(party)
    );
  }

  useEffect(() => {
    if (positionIsAssignable(position)) return;
    setPosition(openPositions[0] ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openPositions, position, party, editingId]);

  function seatTakenByParty(
    positionName: string,
    partyName: string,
    extraFill?: { position: string; party: string } | null,
  ) {
    if (
      extraFill &&
      positionsMatch(extraFill.position, positionName) &&
      normParty(extraFill.party) === normParty(partyName)
    ) {
      return true;
    }
    return candidates.some(
      (c) =>
        positionsMatch(c.position, positionName) &&
        normParty(c.party) === normParty(partyName) &&
        c.id !== editingId,
    );
  }

  /**
   * Stay on the active party slate after each add; only leave when that
   * party's seats are all filled (or the admin goes back to the picker).
   */
  function resetForm(opts?: {
    keepParty?: string;
    preferPosition?: string;
    justFilled?: { position: string; party: string } | null;
  }) {
    setEditingId(null);
    setFormStep(1);
    setName("");
    setFaculty(lockedFaculty ?? "");
    setDepartment("");
    setYearLevel(YEAR_LEVELS[0]);
    setGender("");
    setManifesto("");
    setShortManifesto("");
    setPhotoUrl(null);
    setBannerImageUrl(null);
    setManifestoPdfDataUrl(null);
    setManifestoPdfName(null);
    setAchievements([emptyAchievement()]);

    const nextParty = opts?.keepParty
      ? normParty(opts.keepParty)
      : slateParties[0] ?? allowedParties[0] ?? "";
    const justFilled = opts?.justFilled ?? null;

    setParty(nextParty);
    setIndependentColor(
      isIndependentParty(nextParty) ? campColorForParty(nextParty) : null,
    );

    const prefer = opts?.preferPosition;
    const preferStillOpen =
      Boolean(prefer) &&
      !seatTakenByParty(prefer!, nextParty, justFilled);

    const nextPosition = preferStillOpen
      ? prefer!
      : (electionSeats.find(
          (p) => !seatTakenByParty(p, nextParty, justFilled),
        ) ??
        POSITION_OPTIONS.find(
          (p) => !seatTakenByParty(p, nextParty, justFilled),
        ) ??
        "");
    setPosition(nextPosition);
  }

  function startEdit(c: Candidate) {
    setEditingId(c.id);
    setAddPhase("form");
    setFormStep(1);
    setName(c.name);
    setPosition(c.position);
    setFaculty(c.faculty || "");
    setDepartment(c.department || "");
    setYearLevel(c.yearLevel || YEAR_LEVELS[0]);
    setGender(
      c.gender === "Female" || c.gender === "Male" ? c.gender : "",
    );
    setParty(normParty(c.party));
    if (lockedFaculty) setFaculty(lockedFaculty);
    setManifesto(c.manifesto || "");
    setShortManifesto(c.shortManifesto || "");
    setPhotoUrl(resolveCandidatePhotoUrl(c.name, c.photoUrl));
    setBannerImageUrl(c.bannerImageUrl);
    setManifestoPdfName(c.manifestoPdfName);
    setManifestoPdfDataUrl(null);
    try {
      const parsed = JSON.parse(c.achievementsJson || "[]") as Achievement[];
      setAchievements(
        Array.isArray(parsed) && parsed.length
          ? parsed.map((a) => ({
              year: a.year || "",
              tag: a.tag || "",
              title: a.title || "",
              description: a.description || "",
            }))
          : [emptyAchievement()],
      );
    } catch {
      setAchievements([emptyAchievement()]);
    }
    setTab("add");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goNextStep() {
    setError(null);
    if (formStep === 1) {
      if (!name.trim()) {
        setError("Enter the candidate name to continue.");
        return;
      }
      if (gender !== "Male" && gender !== "Female") {
        setError("Select Male or Female to continue.");
        return;
      }
      if (!position || !positionIsAssignable(position)) {
        setError(
          openPositions.length === 0 && !editingId
            ? `${party} already has a nominee for every position.`
            : `Pick a position that ${party} has not already filled (one candidate per party per seat).`,
        );
        return;
      }
      if (partyOwnsPosition(position, party)) {
        setError(
          `${party} already has a candidate for ${position}. Choose another position or the other party.`,
        );
        return;
      }
      ignoreSubmitRef.current = true;
      setFormStep(2);
      window.setTimeout(() => {
        ignoreSubmitRef.current = false;
      }, 0);
      return;
    }
    if (formStep === 2) {
      ignoreSubmitRef.current = true;
      setFormStep(3);
      window.setTimeout(() => {
        ignoreSubmitRef.current = false;
      }, 0);
    }
  }

  async function onSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (ignoreSubmitRef.current) return;
    if (formStep !== 3) {
      goNextStep();
      return;
    }
    if (!isChair) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (!position || !positionIsAssignable(position)) {
        setError(
          `Pick a free position for ${party}. Each party may nominate only one candidate per seat.`,
        );
        setBusy(false);
        return;
      }
      if (partyOwnsPosition(position, party)) {
        setError(
          `${party} already has a candidate for ${position}. Each party may nominate only one candidate per seat.`,
        );
        setBusy(false);
        return;
      }

      const cleanAchievements = achievements
        .map((a) => ({
          year: a.year.trim(),
          tag: a.tag.trim(),
          title: a.title.trim(),
          description: a.description.trim(),
        }))
        .filter((a) => a.year && a.title && a.description);

      if (gender !== "Male" && gender !== "Female") {
        setError("Select Male or Female.");
        setBusy(false);
        return;
      }

      // Media-route URLs are display-only — never write them back over stored bytes.
      const isMediaRoute = (v: string | null | undefined) =>
        Boolean(v && (v.startsWith("/api/") || v.startsWith("http")));
      const payload = {
        electionId,
        name,
        position,
        faculty: lockedFaculty ?? faculty,
        department,
        party,
        gender,
        independentColor: isIndependentParty(party)
          ? independentColor || campColorForParty(party)
          : null,
        yearLevel,
        manifesto,
        shortManifesto: shortManifesto || manifesto.slice(0, 180),
        ...(photoUrl && !isMediaRoute(photoUrl) ? { photoUrl } : {}),
        ...(bannerImageUrl && !isMediaRoute(bannerImageUrl)
          ? { bannerImageUrl }
          : {}),
        ...(manifestoPdfDataUrl && !isMediaRoute(manifestoPdfDataUrl)
          ? { manifestoPdfDataUrl, manifestoPdfName }
          : {}),
        achievementsJson: JSON.stringify(cleanAchievements),
      };

      if (editingId) {
        await api(`/api/admin/candidates/${editingId}`, {
          method: "PATCH",
          json: payload,
        });
        setMessage("Candidate updated.");
        resetForm();
        await loadCandidates(electionId);
        setAddPhase("pick-party");
        setTab("view");
      } else {
        const savedParty = party;
        await api("/api/admin/candidates", {
          method: "POST",
          json: payload,
        });
        const updated = await loadCandidates(electionId);
        setTab("add");
        if (isIndependentParty(savedParty)) {
          setMessage(
            `${savedParty} filled (1/1). Add another Independent on Parties, or pick another party.`,
          );
          resetForm();
          setAddPhase("pick-party");
        } else if (partySlateComplete(savedParty, updated)) {
          setMessage(
            `${savedParty} slate complete (${electionSeats.length}/${electionSeats.length} seats). Pick another party.`,
          );
          resetForm();
          setAddPhase("pick-party");
        } else {
          const filled = partyFilledCount(savedParty, updated);
          setMessage(
            `${savedParty} candidate added (${filled}/${electionSeats.length} seats). Continue this slate.`,
          );
          resetForm({
            keepParty: savedParty,
            justFilled: { position, party: savedParty },
          });
          setAddPhase("form");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    if (!isChair) return;
    setError(null);
    setMessage(null);
    try {
      await api(`/api/admin/candidates/${id}`, { method: "DELETE" });
      setMessage("Candidate deleted.");
      await loadCandidates(electionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
      // Candidate may already be gone if audit logging failed after delete.
      await loadCandidates(electionId).catch(() => undefined);
    }
  }

  return (
    <div className="space-y-4">
      {selectedElection?.status === "open" ? (
        <p className="rounded-2xl border border-election-navy/15 bg-[#EEF1F6] px-4 py-3 text-sm text-election-navy">
          Testing build: voting is open, but you can still add or edit
          candidates on this branch.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-3 shadow-card">
        <div className="min-w-[200px] flex-1">
          <SearchableSelect
            label="Election roster"
            value={electionId}
            onChange={(next) => {
              setElectionId(next);
              setMessage(null);
            }}
            options={elections.map((el) => ({
              value: el.id,
              label: `${el.title} ${el.year}${
                el.status ? ` · ${el.status}` : ""
              }`,
            }))}
            placeholder="Select election"
          />
        </div>
        <div className="min-w-[160px] flex-[0.7]">
          <SearchableSelect
            label="Party"
            value={partyFilter}
            onChange={setPartyFilter}
            searchable={false}
            options={[
              { value: "all", label: "All parties" },
              ...allowedParties.map((p) => ({ value: p, label: p })),
            ]}
            placeholder="Filter by party"
          />
        </div>
        <div className="relative min-w-[220px] flex-[1.2]">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate, position, faculty"
            className={fieldClass()}
          />
        </div>
      </div>

      <div className="-mx-3 border-b border-border bg-card md:-mx-6">
        <div className="flex">
          {(
            [
              {
                id: "add" as const,
                label: editingId ? "Update Candidate" : "Add Candidate",
              },
              { id: "view" as const, label: "View Candidates" },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "view") {
                    setEditingId(null);
                  }
                  if (item.id === "add" && !editingId) {
                    setAddPhase("pick-party");
                    setFormStep(1);
                  }
                  setTab(item.id);
                }}
                className={`relative flex flex-1 items-center justify-center py-3.5 text-base font-semibold transition ${
                  active
                    ? "text-election-navy"
                    : "text-muted-foreground hover:text-election-navy/70"
                }`}
              >
                {item.label}
                {active ? (
                  <span className="absolute bottom-0 left-1/2 h-[3.5px] w-[4.5rem] -translate-x-1/2 rounded-t-full bg-election-navy" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p className="text-sm font-semibold text-destructive">{error}</p>
      ) : null}
      {message ? (
        <p className="text-sm font-semibold text-election-success">{message}</p>
      ) : null}

      {tab === "add" && isChair && !editingId && addPhase === "pick-party" ? (
        <div className="space-y-4 rounded-3xl border border-border bg-card p-4 shadow-card md:p-6">
          <div>
            <h3 className="text-base font-extrabold text-election-navy">
              Choose a party slate
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Add every seat for one party, then return here. Independent
              parties (from Parties) take one candidate each. Finished cards
              are greyed out.
            </p>
          </div>
          {slateParties.length === 0 ? (
            <p className="rounded-2xl border border-border bg-muted/40 px-4 py-6 text-sm text-muted-foreground">
              No parties yet. Open Parties to seed this election&apos;s defaults
              (Alliance/Coalition for UTGSU; Team Dynamic / Innovation and
              Excellence for ITCA; Team Red/Blue for other associations) or
              add an Independent.
            </p>
          ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {slateParties.map((partyName) => {
              const independent = isIndependentParty(partyName);
              const complete = partySlateComplete(partyName);
              const filled = partyFilledCount(partyName);
              const color = campColorForParty(partyName);
              const avatar = independent
                ? null
                : resolvePartyAvatar(partyName);
              return (
                <button
                  key={partyName}
                  type="button"
                  disabled={complete}
                  onClick={() => beginPartySlate(partyName)}
                  className={`relative flex min-h-[140px] flex-col items-start justify-between rounded-3xl border p-5 text-left transition ${
                    complete
                      ? "cursor-not-allowed border-border bg-[#EEF0F4] opacity-60 grayscale"
                      : "border-border bg-white hover:border-election-navy/30 hover:shadow-md"
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatar}
                          alt={`${partyName} profile`}
                          className="h-12 w-12 shrink-0 rounded-2xl border border-black/5 object-cover shadow-sm"
                        />
                      ) : (
                        <span
                          className="grid h-12 w-12 shrink-0 place-content-center rounded-2xl border border-black/5 text-[10px] font-bold uppercase text-white shadow-sm"
                          style={{ backgroundColor: color }}
                          aria-hidden
                        >
                          {independent ? "IND" : null}
                        </span>
                      )}
                      <div>
                        <p className="text-lg font-extrabold text-election-navy">
                          {partyName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {independent
                            ? `${filled}/1 candidate`
                            : `${filled}/${electionSeats.length || "—"} seats filled`}
                        </p>
                      </div>
                    </div>
                    {complete ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D8DEE8] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#5B657A]">
                        <Check size={12} strokeWidth={2.75} />
                        Done
                      </span>
                    ) : (
                      <span className="text-sm font-bold text-election-navy">
                        Add
                      </span>
                    )}
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground">
                    {complete
                      ? independent
                        ? "This Independent already has its one candidate."
                        : "This party already has a nominee for every seat."
                      : independent
                        ? "Add the single candidate for this Independent party."
                        : `Click to add ${partyName} candidates.`}
                  </p>
                </button>
              );
            })}
          </div>
          )}
          {slateParties.length > 0 &&
          slateParties.every((p) => partySlateComplete(p)) ? (
            <p className="rounded-2xl border border-election-success/20 bg-[#F0FAF4] px-4 py-3 text-sm font-semibold text-election-success">
              All party slots are filled. Add another Independent on Parties if
              needed, or review under View Candidates.
            </p>
          ) : null}
        </div>
      ) : null}

      {tab === "add" && isChair && (editingId || addPhase === "form") ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit(e);
          }}
          className="space-y-5 rounded-3xl border border-border bg-card p-4 shadow-card md:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {FORM_STEPS.map((step, index) => {
                const active = formStep === step.id;
                const done = formStep > step.id;
                return (
                  <div
                    key={step.id}
                    className="flex items-center gap-1.5 sm:gap-2"
                  >
                    {index > 0 ? (
                      <ChevronRight
                        size={16}
                        strokeWidth={2.25}
                        className="shrink-0 text-[#C4C9D4]"
                        aria-hidden
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        if (step.id < formStep) setFormStep(step.id);
                      }}
                      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
                        active
                          ? "border-election-navy bg-election-navy text-white shadow-sm"
                          : done
                            ? "border-[rgba(22,43,90,0.18)] bg-white text-election-navy"
                            : "border-[#E4E7EE] bg-white text-[#8B93A7]"
                      }`}
                    >
                      {done ? (
                        <Check
                          size={16}
                          strokeWidth={2.75}
                          className="shrink-0 text-election-navy"
                          aria-hidden
                        />
                      ) : (
                        <span
                          className={`grid h-5 w-5 shrink-0 place-content-center rounded-full text-[11px] font-bold ${
                            active
                              ? "bg-white/20 text-white"
                              : "border border-[#D5DAE4] bg-transparent text-[#8B93A7]"
                          }`}
                        >
                          {step.id}
                        </span>
                      )}
                      {step.label}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex min-w-[200px] flex-1 items-center justify-end gap-3 sm:min-w-[240px] sm:flex-none">
              {formStep > 1 ? (
                <button
                  type="button"
                  aria-label="Back"
                  className="grid h-12 w-12 shrink-0 place-content-center rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy transition hover:bg-[#E4E8F0]"
                  onClick={() => {
                    setError(null);
                    setFormStep((s) => (s === 3 ? 2 : 1));
                  }}
                >
                  <span className="text-lg font-bold leading-none">‹</span>
                </button>
              ) : !editingId ? (
                <button
                  type="button"
                  className="rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] px-4 py-2.5 text-sm font-bold text-election-navy"
                  onClick={backToPartyPicker}
                >
                  Back to parties
                </button>
              ) : null}
              {editingId ? (
                <button
                  type="button"
                  className="rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] px-4 py-2.5 text-sm font-bold text-election-navy"
                  onClick={() => {
                    resetForm();
                    setAddPhase("pick-party");
                    setTab("view");
                  }}
                >
                  Cancel Edit
                </button>
              ) : null}
              {formStep < 3 ? (
                <button
                  key="wizard-next"
                  type="button"
                  onClick={goNextStep}
                  className="inline-flex h-12 min-w-[120px] items-center justify-center rounded-full bg-election-navy px-5 text-sm font-bold text-white transition hover:opacity-95"
                >
                  Next
                </button>
              ) : (
                <button
                  key="wizard-save"
                  type="button"
                  disabled={busy}
                  onClick={() => void onSubmit()}
                  className="inline-flex h-12 min-w-[140px] items-center justify-center rounded-full bg-election-navy px-5 text-sm font-bold text-white transition hover:opacity-95 disabled:pointer-events-none disabled:opacity-70"
                >
                  {busy
                    ? "Saving…"
                    : editingId
                      ? "Update Candidate"
                      : "Add Candidate"}
                </button>
              )}
            </div>
          </div>

          {formStep === 1 ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-election-navy">
                  {editingId ? "Candidate details" : `${party} candidate`}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {editingId
                    ? allowedParties.length >= 2
                      ? `One ${allowedParties[0]} and one ${allowedParties[1]} nominee per position — not two from the same party.`
                      : "One nominee per party per position — not two from the same party."
                    : `Adding for ${party} · ${partyFilledCount(party)}/${electionSeats.length} seats filled. Finish this slate, then return to pick the other party.`}
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <FloatingField
                  label="Candidate name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Candidate name"
                  required
                />
                <SearchableSelect
                  label="Position"
                  value={position}
                  onChange={setPosition}
                  disabled={openPositions.length === 0}
                  placeholder={
                    openPositions.length === 0
                      ? `${party} already filled every position`
                      : "Select position"
                  }
                  emptyText={`${party} already nominated for every listed seat`}
                  options={positionOptions}
                />
                <div className="space-y-1.5">
                  <SearchableSelect
                    label="Select Faculty"
                    value={faculty}
                    onChange={(next) => {
                      if (lockedFaculty) {
                        setFaculty(lockedFaculty);
                        return;
                      }
                      setFaculty(next);
                      if (
                        department &&
                        next &&
                        !getFacultyMajors(next).includes(department)
                      ) {
                        setDepartment("");
                      }
                    }}
                    placeholder="Select Faculty"
                    disabled={associationElection}
                    options={facultyOptions.map((f) => ({
                      value: f,
                      label: f,
                    }))}
                  />
                  {associationConfig ? (
                    <p className="text-xs text-muted-foreground">
                      {associationConfig.code} candidates must be from{" "}
                      {associationConfig.allowedFaculty} only.
                    </p>
                  ) : null}
                </div>
                <SearchableSelect
                  label="Select Major"
                  value={department}
                  onChange={(major) => {
                    setDepartment(major);
                    if (lockedFaculty) {
                      setFaculty(lockedFaculty);
                      return;
                    }
                    if (!faculty && major) setFaculty(getMajorFaculty(major));
                  }}
                  placeholder="Select Major"
                  options={majors.map((m) => ({
                    value: m,
                    label: m,
                  }))}
                />
                <SearchableSelect
                  label="Year Level"
                  value={yearLevel}
                  onChange={setYearLevel}
                  searchable={false}
                  options={YEAR_LEVELS.map((y) => ({
                    value: y,
                    label: y,
                  }))}
                />
                <SearchableSelect
                  label="Gender"
                  value={gender}
                  onChange={(next) =>
                    setGender(next as "Male" | "Female")
                  }
                  searchable={false}
                  placeholder="Select gender"
                  options={GENDERS.map((g) => ({
                    value: g,
                    label: g,
                  }))}
                />
                {editingId ? (
                  <SearchableSelect
                    label="Party"
                    value={party}
                    onChange={(next) => {
                      const nextParty = normParty(next);
                      setParty(nextParty);
                      if (position && partyOwnsPosition(position, nextParty)) {
                        const nextOpen =
                          electionSeats.find(
                            (p) =>
                              !positionsMatch(p, position) &&
                              !candidates.some(
                                (c) =>
                                  positionsMatch(c.position, p) &&
                                  normParty(c.party) === nextParty &&
                                  c.id !== editingId,
                              ),
                          ) ?? "";
                        setPosition(nextOpen);
                      }
                    }}
                    searchable={false}
                    options={partyOptions.map((p) => ({
                      value: p.value,
                      label: p.value,
                      icon: (
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-black/10"
                          style={{ backgroundColor: p.color }}
                        />
                      ),
                    }))}
                  />
                ) : (
                  <div>
                    <span className={labelClass()}>Party</span>
                    <div className="flex h-[46px] items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 text-sm font-semibold text-election-navy">
                      {resolvePartyAvatar(party) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolvePartyAvatar(party)!}
                          alt=""
                          className="h-6 w-6 rounded-md object-cover"
                        />
                      ) : (
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-black/10"
                          style={{
                            backgroundColor: campColorForParty(party),
                          }}
                        />
                      )}
                      {party}
                      <span className="ml-auto text-xs font-medium text-muted-foreground">
                        {isIndependentParty(party)
                          ? "1 candidate only"
                          : "Locked for this slate"}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <FileDropzone
                  label="Upload Candidate Banner"
                  accept="image/png,image/jpeg,image/webp"
                  hint="Only PNG, JPG, WEBP files are supported"
                  fileName={bannerImageUrl ? "Banner selected" : null}
                  onFile={(file) => {
                    void readFileAsDataUrl(file).then(setBannerImageUrl);
                  }}
                  preview={
                    bannerImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={bannerImageUrl}
                        alt=""
                        className="h-28 w-full rounded-xl object-cover"
                      />
                    ) : null
                  }
                />
                <FileDropzone
                  label="Upload Candidate Photo"
                  accept="image/png,image/jpeg,image/webp"
                  hint="Only PNG, JPG, WEBP files are supported. Default silhouette used if skipped."
                  fileName={photoUrl ? "Photo selected" : "Default avatar"}
                  onFile={(file) => {
                    void readFileAsDataUrl(file).then(setPhotoUrl);
                  }}
                  preview={
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photoUrl || UNKNOWN_AVATAR}
                        alt=""
                        className="h-12 w-12 rounded-full object-cover bg-[#d8d8d8]"
                      />
                      <span className="text-xs text-muted-foreground">
                        {photoUrl
                          ? "Photo ready"
                          : "No upload — default avatar will be used"}
                      </span>
                    </div>
                  }
                />
              </div>
            </div>
          ) : null}

          {formStep === 2 ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-election-navy">
                  Manifesto
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Platform text and optional PDF for {name || "this candidate"}.
                </p>
              </div>
              <FileDropzone
                label="Upload Manifesto (PDF)"
                accept="application/pdf"
                hint="Only PDF files are supported"
                fileName={manifestoPdfName}
                onFile={(file) => {
                  void readFileAsDataUrl(file).then((dataUrl) => {
                    setManifestoPdfDataUrl(dataUrl);
                    setManifestoPdfName(file.name);
                  });
                }}
              />
              <div>
                <label className={labelClass()}>Manifesto text</label>
                <textarea
                  className={`${fieldClass()} min-h-36`}
                  value={manifesto}
                  onChange={(e) => setManifesto(e.target.value)}
                  placeholder="Paste or type manifesto text here"
                />
              </div>
              <div>
                <label className={labelClass()}>Short manifesto</label>
                <textarea
                  className={`${fieldClass()} min-h-20`}
                  value={shortManifesto}
                  onChange={(e) => setShortManifesto(e.target.value)}
                  placeholder="One-line summary for cards"
                />
              </div>
            </div>
          ) : null}

          {formStep === 3 ? (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-election-navy">
                  Achievements
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Timeline milestones, then save the candidate.
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-muted/20 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Achievements Timeline Entries
                  </p>
                  <button
                    type="button"
                    className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold"
                    onClick={() =>
                      setAchievements((current) => [
                        ...current,
                        emptyAchievement(),
                      ])
                    }
                  >
                    Add Milestone
                  </button>
                </div>
                <div className="space-y-3">
                  {achievements.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-border bg-card p-3"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Milestone {index + 1}
                        </p>
                        <button
                          type="button"
                          className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                          onClick={() =>
                            setAchievements((current) => {
                              const next = current.filter((_, i) => i !== index);
                              return next.length ? next : [emptyAchievement()];
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid gap-2 md:grid-cols-2">
                        <input
                          className={fieldClass()}
                          placeholder="Year (e.g. 2024)"
                          value={item.year}
                          onChange={(e) =>
                            setAchievements((current) =>
                              current.map((row, i) =>
                                i === index
                                  ? { ...row, year: e.target.value }
                                  : row,
                              ),
                            )
                          }
                        />
                        <input
                          className={fieldClass()}
                          placeholder="Tag (e.g. CAMPUS IMPACT)"
                          value={item.tag}
                          onChange={(e) =>
                            setAchievements((current) =>
                              current.map((row, i) =>
                                i === index
                                  ? { ...row, tag: e.target.value }
                                  : row,
                              ),
                            )
                          }
                        />
                        <input
                          className={`${fieldClass()} md:col-span-2`}
                          placeholder="Milestone title"
                          value={item.title}
                          onChange={(e) =>
                            setAchievements((current) =>
                              current.map((row, i) =>
                                i === index
                                  ? { ...row, title: e.target.value }
                                  : row,
                              ),
                            )
                          }
                        />
                        <textarea
                          className={`${fieldClass()} min-h-20 md:col-span-2`}
                          placeholder="Milestone description"
                          value={item.description}
                          onChange={(e) =>
                            setAchievements((current) =>
                              current.map((row, i) =>
                                i === index
                                  ? { ...row, description: e.target.value }
                                  : row,
                              ),
                            )
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </form>
      ) : null}

      {tab === "view" ? (
        <section className="rounded-3xl border border-border bg-card p-4 shadow-card md:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">
              {selectedElection
                ? `${selectedElection.title} ${selectedElection.year}`
                : "Candidates"}
            </h2>
            <p className="text-xs font-semibold text-muted-foreground">
              {filtered.length} shown
            </p>
          </div>
          {candidates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-10 text-center">
              <p className="text-sm font-bold text-election-navy">
                No candidates for this election yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Each election has its own roster. Switch to Add Candidate to
                build this list.
              </p>
              {isChair ? (
                <div className="mx-auto mt-4 max-w-xs">
                  <PillArrowButton
                    label="Add first candidate"
                    compact
                    onClick={() => setTab("add")}
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    <th className="pb-3 pr-2">Candidate</th>
                    <th className="pb-3 pr-2">Position</th>
                    <th className="pb-3 pr-2">Party</th>
                    <th className="pb-3 pr-2">Faculty</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c, index) => {
                    const partyLabel = c.party?.trim() || "—";
                    const color =
                      PARTY_PREVIEW_COLORS[partyLabel] ?? "#64748b";
                    const portrait = resolveCandidatePhotoUrl(
                      c.name,
                      c.photoUrl,
                    );
                    const isLast = index === filtered.length - 1;
                    return (
                      <tr
                        key={c.id}
                        className={
                          isLast ? undefined : "border-b border-border/70"
                        }
                      >
                        <td className="py-3 pr-2">
                          <div className="flex items-center gap-2.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={portrait}
                              alt=""
                              className="h-10 w-10 rounded-full object-cover bg-[#d8d8d8] ring-2 ring-white"
                            />
                            <div>
                              <p className="font-semibold">{c.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {c.yearLevel || "—"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-2">{c.position}</td>
                        <td className="py-3 pr-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            {partyLabel}
                          </span>
                        </td>
                        <td className="py-3 pr-2 text-muted-foreground">
                          {c.faculty || "—"}
                        </td>
                        <td className="py-3 text-right">
                          {isChair ? (
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold"
                                onClick={() => startEdit(c)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="rounded-lg border border-destructive/30 px-2.5 py-1 text-xs font-semibold text-destructive"
                                onClick={() => void onDelete(c.id)}
                              >
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
