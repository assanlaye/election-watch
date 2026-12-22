"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ICON_STROKE } from "@/lib/iconography";
import { useSearchParams } from "next/navigation";

import { AdminPageLoading } from "@/components/AdminPageLoading";

import {
  ALL_FACULTIES,
  getAllMajors,
  getFacultyMajors,
  getMajorFaculty,
} from "@/marble-admin/admin/faculty";
import {
  Check,
  ChevronLeft,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { FileDropzone } from "@/components/ui/file-dropzone";
import { FloatingField } from "@/components/ui/floating-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { positions as POSITION_OPTIONS } from "@/data/mockData";
import { api, getStoredUser } from "@/lib/adminClient";
import {
  readAdminViewCache,
  writeAdminViewCache,
} from "@/lib/adminViewCache";
import { adminToast } from "@/lib/adminToast";
import { resolveCandidatePhotoUrl } from "@/lib/candidatePhotos";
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
import { cn } from "@/lib/utils";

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
  return "w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground hover:border-election-navy/30 focus:border-election-navy/50 focus:ring-2 focus:ring-election-navy/15";
}

function labelClass() {
  return "mb-1 block text-sm font-medium text-foreground";
}

function fieldHintClass() {
  return "mt-0.5 mb-1.5 text-xs leading-relaxed text-muted-foreground";
}

function stepHeading(title: string, description: string) {
  return (
    <div className="space-y-1">
      <h3 className="text-base font-semibold tracking-tight text-election-navy">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function CandidatesPageInner() {
  const searchParams = useSearchParams();
  const electionIdFromUrl = searchParams.get("electionId");
  const tabFromUrl = searchParams.get("tab");
  const [tab, setTab] = useState<"add" | "view">(
    tabFromUrl === "view" ? "view" : "add",
  );
  const cachedElections = readAdminViewCache<Election[]>("elections-options");
  const initialElectionId = electionIdFromUrl ?? "";
  const cachedCandidates = initialElectionId
    ? readAdminViewCache<Candidate[]>(`candidates:${initialElectionId}`)
    : null;
  const cachedCamps = initialElectionId
    ? readAdminViewCache<PartyCamp[]>(`camps:${initialElectionId}`)
    : null;
  const [elections, setElections] = useState<Election[]>(cachedElections ?? []);
  const [electionId, setElectionId] = useState(initialElectionId);
  const [candidates, setCandidates] = useState<Candidate[]>(
    cachedCandidates ?? [],
  );
  const [partyCamps, setPartyCamps] = useState<PartyCamp[]>(cachedCamps ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isChair, setIsChair] = useState(false);
  const [electionsReady, setElectionsReady] = useState(Boolean(cachedElections));
  const [slateReady, setSlateReady] = useState(
    Boolean(cachedCandidates && cachedCamps),
  );
  const electionIdRef = useRef(electionId);
  electionIdRef.current = electionId;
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
  const [existingPhoto, setExistingPhoto] = useState<string | null>(null);
  const [photoChange, setPhotoChange] = useState<string | null>();
  const [photoReading, setPhotoReading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoReadId = useRef(0);
  const photoUrl = photoChange === undefined ? existingPhoto : photoChange;
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(null);
  const [manifestoPdfDataUrl, setManifestoPdfDataUrl] = useState<string | null>(
    null,
  );
  const [manifestoPdfName, setManifestoPdfName] = useState<string | null>(null);
  const [manifestoPdfSize, setManifestoPdfSize] = useState<number | null>(null);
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
    writeAdminViewCache("elections-options", res.elections);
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
    setElectionsReady(true);
  }

  async function loadCandidates(id: string) {
    if (!id) return [] as Candidate[];
    const res = await api<{ candidates: Candidate[] }>(
      `/api/admin/candidates?electionId=${id}`,
    );
    writeAdminViewCache(`candidates:${id}`, res.candidates);
    if (electionIdRef.current === id) setCandidates(res.candidates);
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
    writeAdminViewCache(`camps:${id}`, res.camps ?? []);
    if (electionIdRef.current === id) setPartyCamps(res.camps ?? []);
  }

  function resolvePartyAvatar(partyName: string) {
    const camp = partyCamps.find(
      (c) => c.name.trim().toLowerCase() === partyName.trim().toLowerCase(),
    );
    if (camp?.logoDataUrl?.trim()) return camp.logoDataUrl.trim();
    return partyProfileSrc(partyName);
  }

  useEffect(() => {
    let cancelled = false;
    loadElections().catch((e) => {
      if (cancelled) return;
      setError(e.message);
      setElectionsReady(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionIdFromUrl]);

  useEffect(() => {
    if (tabFromUrl === "view" || tabFromUrl === "add") {
      setTab(tabFromUrl);
    }
  }, [tabFromUrl, electionIdFromUrl]);

  useEffect(() => {
    let cancelled = false;
    setAddPhase("pick-party");
    setEditingId(null);
    setFormStep(1);
    if (!electionId) {
      setCandidates([]);
      setPartyCamps([]);
      if (electionsReady) setSlateReady(true);
      return;
    }
    const cachedSlate = readAdminViewCache<Candidate[]>(
      `candidates:${electionId}`,
    );
    const cachedPartyCamps = readAdminViewCache<PartyCamp[]>(
      `camps:${electionId}`,
    );
    if (cachedSlate && cachedPartyCamps) {
      setCandidates(cachedSlate);
      setPartyCamps(cachedPartyCamps);
      setSlateReady(true);
    } else {
      setCandidates([]);
      setPartyCamps([]);
      setSlateReady(false);
    }
    Promise.all([
      loadCandidates(electionId),
      loadPartyCamps(electionId).catch(() => setPartyCamps([])),
    ])
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load candidates");
        }
      })
      .finally(() => {
        if (!cancelled) setSlateReady(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionId, electionsReady]);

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
    if (!canEditCandidates) return;
    if (partySlateComplete(partyName)) return;
    const nextParty = normParty(partyName);
    setEditingId(null);
    setFormStep(1);
    setError(null);
    setName("");
    setFaculty(lockedFaculty ?? "");
    setDepartment("");
    setYearLevel(YEAR_LEVELS[0]);
    setGender("");
    setManifesto("");
    setShortManifesto("");
    resetPhoto();
    setBannerImageUrl(null);
    setManifestoPdfDataUrl(null);
    setManifestoPdfName(null);
    setManifestoPdfSize(null);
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
    resetPhoto();
    setBannerImageUrl(null);
    setManifestoPdfDataUrl(null);
    setManifestoPdfName(null);
    setManifestoPdfSize(null);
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

  function resetPhoto(existing: string | null = null) {
    photoReadId.current += 1;
    setExistingPhoto(existing);
    setPhotoChange(undefined);
    setPhotoReading(false);
    setPhotoError(null);
  }

  async function selectPhoto(file: File) {
    const readId = ++photoReadId.current;
    setPhotoReading(true);
    setPhotoError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (!dataUrl) throw new Error("Empty photo");
      if (readId === photoReadId.current) setPhotoChange(dataUrl);
    } catch {
      if (readId === photoReadId.current) {
        setPhotoError("Could not read the photo. Choose the file again.");
      }
    } finally {
      if (readId === photoReadId.current) setPhotoReading(false);
    }
  }

  function startEdit(c: Candidate) {
    if (!canEditCandidates) {
      setError("Candidates can only be edited while the election is draft.");
      return;
    }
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
    resetPhoto(c.photoUrl);
    setBannerImageUrl(c.bannerImageUrl);
    setManifestoPdfName(c.manifestoPdfName);
    setManifestoPdfDataUrl(null);
    setManifestoPdfSize(null);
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
    if (photoReading) return;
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
    if (ignoreSubmitRef.current || photoReading || busy) return;
    if (formStep !== 3) {
      goNextStep();
      return;
    }
    if (!canEditCandidates) {
      setError("Candidates can only be changed while the election is draft.");
      return;
    }
    setBusy(true);
    setError(null);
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
        ...(photoChange !== undefined ? { photoUrl: photoChange } : {}),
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
        adminToast.success({
          title: "Candidate updated",
          description: name.trim() || undefined,
        });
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
          adminToast.success({
            title: "Independent slot filled",
            description: `${savedParty} · 1/1`,
          });
          resetForm();
          setAddPhase("pick-party");
        } else if (partySlateComplete(savedParty, updated)) {
          adminToast.success({
            title: "Slate complete",
            description: `${savedParty} · ${electionSeats.length}/${electionSeats.length} seats`,
          });
          resetForm();
          setAddPhase("pick-party");
        } else {
          const filled = partyFilledCount(savedParty, updated);
          adminToast.success({
            title: "Candidate added",
            description: `${savedParty} · ${filled}/${electionSeats.length} seats`,
          });
          resetForm({
            keepParty: savedParty,
            justFilled: { position, party: savedParty },
          });
          setAddPhase("form");
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed";
      setError(msg);
      adminToast.error({ title: "Could not save candidate", description: msg });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    if (!canEditCandidates) {
      setError("Candidates can only be deleted while the election is draft.");
      return;
    }
    setError(null);
    try {
      await api(`/api/admin/candidates/${id}`, { method: "DELETE" });
      adminToast.success({ title: "Candidate deleted" });
      await loadCandidates(electionId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      setError(msg);
      adminToast.error({ title: "Could not delete candidate", description: msg });
      // Candidate may already be gone if audit logging failed after delete.
      await loadCandidates(electionId).catch(() => undefined);
    }
  }

  const electionStatus = (selectedElection?.status || "").toLowerCase();
  /** Add / edit / delete only while draft. Locked after the election starts. */
  const canEditCandidates = isChair && electionStatus === "draft";

  if (!electionsReady) {
    return <AdminPageLoading label="Loading candidates…" />;
  }
  const statusBadge =
    electionStatus === "open"
      ? { label: "Open", className: "bg-[#E8F8EE] text-[#15803D]" }
      : electionStatus === "closed"
        ? { label: "Closed", className: "bg-[#F3F4F6] text-[#6B7280]" }
        : { label: "Draft", className: "bg-[#EEF1F6] text-[#5B657A]" };

  function openPartyCard(partyName: string) {
    if (!canEditCandidates) return;
    if (partySlateComplete(partyName)) {
      setPartyFilter(partyName);
      setEditingId(null);
      setAddPhase("pick-party");
      setTab("view");
      return;
    }
    beginPartySlate(partyName);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight text-election-navy sm:text-[28px]">
          Candidates
        </h1>
        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          <div className="w-full min-w-[200px] sm:w-[240px]">
            <SearchableSelect
              label="Election"
              value={electionId}
              onChange={(next) => {
                setElectionId(next);
              }}
              options={elections.map((el) => ({
                value: el.id,
                label: `${el.title} ${el.year}`,
              }))}
              placeholder="Select election"
            />
          </div>
          {selectedElection ? (
            <span
              className={`inline-flex h-10 items-center rounded-full px-3.5 text-xs font-bold ${statusBadge.className}`}
            >
              {statusBadge.label}
            </span>
          ) : null}
        </div>
      </div>

      <div className="border-b border-border">
        <div className="flex gap-1">
          {(
            [
              {
                id: "add" as const,
                label: editingId ? "Edit candidate" : "Add candidate",
              },
              { id: "view" as const, label: "View candidates" },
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
                className={`relative px-3 pb-3 pt-1 text-sm font-semibold transition ${
                  active
                    ? "text-election-navy"
                    : "text-muted-foreground hover:text-election-navy/80"
                }`}
              >
                {item.label}
                {active ? (
                  <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-election-navy" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p className="text-sm font-semibold text-destructive">{error}</p>
      ) : null}

      {tab === "add" && isChair && !editingId && addPhase === "pick-party" ? (
        <section className="space-y-5">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-election-navy">
              Choose a party slate
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {canEditCandidates
                ? "Add candidates, or open a full slate to edit or replace nominees."
                : "This election has started — candidate slates are locked."}
            </p>
          </div>
          {!canEditCandidates ? (
            <p className="rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
              Switch to View candidates to browse the slate. Editing unlocks again
              only if the election returns to draft.
            </p>
          ) : null}
          {slateParties.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
              No parties yet.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {slateParties.map((partyName) => {
                const independent = isIndependentParty(partyName);
                const complete = partySlateComplete(partyName);
                const filled = partyFilledCount(partyName);
                const total = independent ? 1 : electionSeats.length || 1;
                const pct = Math.min(100, Math.round((filled / total) * 100));
                const color = campColorForParty(partyName);
                const avatar = independent
                  ? null
                  : resolvePartyAvatar(partyName);
                return (
                  <div
                    key={partyName}
                    className={cn(
                      "flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-sm",
                      !canEditCandidates && "opacity-80",
                    )}
                  >
                    <div className="flex items-center gap-3.5">
                      {avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatar}
                          alt=""
                          className="h-14 w-14 shrink-0 rounded-full border border-black/5 object-cover"
                        />
                      ) : (
                        <span
                          className="grid h-14 w-14 shrink-0 place-content-center rounded-full border border-black/5 text-[11px] font-bold uppercase text-white"
                          style={{ backgroundColor: color }}
                          aria-hidden
                        >
                          {independent ? "IND" : partyName.slice(0, 2)}
                        </span>
                      )}
                      <p className="text-xl font-extrabold tracking-tight text-election-navy">
                        {partyName}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-medium text-muted-foreground">
                          {filled} of {total} seat{total === 1 ? "" : "s"} filled
                        </span>
                        <span className="font-semibold tabular-nums text-election-navy">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[#E8ECF2]">
                        <div
                          className="h-full rounded-full bg-election-navy transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canEditCandidates}
                      onClick={() => openPartyCard(partyName)}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-election-navy text-sm font-bold text-white transition hover:bg-election-navy/90 active:bg-election-navy/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/30 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-[#D8DEE8] disabled:text-[#5B657A]"
                    >
                      {!canEditCandidates ? (
                        <>
                          <Check size={16} strokeWidth={ICON_STROKE} />
                          Slate locked
                        </>
                      ) : complete ? (
                        <>
                          <Pencil size={16} strokeWidth={ICON_STROKE} />
                          Manage slate
                        </>
                      ) : (
                        <>
                          <Plus size={16} strokeWidth={ICON_STROKE} />
                          Add candidate
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {canEditCandidates &&
          slateParties.length > 0 &&
          slateParties.every((p) => partySlateComplete(p)) ? (
            <div className="flex flex-col gap-3 rounded-xl border border-election-success/20 bg-[#F0FAF4] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-election-success">
                All party slots are filled. You can still edit nominees until the
                election starts.
              </p>
              {electionId ? (
                <Link
                  href={`/admin/elections/${encodeURIComponent(electionId)}/launch`}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-election-navy px-4 text-sm font-bold text-white transition hover:bg-election-navy/90"
                >
                  Continue to voter roster
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "add" && isChair && (editingId || addPhase === "form") ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onSubmit(e);
          }}
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-card"
        >
          <div className="border-b border-border px-4 py-5 md:px-6">
            <nav aria-label="Registration steps" className="w-full">
              <ol className="flex items-start">
                {FORM_STEPS.map((step, index) => {
                  const active = formStep === step.id;
                  const done = formStep > step.id;
                  const clickable = done;
                  return (
                    <li
                      key={step.id}
                      className={cn(
                        "relative flex min-w-0 flex-1 flex-col items-center",
                        index < FORM_STEPS.length - 1 &&
                          "after:absolute after:left-[calc(50%+18px)] after:right-[calc(-50%+18px)] after:top-4 after:h-px after:bg-border after:content-['']",
                        done &&
                          index < FORM_STEPS.length - 1 &&
                          "after:bg-election-navy/40",
                      )}
                    >
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() => {
                          if (clickable) setFormStep(step.id);
                        }}
                        className={cn(
                          "relative z-[1] grid h-8 w-8 place-content-center rounded-full border text-xs font-semibold transition",
                          active &&
                            "border-election-navy bg-election-navy text-white",
                          done &&
                            !active &&
                            "border-election-navy bg-election-navy text-white",
                          !active &&
                            !done &&
                            "border-border bg-card text-muted-foreground",
                          clickable &&
                            "cursor-pointer hover:ring-2 hover:ring-election-navy/15",
                          !clickable && "cursor-default",
                        )}
                        aria-current={active ? "step" : undefined}
                      >
                        {done ? (
                          <Check
                            className="h-3.5 w-3.5"
                            strokeWidth={ICON_STROKE}
                            aria-hidden
                          />
                        ) : (
                          step.id
                        )}
                      </button>
                      <span
                        className={cn(
                          "mt-2 max-w-[6.5rem] text-center text-xs font-medium sm:max-w-none sm:text-sm",
                          active
                            ? "text-election-navy"
                            : done
                              ? "text-foreground"
                              : "text-muted-foreground",
                        )}
                      >
                        {step.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          <div className="space-y-6 px-4 py-5 md:px-6 md:py-6">
            {formStep === 1 ? (
              <div className="space-y-6">
                {stepHeading(
                  editingId ? "Candidate details" : `${party} candidate`,
                  "Basic profile information shown on the candidate card and ballot.",
                )}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <label className={labelClass()}>Candidate name</label>
                    <p className={fieldHintClass()}>
                      Full name as it should appear to voters
                    </p>
                    <FloatingField
                      label="Candidate name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Candidate name"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>Position</label>
                    <p className={fieldHintClass()}>
                      Seat this candidate is contesting
                    </p>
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
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>Faculty</label>
                    <p className={fieldHintClass()}>
                      Academic faculty for this candidate
                    </p>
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
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>Major</label>
                    <p className={fieldHintClass()}>
                      Program or department within the faculty
                    </p>
                    <SearchableSelect
                      label="Select Major"
                      value={department}
                      onChange={(major) => {
                        setDepartment(major);
                        if (lockedFaculty) {
                          setFaculty(lockedFaculty);
                          return;
                        }
                        if (!faculty && major)
                          setFaculty(getMajorFaculty(major));
                      }}
                      placeholder="Select Major"
                      options={majors.map((m) => ({
                        value: m,
                        label: m,
                      }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>Year level</label>
                    <p className={fieldHintClass()}>Current academic year</p>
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
                  </div>
                  <div className="space-y-1">
                    <label className={labelClass()}>Gender</label>
                    <p className={fieldHintClass()}>Required for registration</p>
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
                  </div>
                  {editingId ? (
                    <div className="space-y-1 md:col-span-2">
                      <label className={labelClass()}>Party</label>
                      <p className={fieldHintClass()}>
                        Camp affiliation for this candidate
                      </p>
                      <SearchableSelect
                        label="Party"
                        value={party}
                        onChange={(next) => {
                          const nextParty = normParty(next);
                          setParty(nextParty);
                          if (
                            position &&
                            partyOwnsPosition(position, nextParty)
                          ) {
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
                    </div>
                  ) : (
                    <div className="space-y-1 md:col-span-2">
                      <label className={labelClass()}>Party</label>
                      <p className={fieldHintClass()}>
                        Locked from the slate you selected
                      </p>
                      <div className="flex h-10 items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 text-sm font-medium text-election-navy">
                        {resolvePartyAvatar(party) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolvePartyAvatar(party)!}
                            alt=""
                            className="h-5 w-5 rounded object-cover"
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
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FileDropzone
                    label="Candidate banner"
                    description="Wide image shown at the top of the profile"
                    accept="image/png,image/jpeg,image/webp"
                    hint="PNG, JPG, or WEBP"
                    fileName={bannerImageUrl ? "Banner selected" : null}
                    onFile={(file) => {
                      void readFileAsDataUrl(file).then(setBannerImageUrl);
                    }}
                    onClear={() => setBannerImageUrl(null)}
                    preview={
                      bannerImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={bannerImageUrl}
                          alt=""
                          className="h-24 w-full rounded-md object-cover"
                        />
                      ) : null
                    }
                  />
                  <FileDropzone
                    label="Candidate photo"
                    description="Square portrait for cards and lists"
                    accept="image/png,image/jpeg,image/webp"
                    hint="PNG, JPG, or WEBP. Default portrait if skipped"
                    fileName={photoUrl ? "Photo selected" : null}
                    allowReplace
                    status={photoReading ? "uploading" : undefined}
                    error={photoError}
                    onFile={(file) => void selectPhoto(file)}
                    onClear={() => {
                      setPhotoChange(null);
                      setPhotoError(null);
                    }}
                    preview={
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveCandidatePhotoUrl(name, photoUrl)}
                          alt=""
                          className="h-11 w-11 rounded-md object-cover bg-[#d8d8d8]"
                        />
                        <span className="text-xs text-muted-foreground">
                          {photoUrl
                            ? "Photo ready"
                            : "Default portrait"}
                        </span>
                      </div>
                    }
                  />
                </div>
              </div>
            ) : null}

            {formStep === 2 ? (
              <div className="space-y-6">
                {stepHeading(
                  "Manifesto",
                  "Upload a PDF and add the text voters will read in the app.",
                )}
                <FileDropzone
                  label="Manifesto PDF"
                  description="Optional downloadable document for the candidate profile"
                  accept="application/pdf"
                  hint="PDF only"
                  fileName={manifestoPdfName}
                  fileSize={manifestoPdfSize}
                  onFile={(file) => {
                    void readFileAsDataUrl(file).then((dataUrl) => {
                      setManifestoPdfDataUrl(dataUrl);
                      setManifestoPdfName(file.name);
                      setManifestoPdfSize(file.size);
                    });
                  }}
                  onClear={() => {
                    setManifestoPdfDataUrl(null);
                    setManifestoPdfName(null);
                    setManifestoPdfSize(null);
                  }}
                />
                <div>
                  <label className={labelClass()} htmlFor="manifesto-text">
                    Manifesto text
                  </label>
                  <p className={fieldHintClass()}>
                    Plain text stored as-is. Line breaks are preserved in the
                    voter app
                  </p>
                  <div className="overflow-hidden rounded-lg border border-border bg-card focus-within:border-election-navy/50 focus-within:ring-2 focus-within:ring-election-navy/15">
                    <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/30 px-3 py-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        Plain text
                      </span>
                      <span className="tabular-nums text-[11px] text-muted-foreground">
                        {manifesto.length.toLocaleString()} characters
                      </span>
                    </div>
                    <textarea
                      id="manifesto-text"
                      className="min-h-40 w-full resize-y bg-transparent px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                      value={manifesto}
                      onChange={(e) => setManifesto(e.target.value)}
                      placeholder="Paste or type the full manifesto"
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass()} htmlFor="short-manifesto">
                    Short manifesto
                  </label>
                  <p className={fieldHintClass()}>
                    Brief summary for candidate cards. Falls back to the first
                    180 characters of the full text if left blank
                  </p>
                  <textarea
                    id="short-manifesto"
                    className={`${fieldClass()} min-h-[5.5rem]`}
                    value={shortManifesto}
                    onChange={(e) => setShortManifesto(e.target.value)}
                    placeholder="One or two sentences for cards"
                    maxLength={280}
                  />
                  <p className="mt-1.5 text-right text-[11px] tabular-nums text-muted-foreground">
                    {shortManifesto.length}/280
                  </p>
                </div>
              </div>
            ) : null}

            {formStep === 3 ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  {stepHeading(
                    "Achievements",
                    "Milestones and highlights shown on the candidate profile timeline.",
                  )}
                  <button
                    type="button"
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-md border border-border bg-card px-3 text-sm font-medium text-election-navy transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
                    onClick={() =>
                      setAchievements((current) => [
                        ...current,
                        emptyAchievement(),
                      ])
                    }
                  >
                    <Plus className="h-4 w-4" strokeWidth={ICON_STROKE} />
                    Add milestone
                  </button>
                </div>

                <div className="space-y-3">
                  {achievements.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-lg border border-border bg-card p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">
                          Milestone {index + 1}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove milestone ${index + 1}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
                          onClick={() =>
                            setAchievements((current) => {
                              const next = current.filter(
                                (_, i) => i !== index,
                              );
                              return next.length
                                ? next
                                : [emptyAchievement()];
                            })
                          }
                        >
                          <Trash2
                            className="h-3.5 w-3.5"
                            strokeWidth={ICON_STROKE}
                          />
                          Remove
                        </button>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className={labelClass()}>Year</label>
                          <p className={fieldHintClass()}>
                            When this milestone happened
                          </p>
                          <input
                            className={fieldClass()}
                            placeholder="e.g. 2024"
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
                        </div>
                        <div>
                          <label className={labelClass()}>Tag</label>
                          <p className={fieldHintClass()}>
                            Short category label
                          </p>
                          <input
                            className={fieldClass()}
                            placeholder="e.g. Campus impact"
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
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass()}>Title</label>
                          <p className={fieldHintClass()}>
                            Headline for this milestone
                          </p>
                          <input
                            className={fieldClass()}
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
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass()}>Description</label>
                          <p className={fieldHintClass()}>
                            What was achieved and why it matters
                          </p>
                          <textarea
                            className={`${fieldClass()} min-h-20`}
                            placeholder="Milestone description"
                            value={item.description}
                            onChange={(e) =>
                              setAchievements((current) =>
                                current.map((row, i) =>
                                  i === index
                                    ? {
                                        ...row,
                                        description: e.target.value,
                                      }
                                    : row,
                                ),
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-border bg-muted/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
            <div className="flex flex-wrap items-center gap-2">
              {formStep > 1 ? (
                <button
                  type="button"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
                  onClick={() => {
                    setError(null);
                    setFormStep((s) => (s === 3 ? 2 : 1));
                  }}
                >
                  <ChevronLeft
                    className="h-4 w-4"
                    strokeWidth={ICON_STROKE}
                  />
                  Back
                </button>
              ) : !editingId ? (
                <button
                  type="button"
                  className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
                  onClick={backToPartyPicker}
                >
                  Back to parties
                </button>
              ) : (
                <button
                  type="button"
                  className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
                  onClick={() => {
                    resetForm();
                    setAddPhase("pick-party");
                    setTab("view");
                  }}
                >
                  Cancel
                </button>
              )}
              {editingId && formStep > 1 ? (
                <button
                  type="button"
                  className="inline-flex h-10 items-center justify-center rounded-md px-3 text-sm font-medium text-muted-foreground transition hover:text-foreground"
                  onClick={() => {
                    resetForm();
                    setAddPhase("pick-party");
                    setTab("view");
                  }}
                >
                  Cancel edit
                </button>
              ) : null}
            </div>

            {formStep < 3 ? (
              <button
                key="wizard-next"
                type="button"
                disabled={photoReading}
                onClick={goNextStep}
                className="inline-flex h-10 min-w-[7.5rem] items-center justify-center rounded-md bg-election-navy px-4 text-sm font-semibold text-white transition hover:bg-election-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/30 focus-visible:ring-offset-2 disabled:opacity-70"
              >
                Continue
              </button>
            ) : (
              <button
                key="wizard-save"
                type="button"
                disabled={busy || photoReading}
                onClick={() => void onSubmit()}
                className="inline-flex h-10 min-w-[9rem] items-center justify-center rounded-md bg-election-navy px-4 text-sm font-semibold text-white transition hover:bg-election-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/30 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-70"
              >
                {busy
                  ? "Saving…"
                  : editingId
                    ? "Update candidate"
                    : "Add candidate"}
              </button>
            )}
          </div>
        </form>
      ) : null}

      {tab === "view" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm">
            <div className="min-w-[160px] flex-1 sm:flex-[0.7]">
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
            <p className="px-1 text-xs font-semibold text-muted-foreground sm:ml-auto">
              {filtered.length} shown
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm md:p-5">
          {!slateReady ? (
            <p className="px-1 py-10 text-center text-sm text-muted-foreground">
              Loading candidates…
            </p>
          ) : candidates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-10 text-center">
              <p className="text-sm font-bold text-election-navy">
                No candidates for this election yet
              </p>
              {canEditCandidates ? (
                <button
                  type="button"
                  onClick={() => setTab("add")}
                  className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-election-navy px-5 text-sm font-bold text-white transition hover:bg-election-navy/90 active:bg-election-navy/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/30 focus-visible:ring-offset-2"
                >
                  <Plus size={16} strokeWidth={ICON_STROKE} />
                  Add first candidate
                </button>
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
                          {canEditCandidates ? (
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
                          ) : isChair ? (
                            <span className="text-xs font-medium text-muted-foreground">
                              Locked
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function CandidatesPage() {
  return (
    <Suspense fallback={<AdminPageLoading label="Loading candidates…" />}>
      <CandidatesPageInner />
    </Suspense>
  );
}
