import { useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { Search, UserCheck } from "lucide-react";

export type PollingOfficerStatus = "pending" | "approved" | "rejected";

export type ManagedPollingOfficer = {
  id: string;
  fullName: string;
  username: string;
  status: PollingOfficerStatus;
  assignedStationId?: string;
};

type StatusFilter = "all" | PollingOfficerStatus;

export type UserManagementSectionProps = {
  officers: ManagedPollingOfficer[];
  stationFacultyNames: string[];
  stationRegisteredVoters: Record<string, number>;
  getStationDisplayLabel: (stationId?: string) => string;
  officerStationSelection: Record<string, string>;
  setOfficerStationSelection: Dispatch<SetStateAction<Record<string, string>>>;
  officerRegisteredVoterInput: Record<string, string>;
  setOfficerRegisteredVoterInput: Dispatch<
    SetStateAction<Record<string, string>>
  >;
  approvePollingOfficer: (officerId: string) => void;
  rejectPollingOfficer: (officerId: string) => void;
  updatePollingOfficerStation: (officerId: string) => void;
  deletePollingOfficerProfile: (officerId: string) => void;
  setOfficerPassword: (officerId: string, password: string) => void;
  onPasswordFormError: (description: string) => void;
};

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const UserManagementSection = ({
  officers,
  stationFacultyNames,
  stationRegisteredVoters,
  getStationDisplayLabel,
  officerStationSelection,
  setOfficerStationSelection,
  officerRegisteredVoterInput,
  setOfficerRegisteredVoterInput,
  approvePollingOfficer,
  rejectPollingOfficer,
  updatePollingOfficerStation,
  deletePollingOfficerProfile,
  setOfficerPassword,
  onPasswordFormError,
}: UserManagementSectionProps) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [passwordPanelOfficerId, setPasswordPanelOfficerId] = useState<
    string | null
  >(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const filteredOfficers = useMemo(() => {
    let list = officers;
    if (statusFilter !== "all") {
      list = list.filter((o) => o.status === statusFilter);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.fullName.toLowerCase().includes(q) ||
          o.username.toLowerCase().includes(q),
      );
    }
    return list;
  }, [officers, statusFilter, searchQuery]);

  const openPasswordPanel = (officerId: string) => {
    setPasswordPanelOfficerId(officerId);
    setNewPassword("");
    setConfirmPassword("");
  };

  const closePasswordPanel = () => {
    setPasswordPanelOfficerId(null);
    setNewPassword("");
    setConfirmPassword("");
  };

  const submitPasswordReset = (officerId: string) => {
    const a = newPassword.trim();
    const b = confirmPassword.trim();
    if (!a || !b) {
      onPasswordFormError("Enter and confirm the new password.");
      return;
    }
    if (a !== b) {
      onPasswordFormError("Passwords do not match.");
      return;
    }
    setOfficerPassword(officerId, a);
    closePasswordPanel();
  };

  return (
    <div className="mt-4 space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <h3 className="text-lg font-black text-foreground">User management</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Review polling officer signups, approve or reject accounts, assign
          faculties, reset passwords, and remove profiles.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {statusFilters.map(({ value, label }) => {
              const active = statusFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-election-navy text-white"
                      : "border border-border bg-background text-foreground hover:bg-muted/60"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or username…"
              className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-sm"
              aria-label="Search officers"
            />
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {filteredOfficers.length === 0 && (
            <p className="rounded-xl border border-border bg-background px-3 py-4 text-center text-sm text-muted-foreground">
              No officers match the current filter.
            </p>
          )}

          {filteredOfficers.map((officer) => {
            const statusTone =
              officer.status === "approved"
                ? "text-election-success"
                : officer.status === "pending"
                  ? "text-election-info"
                  : "text-destructive";

            return (
              <div
                key={officer.id}
                className="rounded-xl border border-border bg-background p-3"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {officer.fullName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      @{officer.username}
                    </p>
                    {officer.status !== "pending" && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {officer.assignedStationId
                          ? getStationDisplayLabel(officer.assignedStationId)
                          : "No faculty assigned"}
                      </p>
                    )}
                  </div>
                  <p
                    className={`shrink-0 text-xs font-semibold capitalize ${statusTone}`}
                  >
                    {officer.status}
                  </p>
                </div>

                {officer.status === "pending" && (
                  <>
                    <select
                      value={officerStationSelection[officer.id] || ""}
                      onChange={(event) => {
                        const nextStationId = event.target.value;
                        setOfficerStationSelection((current) => ({
                          ...current,
                          [officer.id]: nextStationId,
                        }));
                        setOfficerRegisteredVoterInput((current) => ({
                          ...current,
                          [officer.id]: nextStationId
                            ? String(
                                stationRegisteredVoters[nextStationId] ?? "",
                              )
                            : "",
                        }));
                      }}
                      className="mt-2 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                    >
                      <option value="">Assign faculty</option>
                      {stationFacultyNames.map((faculty) => (
                        <option key={faculty} value={faculty}>
                          {faculty}
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min={0}
                      value={officerRegisteredVoterInput[officer.id] || ""}
                      onChange={(event) =>
                        setOfficerRegisteredVoterInput((current) => ({
                          ...current,
                          [officer.id]: event.target.value,
                        }))
                      }
                      placeholder="Registered voters for selected station"
                      className="mt-2 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => approvePollingOfficer(officer.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-election-navy px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <UserCheck size={14} />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectPollingOfficer(officer.id)}
                        className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive"
                      >
                        Reject
                      </button>
                    </div>
                  </>
                )}

                {(officer.status === "approved" ||
                  officer.status === "rejected") && (
                  <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                    <select
                      value={
                        officerStationSelection[officer.id] ??
                        officer.assignedStationId ??
                        ""
                      }
                      onChange={(event) =>
                        setOfficerStationSelection((current) => ({
                          ...current,
                          [officer.id]: event.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                    >
                      <option value="">No faculty assigned</option>
                      {stationFacultyNames.map((faculty) => (
                        <option key={faculty} value={faculty}>
                          {faculty}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => updatePollingOfficerStation(officer.id)}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground"
                    >
                      Save assignment
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePollingOfficerProfile(officer.id)}
                      className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive"
                    >
                      Delete
                    </button>
                  </div>
                )}

                <div className="mt-3 border-t border-border pt-3">
                  {passwordPanelOfficerId !== officer.id ? (
                    <button
                      type="button"
                      onClick={() => openPasswordPanel(officer.id)}
                      className="text-xs font-semibold text-election-navy underline-offset-2 hover:underline"
                    >
                      Set password
                    </button>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password"
                        className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                      />
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm password"
                        className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm"
                      />
                      <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => submitPasswordReset(officer.id)}
                          className="rounded-lg bg-election-navy px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save password
                        </button>
                        <button
                          type="button"
                          onClick={closePasswordPanel}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default UserManagementSection;
