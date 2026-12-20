"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ICON_STROKE } from "@/lib/iconography";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Info,
  Trophy,
  XCircle,
} from "lucide-react";

import { AdminPageLoading } from "@/components/AdminPageLoading";
import { Button } from "@/components/ui/button";
import { FloatingField } from "@/components/ui/floating-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { api, getStoredUser } from "@/lib/adminClient";
import {
  readAdminViewCache,
  writeAdminViewCache,
} from "@/lib/adminViewCache";
import { adminToast } from "@/lib/adminToast";

type Election = { id: string; title: string; year: string };
type Announcement = {
  id: string;
  title: string;
  body: string;
  type: string;
  approvalStatus: string;
  date: string;
};

const TYPE_OPTIONS = [
  { value: "info", label: "Info", icon: <Info className="h-3.5 w-3.5" /> },
  {
    value: "urgent",
    label: "Urgent",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  {
    value: "result",
    label: "Result",
    icon: <Trophy className="h-3.5 w-3.5" />,
  },
] as const;

function TypeBadge({ type }: { type: string }) {
  if (type === "urgent") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E11D48]">
        <AlertTriangle className="h-4 w-4" strokeWidth={ICON_STROKE} />
        Urgent
      </span>
    );
  }
  if (type === "result") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#D4A017]">
        <Trophy className="h-4 w-4" strokeWidth={ICON_STROKE} />
        Result
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3B8FE8]">
      <Info className="h-4 w-4" strokeWidth={ICON_STROKE} />
      Info
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#22C55E]">
        <CheckCircle2 className="h-4 w-4" strokeWidth={ICON_STROKE} />
        Approved
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#E11D48]">
        <XCircle className="h-4 w-4" strokeWidth={ICON_STROKE} />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
      <CircleDashed className="h-4 w-4" strokeWidth={ICON_STROKE} />
      Pending
    </span>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function AnnouncementsPage() {
  const cachedElections = readAdminViewCache<Election[]>("elections-options");
  const [elections, setElections] = useState<Election[]>(cachedElections ?? []);
  const [electionId, setElectionId] = useState("");
  const [items, setItems] = useState<Announcement[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const electionIdRef = useRef(electionId);
  electionIdRef.current = electionId;
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<"info" | "urgent" | "result">("info");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [isChair, setIsChair] = useState(false);
  const [pageReady, setPageReady] = useState(Boolean(cachedElections));

  useEffect(() => {
    setIsChair(
      getStoredUser()?.role === "chairman" ||
        getStoredUser()?.role === "unit_admin",
    );
  }, []);

  async function loadElections() {
    const el = await api<{ elections: Election[] }>("/api/admin/elections");
    writeAdminViewCache("elections-options", el.elections);
    setElections(el.elections);
    setElectionId((current) => current || el.elections[0]?.id || "");
    if (el.elections.length === 0) setPageReady(true);
  }

  async function loadAnnouncements(id: string) {
    const res = await api<{ announcements: Announcement[] }>(
      `/api/admin/announcements?electionId=${id}`,
    );
    writeAdminViewCache(`announcements:${id}`, res.announcements);
    if (electionIdRef.current !== id) return;
    setItems(res.announcements);
  }

  useEffect(() => {
    let cancelled = false;
    loadElections().catch((e) => {
      if (cancelled) return;
      setError(e.message);
      setPageReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!electionId) return;
    const cached = readAdminViewCache<Announcement[]>(
      `announcements:${electionId}`,
    );
    if (cached) {
      setItems(cached);
      setListLoading(false);
      setPageReady(true);
    } else {
      setItems([]);
      setListLoading(true);
      if (elections.length > 0) setPageReady(true);
    }
    loadAnnouncements(electionId)
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) {
          setListLoading(false);
          setPageReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionId]);

  const selectedElection = useMemo(
    () => elections.find((el) => el.id === electionId) ?? null,
    [elections, electionId],
  );

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/api/admin/announcements", {
        method: "POST",
        json: { electionId, title, body, type, autoApprove: isChair },
      });
      setTitle("");
      setBody("");
      setType("info");
      await loadAnnouncements(electionId);
      adminToast.success({
        title: isChair ? "Announcement published" : "Announcement submitted",
        description: isChair
          ? "Students can see it now."
          : "Waiting for chairman approval.",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Create failed";
      setError(msg);
      adminToast.error({
        title: "Could not create announcement",
        description: msg,
      });
    } finally {
      setBusy(false);
    }
  }

  async function setApproval(id: string, action: "approve" | "reject") {
    setActionBusy(`${id}:${action}`);
    setError(null);
    try {
      await api(`/api/admin/announcements/${id}/${action}`, {
        method: "PATCH",
      });
      setItems((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                approvalStatus: action === "approve" ? "approved" : "rejected",
              }
            : row,
        ),
      );
      adminToast.success({
        title: action === "approve" ? "Announcement approved" : "Announcement rejected",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Update failed";
      setError(msg);
      adminToast.error({ title: "Update failed", description: msg });
    } finally {
      setActionBusy(null);
    }
  }

  if (!pageReady) {
    return <AdminPageLoading label="Loading announcements…" />;
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-3 shadow-sm md:p-4">
        <div className="max-w-md">
          <SearchableSelect
            label="Election"
            value={electionId}
            onChange={setElectionId}
            options={elections.map((el) => ({
              value: el.id,
              label: `${el.title} ${el.year}`,
            }))}
            placeholder="Select election"
          />
        </div>
      </div>

      <form
        className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6"
        onSubmit={onCreate}
      >
        <div className="mb-5">
          <h2 className="text-lg font-extrabold tracking-tight text-election-navy">
            New announcement
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)]">
          <FloatingField
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement title"
            required
          />
          <SearchableSelect
            label="Type"
            value={type}
            onChange={(next) => setType(next as typeof type)}
            searchable={false}
            options={TYPE_OPTIONS.map((t) => ({
              value: t.value,
              label: t.label,
              icon: t.icon,
            }))}
          />
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
            Body
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            placeholder="Write the announcement message…"
            className="min-h-28 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none transition focus:border-[#3B8FE8] focus:ring-4 focus:ring-[#3B8FE8]/20"
          />
        </div>

        {error ? (
          <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>
        ) : null}

        <div className="mt-5 flex justify-end">
          <Button
            type="submit"
            disabled={busy || !electionId || !title.trim() || !body.trim()}
          >
            {busy ? "Creating…" : "Create announcement"}
          </Button>
        </div>
      </form>

      <section className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4 md:px-6">
          <h2 className="text-lg font-extrabold tracking-tight text-election-navy">
            Announcements
          </h2>
        </div>

        {listLoading && items.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground md:px-6">
            Loading announcements…
          </p>
        ) : items.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground md:px-6">
            No announcements yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3 md:px-6">Announcement</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Posted</th>
                  <th className="px-5 py-3 text-right md:px-6">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-border last:border-b-0"
                  >
                    <td className="px-5 py-3.5 md:px-6">
                      <p className="font-semibold text-foreground">{a.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {a.body}
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <TypeBadge type={a.type} />
                    </td>
                    <td className="px-3 py-3.5">
                      <StatusBadge status={a.approvalStatus} />
                    </td>
                    <td className="px-3 py-3.5 text-muted-foreground">
                      {formatDate(a.date)}
                    </td>
                    <td className="px-5 py-3.5 md:px-6">
                      {isChair && a.approvalStatus === "pending" ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title="Approve"
                            aria-label="Approve"
                            disabled={actionBusy === `${a.id}:approve`}
                            onClick={() => void setApproval(a.id, "approve")}
                            className="grid h-9 w-9 place-content-center rounded-full bg-[#22C55E] text-white transition hover:opacity-95 disabled:opacity-50"
                          >
                            <CheckCircle2 size={17} strokeWidth={ICON_STROKE} />
                          </button>
                          <button
                            type="button"
                            title="Reject"
                            aria-label="Reject"
                            disabled={actionBusy === `${a.id}:reject`}
                            onClick={() => void setApproval(a.id, "reject")}
                            className="grid h-9 w-9 place-content-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive transition hover:bg-destructive/15 disabled:opacity-50"
                          >
                            <XCircle size={17} strokeWidth={ICON_STROKE} />
                          </button>
                        </div>
                      ) : (
                        <span className="block text-right text-xs text-muted-foreground">
                          —
                        </span>
                      )}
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
