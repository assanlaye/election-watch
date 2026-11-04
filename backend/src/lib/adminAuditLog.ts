export type AuditActorRole = "superadmin" | "polling_officer";

export type AuditLogEntry = {
  id: string;
  at: string;
  actorRole: AuditActorRole;
  actorUsername: string;
  action: string;
  summary: string;
  meta?: Record<string, string | number | boolean | undefined>;
};

export const MAX_AUDIT_LOGS = 500;

function newAuditId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `audit-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function appendAuditLog(
  logs: AuditLogEntry[] | undefined,
  entry: Omit<AuditLogEntry, "id" | "at"> & Partial<Pick<AuditLogEntry, "id" | "at">>,
): AuditLogEntry[] {
  const safe = Array.isArray(logs) ? logs : [];
  const next: AuditLogEntry = {
    id: entry.id ?? newAuditId(),
    at: entry.at ?? new Date().toISOString(),
    actorRole: entry.actorRole,
    actorUsername: entry.actorUsername,
    action: entry.action,
    summary: entry.summary,
    meta: entry.meta,
  };
  return [next, ...safe].slice(0, MAX_AUDIT_LOGS);
}
