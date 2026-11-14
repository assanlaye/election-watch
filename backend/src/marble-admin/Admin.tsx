"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
} from "react";
import {
  announcements as seedAnnouncements,
  candidates as seedCandidates,
  ELECTION_TITLE,
  ELECTION_YEAR,
  positions as seedPositions,
  type Announcement,
  type Candidate,
  type CandidateAchievement,
} from "@/data/mockData";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard,
  Users,
  BarChart3,
  Megaphone,
  LogOut,
  Plus,
  CheckCircle2,
  Search,
  MapPin,
  MoreHorizontal,
  Settings,
  Flag,
  Building2,
  UserCog,
  ScrollText,
  Bell,
} from "lucide-react";
import {
  ALL_FACULTIES,
  getFacultyAcronym,
  normalizeFacultyName,
} from "./admin/faculty";
import CandidateEditorForm from "./admin/CandidateEditorForm";
import AdminAuthScreen from "./admin/AdminAuthScreen";
import UserManagementSection from "./admin/UserManagementSection";
import AddPartyCampDialog, {
  type PartyCampDialogPayload,
} from "./admin/AddPartyCampDialog";
import {
  createEmptyAchievement,
  INDEPENDENT_COLORS,
  sanitizeAchievements,
  type CandidateFormValues,
} from "./admin/candidateFormUtils";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/basic-data-table";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  appendAuditLog,
  type AuditLogEntry,
} from "@/lib/adminAuditLog";

type ElectionStatus = "draft" | "open" | "closed" | "published";

type AdminAuditPayload = {
  action: string;
  summary: string;
  meta?: Record<string, string | number | boolean | undefined>;
  /** When no session, supply actor explicitly for the audit entry */
  actor?: { role: AdminRole; username: string };
};

type Election = {
  id: string;
  title: string;
  year: string;
  status: ElectionStatus;
  createdAt: string;
};

type AdminState = {
  elections: Election[];
  activeElectionId: string;
  positions: string[];
  candidates: Candidate[];
  announcements: Announcement[];
  pollingStations: PollingStation[];
  pollingOfficers: PollingOfficer[];
  recordedTotalVotes: number;
  recordedInvalidVotes: number;
  candidateVoteEntryTimestamps: Record<string, string>;
  stationCandidateVotes: Record<string, Record<string, number>>;
  stationCandidateVoteEntryTimestamps: Record<string, Record<string, string>>;
  stationRecordedTotalVotes: Record<string, number>;
  stationRecordedInvalidVotes: Record<string, number>;
  stationRegisteredVoters: Record<string, number>;
  stationVoteSubmissions: Record<string, StationVoteSubmission>;
  auditLogs: AuditLogEntry[];
  /** Registered parties/camps (may exist before any candidate uses the label). */
  partyCamps: PartyCampRegistryEntry[];
};

export type PartyCampRegistryEntry = {
  id: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  logoDataUrl?: string;
  createdAt: string;
  isActive: boolean;
};

type PollingStation = {
  id: string;
  name: string;
  location: string;
};

type PollingOfficerStatus = "pending" | "approved" | "rejected";

type PollingOfficer = {
  id: string;
  fullName: string;
  username: string;
  password: string;
  status: PollingOfficerStatus;
  assignedStationId?: string;
  createdAt: string;
  approvedAt?: string;
};

type StationVoteSubmission = {
  submittedAt: string;
  submittedBy?: string;
  approved: boolean;
  approvedAt?: string;
  approvedBy?: string;
};

type AdminRole = "superadmin" | "polling_officer";

type AuthSession = {
  role: AdminRole;
  username: string;
  officerId?: string;
};

const ADMIN_STORAGE_KEY = "marble_utg_admin_state_v2";
const ADMIN_AUTH_KEY = "marble_utg_admin_auth_v1";

const ADMIN_API_BASE =
  (import.meta.env.VITE_ADMIN_API_BASE_URL as string | undefined)?.replace(
    /\/$/,
    "",
  ) || "http://localhost:8080/api";

const getAuthSession = (): AuthSession | null => {
  const raw = localStorage.getItem(ADMIN_AUTH_KEY);
  if (!raw) return null;

  if (raw === "authenticated") {
    return { role: "superadmin", username: "admin" };
  }

  try {
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.role || !parsed.username) return null;
    return parsed;
  } catch {
    return null;
  }
};

const defaultState: AdminState = {
  elections: [
    {
      id: "default-election",
      title: ELECTION_TITLE,
      year: ELECTION_YEAR,
      status: "draft",
      createdAt: new Date().toISOString(),
    },
  ],
  activeElectionId: "default-election",
  positions: [...seedPositions],
  candidates: seedCandidates.map((candidate) => ({
    ...candidate,
    faculty: normalizeFacultyName(candidate.faculty),
    votes: 0,
  })),
  announcements: seedAnnouncements.map((item) => ({
    ...item,
    approvalStatus: item.approvalStatus || "approved",
    createdByRole: item.createdByRole || "superadmin",
    createdByUsername: item.createdByUsername || "admin",
  })),
  pollingStations: [],
  pollingOfficers: [],
  recordedTotalVotes: 0,
  recordedInvalidVotes: 0,
  candidateVoteEntryTimestamps: {},
  stationCandidateVotes: {},
  stationCandidateVoteEntryTimestamps: {},
  stationRecordedTotalVotes: {},
  stationRecordedInvalidVotes: {},
  stationRegisteredVoters: {},
  stationVoteSubmissions: {},
  auditLogs: [],
  partyCamps: [],
};

const loadState = (): AdminState => {
  try {
    const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
    if (!raw) return defaultState;

    const parsed = JSON.parse(raw) as Partial<AdminState>;
    const legacySeededStationIds = new Set([
      "station-main-hall",
      "station-library",
    ]);
    const parsedPollingStations =
      parsed.pollingStations && parsed.pollingStations.length > 0
        ? parsed.pollingStations
        : defaultState.pollingStations;
    const hasLinkedStationData = (stationId: string): boolean => {
      const hasAssignedOfficer = (parsed.pollingOfficers || []).some(
        (officer) => officer.assignedStationId === stationId,
      );
      const hasVotes = !!parsed.stationCandidateVotes?.[stationId];
      const hasVoteTimestamps =
        !!parsed.stationCandidateVoteEntryTimestamps?.[stationId];
      const hasRecordedTotal =
        typeof parsed.stationRecordedTotalVotes?.[stationId] === "number";
      const hasRecordedInvalid =
        typeof parsed.stationRecordedInvalidVotes?.[stationId] === "number";
      const hasSubmission = !!parsed.stationVoteSubmissions?.[stationId];
      const hasRegisteredVoters =
        typeof parsed.stationRegisteredVoters?.[stationId] === "number";

      return (
        hasAssignedOfficer ||
        hasVotes ||
        hasVoteTimestamps ||
        hasRecordedTotal ||
        hasRecordedInvalid ||
        hasSubmission ||
        hasRegisteredVoters
      );
    };
    const migratedPollingStations = parsedPollingStations.filter((station) => {
      if (!legacySeededStationIds.has(station.id)) return true;
      return hasLinkedStationData(station.id);
    });

    const parsedAnnouncements = (
      parsed.announcements || defaultState.announcements
    ).map((item) => ({
      ...item,
      approvalStatus: item.approvalStatus || "approved",
    }));
    const parsedElections =
      parsed.elections && parsed.elections.length > 0
        ? parsed.elections
        : defaultState.elections;
    const migratedElections = parsedElections.map((item) =>
      item.id === "default-election"
        ? {
            ...item,
            title: ELECTION_TITLE,
            year: ELECTION_YEAR,
          }
        : item,
    );
    return {
      elections: migratedElections,
      activeElectionId:
        parsed.activeElectionId || defaultState.activeElectionId,
      positions:
        parsed.positions && parsed.positions.length > 0
          ? parsed.positions
          : defaultState.positions,
      candidates: (parsed.candidates || defaultState.candidates).map(
        (candidate) => ({
          ...candidate,
          faculty: normalizeFacultyName(candidate.faculty),
        }),
      ),
      announcements: parsedAnnouncements,
      pollingStations: migratedPollingStations,
      pollingOfficers: parsed.pollingOfficers || defaultState.pollingOfficers,
      recordedTotalVotes:
        typeof parsed.recordedTotalVotes === "number"
          ? Math.max(0, parsed.recordedTotalVotes)
          : defaultState.recordedTotalVotes,
      recordedInvalidVotes:
        typeof parsed.recordedInvalidVotes === "number"
          ? Math.max(0, parsed.recordedInvalidVotes)
          : defaultState.recordedInvalidVotes,
      candidateVoteEntryTimestamps:
        parsed.candidateVoteEntryTimestamps &&
        typeof parsed.candidateVoteEntryTimestamps === "object"
          ? parsed.candidateVoteEntryTimestamps
          : defaultState.candidateVoteEntryTimestamps,
      stationCandidateVotes:
        parsed.stationCandidateVotes &&
        typeof parsed.stationCandidateVotes === "object"
          ? parsed.stationCandidateVotes
          : defaultState.stationCandidateVotes,
      stationCandidateVoteEntryTimestamps:
        parsed.stationCandidateVoteEntryTimestamps &&
        typeof parsed.stationCandidateVoteEntryTimestamps === "object"
          ? parsed.stationCandidateVoteEntryTimestamps
          : defaultState.stationCandidateVoteEntryTimestamps,
      stationRecordedTotalVotes:
        parsed.stationRecordedTotalVotes &&
        typeof parsed.stationRecordedTotalVotes === "object"
          ? parsed.stationRecordedTotalVotes
          : defaultState.stationRecordedTotalVotes,
      stationRecordedInvalidVotes:
        parsed.stationRecordedInvalidVotes &&
        typeof parsed.stationRecordedInvalidVotes === "object"
          ? parsed.stationRecordedInvalidVotes
          : defaultState.stationRecordedInvalidVotes,
      stationRegisteredVoters:
        parsed.stationRegisteredVoters &&
        typeof parsed.stationRegisteredVoters === "object"
          ? parsed.stationRegisteredVoters
          : defaultState.stationRegisteredVoters,
      stationVoteSubmissions:
        parsed.stationVoteSubmissions &&
        typeof parsed.stationVoteSubmissions === "object"
          ? parsed.stationVoteSubmissions
          : defaultState.stationVoteSubmissions,
      auditLogs: Array.isArray(parsed.auditLogs)
        ? (parsed.auditLogs as AuditLogEntry[])
        : defaultState.auditLogs,
      partyCamps: Array.isArray(parsed.partyCamps)
        ? (parsed.partyCamps as Partial<PartyCampRegistryEntry>[]).map((p) => ({
            ...p,
            isActive: typeof p.isActive === "boolean" ? p.isActive : true,
          })) as PartyCampRegistryEntry[]
        : defaultState.partyCamps,
    };
  } catch {
    return defaultState;
  }
};

const saveState = (next: AdminState) => {
  localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(next));
};

const statusLabel: Record<ElectionStatus, string> = {
  draft: "Draft",
  open: "Open",
  closed: "Closed",
  published: "Published",
};

type AdminSection =
  | "dashboard"
  | "faculties"
  | "candidates"
  | "parties"
  | "results"
  | "announcements"
  | "operations"
  | "users"
  | "audit_logs"
  | "settings";

const baseNavItems: {
  id: AdminSection;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
  { id: "candidates", label: "Candidates", icon: <Users size={16} /> },
  { id: "parties", label: "Parties / Camps", icon: <Flag size={16} /> },
  { id: "results", label: "Vote Data", icon: <BarChart3 size={16} /> },
  { id: "operations", label: "Operations", icon: <Building2 size={16} /> },
  { id: "users", label: "User management", icon: <UserCog size={16} /> },
  {
    id: "announcements",
    label: "Announcements",
    icon: <Megaphone size={16} />,
  },
  {
    id: "audit_logs",
    label: "Audit logs",
    icon: <ScrollText size={16} />,
  },
];

type PdfTextFragment = {
  text: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
};

const isLikelyHeading = (
  line: string,
  fontSize: number,
  avgFontSize: number,
) => {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (fontSize >= avgFontSize * 1.15 && trimmed.length <= 90) return true;
  if (trimmed.length <= 70 && trimmed === trimmed.toUpperCase()) return true;
  return false;
};

const formatPdfPageText = (fragments: PdfTextFragment[]): string => {
  if (fragments.length === 0) return "";

  const sorted = [...fragments].sort((a, b) => {
    const yDiff = Math.abs(a.y - b.y);
    if (yDiff <= 2) return a.x - b.x;
    return b.y - a.y;
  });

  const lines: Array<{ y: number; text: string; fontSize: number }> = [];
  let currentLine: { y: number; parts: PdfTextFragment[] } | null = null;

  for (const frag of sorted) {
    if (!currentLine || Math.abs(currentLine.y - frag.y) > 2) {
      if (currentLine) {
        const normalized = [...currentLine.parts].sort((a, b) => a.x - b.x);
        let lineText = "";

        for (let i = 0; i < normalized.length; i += 1) {
          const current = normalized[i];
          if (i === 0) {
            lineText = current.text;
            continue;
          }

          const prev = normalized[i - 1];
          const prevEnd = prev.x + prev.width;
          const gap = current.x - prevEnd;

          if (gap > Math.max(2, prev.fontSize * 0.25)) {
            lineText += " ";
          }
          lineText += current.text;
        }

        const avgLineFont =
          normalized.reduce((sum, part) => sum + part.fontSize, 0) /
          Math.max(1, normalized.length);

        lines.push({
          y: currentLine.y,
          text: lineText.replace(/\s+/g, " ").trim(),
          fontSize: avgLineFont,
        });
      }

      currentLine = { y: frag.y, parts: [frag] };
    } else {
      currentLine.parts.push(frag);
    }
  }

  if (currentLine) {
    const normalized = [...currentLine.parts].sort((a, b) => a.x - b.x);
    let lineText = "";

    for (let i = 0; i < normalized.length; i += 1) {
      const current = normalized[i];
      if (i === 0) {
        lineText = current.text;
        continue;
      }

      const prev = normalized[i - 1];
      const prevEnd = prev.x + prev.width;
      const gap = current.x - prevEnd;

      if (gap > Math.max(2, prev.fontSize * 0.25)) {
        lineText += " ";
      }
      lineText += current.text;
    }

    const avgLineFont =
      normalized.reduce((sum, part) => sum + part.fontSize, 0) /
      Math.max(1, normalized.length);

    lines.push({
      y: currentLine.y,
      text: lineText.replace(/\s+/g, " ").trim(),
      fontSize: avgLineFont,
    });
  }

  const cleanedLines = lines.filter((line) => line.text.length > 0);
  if (cleanedLines.length === 0) return "";

  const avgFontSize =
    cleanedLines.reduce((sum, line) => sum + line.fontSize, 0) /
    Math.max(1, cleanedLines.length);

  const lineGaps: number[] = [];
  for (let i = 0; i < cleanedLines.length - 1; i += 1) {
    lineGaps.push(Math.abs(cleanedLines[i].y - cleanedLines[i + 1].y));
  }

  const avgLineGap =
    lineGaps.length > 0
      ? lineGaps.reduce((sum, gap) => sum + gap, 0) / lineGaps.length
      : 12;

  const output: string[] = [];
  for (let i = 0; i < cleanedLines.length; i += 1) {
    const line = cleanedLines[i];
    const heading = isLikelyHeading(line.text, line.fontSize, avgFontSize);

    if (heading && output.length > 0 && output[output.length - 1] !== "") {
      output.push("");
    }

    output.push(line.text);

    const next = cleanedLines[i + 1];
    if (!next) continue;
    const gap = Math.abs(line.y - next.y);
    const paragraphBreak = gap > avgLineGap * 1.45;

    if (heading || paragraphBreak) {
      output.push("");
    }
  }

  return output
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const getPartyTone = (party: string) => {
  if (party === "Alliance") {
    return {
      dotClass: "bg-destructive",
      badgeClass: "bg-destructive text-white",
      progressClass: "bg-destructive",
    };
  }
  if (party === "Coalition") {
    return {
      dotClass: "bg-election-info",
      badgeClass: "bg-election-info text-white",
      progressClass: "bg-election-info",
    };
  }
  return {
    dotClass: "bg-election-gold",
    badgeClass: "bg-election-gold text-foreground",
    progressClass: "bg-election-gold",
  };
};

type PartiesCampTableRow = {
  name: string;
  candidates: number;
  votes: number;
  actions?: null;
};

const createPartiesCampTableColumns = (
  registry: PartyCampRegistryEntry[],
  actions: {
    onEdit: (entry: PartyCampRegistryEntry) => void;
    onDelete: (entry: PartyCampRegistryEntry) => void;
    onDeactivate: (entry: PartyCampRegistryEntry) => void;
  },
): DataTableColumn<PartiesCampTableRow>[] => {
  const normalize = (label: string) => label.trim().toLowerCase();
  const byName = new Map(registry.map((r) => [normalize(r.name), r]));
  return [
    {
      key: "name",
      header: "Party / Camp",
      sortable: true,
      render: (_value, row) => {
        const reg = byName.get(normalize(row.name));
        const isActive = reg?.isActive !== false;
        const tone = getPartyTone(row.name);
        return (
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-border/50 ${
                reg?.color ? "" : tone.dotClass
              } ${isActive ? "" : "opacity-40"}`}
              style={
                reg?.color ? { backgroundColor: reg.color } : undefined
              }
              aria-hidden
            />
            <span
              className={`font-semibold ${
                isActive ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {row.name}
            </span>
            {reg?.shortName ? (
              <span className="text-xs text-muted-foreground">
                ({reg.shortName})
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (_value, row) => {
        const reg = byName.get(normalize(row.name));
        const hasReg = !!reg;
        const isActive = reg?.isActive !== false;

        return (
          <div className="text-right">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center rounded-md border border-border p-1 text-muted-foreground hover:bg-card"
                  onClick={(e) => e.stopPropagation()}
                  aria-label="Open party/camp actions"
                >
                  <MoreHorizontal size={16} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[10rem]">
                <DropdownMenuItem
                  disabled={!hasReg}
                  onSelect={(e) => {
                    e.preventDefault();
                    if (!hasReg) return;
                    actions.onEdit(reg);
                  }}
                  className="w-full rounded px-2 py-1 text-left text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!hasReg}
                  onSelect={(e) => {
                    e.preventDefault();
                    if (!hasReg) return;
                    actions.onDelete(reg);
                  }}
                  className="w-full rounded px-2 py-1 text-left text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  Delete
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!hasReg || !isActive}
                  onSelect={(e) => {
                    e.preventDefault();
                    if (!hasReg || !isActive) return;
                    actions.onDeactivate(reg);
                  }}
                  className="w-full rounded px-2 py-1 text-left text-xs font-semibold text-muted-foreground hover:bg-muted"
                >
                  Deactivate
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];
};

const getCandidatePartyColor = (candidate: Candidate): string => {
  const party = (candidate.party || "").trim().toLowerCase();
  if (party === "alliance") return "#d50000";
  if (party === "coalition") return "#1565c0";
  if (party === "team red" || party.includes("team red") || /\bred\b/.test(party)) {
    return "#d50000";
  }
  if (
    party === "team blue" ||
    party.includes("team blue") ||
    /\bblue\b/.test(party)
  ) {
    return "#1565c0";
  }
  if (party.includes("dynamic") || party === "team alliance") return "#d50000";
  if (party.includes("innovation") || party.includes("excellence")) {
    return "#1565c0";
  }
  const independent = INDEPENDENT_COLORS.find(
    (item) => item.name === candidate.independentColor,
  );
  return independent?.hex || "#6B7280";
};

const formatVoteEntryTimestamp = (timestamp?: string): string => {
  if (!timestamp) return "Not entered";
  const parsedDate = new Date(timestamp);
  if (Number.isNaN(parsedDate.getTime())) return "Not entered";

  return parsedDate.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getPartyInitial = (party: string): string => {
  const normalized = party.trim();
  if (!normalized) return "-";
  return normalized[0].toUpperCase();
};

const abbreviateCandidateName = (fullName: string): string => {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  if (parts.length <= 1) return fullName;

  const surname = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((part) => {
      const lettersOnly = part.replace(/[^a-zA-Z]/g, "");
      return lettersOnly ? `${lettersOnly[0].toUpperCase()}.` : "";
    })
    .filter((part) => part.length > 0);

  return [...initials, surname].join(" ");
};

const SemiCircleGauge = ({
  value,
  votes,
  registeredVoters,
}: {
  value: number;
  votes: number;
  registeredVoters: number;
}) => {
  const safeValue = Math.max(0, Math.min(100, value));
  const radius = 90;
  const stroke = 12;
  const centerX = 110;
  const centerY = 104;
  const arcLength = Math.PI * radius;
  const strokeDashoffset = arcLength - (safeValue / 100) * arcLength;
  const arcPath = `M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 0 1 ${centerX + radius} ${centerY}`;

  return (
    <div className="relative h-[132px] w-full max-w-[220px]">
      <svg viewBox="0 0 220 132" className="h-full w-full" aria-hidden="true">
        <path
          d={arcPath}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        <path
          d={arcPath}
          fill="none"
          stroke="hsl(var(--election-navy))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={arcLength}
          strokeDashoffset={strokeDashoffset}
        />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-4 text-center">
        <p className="text-4xl font-black leading-none text-foreground">
          {safeValue}%
        </p>
        <p className="mt-1 text-xs font-semibold tracking-wide text-muted-foreground">
          {votes.toLocaleString()}/{registeredVoters.toLocaleString()}
        </p>
      </div>
    </div>
  );
};

type AccountMenuPopoverProps = {
  children: ReactElement;
  username: string;
  onSettings: () => void;
  onLogout: () => void;
};

type SidebarNavItem = (typeof baseNavItems)[number];

const AdminSidebarNavLinks = ({
  navItems,
  activeSection,
  setActiveSection,
}: {
  navItems: SidebarNavItem[];
  activeSection: AdminSection;
  setActiveSection: (id: AdminSection) => void;
}) => {
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <>
      {navItems.map((item) => {
        const active = activeSection === item.id;
        return (
          <SidebarMenuItem key={item.id}>
            <SidebarMenuButton
              isActive={active}
              tooltip={item.label}
              onClick={() => {
                setActiveSection(item.id);
                if (isMobile) setOpenMobile(false);
              }}
              className={
                active
                  ? "!bg-election-navy !text-white hover:!bg-election-navy hover:!text-white data-[active=true]:bg-election-navy"
                  : undefined
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </>
  );
};

const AccountMenuPopover = ({
  children,
  username,
  onSettings,
  onLogout,
}: AccountMenuPopoverProps) => {
  const [open, setOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  return (
    <>
      <Popover modal={false} open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{children}</PopoverTrigger>
        <PopoverContent
          align="end"
          side="bottom"
          sideOffset={8}
          collisionPadding={12}
          className="w-60 p-3 shadow-lg"
        >
          <p className="mb-3 border-b border-border pb-2 text-xs text-muted-foreground">
            Signed in as{" "}
            <span className="font-semibold text-foreground">@{username}</span>
          </p>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                onSettings();
                setOpen(false);
              }}
            >
              <Settings size={16} />
              Settings
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                setOpen(false);
                setLogoutDialogOpen(true);
              }}
            >
              <LogOut size={16} />
              Log out
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription>
              You will need to sign in again to access the admin dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
            <AlertDialogAction
              type="button"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => onLogout()}
            >
              Log out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const Admin = () => {
  const [state, setState] = useState<AdminState>(() => loadState());
  const authSession = getAuthSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [newPosition, setNewPosition] = useState("");
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(
    null,
  );
  const [activeSection, setActiveSection] = useState<AdminSection>("dashboard");
  const [addPartyCampDialogOpen, setAddPartyCampDialogOpen] = useState(false);
  const [partyCampEditingId, setPartyCampEditingId] = useState<
    string | null
  >(null);
  const [partyCampDialogInitialPayload, setPartyCampDialogInitialPayload] =
    useState<PartyCampDialogPayload | null>(null);
  const [facultyFilter, setFacultyFilter] = useState("All Faculties");
  const [partyFilter, setPartyFilter] = useState("All");
  const [positionFilter, setPositionFilter] = useState("All Positions");
  const [searchQuery, setSearchQuery] = useState("");
  const [cardPositionFilter, setCardPositionFilter] = useState("All Positions");
  const [cardStationFilter, setCardStationFilter] = useState("All Faculties");

  const [candidateSubSection, setCandidateSubSection] = useState<
    "add" | "update" | "view"
  >("add");
  const [resultsSubSection, setResultsSubSection] = useState<"votes" | "list">(
    "votes",
  );
  const [manifestoUploadStatus, setManifestoUploadStatus] = useState("");
  const [isManifestoProcessing, setIsManifestoProcessing] = useState(false);
  const [candidateAchievementsForm, setCandidateAchievementsForm] = useState<
    CandidateAchievement[]
  >([createEmptyAchievement()]);
  const [newStation, setNewStation] = useState({ name: "", location: "" });
  const [editingStationId, setEditingStationId] = useState<string | null>(null);
  const [officerStationSelection, setOfficerStationSelection] = useState<
    Record<string, string>
  >({});
  const [officerRegisteredVoterInput, setOfficerRegisteredVoterInput] =
    useState<Record<string, string>>({});
  const [voteEntryCandidateId, setVoteEntryCandidateId] = useState("");
  const [voteEntryCount, setVoteEntryCount] = useState("");
  const [votePositionFilter, setVotePositionFilter] = useState("All Positions");
  const [votePartyFilter, setVotePartyFilter] = useState("All Parties");
  const [votesStationFilter, setVotesStationFilter] = useState("All Faculties");
  const [votesPartyFilter, setVotesPartyFilter] = useState("All Parties");
  const [listStationFilter, setListStationFilter] = useState("All Faculties");
  const [listPartyFilter, setListPartyFilter] = useState("All Parties");
  const [finalInvalidVotesInput, setFinalInvalidVotesInput] = useState("");

  const [candidateForm, setCandidateForm] = useState<CandidateFormValues>({
    name: "",
    position: state.positions[0] ?? "President",
    department: "",
    faculty: "",
    party: "Independent",
    independentColor: "Gray",
    photo: "",
    bannerImage: "",
    manifesto: "",
    manifestoPdfDataUrl: "",
    manifestoPdfName: "",
    shortManifesto: "",
    votes: 0,
    year: "2nd year",
  });

  const [announcementForm, setAnnouncementForm] = useState<
    Omit<Announcement, "id">
  >({
    title: "",
    body: "",
    date: new Date().toISOString().slice(0, 10),
    type: "info",
  });
  const [pendingElectionStatus, setPendingElectionStatus] =
    useState<ElectionStatus | null>(null);

  const isAuthenticated = !!authSession;
  const isSuperadmin = authSession?.role === "superadmin";
  const isPollingOfficer = authSession?.role === "polling_officer";

  const activePollingOfficer = useMemo(() => {
    if (!isPollingOfficer || !authSession?.officerId) return undefined;
    return state.pollingOfficers.find(
      (item) => item.id === authSession.officerId,
    );
  }, [isPollingOfficer, authSession?.officerId, state.pollingOfficers]);

  const assignedStationId = activePollingOfficer?.assignedStationId;
  const stationFacultyNames = useMemo(() => {
    return Array.from(
      new Set(ALL_FACULTIES.map((faculty) => normalizeFacultyName(faculty))),
    );
  }, []);

  const getStationDisplayLabel = useCallback(
    (stationId?: string): string => {
      if (!stationId) return "Unassigned";
      const matchingStation = state.pollingStations.find(
        (station) => station.id === stationId,
      );

      return normalizeFacultyName(matchingStation?.name || stationId);
    },
    [state.pollingStations],
  );

  const assignedStationName = getStationDisplayLabel(assignedStationId);

  const navItems = useMemo(() => {
    if (isSuperadmin) return baseNavItems;
    return baseNavItems.filter(
      (item) =>
        item.id === "dashboard" ||
        item.id === "results" ||
        item.id === "announcements",
    );
  }, [isSuperadmin]);

  const roleScopedCandidates = useMemo(() => {
    if (!isPollingOfficer) return state.candidates;

    const stationVotes =
      (assignedStationId && state.stationCandidateVotes[assignedStationId]) ||
      {};

    return state.candidates.map((candidate) => ({
      ...candidate,
      votes: stationVotes[candidate.id] || 0,
    }));
  }, [
    isPollingOfficer,
    state.candidates,
    state.stationCandidateVotes,
    assignedStationId,
  ]);

  const allFaculties = useMemo(() => {
    const facultySet = new Set<string>();
    seedCandidates.forEach((candidate) =>
      facultySet.add(normalizeFacultyName(candidate.faculty)),
    );
    state.candidates.forEach((candidate) =>
      facultySet.add(normalizeFacultyName(candidate.faculty)),
    );

    // Keep this explicit option visible in the filter list.
    facultySet.add("School of Engineering and Architecture");

    return [
      "All Faculties",
      ...Array.from(facultySet).sort((a, b) => a.localeCompare(b)),
    ];
  }, [state.candidates]);

  const activeElection = useMemo(
    () => state.elections.find((item) => item.id === state.activeElectionId),
    [state.elections, state.activeElectionId],
  );

  useEffect(() => {
    setPendingElectionStatus(null);
  }, [state.activeElectionId, activeElection?.status]);

  const isElectionEnded =
    activeElection?.status === "closed" ||
    activeElection?.status === "published";

  const partyFilterOptions = useMemo(() => {
    const parties = Array.from(
      new Set(roleScopedCandidates.map((candidate) => candidate.party)),
    ).sort((a, b) => a.localeCompare(b));

    return ["All", ...parties];
  }, [roleScopedCandidates]);

  const filteredCandidates = useMemo(() => {
    return roleScopedCandidates.filter((candidate) => {
      const byFaculty =
        facultyFilter === "All Faculties" ||
        normalizeFacultyName(candidate.faculty) ===
          normalizeFacultyName(facultyFilter);
      const byParty = partyFilter === "All" || candidate.party === partyFilter;
      const byPosition =
        positionFilter === "All Positions" ||
        candidate.position === positionFilter;
      const query = searchQuery.trim().toLowerCase();
      const bySearch =
        !query ||
        candidate.name.toLowerCase().includes(query) ||
        candidate.position.toLowerCase().includes(query) ||
        candidate.party.toLowerCase().includes(query);

      return byFaculty && byParty && byPosition && bySearch;
    });
  }, [
    roleScopedCandidates,
    facultyFilter,
    partyFilter,
    positionFilter,
    searchQuery,
  ]);

  const totalVotes = useMemo(
    () =>
      filteredCandidates.reduce((sum, candidate) => sum + candidate.votes, 0),
    [filteredCandidates],
  );

  const votesTarget = Math.max(1, totalVotes + 500);
  const turnoutPercent = Math.max(
    1,
    Math.min(99, Math.round((totalVotes / votesTarget) * 100)),
  );
  const registeredVoters = useMemo(() => {
    if (isPollingOfficer) {
      if (!assignedStationId) return 0;
      return state.stationRegisteredVoters[assignedStationId] || 0;
    }

    return Object.values(state.stationRegisteredVoters).reduce(
      (sum, count) => sum + Math.max(0, count || 0),
      0,
    );
  }, [isPollingOfficer, assignedStationId, state.stationRegisteredVoters]);

  const voteSummaryInvalid =
    isPollingOfficer && assignedStationId
      ? state.stationRecordedInvalidVotes[assignedStationId] || 0
      : state.recordedInvalidVotes;
  const invalidVotes = voteSummaryInvalid;
  const facultyCount = isPollingOfficer
    ? assignedStationId
      ? 1
      : 0
    : stationFacultyNames.length;

  const POLLING_STATIONS = ["All Faculties", ...stationFacultyNames];

  const cardFilteredCandidates = useMemo(() => {
    return filteredCandidates.filter((c) => {
      const byPos =
        cardPositionFilter === "All Positions" ||
        c.position === cardPositionFilter;
      return byPos;
    });
  }, [filteredCandidates, cardPositionFilter]);

  const tablePollsTotal = useMemo(
    () =>
      Math.max(
        1,
        filteredCandidates.reduce((sum, item) => sum + item.votes, 0),
      ),
    [filteredCandidates],
  );

  const partySummary = useMemo(() => {
    const map: Record<string, number> = {};
    filteredCandidates.forEach((candidate) => {
      if (candidate.party === "Independent") return;
      map[candidate.party] = (map[candidate.party] || 0) + candidate.votes;
    });
    return Object.entries(map)
      .map(([party, votes]) => ({ party, votes }))
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 3);
  }, [filteredCandidates]);

  const topCandidates = useMemo(
    () => [...filteredCandidates].sort((a, b) => b.votes - a.votes).slice(0, 4),
    [filteredCandidates],
  );

  const pendingAnnouncements = useMemo(
    () =>
      state.announcements.filter((item) => item.approvalStatus === "pending"),
    [state.announcements],
  );

  const announcementsForSection = useMemo(() => {
    if (isSuperadmin) return state.announcements;
    return state.announcements.filter((item) => {
      if (item.createdByRole === "polling_officer") {
        return item.createdByUsername === authSession?.username;
      }
      return item.approvalStatus === "approved" || !item.approvalStatus;
    });
  }, [isSuperadmin, state.announcements, authSession?.username]);

  const partiesCampOverview = useMemo(() => {
    const map = new Map<string, { candidates: number; votes: number }>();

    // Only show camps that exist in the registry (no mock/seeded parties).
    for (const camp of state.partyCamps) {
      const label = camp.name.trim();
      if (!label) continue;
      map.set(label, { candidates: 0, votes: 0 });
    }

    // Aggregate candidate counts/votes only for registered camps.
    for (const candidate of state.candidates) {
      const partyLabel = (candidate.party || "").trim();
      if (!partyLabel) continue;
      const row = map.get(partyLabel);
      if (!row) continue;
      row.candidates += 1;
      row.votes += candidate.votes || 0;
      map.set(partyLabel, row);
    }

    return Array.from(map.entries())
      .map(([name, data]) => ({ name, ...data, actions: null }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [state.candidates, state.partyCamps]);

  // `partiesCampTableColumns` is defined later (it needs action handlers).

  const votePartyOptions = useMemo(() => {
    const parties = Array.from(
      new Set(roleScopedCandidates.map((c) => c.party)),
    ).sort((a, b) => a.localeCompare(b));
    return ["All Parties", ...parties];
  }, [roleScopedCandidates]);

  const voteCandidatesForEntry = useMemo(() => {
    return roleScopedCandidates.filter((candidate) => {
      const byPosition =
        votePositionFilter === "All Positions" ||
        candidate.position === votePositionFilter;
      const byParty =
        votePartyFilter === "All Parties" ||
        candidate.party === votePartyFilter;
      const hasRecordedEntry =
        isPollingOfficer && assignedStationId
          ? !!state.stationCandidateVoteEntryTimestamps[assignedStationId]?.[
              candidate.id
            ]
          : !!state.candidateVoteEntryTimestamps[candidate.id];
      const notAlreadyRecorded = !hasRecordedEntry;
      return byPosition && byParty && notAlreadyRecorded;
    });
  }, [
    roleScopedCandidates,
    votePositionFilter,
    votePartyFilter,
    isPollingOfficer,
    assignedStationId,
    state.stationCandidateVoteEntryTimestamps,
    state.candidateVoteEntryTimestamps,
  ]);

  const listStationOptions = useMemo(
    () => ["All Faculties", ...stationFacultyNames],
    [stationFacultyNames],
  );

  const listPartyOptions = useMemo(() => {
    const parties = Array.from(
      new Set(state.candidates.map((c) => c.party)),
    ).sort((a, b) => a.localeCompare(b));
    return ["All Parties", ...parties];
  }, [state.candidates]);

  const listStationVotesMap = useMemo(() => {
    if (!isSuperadmin) return {} as Record<string, number>;

    const totals: Record<string, number> = {};
    Object.values(state.stationCandidateVotes).forEach((stationVotes) => {
      Object.entries(stationVotes).forEach(([candidateId, votes]) => {
        totals[candidateId] = (totals[candidateId] || 0) + (votes || 0);
      });
    });
    return totals;
  }, [isSuperadmin, state.stationCandidateVotes]);

  const listStationTimestampsMap = useMemo(() => {
    if (!isSuperadmin) return {} as Record<string, string>;

    const latestTimestamps: Record<string, string> = {};
    Object.values(state.stationCandidateVoteEntryTimestamps).forEach(
      (stationTimestamps) => {
        Object.entries(stationTimestamps).forEach(
          ([candidateId, timestamp]) => {
            if (!timestamp) return;
            const current = latestTimestamps[candidateId];
            if (
              !current ||
              new Date(timestamp).getTime() > new Date(current).getTime()
            ) {
              latestTimestamps[candidateId] = timestamp;
            }
          },
        );
      },
    );
    return latestTimestamps;
  }, [isSuperadmin, state.stationCandidateVoteEntryTimestamps]);

  const resultsListCandidates = useMemo(() => {
    if (!isSuperadmin) return filteredCandidates;

    const projected = filteredCandidates.map((candidate) => ({
      ...candidate,
      votes: listStationVotesMap[candidate.id] || 0,
    }));

    return projected.filter(
      (candidate) =>
        (listPartyFilter === "All Parties" ||
          candidate.party === listPartyFilter) &&
        (listStationFilter === "All Faculties" ||
          normalizeFacultyName(candidate.faculty) === listStationFilter),
    );
  }, [
    isSuperadmin,
    filteredCandidates,
    listStationVotesMap,
    listPartyFilter,
    listStationFilter,
  ]);

  const getResultsListEntryTimestamp = (
    candidateId: string,
  ): string | undefined => {
    if (isSuperadmin) {
      return listStationTimestampsMap[candidateId];
    }
    return getCandidateVoteEntryTimestamp(candidateId);
  };

  const voteSummaryTotal =
    isPollingOfficer && assignedStationId
      ? state.stationRecordedTotalVotes[assignedStationId] || 0
      : state.recordedTotalVotes;

  const scopedVoteEntryTimestamps = useMemo(
    () =>
      isPollingOfficer && assignedStationId
        ? state.stationCandidateVoteEntryTimestamps[assignedStationId] || {}
        : state.candidateVoteEntryTimestamps,
    [
      isPollingOfficer,
      assignedStationId,
      state.stationCandidateVoteEntryTimestamps,
      state.candidateVoteEntryTimestamps,
    ],
  );

  const completedCandidateEntries = useMemo(
    () =>
      roleScopedCandidates.reduce(
        (count, candidate) =>
          scopedVoteEntryTimestamps[candidate.id] ? count + 1 : count,
        0,
      ),
    [roleScopedCandidates, scopedVoteEntryTimestamps],
  );

  const allCandidateEntriesCompleted =
    roleScopedCandidates.length > 0 &&
    completedCandidateEntries === roleScopedCandidates.length;

  const computedFinalTotalVotes = useMemo(
    () =>
      roleScopedCandidates.reduce((sum, candidate) => sum + candidate.votes, 0),
    [roleScopedCandidates],
  );

  const stationVoteRows = useMemo(
    () =>
      state.pollingStations.map((station) => {
        const assignedOfficer = state.pollingOfficers.find(
          (officer) =>
            officer.assignedStationId === station.id &&
            officer.status === "approved",
        );
        const submission = state.stationVoteSubmissions[station.id];

        return {
          stationId: station.id,
          stationName: getStationDisplayLabel(station.id),
          pollingOfficerName: assignedOfficer?.fullName || "Unassigned",
          totalVotes: state.stationRecordedTotalVotes[station.id] || 0,
          invalidVotes: state.stationRecordedInvalidVotes[station.id] || 0,
          isSubmitted: !!submission,
          isApproved: submission?.approved || false,
          submittedAt: submission?.submittedAt,
          approvedAt: submission?.approvedAt,
        };
      }),
    [
      state.pollingStations,
      state.pollingOfficers,
      state.stationVoteSubmissions,
      state.stationRecordedTotalVotes,
      state.stationRecordedInvalidVotes,
      getStationDisplayLabel,
    ],
  );

  const candidateIdsByParty = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    state.candidates.forEach((candidate) => {
      if (!map[candidate.party]) {
        map[candidate.party] = new Set<string>();
      }
      map[candidate.party].add(candidate.id);
    });
    return map;
  }, [state.candidates]);

  const filteredStationVoteRows = useMemo(() => {
    const byStation =
      votesStationFilter === "All Faculties"
        ? stationVoteRows
        : stationVoteRows.filter(
            (row) => row.stationName === votesStationFilter,
          );

    return byStation.map((row) => {
      const partyCandidateIds =
        votesPartyFilter === "All Parties"
          ? undefined
          : candidateIdsByParty[votesPartyFilter] || new Set<string>();

      const stationVotes = state.stationCandidateVotes[row.stationId] || {};

      const partyScopedTotalVotes =
        votesPartyFilter === "All Parties"
          ? row.totalVotes
          : Object.entries(stationVotes).reduce((sum, [candidateId, votes]) => {
              if (!partyCandidateIds?.has(candidateId)) return sum;
              return sum + (votes || 0);
            }, 0);

      return {
        ...row,
        displayTotalVotes: partyScopedTotalVotes,
      };
    });
  }, [
    votesStationFilter,
    votesPartyFilter,
    stationVoteRows,
    candidateIdsByParty,
    state.stationCandidateVotes,
  ]);

  const getCandidateVoteEntryTimestamp = (
    candidateId: string,
  ): string | undefined => {
    if (isPollingOfficer && assignedStationId) {
      return state.stationCandidateVoteEntryTimestamps[assignedStationId]?.[
        candidateId
      ];
    }
    return state.candidateVoteEntryTimestamps[candidateId];
  };

  const updateState = useCallback(
    (
      updater: (current: AdminState) => AdminState,
      audit?: AdminAuditPayload,
    ) => {
    setState((current) => {
      let next = updater(current);
      if (audit) {
        const actor = audit.actor ?? getAuthSession();
        if (actor) {
          next = {
            ...next,
            auditLogs: appendAuditLog(next.auditLogs, {
              actorRole: actor.role,
              actorUsername: actor.username,
              action: audit.action,
              summary: audit.summary,
              meta: audit.meta,
            }),
          };
        }
      }
      saveState(next);
      return next;
    });
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const loadPartyCamps = async () => {
      try {
        const res = await fetch(`${ADMIN_API_BASE}/camps`);
        if (!res.ok) return;
        const payload = (await res.json()) as unknown;
        if (!Array.isArray(payload)) return;

        const camps = payload
          .map((item) => {
            const camp = item as Partial<PartyCampRegistryEntry> & {
              createdAt?: string | Date;
            };
            if (!camp.id || !camp.name) return null;
            return {
              id: String(camp.id),
              name: String(camp.name ?? ""),
              shortName: String(camp.shortName ?? ""),
              motto: String(camp.motto ?? ""),
              color: String(camp.color ?? "#0A1E8A"),
              flagBearerName: String(camp.flagBearerName ?? ""),
              logoDataUrl:
                typeof camp.logoDataUrl === "string" ? camp.logoDataUrl : undefined,
              createdAt:
                typeof camp.createdAt === "string"
                  ? camp.createdAt
                  : new Date().toISOString(),
              isActive: typeof camp.isActive === "boolean" ? camp.isActive : true,
            } satisfies PartyCampRegistryEntry;
          })
          .filter(Boolean) as PartyCampRegistryEntry[];

        if (cancelled) return;
        setState((current) => {
          const next = { ...current, partyCamps: camps };
          saveState(next);
          return next;
        });
      } catch {
        // ignore; app can still run in local-only mode
      }
    };

    void loadPartyCamps();
    return () => {
      cancelled = true;
    };
  }, []);

  const notifySuccess = useCallback((message: string, description?: string) => {
    toast.success(message, { description });
  }, []);

  const notifyError = useCallback((message: string, description?: string) => {
    toast.error(message, { description });
  }, []);

  const handleAddPartyCamp = async (payload: PartyCampDialogPayload) => {
    const nameTrim = payload.name.trim();
    const lower = nameTrim.toLowerCase();

    const editingId = partyCampEditingId;
    const dupReg = state.partyCamps.some(
      (p) =>
        p.name.trim().toLowerCase() === lower && p.id !== editingId,
    );
    if (dupReg) {
      notifyError(
        "Duplicate party",
        "A party or camp with this name already exists in the registry.",
      );
      return;
    }

    const baseUpdate: Omit<PartyCampRegistryEntry, "id" | "createdAt"> = {
      name: nameTrim,
      shortName: payload.shortName.trim(),
      motto: payload.motto.trim(),
      color: payload.color,
      flagBearerName: payload.flagBearerName,
      logoDataUrl: payload.logoDataUrl,
      isActive: true,
    };

    try {
      if (editingId) {
        const existing = state.partyCamps.find((p) => p.id === editingId);
        if (!existing) {
          notifyError("Edit failed", "That party/camp no longer exists.");
          return;
        }

        const res = await fetch(`${ADMIN_API_BASE}/camps/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...baseUpdate,
            // Preserve current activation state; editing should not implicitly reactivate.
            isActive: existing.isActive,
          }),
        });

        if (!res.ok) {
          const msg =
            res.status === 409
              ? "A party/camp with this name already exists."
              : "Failed to update party/camp.";
          notifyError("Update failed", msg);
          return;
        }

        const updated = (await res.json()) as PartyCampRegistryEntry;

        updateState(
          (current) => ({
            ...current,
            partyCamps: current.partyCamps.map((p) =>
              p.id === editingId ? { ...p, ...updated } : p,
            ),
          }),
          {
            action: "party_camp.update",
            summary: `Updated party/camp: ${nameTrim}`,
            meta: { name: nameTrim },
          },
        );

        notifySuccess(
          "Party / camp updated",
          `${nameTrim} has been updated in the registry.`,
        );
        setAddPartyCampDialogOpen(false);
        setPartyCampEditingId(null);
        setPartyCampDialogInitialPayload(null);
        return;
      }

      const res = await fetch(`${ADMIN_API_BASE}/camps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(baseUpdate),
      });

      if (!res.ok) {
        const msg =
          res.status === 409
            ? "A party/camp with this name already exists."
            : "Failed to add party/camp.";
        notifyError("Add failed", msg);
        return;
      }

      const created = (await res.json()) as PartyCampRegistryEntry;

      updateState(
        (current) => ({
          ...current,
          partyCamps: [created, ...current.partyCamps],
        }),
        {
          action: "party_camp.add",
          summary: `Registered party/camp: ${nameTrim}`,
          meta: { name: nameTrim },
        },
      );

      notifySuccess(
        "Party / camp added",
        `${nameTrim} is in the registry. Assign candidates under Candidates.`,
      );

      setAddPartyCampDialogOpen(false);
    } catch {
      notifyError("Request failed", "Could not reach the camps API.");
    }
  };

  const startEditPartyCamp = useCallback(
    (entry: PartyCampRegistryEntry) => {
    setPartyCampEditingId(entry.id);
    setPartyCampDialogInitialPayload({
      name: entry.name,
      shortName: entry.shortName,
      motto: entry.motto,
      color: entry.color,
      flagBearerName: entry.flagBearerName,
      logoDataUrl: entry.logoDataUrl,
    });
    setAddPartyCampDialogOpen(true);
    },
    [],
  );

  const handleDeletePartyCamp = useCallback(
    async (entry: PartyCampRegistryEntry) => {
      try {
        const res = await fetch(`${ADMIN_API_BASE}/camps/${entry.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          notifyError("Delete failed", "Could not delete this party/camp.");
          return;
        }

        updateState(
          (current) => ({
            ...current,
            partyCamps: current.partyCamps.filter((p) => p.id !== entry.id),
          }),
          {
            action: "party_camp.delete",
            summary: `Deleted party/camp: ${entry.name}`,
            meta: { name: entry.name },
          },
        );
        notifySuccess(
          "Party / camp deleted",
          `${entry.name} was removed from the registry.`,
        );

        if (partyCampEditingId === entry.id) {
          setAddPartyCampDialogOpen(false);
          setPartyCampEditingId(null);
          setPartyCampDialogInitialPayload(null);
        }
      } catch {
        notifyError("Request failed", "Could not reach the camps API.");
      }
    },
    [partyCampEditingId, notifySuccess, updateState],
  );

  const handleDeactivatePartyCamp = useCallback(
    async (entry: PartyCampRegistryEntry) => {
      if (!entry.isActive) return;
      try {
        const res = await fetch(`${ADMIN_API_BASE}/camps/${entry.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: false }),
        });
        if (!res.ok) {
          notifyError("Deactivate failed", "Could not deactivate this party/camp.");
          return;
        }

        updateState(
          (current) => ({
            ...current,
            partyCamps: current.partyCamps.map((p) =>
              p.id === entry.id ? { ...p, isActive: false } : p,
            ),
          }),
          {
            action: "party_camp.deactivate",
            summary: `Deactivated party/camp: ${entry.name}`,
            meta: { name: entry.name },
          },
        );
        notifySuccess(
          "Party / camp deactivated",
          `${entry.name} is now inactive in the registry.`,
        );
      } catch {
        notifyError("Request failed", "Could not reach the camps API.");
      }
    },
    [notifySuccess, updateState],
  );

  const partiesCampTableColumns = useMemo(
    () =>
      createPartiesCampTableColumns(state.partyCamps, {
        onEdit: startEditPartyCamp,
        onDelete: handleDeletePartyCamp,
        onDeactivate: handleDeactivatePartyCamp,
      }),
    [state.partyCamps, startEditPartyCamp, handleDeletePartyCamp, handleDeactivatePartyCamp],
  );

  const computeApprovedVoteAggregation = (
    current: AdminState,
    nextStationVoteSubmissions: Record<string, StationVoteSubmission>,
  ) => {
    const approvedStationIds = new Set(
      Object.entries(nextStationVoteSubmissions)
        .filter(([, submission]) => submission?.approved)
        .map(([stationId]) => stationId),
    );

    const candidateVoteTotals: Record<string, number> = {};
    const candidateLatestTimestamps: Record<string, string> = {};

    approvedStationIds.forEach((stationId) => {
      const stationVotes = current.stationCandidateVotes[stationId] || {};
      Object.entries(stationVotes).forEach(([candidateId, votes]) => {
        candidateVoteTotals[candidateId] =
          (candidateVoteTotals[candidateId] || 0) + (votes || 0);
      });

      const stationTimestamps =
        current.stationCandidateVoteEntryTimestamps[stationId] || {};
      Object.entries(stationTimestamps).forEach(([candidateId, timestamp]) => {
        if (!timestamp) return;
        const existing = candidateLatestTimestamps[candidateId];
        if (!existing || new Date(timestamp) > new Date(existing)) {
          candidateLatestTimestamps[candidateId] = timestamp;
        }
      });
    });

    const recordedTotalVotes = Array.from(approvedStationIds).reduce(
      (sum, stationId) =>
        sum + (current.stationRecordedTotalVotes[stationId] || 0),
      0,
    );

    const recordedInvalidVotes = Array.from(approvedStationIds).reduce(
      (sum, stationId) =>
        sum + (current.stationRecordedInvalidVotes[stationId] || 0),
      0,
    );

    return {
      candidates: current.candidates.map((candidate) => ({
        ...candidate,
        votes: candidateVoteTotals[candidate.id] || 0,
      })),
      candidateVoteEntryTimestamps: candidateLatestTimestamps,
      recordedTotalVotes,
      recordedInvalidVotes,
    };
  };

  const canPollingOfficerMutateElectionData =
    isPollingOfficer && !isElectionEnded;
  const pollingOfficerVoteInputsDisabled =
    isPollingOfficer && (isElectionEnded || !assignedStationId);

  useEffect(() => {
    if (!isPollingOfficer) return;
    setFinalInvalidVotesInput(String(voteSummaryInvalid));
  }, [isPollingOfficer, assignedStationId, voteSummaryInvalid]);

  const handleLogin = (event: React.FormEvent) => {
    event.preventDefault();

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLoginError("");
      notifyError(
        "Missing credentials",
        "Enter both username and password to sign in.",
      );
      return;
    }

    void (async () => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: trimmedUser,
            password,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setLoginError(data?.error || "Invalid username or password.");
          notifyError(
            "Sign-in failed",
            data?.error ||
              "Incorrect username or password. Check your details and try again.",
          );
          return;
        }

        const role =
          data.user?.role === "chairman" ? "superadmin" : "polling_officer";
        const officerId =
          role === "polling_officer"
            ? state.pollingOfficers.find(
                (item) => item.username === data.user.username,
              )?.id
            : undefined;

        localStorage.setItem("ew_iec_token", data.token);
        localStorage.setItem(
          "ew_iec_user",
          JSON.stringify({
            id: data.user.id,
            username: data.user.username,
            role: data.user.role,
            stationId: data.user.stationId ?? null,
          }),
        );
        localStorage.setItem(
          ADMIN_AUTH_KEY,
          JSON.stringify({
            role,
            username: data.user.username,
            officerId,
          } satisfies AuthSession),
        );
        setLoginError("");
        setUsername("");
        setPassword("");
        window.location.reload();
      } catch {
        setLoginError("Unable to reach the election server.");
        notifyError(
          "Sign-in failed",
          "Unable to reach the election server. Is the API running?",
        );
      }
    })();
  };

  const handleLogout = () => {
    localStorage.removeItem(ADMIN_AUTH_KEY);
    localStorage.removeItem("ew_iec_token");
    localStorage.removeItem("ew_iec_user");
    window.location.reload();
  };

  const addPosition = (event: React.FormEvent) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can add positions.");
      return;
    }
    event.preventDefault();
    const value = newPosition.trim();
    if (!value) {
      notifyError("Position name required", "Enter a position before saving.");
      return;
    }

    const alreadyExists = state.positions.some(
      (item) => item.toLowerCase() === value.toLowerCase(),
    );

    if (alreadyExists) {
      notifyError("Position already exists", "Use a different position name.");
      return;
    }

    updateState(
      (current) => ({
        ...current,
        positions: [...current.positions, value],
      }),
      { action: "position.add", summary: `Added position: ${value}` },
    );

    setNewPosition("");
    notifySuccess("Position added", `${value} is now available.`);
  };

  const removePosition = (position: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can remove positions.");
      return;
    }
    updateState(
      (current) => ({
        ...current,
        positions: current.positions.filter((item) => item !== position),
        candidates: current.candidates.filter(
          (item) => item.position !== position,
        ),
      }),
      { action: "position.remove", summary: `Removed position: ${position}` },
    );
    notifySuccess("Position removed", `${position} has been removed.`);
  };

  const resetCandidateForm = () => {
    setEditingCandidateId(null);
    setManifestoUploadStatus("");
    setCandidateAchievementsForm([createEmptyAchievement()]);
    setCandidateForm({
      name: "",
      position: state.positions[0] ?? "President",
      department: "",
      faculty: "",
      party: "Independent",
      independentColor: "Gray",
      photo: "",
      bannerImage: "",
      manifesto: "",
      manifestoPdfDataUrl: "",
      manifestoPdfName: "",
      shortManifesto: "",
      votes: 0,
      year: "2nd year",
    });
  };

  const saveCandidate = (event: React.FormEvent) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can save candidates.");
      return;
    }
    event.preventDefault();
    const parsedAchievements = sanitizeAchievements(candidateAchievementsForm);
    const payload = {
      ...candidateForm,
      name: candidateForm.name.trim(),
      department: candidateForm.department.trim(),
      faculty: normalizeFacultyName(candidateForm.faculty.trim()),
      independentColor:
        candidateForm.party === "Independent"
          ? candidateForm.independentColor?.trim() || ""
          : "",
      bannerImage: candidateForm.bannerImage || "",
      manifesto: candidateForm.manifesto.trim(),
      shortManifesto: candidateForm.manifesto.trim().slice(0, 160),
      manifestoPdfDataUrl: candidateForm.manifestoPdfDataUrl,
      manifestoPdfName: candidateForm.manifestoPdfName,
      achievements:
        parsedAchievements.length > 0 ? parsedAchievements : undefined,
      votes: Number(candidateForm.votes) || 0,
    };

    if (
      !payload.name ||
      !payload.position ||
      !payload.department ||
      !payload.faculty ||
      !payload.manifesto ||
      (payload.party === "Independent" && !payload.independentColor)
    ) {
      notifyError(
        "Candidate form incomplete",
        "Fill all required fields before saving.",
      );
      return;
    }

    if (editingCandidateId) {
      updateState(
        (current) => ({
          ...current,
          candidates: current.candidates.map((item) =>
            item.id === editingCandidateId ? { ...item, ...payload } : item,
          ),
        }),
        {
          action: "candidate.update",
          summary: `Updated candidate: ${payload.name}`,
          meta: {
            candidateId: editingCandidateId,
            position: payload.position,
          },
        },
      );
      resetCandidateForm();
      setCandidateSubSection("view");
      notifySuccess("Candidate updated", `${payload.name} was updated.`);
      return;
    }

    const nextCandidate: Candidate = {
      id: `candidate-${Date.now()}`,
      ...payload,
    };

    updateState(
      (current) => ({
        ...current,
        candidates: [nextCandidate, ...current.candidates],
      }),
      {
        action: "candidate.add",
        summary: `Added candidate: ${payload.name}`,
        meta: { candidateId: nextCandidate.id, position: payload.position },
      },
    );

    resetCandidateForm();
    notifySuccess("Candidate added", `${payload.name} was added.`);
  };

  const editCandidate = (candidate: Candidate) => {
    setEditingCandidateId(candidate.id);
    setManifestoUploadStatus("");
    setCandidateAchievementsForm(
      candidate.achievements && candidate.achievements.length > 0
        ? candidate.achievements
        : [createEmptyAchievement()],
    );
    setCandidateForm({
      name: candidate.name,
      position: candidate.position,
      department: candidate.department,
      faculty: normalizeFacultyName(candidate.faculty),
      party: candidate.party,
      independentColor: candidate.independentColor || "Gray",
      photo: candidate.photo,
      bannerImage: candidate.bannerImage || "",
      manifesto: candidate.manifesto,
      manifestoPdfDataUrl: candidate.manifestoPdfDataUrl || "",
      manifestoPdfName: candidate.manifestoPdfName || "",
      shortManifesto: candidate.shortManifesto,
      votes: candidate.votes,
      year: candidate.year,
    });
  };

  const deleteCandidate = (candidateId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can delete candidates.");
      return;
    }
    const candidateToDelete = state.candidates.find(
      (item) => item.id === candidateId,
    );

    updateState(
      (current) => ({
        ...current,
        candidates: current.candidates.filter((item) => item.id !== candidateId),
      }),
      {
        action: "candidate.delete",
        summary: `Deleted candidate: ${candidateToDelete?.name ?? candidateId}`,
        meta: { candidateId },
      },
    );

    if (editingCandidateId === candidateId) {
      resetCandidateForm();
    }

    notifySuccess(
      "Candidate deleted",
      candidateToDelete
        ? `${candidateToDelete.name} has been removed.`
        : "Candidate has been removed.",
    );
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const value = typeof reader.result === "string" ? reader.result : "";
      setCandidateForm((current) => ({ ...current, photo: value }));
    };
    reader.readAsDataURL(file);
  };

  const handleBannerUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const value = typeof reader.result === "string" ? reader.result : "";
      setCandidateForm((current) => ({ ...current, bannerImage: value }));
    };
    reader.readAsDataURL(file);
  };

  const handleManifestoPdfUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setManifestoUploadStatus("Please upload a valid PDF file.");
      notifyError("Invalid file", "Please upload a valid PDF file.");
      event.target.value = "";
      return;
    }

    setIsManifestoProcessing(true);
    setManifestoUploadStatus("Extracting text from PDF...");

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfjsLib = await import("pdfjs-dist");
      // CDN worker avoids Next/webpack resolving pdf.worker via import.meta.url
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pageTexts: string[] = [];

      for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
        const page = await pdf.getPage(pageIndex);
        const textContent = await page.getTextContent();
        const fragments: PdfTextFragment[] = [];
        for (const item of textContent.items) {
          const candidate = item as {
            str?: unknown;
            transform?: unknown;
            width?: unknown;
          };

          if (typeof candidate.str !== "string") continue;
          if (
            !Array.isArray(candidate.transform) ||
            candidate.transform.length < 6
          )
            continue;

          const x = Number(candidate.transform[4]) || 0;
          const y = Number(candidate.transform[5]) || 0;
          const width = Number(candidate.width) || 0;
          const fontSize =
            Math.max(
              Math.abs(Number(candidate.transform[0]) || 0),
              Math.abs(Number(candidate.transform[3]) || 0),
            ) || 10;

          if (candidate.str.trim().length === 0) continue;
          fragments.push({
            text: candidate.str,
            x,
            y,
            width,
            fontSize,
          });
        }

        const pageText = formatPdfPageText(fragments);

        if (pageText) {
          pageTexts.push(pageText);
        }
      }

      const extractedText = pageTexts.join("\n\n");
      if (!extractedText) {
        setManifestoUploadStatus(
          "No readable text found in this PDF. Please upload a text-based PDF.",
        );
        notifyError(
          "PDF has no readable text",
          "Upload a text-based PDF document.",
        );
        return;
      }

      const pdfDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const value = typeof reader.result === "string" ? reader.result : "";
          resolve(value);
        };
        reader.onerror = () =>
          reject(new Error("Failed to read uploaded PDF."));
        reader.readAsDataURL(file);
      });

      setCandidateForm((current) => ({
        ...current,
        manifesto: extractedText,
        manifestoPdfDataUrl: pdfDataUrl,
        manifestoPdfName: file.name,
      }));

      setManifestoUploadStatus(
        `Loaded ${file.name}. Extracted text from ${pdf.numPages} page(s).`,
      );
      notifySuccess(
        "Manifesto uploaded",
        `${file.name} was processed successfully.`,
      );
    } catch {
      setManifestoUploadStatus(
        "Unable to read this PDF. Please upload another file.",
      );
      notifyError("Unable to read PDF", "Please upload another file.");
    } finally {
      setIsManifestoProcessing(false);
    }
  };

  const publishAnnouncement = (event: React.FormEvent) => {
    if (!isSuperadmin && !isPollingOfficer) {
      notifyError("Unauthorized", "You cannot publish announcements.");
      return;
    }
    event.preventDefault();
    if (isPollingOfficer && isElectionEnded) {
      notifyError(
        "Election has ended",
        "Polling officers cannot submit announcements after election closure.",
      );
      return;
    }
    if (isPollingOfficer && !assignedStationId) {
      notifyError(
        "No station assigned",
        "Contact admin for station assignment.",
      );
      return;
    }
    const title = announcementForm.title.trim();
    const body = announcementForm.body.trim();
    if (!title || !body) {
      notifyError("Announcement incomplete", "Title and body are required.");
      return;
    }

    const createdByRole: Announcement["createdByRole"] = isSuperadmin
      ? "superadmin"
      : "polling_officer";
    const approvalStatus: Announcement["approvalStatus"] = isSuperadmin
      ? "approved"
      : "pending";

    const nextAnnouncement: Announcement = {
      id: `announcement-${Date.now()}`,
      ...announcementForm,
      title,
      body,
      createdByRole,
      createdByUsername: authSession?.username,
      stationId: isPollingOfficer ? assignedStationId : undefined,
      approvalStatus,
      approvedAt: isSuperadmin ? new Date().toISOString() : undefined,
      approvedBy: isSuperadmin ? authSession?.username : undefined,
    };

    updateState(
      (current) => ({
        ...current,
        announcements: [nextAnnouncement, ...current.announcements],
      }),
      {
        action: "announcement.create",
        summary: `Announcement: ${title} (${approvalStatus})`,
        meta: { announcementId: nextAnnouncement.id },
      },
    );

    setAnnouncementForm({
      title: "",
      body: "",
      date: new Date().toISOString().slice(0, 10),
      type: "info",
    });

    notifySuccess(
      "Announcement submitted",
      isSuperadmin
        ? "Announcement published."
        : "Announcement submitted for approval.",
    );
  };

  const updateVotes = (candidateId: string, votes: number) => {
    if (isPollingOfficer && !canPollingOfficerMutateElectionData) {
      notifyError(
        "Polling Officer action blocked",
        "Vote entry is locked because this election is no longer open.",
      );
      return;
    }
    const entryTimestamp = new Date().toISOString();
    const candidateName =
      roleScopedCandidates.find((candidate) => candidate.id === candidateId)
        ?.name || "Candidate";

    if (isPollingOfficer) {
      if (!assignedStationId) {
        notifyError(
          "No faculty assigned",
          "You must be assigned to a faculty before entering votes.",
        );
        return;
      }

      updateState((current) => ({
        ...current,
        stationCandidateVotes: {
          ...current.stationCandidateVotes,
          [assignedStationId]: {
            ...(current.stationCandidateVotes[assignedStationId] || {}),
            [candidateId]: votes,
          },
        },
        stationCandidateVoteEntryTimestamps: {
          ...current.stationCandidateVoteEntryTimestamps,
          [assignedStationId]: {
            ...(current.stationCandidateVoteEntryTimestamps[
              assignedStationId
            ] || {}),
            [candidateId]: entryTimestamp,
          },
        },
      }));

      notifySuccess(
        "Vote recorded successfully",
        `${candidateName}: ${votes.toLocaleString()} votes recorded for ${assignedStationName}.`,
      );
      return;
    }

    updateState((current) => ({
      ...current,
      candidates: current.candidates.map((item) =>
        item.id === candidateId ? { ...item, votes } : item,
      ),
      candidateVoteEntryTimestamps: {
        ...current.candidateVoteEntryTimestamps,
        [candidateId]: entryTimestamp,
      },
    }));

    notifySuccess(
      "Vote recorded successfully",
      `${candidateName}: ${votes.toLocaleString()} votes have been saved.`,
    );
  };

  const updateVoteSummary = (next: {
    recordedTotalVotes?: number;
    recordedInvalidVotes?: number;
  }) => {
    if (isPollingOfficer && !canPollingOfficerMutateElectionData) return;

    if (isPollingOfficer) {
      if (!assignedStationId) return;
      updateState((current) => ({
        ...current,
        stationRecordedTotalVotes: {
          ...current.stationRecordedTotalVotes,
          [assignedStationId]:
            typeof next.recordedTotalVotes === "number"
              ? Math.max(0, next.recordedTotalVotes)
              : current.stationRecordedTotalVotes[assignedStationId] || 0,
        },
        stationRecordedInvalidVotes: {
          ...current.stationRecordedInvalidVotes,
          [assignedStationId]:
            typeof next.recordedInvalidVotes === "number"
              ? Math.max(0, next.recordedInvalidVotes)
              : current.stationRecordedInvalidVotes[assignedStationId] || 0,
        },
      }));
      return;
    }

    updateState((current) => ({
      ...current,
      recordedTotalVotes:
        typeof next.recordedTotalVotes === "number"
          ? Math.max(0, next.recordedTotalVotes)
          : current.recordedTotalVotes,
      recordedInvalidVotes:
        typeof next.recordedInvalidVotes === "number"
          ? Math.max(0, next.recordedInvalidVotes)
          : current.recordedInvalidVotes,
    }));
  };

  const approveAnnouncement = (announcementId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can approve announcements.");
      return;
    }
    updateState(
      (current) => ({
        ...current,
        announcements: current.announcements.map((item) =>
          item.id === announcementId
            ? {
                ...item,
                approvalStatus: "approved",
                approvedAt: new Date().toISOString(),
                approvedBy: authSession?.username,
              }
            : item,
        ),
      }),
      {
        action: "announcement.approve",
        summary: `Approved announcement ${announcementId}`,
        meta: { announcementId },
      },
    );
    notifySuccess("Announcement approved");
  };

  const rejectAnnouncement = (announcementId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can reject announcements.");
      return;
    }
    updateState(
      (current) => ({
        ...current,
        announcements: current.announcements.map((item) =>
          item.id === announcementId
            ? {
                ...item,
                approvalStatus: "rejected",
              }
            : item,
        ),
      }),
      {
        action: "announcement.reject",
        summary: `Rejected announcement ${announcementId}`,
        meta: { announcementId },
      },
    );
    notifySuccess("Announcement rejected");
  };

  const applyCandidateVoteEntry = () => {
    if (!voteEntryCandidateId) {
      notifyError(
        "Select a candidate",
        "Choose a candidate before saving votes.",
      );
      return;
    }

    if (voteEntryCount.trim().length === 0) {
      notifyError(
        "Enter vote count",
        "Provide the number of votes before saving.",
      );
      return;
    }

    const numericVotes = Math.max(0, Number(voteEntryCount) || 0);
    updateVotes(voteEntryCandidateId, numericVotes);
  };

  const submitPollingOfficerFinalVotes = () => {
    if (!isPollingOfficer || pollingOfficerVoteInputsDisabled) {
      notifyError(
        "Final submission unavailable",
        "Final vote submission is currently locked.",
      );
      return;
    }
    if (!allCandidateEntriesCompleted) {
      notifyError(
        "Complete all entries first",
        "Save vote entries for all candidates before final submission.",
      );
      return;
    }
    if (!assignedStationId) {
      notifyError(
        "No faculty assigned",
        "You must be assigned to a faculty before final submission.",
      );
      return;
    }

    const numericInvalidVotes = Math.max(
      0,
      Number(finalInvalidVotesInput) || 0,
    );
    const submittedAt = new Date().toISOString();

    updateState(
      (current) => ({
        ...current,
        stationRecordedTotalVotes: {
          ...current.stationRecordedTotalVotes,
          [assignedStationId]: computedFinalTotalVotes,
        },
        stationRecordedInvalidVotes: {
          ...current.stationRecordedInvalidVotes,
          [assignedStationId]: numericInvalidVotes,
        },
        stationVoteSubmissions: {
          ...current.stationVoteSubmissions,
          [assignedStationId]: {
            submittedAt,
            submittedBy: authSession?.username,
            approved: false,
          },
        },
      }),
      {
        action: "votes.station.submit",
        summary: `Submitted final station votes for ${assignedStationName}`,
        meta: { stationId: assignedStationId },
      },
    );

    notifySuccess(
      "Final votes submitted",
      `Your polling station totals were submitted for ${assignedStationName} and are awaiting approval.`,
    );
  };

  const approveStationVoteSubmission = (stationId: string) => {
    if (!isSuperadmin) {
      notifyError(
        "Unauthorized",
        "Only superadmin can approve polling officer submissions.",
      );
      return;
    }
    if (!state.stationVoteSubmissions[stationId]) {
      notifyError(
        "No submission",
        "There is no pending submission for this station.",
      );
      return;
    }

    updateState(
      (current) => {
        const existingSubmission = current.stationVoteSubmissions[stationId];
        if (!existingSubmission) return current;

        const nextStationVoteSubmissions = {
          ...current.stationVoteSubmissions,
          [stationId]: {
            ...existingSubmission,
            approved: true,
            approvedAt: new Date().toISOString(),
            approvedBy: authSession?.username,
          },
        };

        const approvedAggregation = computeApprovedVoteAggregation(
          current,
          nextStationVoteSubmissions,
        );

        return {
          ...current,
          stationVoteSubmissions: nextStationVoteSubmissions,
          ...approvedAggregation,
        };
      },
      {
        action: "votes.station.approve",
        summary: `Approved station vote submission (${getStationDisplayLabel(stationId)})`,
        meta: { stationId },
      },
    );

    notifySuccess(
      "Submission approved",
      "Approved station votes were added to the main results.",
    );
  };

  const updateElectionStatus = (status: ElectionStatus) => {
    if (!isSuperadmin) return;

    if (!activeElection) {
      notifyError("No active election", "Select an election first.");
      return;
    }

    if (activeElection.status === status) return;

    updateState(
      (current) => ({
        ...current,
        elections: current.elections.map((item) =>
          item.id === current.activeElectionId ? { ...item, status } : item,
        ),
      }),
      {
        action: "election.status",
        summary: `Election status → ${statusLabel[status]} (${activeElection.title})`,
        meta: { electionId: activeElection.id, status },
      },
    );

    notifySuccess(
      "Election status updated",
      `${activeElection.title} is now ${statusLabel[status]}.`,
    );
  };

  const handleElectionStatusSelection = (status: ElectionStatus) => {
    if (!isSuperadmin) return;
    if (!activeElection) {
      notifyError("No active election", "Select an election first.");
      return;
    }

    if (status === "closed" && activeElection.status !== "closed") {
      setPendingElectionStatus("closed");
      toast("Confirm election closure", {
        description: "Click the confirmation button to close this election.",
      });
      return;
    }

    setPendingElectionStatus(null);
    updateElectionStatus(status);
  };

  const confirmElectionClosure = () => {
    if (!isSuperadmin) return;
    if (pendingElectionStatus !== "closed") return;

    updateElectionStatus("closed");
    setPendingElectionStatus(null);
  };

  const savePollingStation = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isSuperadmin) {
      notifyError(
        "Unauthorized",
        "Only superadmin can manage polling stations.",
      );
      return;
    }

    const name = newStation.name.trim();
    const location = newStation.location.trim();
    if (!name || !location) {
      notifyError("Station form incomplete", "Name and location are required.");
      return;
    }

    if (editingStationId) {
      updateState(
        (current) => ({
          ...current,
          pollingStations: current.pollingStations.map((station) =>
            station.id === editingStationId
              ? { ...station, name, location }
              : station,
          ),
        }),
        {
          action: "station.update",
          summary: `Updated polling station: ${name}`,
          meta: { stationId: editingStationId },
        },
      );
      setEditingStationId(null);
      setNewStation({ name: "", location: "" });
      notifySuccess("Polling station updated", `${name} was updated.`);
      return;
    }

    const newId = `station-${Date.now()}`;
    updateState(
      (current) => ({
        ...current,
        pollingStations: [
          {
            id: newId,
            name,
            location,
          },
          ...current.pollingStations,
        ],
      }),
      {
        action: "station.create",
        summary: `Created polling station: ${name}`,
        meta: { stationId: newId },
      },
    );
    setNewStation({ name: "", location: "" });
    notifySuccess("Polling station created", `${name} was added.`);
  };

  const editPollingStation = (station: PollingStation) => {
    if (!isSuperadmin) return;
    setEditingStationId(station.id);
    setNewStation({ name: station.name, location: station.location });
  };

  const deletePollingStation = (stationId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can delete stations.");
      return;
    }
    const stationToDelete = state.pollingStations.find(
      (item) => item.id === stationId,
    );

    updateState(
      (current) => ({
        ...current,
        ...(() => {
          const nextStationRecordedTotalVotes = {
            ...current.stationRecordedTotalVotes,
          };
          delete nextStationRecordedTotalVotes[stationId];

          const nextStationRecordedInvalidVotes = {
            ...current.stationRecordedInvalidVotes,
          };
          delete nextStationRecordedInvalidVotes[stationId];

          const nextStationRegisteredVoters = {
            ...current.stationRegisteredVoters,
          };
          delete nextStationRegisteredVoters[stationId];

          const nextStationCandidateVotes = {
            ...current.stationCandidateVotes,
          };
          delete nextStationCandidateVotes[stationId];

          const nextStationCandidateVoteEntryTimestamps = {
            ...current.stationCandidateVoteEntryTimestamps,
          };
          delete nextStationCandidateVoteEntryTimestamps[stationId];

          const nextStationVoteSubmissions = {
            ...current.stationVoteSubmissions,
          };
          delete nextStationVoteSubmissions[stationId];

          return {
            stationRecordedTotalVotes: nextStationRecordedTotalVotes,
            stationRecordedInvalidVotes: nextStationRecordedInvalidVotes,
            stationRegisteredVoters: nextStationRegisteredVoters,
            stationCandidateVotes: nextStationCandidateVotes,
            stationCandidateVoteEntryTimestamps:
              nextStationCandidateVoteEntryTimestamps,
            stationVoteSubmissions: nextStationVoteSubmissions,
          };
        })(),
        pollingStations: current.pollingStations.filter(
          (item) => item.id !== stationId,
        ),
        pollingOfficers: current.pollingOfficers.map((officer) =>
          officer.assignedStationId === stationId
            ? { ...officer, assignedStationId: undefined }
            : officer,
        ),
      }),
      {
        action: "station.delete",
        summary: `Deleted polling station: ${stationToDelete?.name ?? stationId}`,
        meta: { stationId },
      },
    );

    notifySuccess(
      "Polling station deleted",
      stationToDelete
        ? `${stationToDelete.name} has been removed.`
        : "Station has been removed.",
    );
  };

  const approvePollingOfficer = (officerId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can approve officers.");
      return;
    }
    const stationId = officerStationSelection[officerId];
    if (!stationId) {
      notifyError(
        "Station required",
        "Select a station before approving this officer.",
      );
      return;
    }

    const enteredRegisteredVoters =
      officerRegisteredVoterInput[officerId]?.trim() || "";
    const existingRegisteredVoters = state.stationRegisteredVoters[stationId];

    if (
      !enteredRegisteredVoters &&
      typeof existingRegisteredVoters !== "number"
    ) {
      notifyError(
        "Registered voters required",
        "Enter total registered voters for this polling station.",
      );
      return;
    }

    const parsedRegisteredVoters = enteredRegisteredVoters
      ? Number(enteredRegisteredVoters)
      : existingRegisteredVoters;

    if (
      typeof parsedRegisteredVoters !== "number" ||
      !Number.isFinite(parsedRegisteredVoters) ||
      parsedRegisteredVoters < 0
    ) {
      notifyError(
        "Invalid registered voters",
        "Registered voters must be a valid non-negative number.",
      );
      return;
    }

    const approvedOfficer = state.pollingOfficers.find(
      (o) => o.id === officerId,
    );
    updateState(
      (current) => ({
        ...current,
        stationRegisteredVoters: {
          ...current.stationRegisteredVoters,
          [stationId]: parsedRegisteredVoters,
        },
        pollingOfficers: current.pollingOfficers.map((officer) =>
          officer.id === officerId
            ? {
                ...officer,
                status: "approved",
                assignedStationId: stationId,
                approvedAt: new Date().toISOString(),
              }
            : officer,
        ),
      }),
      {
        action: "officer.approve",
        summary: `Approved polling officer: ${approvedOfficer?.username ?? officerId}`,
        meta: { officerId, stationId },
      },
    );
    setOfficerRegisteredVoterInput((current) => {
      const next = { ...current };
      delete next[officerId];
      return next;
    });
    setOfficerStationSelection((current) => {
      const next = { ...current };
      delete next[officerId];
      return next;
    });

    const stationLabel = getStationDisplayLabel(stationId);

    notifySuccess(
      "Polling officer approved",
      `Registered voters for ${stationLabel} set to ${parsedRegisteredVoters.toLocaleString()}.`,
    );
  };

  const rejectPollingOfficer = (officerId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can reject officers.");
      return;
    }
    const rejectedOfficer = state.pollingOfficers.find(
      (o) => o.id === officerId,
    );
    updateState(
      (current) => ({
        ...current,
        pollingOfficers: current.pollingOfficers.map((officer) =>
          officer.id === officerId
            ? { ...officer, status: "rejected" }
            : officer,
        ),
      }),
      {
        action: "officer.reject",
        summary: `Rejected polling officer: ${rejectedOfficer?.username ?? officerId}`,
        meta: { officerId },
      },
    );
    notifySuccess("Polling officer rejected");
  };

  const updatePollingOfficerStation = (officerId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can reassign stations.");
      return;
    }
    const stationId = officerStationSelection[officerId];

    const reassigned = state.pollingOfficers.find((o) => o.id === officerId);
    updateState(
      (current) => ({
        ...current,
        pollingOfficers: current.pollingOfficers.map((officer) =>
          officer.id === officerId
            ? {
                ...officer,
                assignedStationId: stationId || undefined,
              }
            : officer,
        ),
      }),
      {
        action: "officer.station",
        summary: `Updated officer assignment: ${reassigned?.username ?? officerId}`,
        meta: { officerId, stationId: stationId || "" },
      },
    );
    notifySuccess(
      "Officer station updated",
      stationId ? "Assignment saved." : "Station assignment cleared.",
    );
  };

  const deletePollingOfficerProfile = (officerId: string) => {
    if (!isSuperadmin) {
      notifyError("Unauthorized", "Only superadmin can delete officers.");
      return;
    }

    const officerToDelete = state.pollingOfficers.find(
      (officer) => officer.id === officerId,
    );

    updateState(
      (current) => ({
        ...current,
        pollingOfficers: current.pollingOfficers.filter(
          (officer) => officer.id !== officerId,
        ),
      }),
      {
        action: "officer.delete",
        summary: `Deleted polling officer: ${officerToDelete?.username ?? officerId}`,
        meta: { officerId },
      },
    );

    notifySuccess(
      "Polling officer deleted",
      officerToDelete
        ? `${officerToDelete.fullName} has been removed.`
        : "Officer profile removed.",
    );
  };

  const setOfficerPassword = (officerId: string, newPassword: string) => {
    if (!isSuperadmin) {
      notifyError(
        "Unauthorized",
        "Only superadmin can reset officer passwords.",
      );
      return;
    }
    const trimmed = newPassword.trim();
    if (!trimmed) {
      notifyError("Password required", "Enter a non-empty password.");
      return;
    }
    const officerLabel =
      state.pollingOfficers.find((o) => o.id === officerId)?.username ??
      "officer";
    updateState(
      (current) => ({
        ...current,
        pollingOfficers: current.pollingOfficers.map((officer) =>
          officer.id === officerId
            ? { ...officer, password: trimmed }
            : officer,
        ),
      }),
      {
        action: "officer.password",
        summary: `Reset password for @${officerLabel}`,
        meta: { officerId },
      },
    );
    notifySuccess(
      "Password updated",
      `Sign-in password saved for @${officerLabel}.`,
    );
  };

  if (!isAuthenticated) {
    return (
      <AdminAuthScreen
        handleLogin={handleLogin}
        username={username}
        setUsername={setUsername}
        password={password}
        setPassword={setPassword}
        loginError={loginError}
        setLoginError={setLoginError}
      />
    );
  }

  return (
    <SidebarProvider>
      <Sidebar
        collapsible="icon"
        className="border-r border-sidebar-border bg-sidebar"
      >
        <SidebarHeader className="border-b border-sidebar-border">
          <div className="flex items-center gap-2 px-2 py-3">
            <div className="grid h-10 w-10 shrink-0 place-content-center rounded-full bg-election-navy">
              <img
                src="/logo.png"
                alt="Marble UTG"
                className="h-6 w-6 object-contain"
                decoding="async"
              />
            </div>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-sm font-bold text-sidebar-foreground">
                Marble Admin
              </p>
              <p className="truncate text-xs text-sidebar-foreground/70">
                Election Command Center
              </p>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent className="pl-4 pr-2 pt-2 pb-4 group-data-[collapsible=icon]:px-1.5">
          <SidebarMenu className="gap-3">
            <AdminSidebarNavLinks
              navItems={navItems}
              activeSection={activeSection}
              setActiveSection={setActiveSection}
            />
          </SidebarMenu>
        </SidebarContent>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0 bg-background/30">
        <div className="flex min-h-svh flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-background/80 px-3 py-3 md:hidden">
            <SidebarTrigger className="border border-border bg-card shadow-sm" />
              <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                <span className="truncate text-xs font-semibold text-muted-foreground">
                  {isPollingOfficer
                    ? "Polling Officers Dashboard"
                    : "Admin Dashboard"}
                </span>
                <AccountMenuPopover
                  username={authSession?.username ?? "user"}
                  onSettings={() => setActiveSection("settings")}
                  onLogout={handleLogout}
                >
                  <button
                    type="button"
                    className="shrink-0 rounded-full ring-offset-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    aria-label="Account menu"
                  >
                    <Avatar className="h-8 w-8 border border-border shadow-sm pointer-events-none">
                      <AvatarFallback className="bg-election-navy/10 text-[10px] font-bold text-election-navy">
                        {(authSession?.username ?? "?")
                          .slice(0, 2)
                          .toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </AccountMenuPopover>
              </div>
            </div>

            <div className="flex-1 overflow-x-hidden p-3 md:p-5">
              <div className="rounded-2xl border border-border bg-card p-3 shadow-sm">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <SidebarTrigger className="hidden h-9 w-9 shrink-0 border border-border md:inline-flex" />
                    <div className="relative w-full min-w-0 flex-1 xl:min-w-[260px]">
                    <MapPin
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <select
                      value={facultyFilter}
                      onChange={(event) => setFacultyFilter(event.target.value)}
                      className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-election-info"
                    >
                      {allFaculties.map((faculty) => (
                        <option key={faculty} value={faculty}>
                          {faculty}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative w-full min-w-0 flex-1 xl:min-w-[220px]">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <input
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search candidate, party, position"
                      className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-election-info"
                    />
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="grid h-10 w-10 place-content-center rounded-full border border-border bg-background text-foreground sm:inline-grid"
                        aria-label="Filter by party"
                      >
                        <MoreHorizontal size={16} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      {partyFilterOptions.map((party) => (
                        <DropdownMenuItem
                          key={party}
                          onClick={() => setPartyFilter(party)}
                          className="flex items-center justify-between"
                        >
                          <span>{party}</span>
                          {partyFilter === party ? (
                            <CheckCircle2
                              size={14}
                              className="text-election-info"
                            />
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex w-full flex-wrap items-center justify-end gap-2 xl:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveSection("announcements")}
                    className="relative grid h-10 w-10 shrink-0 place-content-center rounded-full border border-border bg-background text-foreground transition-colors hover:bg-accent/60"
                    aria-label="Open announcements (7 notifications)"
                  >
                    <Bell
                      size={18}
                      className="text-muted-foreground"
                      aria-hidden
                    />
                    <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground ring-2 ring-card">
                      7
                    </span>
                  </button>
                  <AccountMenuPopover
                    username={authSession?.username ?? "user"}
                    onSettings={() => setActiveSection("settings")}
                    onLogout={handleLogout}
                  >
                    <button
                      type="button"
                      className="shrink-0 rounded-full ring-offset-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      aria-label="Account menu"
                    >
                      <Avatar className="h-9 w-9 border border-border shadow-sm pointer-events-none">
                        <AvatarFallback className="bg-election-navy/10 text-xs font-bold text-election-navy">
                          {(authSession?.username ?? "?")
                            .slice(0, 2)
                            .toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </AccountMenuPopover>
                </div>
              </div>
            </div>

            {activeSection === "dashboard" && (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-xl font-black text-election-navy">
                      Votes Received
                    </h3>
                    <div className="mt-4 flex justify-center sm:justify-start lg:justify-center">
                      <SemiCircleGauge
                        value={turnoutPercent}
                        votes={totalVotes}
                        registeredVoters={registeredVoters}
                      />
                    </div>
                  </section>

                  <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-xl font-black text-election-navy">
                      Top Party
                    </h3>
                    <div className="mt-4 space-y-3">
                      {partySummary.map((item) => {
                        const iconColorClass =
                          item.party === "Alliance"
                            ? "text-destructive"
                            : item.party === "Coalition"
                              ? "text-election-info"
                              : "text-election-gold";

                        return (
                          <div
                            key={item.party}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="inline-flex items-center gap-2">
                              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-xs font-bold">
                                <Flag size={14} className={iconColorClass} />
                              </span>
                              <p className="text-sm font-semibold text-foreground">
                                {item.party}
                              </p>
                            </div>
                            <p className="text-xs font-semibold text-muted-foreground">
                              {item.votes.toLocaleString()} Votes
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-xl font-black text-election-navy">
                      Top Candidates
                    </h3>
                    <div className="mt-4 space-y-2">
                      {topCandidates.map((candidate) => (
                        <div
                          key={candidate.id}
                          className="flex items-center justify-between gap-3"
                        >
                          <div className="inline-flex min-w-0 items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${getPartyTone(candidate.party).dotClass}`}
                            />
                            <p className="truncate text-sm font-semibold text-foreground">
                              {candidate.name}
                            </p>
                          </div>
                          <p className="text-xs font-semibold text-muted-foreground">
                            {candidate.votes.toLocaleString()} Votes
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <section className="grid grid-cols-3 gap-2 sm:gap-3">
                  <div className="rounded-2xl border border-border bg-card p-2.5 shadow-sm sm:p-3 md:p-2.5 lg:p-3">
                    <p className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-normal text-muted-foreground sm:text-[10px] sm:tracking-normal md:text-[11px]">
                      Registered Voters
                    </p>
                    <p className="mt-1.5 text-lg font-black text-foreground sm:text-2xl md:text-xl lg:text-2xl">
                      {registeredVoters.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-card p-2.5 shadow-sm sm:p-3 md:p-2.5 lg:p-3">
                    <p className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-normal text-muted-foreground sm:text-[10px] sm:tracking-normal md:text-[11px]">
                      Invalid Vote
                    </p>
                    <p className="mt-1.5 text-lg font-black text-destructive sm:text-2xl md:text-xl lg:text-2xl">
                      {invalidVotes.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-card p-2.5 shadow-sm sm:p-3 md:p-2.5 lg:p-3">
                    <p className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-normal text-muted-foreground sm:text-[10px] sm:tracking-normal md:text-[11px]">
                      Faculty
                    </p>
                    <p className="mt-1.5 text-sm font-black text-election-info sm:text-lg md:text-base lg:text-lg">
                      {isPollingOfficer ? assignedStationName : facultyCount}
                    </p>
                  </div>
                </section>

                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <select
                      value={cardPositionFilter}
                      onChange={(e) => setCardPositionFilter(e.target.value)}
                      className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-election-info sm:w-auto sm:max-w-[220px]"
                    >
                      <option value="All Positions">All Positions</option>
                      {state.positions.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <select
                      value={cardStationFilter}
                      onChange={(e) => setCardStationFilter(e.target.value)}
                      className="w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-election-info sm:w-auto sm:max-w-[220px]"
                    >
                      {POLLING_STATIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <span className="w-full text-left text-xs font-semibold text-muted-foreground sm:ml-auto sm:w-auto sm:text-right">
                      {cardFilteredCandidates.length} candidates
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {cardFilteredCandidates
                      .slice(0, 10)
                      .map((candidate, index) => {
                        const tone = getPartyTone(candidate.party);
                        const cardVoteTotal = Math.max(
                          1,
                          cardFilteredCandidates.reduce(
                            (sum, item) => sum + item.votes,
                            0,
                          ),
                        );
                        const polls = Math.max(
                          1,
                          Math.min(
                            100,
                            Math.round((candidate.votes / cardVoteTotal) * 100),
                          ),
                        );

                        return (
                          <article
                            key={candidate.id}
                            className="rounded-xl border border-border bg-white p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <img
                                  src={candidate.photo}
                                  alt={candidate.name}
                                  className="h-8 w-8 rounded-full border border-border object-cover"
                                />
                                <div>
                                  <p className="max-w-[110px] truncate text-xs font-bold text-foreground">
                                    {candidate.name}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`inline-flex min-h-6 items-center justify-center rounded-full px-2 text-[10px] font-bold ${tone.badgeClass}`}
                              >
                                {candidate.party}
                              </span>
                            </div>

                            <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                              <div className="rounded-lg border border-border px-2 py-1.5">
                                <p className="text-muted-foreground">
                                  Total Votes
                                </p>
                                <p className="font-bold text-foreground">
                                  {candidate.votes.toLocaleString()}
                                </p>
                              </div>
                              <div className="rounded-lg border border-border px-2 py-1.5">
                                <p className="text-muted-foreground">
                                  Position
                                </p>
                                <p className="truncate font-bold text-foreground">
                                  For {candidate.position}
                                </p>
                              </div>
                              <div className="col-span-2 rounded-lg border border-border px-2 py-1.5">
                                <p className="text-muted-foreground">Polls</p>
                                <p className="font-bold text-foreground">
                                  {polls}%
                                </p>
                                <div className="mt-1 h-1.5 w-full rounded-full bg-muted">
                                  <div
                                    className={`h-1.5 rounded-full ${tone.progressClass}`}
                                    style={{ width: `${polls}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                  </div>
                </section>
              </div>
            )}

            {activeSection === "faculties" && (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <h3 className="text-lg font-black text-foreground">
                    Faculties
                  </h3>
                  <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-background">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-card/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="px-3 py-2">Faculties</th>
                          <th className="px-3 py-2 text-right">
                            Number of Candidates
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {allFaculties.slice(1).map((faculty) => {
                          const total = state.candidates.filter(
                            (candidate) => candidate.faculty === faculty,
                          ).length;
                          return (
                            <tr
                              key={faculty}
                              className="border-b border-border/70 last:border-b-0"
                            >
                              <td className="px-3 py-2 text-sm font-semibold text-foreground">
                                {faculty}
                              </td>
                              <td className="px-3 py-2 text-right text-sm font-bold text-election-navy">
                                {total}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <h3 className="text-lg font-black text-foreground">
                    Manage Positions
                  </h3>
                  <form className="mt-3 flex gap-2" onSubmit={addPosition}>
                    <input
                      value={newPosition}
                      onChange={(event) => setNewPosition(event.target.value)}
                      placeholder="Add position"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-xl bg-election-navy px-3 py-2 text-sm font-semibold text-white"
                    >
                      <Plus size={15} />
                      Add
                    </button>
                  </form>

                  <div className="mt-3 max-h-72 space-y-2 overflow-auto pr-1">
                    {state.positions.map((position) => (
                      <div
                        key={position}
                        className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2"
                      >
                        <span className="text-sm text-foreground">
                          {position}
                        </span>
                        <button
                          type="button"
                          onClick={() => removePosition(position)}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-destructive"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-1 pb-3">
                    <p className="text-sm font-bold text-foreground">
                      All Candidates
                    </p>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1 text-xs font-semibold">
                      {[
                        { label: "All", active: true },
                        { label: "2h" },
                        { label: "4h" },
                        { label: "8h" },
                        { label: "24h" },
                      ].map((range) => (
                        <button
                          key={range.label}
                          type="button"
                          className={`rounded-md px-2 py-1 transition ${
                            range.active
                              ? "bg-election-info text-white"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          {range.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 hidden sm:block overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-card/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="px-3 py-2">S/N</th>
                          <th className="px-3 py-2">Name</th>
                          <th className="px-3 py-2">POLLS</th>
                          <th className="px-3 py-2">Party</th>
                          <th className="px-3 py-2">Faculty</th>
                          <th className="px-3 py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCandidates
                          .slice(0, 8)
                          .map((candidate, index) => {
                            const tone = getPartyTone(candidate.party);
                            const candidatePolls = Math.max(
                              0,
                              Math.min(
                                100,
                                Math.round(
                                  (candidate.votes / tablePollsTotal) * 100,
                                ),
                              ),
                            );

                            return (
                              <tr
                                key={candidate.id}
                                className="border-b border-border/70 text-foreground"
                              >
                                <td className="px-3 py-2 text-xs text-muted-foreground">
                                  {index + 1}.
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex items-center gap-2">
                                    <img
                                      src={candidate.photo}
                                      alt={candidate.name}
                                      className="h-6 w-6 rounded-full border border-border object-cover"
                                    />
                                    <span className="max-w-[160px] truncate text-sm font-medium">
                                      {candidate.name}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-sm font-semibold">
                                  {candidatePolls}%
                                </td>
                                <td className="px-3 py-2">
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold">
                                    <span
                                      className={`h-2 w-2 rounded-full ${tone.dotClass}`}
                                    />
                                    {candidate.party}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-sm text-muted-foreground">
                                  {candidate.faculty}
                                </td>
                                <td className="px-3 py-2 text-right text-muted-foreground">
                                  <MoreHorizontal size={14} />
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-3 space-y-2 sm:hidden">
                    {filteredCandidates.slice(0, 8).map((candidate, index) => {
                      const tone = getPartyTone(candidate.party);
                      const candidatePolls = Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round((candidate.votes / tablePollsTotal) * 100),
                        ),
                      );

                      return (
                        <article
                          key={candidate.id}
                          className="rounded-lg border border-border bg-background px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-muted-foreground">
                                {index + 1}.
                              </span>
                              <img
                                src={candidate.photo}
                                alt={candidate.name}
                                className="h-6 w-6 rounded-full border border-border object-cover"
                              />
                              <p className="truncate text-sm font-semibold text-foreground">
                                {candidate.name}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-foreground">
                              {candidatePolls}%
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <span
                                className={`h-2 w-2 rounded-full ${tone.dotClass}`}
                              />
                              {candidate.party}
                            </span>
                            <span className="truncate text-muted-foreground">
                              {candidate.faculty}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {activeSection === "candidates" && (
              <div className="mt-4 space-y-4 overflow-x-hidden">
                {/* Mini Navbar */}
                <div className="bg-card border-b border-border">
                  <div className="flex flex-wrap">
                    <button
                      onClick={() => {
                        resetCandidateForm();
                        setCandidateSubSection("add");
                      }}
                      className={`relative min-w-0 basis-1/2 px-2 py-3 text-center text-sm font-semibold transition-colors sm:flex-1 ${
                        candidateSubSection === "add"
                          ? "text-election-navy dark:text-muted-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Add Candidate
                      {candidateSubSection === "add" && (
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-[3px] bg-election-info rounded-t-full" />
                      )}
                    </button>
                    {editingCandidateId && (
                      <button
                        onClick={() => setCandidateSubSection("update")}
                        className={`relative min-w-0 basis-1/2 px-2 py-3 text-center text-sm font-semibold transition-colors sm:flex-1 ${
                          candidateSubSection === "update"
                            ? "text-election-navy dark:text-muted-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Update Candidate
                        {candidateSubSection === "update" && (
                          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-[3px] bg-election-info rounded-t-full" />
                        )}
                      </button>
                    )}
                    <button
                      onClick={() => setCandidateSubSection("view")}
                      className={`relative min-w-0 basis-1/2 px-2 py-3 text-center text-sm font-semibold transition-colors sm:flex-1 ${
                        candidateSubSection === "view"
                          ? "text-election-navy dark:text-muted-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      View Candidates
                      {candidateSubSection === "view" && (
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-[3px] bg-election-info rounded-t-full" />
                      )}
                    </button>
                  </div>
                </div>

                {candidateSubSection === "add" && (
                  <CandidateEditorForm
                    mode="add"
                    positions={state.positions}
                    candidateForm={candidateForm}
                    setCandidateForm={setCandidateForm}
                    candidateAchievementsForm={candidateAchievementsForm}
                    setCandidateAchievementsForm={setCandidateAchievementsForm}
                    onSubmit={saveCandidate}
                    onPhotoUpload={handlePhotoUpload}
                    onBannerUpload={handleBannerUpload}
                    onManifestoPdfUpload={handleManifestoPdfUpload}
                    isManifestoProcessing={isManifestoProcessing}
                    manifestoUploadStatus={manifestoUploadStatus}
                  />
                )}

                {candidateSubSection === "update" && editingCandidateId && (
                  <CandidateEditorForm
                    mode="update"
                    positions={state.positions}
                    candidateForm={candidateForm}
                    setCandidateForm={setCandidateForm}
                    candidateAchievementsForm={candidateAchievementsForm}
                    setCandidateAchievementsForm={setCandidateAchievementsForm}
                    onSubmit={saveCandidate}
                    onCancelEdit={resetCandidateForm}
                    onPhotoUpload={handlePhotoUpload}
                    onBannerUpload={handleBannerUpload}
                    onManifestoPdfUpload={handleManifestoPdfUpload}
                    isManifestoProcessing={isManifestoProcessing}
                    manifestoUploadStatus={manifestoUploadStatus}
                  />
                )}

                {/* View Candidates View */}
                {candidateSubSection === "view" && (
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-lg font-black text-foreground">
                      Candidate List
                    </h3>
                    <div className="mt-3 space-y-2">
                      {filteredCandidates.map((candidate) => (
                        <div
                          key={candidate.id}
                          className="flex flex-col gap-2 rounded-xl border border-border bg-background px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {candidate.name}
                            </p>
                            <p className="break-words text-xs text-muted-foreground">
                              {candidate.position} | {candidate.party} |{" "}
                              <span title={candidate.faculty}>
                                {getFacultyAcronym(candidate.faculty)}
                              </span>
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                editCandidate(candidate);
                                setCandidateSubSection("update");
                              }}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCandidate(candidate.id)}
                              className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {activeSection === "parties" && (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm lg:col-span-2">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-lg font-black text-foreground">
                        Parties / Camps
                      </h3>
                      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                        Overview of party labels in use across candidates. To
                        change a camp or Independent colors, open{" "}
                        <span className="font-semibold text-foreground">
                          Candidates
                        </span>{" "}
                        and add or update a candidate.
                      </p>
                    </div>
                    {isSuperadmin ? (
                      <Button
                        type="button"
                        className="shrink-0 bg-election-navy text-white hover:bg-election-navy/90"
                        onClick={() => {
                          setPartyCampEditingId(null);
                          setPartyCampDialogInitialPayload(null);
                          setAddPartyCampDialogOpen(true);
                        }}
                      >
                        <Plus size={16} className="mr-1.5" />
                        Add party / camp
                      </Button>
                    ) : null}
                  </div>
                  {isSuperadmin ? (
                    <AddPartyCampDialog
                      open={addPartyCampDialogOpen}
                      onOpenChange={(open) => {
                        setAddPartyCampDialogOpen(open);
                        if (!open) {
                          setPartyCampEditingId(null);
                          setPartyCampDialogInitialPayload(null);
                        }
                      }}
                      onSubmit={handleAddPartyCamp}
                      initialPayload={partyCampDialogInitialPayload}
                      mode={partyCampEditingId ? "edit" : "add"}
                    />
                  ) : null}
                  <div className="mt-4">
                    <DataTable<PartiesCampTableRow>
                      data={partiesCampOverview}
                      columns={partiesCampTableColumns}
                      getRowKey={(row) => row.name}
                      selectable
                      selectionScope="filtered"
                      paginationVariant="wheel"
                      wheelVisibleCount={7}
                      searchPlaceholder="Search parties or camps..."
                      itemsPerPage={10}
                      emptyMessage="No parties/camps yet. Add a party/camp to see it here."
                    />
                  </div>
                </section>
              </div>
            )}

            {activeSection === "operations" && isSuperadmin && (
              <div className="mt-4 space-y-4 overflow-x-hidden">
                <p className="text-sm text-muted-foreground">
                  Manage polling officer accounts under{" "}
                  <button
                    type="button"
                    className="font-semibold text-election-navy underline-offset-2 hover:underline"
                    onClick={() => setActiveSection("users")}
                  >
                    User management
                  </button>
                  .
                </p>
                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <h3 className="text-lg font-black text-foreground">
                    Polling Stations
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Superadmin can create, update, and delete polling stations.
                  </p>

                  <form
                    className="mt-3 grid gap-2"
                    onSubmit={savePollingStation}
                  >
                    <input
                      value={newStation.name}
                      onChange={(event) =>
                        setNewStation((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      placeholder="Polling station name"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    />
                    <input
                      value={newStation.location}
                      onChange={(event) =>
                        setNewStation((current) => ({
                          ...current,
                          location: event.target.value,
                        }))
                      }
                      placeholder="Location"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        className="rounded-xl bg-election-navy px-4 py-2 text-sm font-semibold text-white"
                      >
                        {editingStationId ? "Update Station" : "Create Station"}
                      </button>
                      {editingStationId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStationId(null);
                            setNewStation({ name: "", location: "" });
                          }}
                          className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="mt-4 space-y-2">
                    {state.pollingStations.map((station) => (
                      <div
                        key={station.id}
                        className="flex flex-col gap-2 rounded-xl border border-border bg-background px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">
                            {getStationDisplayLabel(station.id)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {station.location}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => editPollingStation(station)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePollingStation(station.id)}
                            className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeSection === "users" && isSuperadmin && (
              <UserManagementSection
                officers={state.pollingOfficers}
                stationFacultyNames={stationFacultyNames}
                stationRegisteredVoters={state.stationRegisteredVoters}
                getStationDisplayLabel={getStationDisplayLabel}
                officerStationSelection={officerStationSelection}
                setOfficerStationSelection={setOfficerStationSelection}
                officerRegisteredVoterInput={officerRegisteredVoterInput}
                setOfficerRegisteredVoterInput={setOfficerRegisteredVoterInput}
                approvePollingOfficer={approvePollingOfficer}
                rejectPollingOfficer={rejectPollingOfficer}
                updatePollingOfficerStation={updatePollingOfficerStation}
                deletePollingOfficerProfile={deletePollingOfficerProfile}
                setOfficerPassword={setOfficerPassword}
                onPasswordFormError={(description) =>
                  notifyError("Invalid password", description)
                }
              />
            )}

            {activeSection === "audit_logs" && isSuperadmin && (
              <div className="mt-4 space-y-4">
                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="text-lg font-black text-foreground">
                        Audit logs
                      </h3>
                      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                        Recent admin actions (newest first), stored in this
                        browser. Up to 500 entries are kept.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!state.auditLogs?.length}
                      onClick={() =>
                        updateState((current) => ({
                          ...current,
                          auditLogs: [],
                        }))
                      }
                    >
                      Clear logs
                    </Button>
                  </div>
                  <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-background">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-card/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="px-3 py-2">Time</th>
                          <th className="px-3 py-2">Actor</th>
                          <th className="px-3 py-2">Action</th>
                          <th className="px-3 py-2">Summary</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(!state.auditLogs || state.auditLogs.length === 0) && (
                          <tr>
                            <td
                              colSpan={4}
                              className="px-3 py-8 text-center text-muted-foreground"
                            >
                              No audit entries yet. Actions you take from now on
                              will appear here.
                            </td>
                          </tr>
                        )}
                        {state.auditLogs?.map((entry) => (
                          <tr
                            key={entry.id}
                            className="border-b border-border/70 last:border-b-0"
                          >
                            <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
                              {new Date(entry.at).toLocaleString()}
                            </td>
                            <td className="px-3 py-2">
                              <span className="font-semibold text-foreground">
                                @{entry.actorUsername}
                              </span>
                              <span className="ml-1 text-xs capitalize text-muted-foreground">
                                ({entry.actorRole.replace(/_/g, " ")})
                              </span>
                            </td>
                            <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                              {entry.action}
                            </td>
                            <td className="max-w-md px-3 py-2 text-foreground">
                              {entry.summary}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeSection === "results" && (
              <div className="mt-4 space-y-4 overflow-x-hidden">
                <div className="border-b border-border bg-card">
                  <div className="flex flex-wrap">
                    <button
                      type="button"
                      onClick={() => setResultsSubSection("votes")}
                      className={`relative min-w-0 basis-1/2 px-2 py-3 text-center text-sm font-semibold transition-colors sm:flex-1 ${
                        resultsSubSection === "votes"
                          ? "text-election-navy dark:text-muted-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Votes
                      {resultsSubSection === "votes" && (
                        <div className="absolute bottom-0 left-1/2 h-[3px] w-16 -translate-x-1/2 rounded-t-full bg-election-info" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setResultsSubSection("list")}
                      className={`relative min-w-0 basis-1/2 px-2 py-3 text-center text-sm font-semibold transition-colors sm:flex-1 ${
                        resultsSubSection === "list"
                          ? "text-election-navy dark:text-muted-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Candidates List
                      {resultsSubSection === "list" && (
                        <div className="absolute bottom-0 left-1/2 h-[3px] w-16 -translate-x-1/2 rounded-t-full bg-election-info" />
                      )}
                    </button>
                  </div>
                </div>

                {resultsSubSection === "votes" && (
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-lg font-black text-foreground">
                      Votes
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {isSuperadmin
                        ? "Review station submissions and approve each one."
                        : "Enter candidate-specific votes."}
                    </p>
                    {isSuperadmin ? (
                      <>
                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                          <select
                            value={votesStationFilter}
                            onChange={(event) =>
                              setVotesStationFilter(event.target.value)
                            }
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                          >
                            {listStationOptions.map((stationName) => {
                              return (
                                <option key={stationName} value={stationName}>
                                  {stationName}
                                </option>
                              );
                            })}
                          </select>

                          <select
                            value={votesPartyFilter}
                            onChange={(event) =>
                              setVotesPartyFilter(event.target.value)
                            }
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                          >
                            {listPartyOptions.map((party) => (
                              <option key={party} value={party}>
                                {party}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-background">
                          <table className="min-w-full text-sm">
                            <thead>
                              <tr className="border-b border-border bg-card/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                <th className="px-3 py-2">Faculty</th>
                                <th className="px-3 py-2">Polling Officer</th>
                                <th className="px-3 py-2 text-right">
                                  Total Votes
                                </th>
                                <th className="px-3 py-2 text-right">
                                  Invalid Votes
                                </th>
                                <th className="px-3 py-2">Submitted At</th>
                                <th className="px-3 py-2">Approved At</th>
                                <th className="px-3 py-2 text-center">
                                  Status
                                </th>
                                <th className="px-3 py-2 text-right">
                                  Actions
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredStationVoteRows.map((row) => (
                                <tr
                                  key={row.stationId}
                                  className="border-b border-border/70 last:border-b-0"
                                >
                                  <td className="px-3 py-2 font-semibold text-foreground">
                                    {row.stationName}
                                  </td>
                                  <td className="px-3 py-2 text-muted-foreground">
                                    {row.pollingOfficerName}
                                  </td>
                                  <td className="px-3 py-2 text-right font-bold text-foreground">
                                    {row.isSubmitted
                                      ? row.displayTotalVotes.toLocaleString()
                                      : "-"}
                                  </td>
                                  <td className="px-3 py-2 text-right font-bold text-foreground">
                                    {row.isSubmitted
                                      ? votesPartyFilter === "All Parties"
                                        ? row.invalidVotes.toLocaleString()
                                        : "-"
                                      : "-"}
                                  </td>
                                  <td className="px-3 py-2 text-xs text-muted-foreground">
                                    {row.isSubmitted
                                      ? formatVoteEntryTimestamp(
                                          row.submittedAt,
                                        )
                                      : "-"}
                                  </td>
                                  <td className="px-3 py-2 text-xs text-muted-foreground">
                                    {row.isApproved
                                      ? formatVoteEntryTimestamp(row.approvedAt)
                                      : "-"}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    <span
                                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                                        !row.isSubmitted
                                          ? "bg-muted text-muted-foreground"
                                          : row.isApproved
                                            ? "bg-emerald-100 text-emerald-700"
                                            : "bg-amber-100 text-amber-700"
                                      }`}
                                    >
                                      {!row.isSubmitted
                                        ? "Not Submitted"
                                        : row.isApproved
                                          ? "Approved"
                                          : "Pending"}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <details className="relative inline-block text-left">
                                      <summary className="inline-flex cursor-pointer list-none rounded-md border border-border p-1 text-muted-foreground hover:bg-card [&::-webkit-details-marker]:hidden">
                                        <MoreHorizontal size={16} />
                                      </summary>
                                      <div className="absolute right-0 z-10 mt-1 min-w-[8rem] rounded-md border border-border bg-card p-1 shadow-lg">
                                        <button
                                          type="button"
                                          disabled={
                                            !row.isSubmitted || row.isApproved
                                          }
                                          onClick={() =>
                                            approveStationVoteSubmission(
                                              row.stationId,
                                            )
                                          }
                                          className="w-full rounded px-2 py-1 text-left text-xs font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                          Approve
                                        </button>
                                      </div>
                                    </details>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <>
                        {isPollingOfficer && isElectionEnded && (
                          <p className="mt-2 text-xs font-semibold text-destructive">
                            Election has ended. Polling officers cannot update
                            election data.
                          </p>
                        )}
                        {isPollingOfficer && !assignedStationId && (
                          <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
                            No faculty assigned yet. Vote data is locked until
                            assignment is done.
                          </p>
                        )}
                        {isPollingOfficer && assignedStationId && (
                          <p className="mt-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground">
                            Showing data for: {assignedStationName}
                          </p>
                        )}

                        <div className="mt-4 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground">
                          Completed entries: {completedCandidateEntries} /{" "}
                          {roleScopedCandidates.length}
                        </div>

                        {isPollingOfficer && allCandidateEntriesCompleted ? (
                          <div className="mt-4 rounded-2xl border border-border bg-background p-4">
                            <h4 className="text-base font-black text-foreground">
                              Final Submit
                            </h4>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Review the final station totals, enter invalid
                              votes, then submit.
                            </p>

                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                              <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Total Votes
                                </label>
                                <input
                                  type="number"
                                  value={computedFinalTotalVotes}
                                  readOnly
                                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                                />
                              </div>

                              <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Invalid Votes
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={finalInvalidVotesInput}
                                  disabled={pollingOfficerVoteInputsDisabled}
                                  onChange={(event) =>
                                    setFinalInvalidVotesInput(
                                      event.target.value,
                                    )
                                  }
                                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                                />
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={
                                pollingOfficerVoteInputsDisabled ||
                                finalInvalidVotesInput.trim().length === 0
                              }
                              onClick={submitPollingOfficerFinalVotes}
                              className="mt-4 rounded-xl bg-election-info px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              Submit Final Votes
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_auto]">
                              <select
                                value={votePositionFilter}
                                disabled={pollingOfficerVoteInputsDisabled}
                                onChange={(event) => {
                                  setVotePositionFilter(event.target.value);
                                  setVoteEntryCandidateId("");
                                }}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <option value="All Positions">
                                  All Positions
                                </option>
                                {state.positions.map((position) => (
                                  <option key={position} value={position}>
                                    {position}
                                  </option>
                                ))}
                              </select>

                              <select
                                value={votePartyFilter}
                                disabled={pollingOfficerVoteInputsDisabled}
                                onChange={(event) => {
                                  setVotePartyFilter(event.target.value);
                                  setVoteEntryCandidateId("");
                                }}
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {votePartyOptions.map((party) => (
                                  <option key={party} value={party}>
                                    {party}
                                  </option>
                                ))}
                              </select>

                              <div className="hidden md:block" />
                            </div>

                            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_180px_auto]">
                              <select
                                value={voteEntryCandidateId}
                                disabled={pollingOfficerVoteInputsDisabled}
                                onChange={(event) =>
                                  setVoteEntryCandidateId(event.target.value)
                                }
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <option value="">Select Candidate</option>
                                {voteCandidatesForEntry.map((candidate) => (
                                  <option
                                    key={candidate.id}
                                    value={candidate.id}
                                  >
                                    {candidate.name} - {candidate.position} (
                                    {candidate.party})
                                  </option>
                                ))}
                              </select>

                              <input
                                type="number"
                                min={0}
                                placeholder="Votes"
                                value={voteEntryCount}
                                disabled={pollingOfficerVoteInputsDisabled}
                                onChange={(event) =>
                                  setVoteEntryCount(event.target.value)
                                }
                                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                              />

                              <button
                                type="button"
                                disabled={pollingOfficerVoteInputsDisabled}
                                onClick={applyCandidateVoteEntry}
                                className="rounded-xl bg-election-navy px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Save
                              </button>
                            </div>
                          </>
                        )}
                      </>
                    )}
                  </section>
                )}

                {resultsSubSection === "list" && (
                  <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                    <h3 className="text-lg font-black text-foreground">
                      Candidates List
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Candidate name, party, faculty acronym, vote totals, and
                      latest center entry time.
                    </p>

                    {isSuperadmin && (
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <select
                          value={listStationFilter}
                          onChange={(event) =>
                            setListStationFilter(event.target.value)
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                        >
                          {listStationOptions.map((stationName) => {
                            return (
                              <option key={stationName} value={stationName}>
                                {stationName}
                              </option>
                            );
                          })}
                        </select>

                        <select
                          value={listPartyFilter}
                          onChange={(event) =>
                            setListPartyFilter(event.target.value)
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                        >
                          {listPartyOptions.map((party) => (
                            <option key={party} value={party}>
                              {party}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-background">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="border-b border-border bg-card/70 text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <th className="px-3 py-2">Candidate</th>
                            <th className="px-3 py-2">Party</th>
                            <th className="px-3 py-2">Faculty</th>
                            <th className="px-3 py-2">Entry Time</th>
                            <th className="px-3 py-2 text-right">Votes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {resultsListCandidates.map((candidate) => {
                            const partyColor =
                              getCandidatePartyColor(candidate);
                            return (
                              <tr
                                key={candidate.id}
                                className="border-b border-border/70 last:border-b-0"
                              >
                                <td className="px-3 py-2 text-sm font-semibold text-foreground">
                                  <span
                                    className="md:hidden"
                                    title={candidate.name}
                                  >
                                    {abbreviateCandidateName(candidate.name)}
                                  </span>
                                  <span className="hidden md:inline">
                                    {candidate.name}
                                  </span>
                                </td>
                                <td className="px-3 py-2">
                                  <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold">
                                    <span
                                      className="h-2.5 w-2.5 rounded-full"
                                      style={{ backgroundColor: partyColor }}
                                    />
                                    {candidate.party}
                                  </span>
                                  <span
                                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white md:hidden"
                                    style={{ backgroundColor: partyColor }}
                                    title={candidate.party}
                                    aria-label={candidate.party}
                                  >
                                    {getPartyInitial(candidate.party)}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-sm text-muted-foreground">
                                  <span title={candidate.faculty}>
                                    {getFacultyAcronym(candidate.faculty)}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-sm text-muted-foreground">
                                  {formatVoteEntryTimestamp(
                                    getResultsListEntryTimestamp(candidate.id),
                                  )}
                                </td>
                                <td className="px-3 py-2 text-right text-sm font-bold text-foreground">
                                  {candidate.votes.toLocaleString()}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}

            {activeSection === "announcements" && (
              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <h3 className="text-lg font-black text-foreground">
                    Publish Announcement
                  </h3>
                  {isPollingOfficer && assignedStationId && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Faculty scope: {assignedStationName}. Announcement
                      requires superadmin approval before it appears in user
                      view.
                    </p>
                  )}
                  {isPollingOfficer && !assignedStationId && (
                    <p className="mt-1 text-xs text-amber-700">
                      You need an assigned faculty before submitting
                      announcements.
                    </p>
                  )}
                  {isPollingOfficer && isElectionEnded && (
                    <p className="mt-1 text-xs text-destructive">
                      Election has ended. Polling officers cannot submit
                      announcements.
                    </p>
                  )}
                  <form
                    className="mt-3 space-y-3"
                    onSubmit={publishAnnouncement}
                  >
                    <input
                      value={announcementForm.title}
                      onChange={(event) =>
                        setAnnouncementForm((current) => ({
                          ...current,
                          title: event.target.value,
                        }))
                      }
                      placeholder="Announcement title"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    />

                    <textarea
                      value={announcementForm.body}
                      onChange={(event) =>
                        setAnnouncementForm((current) => ({
                          ...current,
                          body: event.target.value,
                        }))
                      }
                      placeholder="Announcement details"
                      className="min-h-24 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    />

                    <div className="grid gap-3 md:grid-cols-2">
                      <input
                        type="date"
                        value={announcementForm.date}
                        onChange={(event) =>
                          setAnnouncementForm((current) => ({
                            ...current,
                            date: event.target.value,
                          }))
                        }
                        className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                      />

                      <select
                        value={announcementForm.type}
                        onChange={(event) =>
                          setAnnouncementForm((current) => ({
                            ...current,
                            type: event.target.value as Announcement["type"],
                          }))
                        }
                        className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                      >
                        <option value="info">Info</option>
                        <option value="urgent">Urgent</option>
                        <option value="result">Result</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={
                        isPollingOfficer &&
                        (!assignedStationId || isElectionEnded)
                      }
                      className="rounded-xl bg-election-navy px-4 py-2 text-sm font-semibold text-white"
                    >
                      {isSuperadmin ? "Publish" : "Submit For Approval"}
                    </button>
                  </form>
                </section>

                <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <h3 className="text-lg font-black text-foreground">
                    {isSuperadmin ? "All Announcements" : "My Announcements"}
                  </h3>
                  {isSuperadmin && pendingAnnouncements.length > 0 && (
                    <div className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                        Pending Approval ({pendingAnnouncements.length})
                      </p>
                      {pendingAnnouncements.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-amber-200 bg-white px-3 py-2"
                        >
                          <p className="text-sm font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {item.createdByUsername || "unknown"} | {item.date}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => approveAnnouncement(item.id)}
                              className="rounded-lg bg-election-navy px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectAnnouncement(item.id)}
                              className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 space-y-2">
                    {announcementsForSection.slice(0, 8).map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-border bg-background px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold uppercase text-muted-foreground">
                              {item.type}
                            </span>
                            <span
                              className={`text-[10px] font-semibold uppercase ${
                                item.approvalStatus === "pending"
                                  ? "text-amber-700"
                                  : item.approvalStatus === "rejected"
                                    ? "text-destructive"
                                    : "text-election-success"
                              }`}
                            >
                              {item.approvalStatus || "approved"}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.date}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeSection === "settings" && (
              <>
                {isSuperadmin ? (
                  <div className="mt-4 grid gap-4 xl:grid-cols-2">
                    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <h3 className="text-lg font-black text-foreground">
                        Elections
                      </h3>
                      <div className="mt-4 space-y-2">
                        {state.elections.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              updateState(
                                (current) => ({
                                  ...current,
                                  activeElectionId: item.id,
                                }),
                                {
                                  action: "election.active",
                                  summary: `Switched active election: ${item.title}`,
                                  meta: { electionId: item.id },
                                },
                              )
                            }
                            className={`w-full rounded-xl border px-3 py-2 text-left ${
                              item.id === state.activeElectionId
                                ? "border-border bg-muted/40"
                                : "border-border bg-background"
                            }`}
                          >
                            <p className="text-sm font-semibold text-foreground">
                              {item.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.year} | {statusLabel[item.status]}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <h3 className="text-lg font-black text-foreground">
                        Manage Election Status
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Active election:{" "}
                        {activeElection?.title ?? "None selected"}
                      </p>

                      <select
                        value={activeElection?.status ?? "draft"}
                        onChange={(event) =>
                          handleElectionStatusSelection(
                            event.target.value as ElectionStatus,
                          )
                        }
                        className="mt-3 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                      >
                        <option value="open">Open</option>
                        <option value="closed">Closed</option>
                      </select>

                      {pendingElectionStatus === "closed" && (
                        <button
                          type="button"
                          onClick={confirmElectionClosure}
                          className="mt-3 w-full rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white"
                        >
                          Confirm Close Election
                        </button>
                      )}

                      <p className="mt-1 text-xs text-muted-foreground">
                        Ending election locks polling officers from updating
                        election data.
                      </p>
                    </section>
                  </div>
                ) : (
                  <div className="mt-4 grid gap-4 xl:grid-cols-2">
                    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <h3 className="text-lg font-black text-foreground">
                        Account Settings
                      </h3>
                      <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                        <p>
                          Username:{" "}
                          <span className="font-semibold text-foreground">
                            {authSession?.username}
                          </span>
                        </p>
                        <p>
                          Role:{" "}
                          <span className="font-semibold text-foreground">
                            Polling Officer
                          </span>
                        </p>
                        <p>
                          Assigned Faculty:{" "}
                          <span className="font-semibold text-foreground">
                            {assignedStationName}
                          </span>
                        </p>
                        <p>
                          Election Status:{" "}
                          <span className="font-semibold text-foreground">
                            {statusLabel[activeElection?.status || "draft"]}
                          </span>
                        </p>
                      </div>
                    </section>

                    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <h3 className="text-lg font-black text-foreground">
                        Access Scope
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Dashboard and vote data are limited to your assigned
                        faculty only.
                      </p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Announcements submitted by polling officers remain
                        pending until approved by superadmin.
                      </p>
                    </section>
                  </div>
                )}
              </>
            )}
            </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default Admin;
