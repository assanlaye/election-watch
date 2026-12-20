"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import { AdminPageLoading } from "@/components/AdminPageLoading";
import {
  Check,
  ChevronDown,
  Flag,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, getStoredUser } from "@/lib/adminClient";
import {
  readAdminViewCache,
  writeAdminViewCache,
} from "@/lib/adminViewCache";
import { adminToast } from "@/lib/adminToast";
import { isIndependentParty } from "@/lib/electionRules";
import { ICON_STROKE } from "@/lib/iconography";
import { cn } from "@/lib/utils";
import {
  INDEPENDENT_COLORS,
  PARTY_PREVIEW_COLORS,
  partyProfileSrc,
  pickRandomIndependentColor,
} from "@/marble-admin/admin/candidateFormUtils";

type Election = {
  id: string;
  title: string;
  year: string;
  type?: string;
  status?: string;
};

type PartyCamp = {
  id: string;
  electionId: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  logoDataUrl: string | null;
  isActive: boolean;
};

type StatusFilter = "all" | "active" | "inactive";

const PRESET_COLORS = Array.from(
  new Set([
    "#d50000",
    "#1565c0",
    "#0A1E8A",
    "#2E7D32",
    "#6A1B9A",
    "#E65100",
    "#00838F",
    "#4E342E",
    "#C2185B",
    "#37474F",
    ...INDEPENDENT_COLORS.map((c) => c.hex),
  ]),
);

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function fieldHint(text: string) {
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
      {text}
    </p>
  );
}

function PartyAvatar({
  camp,
  size = "md",
}: {
  camp: Pick<PartyCamp, "name" | "color" | "logoDataUrl">;
  size?: "sm" | "md";
}) {
  const dim = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const avatar =
    camp.logoDataUrl || partyProfileSrc(camp.name) || null;
  const swatch =
    camp.color || PARTY_PREVIEW_COLORS[camp.name] || "#6B7280";

  if (avatar) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={avatar}
        alt=""
        className={cn(
          dim,
          "shrink-0 rounded-md border border-border object-cover",
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        dim,
        "inline-flex shrink-0 items-center justify-center rounded-md border border-border text-[11px] font-semibold text-white",
      )}
      style={{ backgroundColor: swatch }}
      aria-hidden
    >
      {(camp.name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

function ColorPickerField({
  label,
  value,
  onChange,
  presets,
  description,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  presets: string[];
  description?: string;
}) {
  return (
    <div>
      <Label htmlFor="party-color-trigger">{label}</Label>
      {description ? fieldHint(description) : null}
      <Popover>
        <PopoverTrigger asChild>
          <button
            id="party-color-trigger"
            type="button"
            className="mt-2 flex h-10 w-full items-center gap-3 rounded-md border border-input bg-background px-3 text-left text-sm transition hover:border-election-navy/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/20"
          >
            <span
              className="h-5 w-5 shrink-0 rounded border border-black/10"
              style={{ backgroundColor: value }}
            />
            <span className="flex-1 font-mono text-xs uppercase tracking-wide text-foreground">
              {value}
            </span>
            <ChevronDown
              className="h-4 w-4 text-muted-foreground"
              strokeWidth={ICON_STROKE}
            />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Presets
          </p>
          <div className="mb-3 grid grid-cols-6 gap-2">
            {presets.map((hex) => {
              const selected = value.toLowerCase() === hex.toLowerCase();
              return (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onChange(hex)}
                  className={cn(
                    "relative h-7 w-7 rounded-md border border-black/10 transition",
                    selected && "ring-2 ring-election-navy ring-offset-2",
                  )}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select colour ${hex}`}
                  aria-pressed={selected}
                >
                  {selected ? (
                    <Check
                      className="absolute inset-0 m-auto h-3.5 w-3.5 text-white drop-shadow"
                      strokeWidth={ICON_STROKE}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 border-t border-border pt-3">
            <Label htmlFor="party-color-custom" className="sr-only">
              Custom colour
            </Label>
            <input
              id="party-color-custom"
              type="color"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
            />
            <Input
              value={value}
              onChange={(e) => {
                const next = e.target.value.trim();
                if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(next)) {
                  onChange(next);
                } else {
                  onChange(e.target.value);
                }
              }}
              className="h-9 font-mono text-xs uppercase"
              aria-label="Colour hex value"
            />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function PartiesPageInner() {
  const searchParams = useSearchParams();
  const electionIdFromUrl = searchParams.get("electionId");
  const cachedElections = readAdminViewCache<Election[]>("elections-options");
  const initialElectionId = electionIdFromUrl ?? "";
  const cachedCamps = initialElectionId
    ? readAdminViewCache<PartyCamp[]>(`camps:${initialElectionId}`)
    : null;
  const [elections, setElections] = useState<Election[]>(cachedElections ?? []);
  const [electionId, setElectionId] = useState(initialElectionId);
  const [camps, setCamps] = useState<PartyCamp[]>(cachedCamps ?? []);
  const [pageReady, setPageReady] = useState(
    Boolean(cachedElections && (cachedCamps || !initialElectionId)),
  );
  const [listLoading, setListLoading] = useState(false);
  const electionIdRef = useRef(electionId);
  electionIdRef.current = electionId;
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [motto, setMotto] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]!);
  const [flagBearerName, setFlagBearerName] = useState("");
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoFileName, setLogoFileName] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  /** Independent party = color slot, one candidate only. */
  const [asIndependent, setAsIndependent] = useState(false);

  useEffect(() => {
    const role = getStoredUser()?.role;
    setCanManage(role === "chairman" || role === "unit_admin");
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
    if (!preferred) setPageReady(true);
  }

  async function loadCamps(id: string) {
    if (!id) {
      setCamps([]);
      return;
    }
    const res = await api<{ camps: PartyCamp[] }>(
      `/api/admin/camps?electionId=${id}`,
    );
    writeAdminViewCache(`camps:${id}`, res.camps ?? []);
    if (electionIdRef.current !== id) return;
    setCamps(res.camps ?? []);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionIdFromUrl]);

  useEffect(() => {
    let cancelled = false;
    resetForm();
    setDrawerOpen(false);
    if (!electionId) return;
    const cached = readAdminViewCache<PartyCamp[]>(`camps:${electionId}`);
    if (cached) {
      setCamps(cached);
      setListLoading(false);
      setPageReady(true);
    } else {
      setCamps([]);
      setListLoading(true);
      if (elections.length > 0) setPageReady(true);
    }
    loadCamps(electionId)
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

  const filteredCamps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return camps.filter((camp) => {
      if (statusFilter === "active" && camp.isActive === false) return false;
      if (statusFilter === "inactive" && camp.isActive !== false) return false;
      if (!q) return true;
      return (
        camp.name.toLowerCase().includes(q) ||
        camp.shortName.toLowerCase().includes(q) ||
        (camp.motto || "").toLowerCase().includes(q) ||
        (camp.flagBearerName || "").toLowerCase().includes(q)
      );
    });
  }, [camps, search, statusFilter]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setShortName("");
    setMotto("");
    setColor(pickRandomIndependentColor().hex);
    setFlagBearerName("");
    setLogoDataUrl(null);
    setLogoFileName(null);
    setIsActive(true);
    setAsIndependent(false);
    setFieldError(null);
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function startEdit(camp: PartyCamp) {
    setEditingId(camp.id);
    setName(camp.name);
    setShortName(camp.shortName);
    setMotto(camp.motto || "");
    setColor(camp.color || PRESET_COLORS[0]!);
    setFlagBearerName(camp.flagBearerName || "");
    setLogoDataUrl(camp.logoDataUrl);
    setLogoFileName(camp.logoDataUrl ? "Current logo" : null);
    setIsActive(camp.isActive !== false);
    setAsIndependent(isIndependentParty(camp.name));
    setFieldError(null);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    resetForm();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canManage || !electionId) return;
    setBusy(true);
    setError(null);
    setFieldError(null);
    try {
      if (asIndependent && !editingId) {
        if (!color) {
          setFieldError("Pick a colour for this Independent party.");
          setBusy(false);
          return;
        }
        const colorLabel =
          INDEPENDENT_COLORS.find(
            (c) => c.hex.toLowerCase() === color.toLowerCase(),
          )?.name ?? undefined;
        await api("/api/admin/camps", {
          method: "POST",
          json: {
            electionId,
            asIndependent: true,
            color,
            colorLabel,
            motto: motto.trim() || "Independent candidate",
            isActive,
          },
        });
        adminToast.success({
          title: "Independent party added",
          description: "Ready for a single candidate on this slate.",
        });
        closeDrawer();
        await loadCamps(electionId);
        return;
      }

      const logoIsMediaRoute = Boolean(
        logoDataUrl &&
          (logoDataUrl.startsWith("/api/") || logoDataUrl.startsWith("http")),
      );
      const payload = {
        name: name.trim(),
        shortName:
          shortName.trim().toUpperCase() ||
          name.trim().slice(0, 8).toUpperCase(),
        motto: motto.trim(),
        color,
        flagBearerName: flagBearerName.trim(),
        // Keep existing logo when the form only has the media-route preview URL.
        ...(logoIsMediaRoute ? {} : { logoDataUrl }),
        isActive,
      };
      if (!payload.name) {
        setFieldError("Party name is required.");
        setBusy(false);
        return;
      }
      if (editingId) {
        await api(`/api/admin/camps/${editingId}`, {
          method: "PATCH",
          json: payload,
        });
        adminToast.success({
          title: "Party updated",
          description: payload.name,
        });
      } else {
        await api("/api/admin/camps", {
          method: "POST",
          json: { electionId, ...payload },
        });
        adminToast.success({
          title: "Party added",
          description: payload.name,
        });
      }
      closeDrawer();
      await loadCamps(electionId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed";
      setFieldError(msg);
      adminToast.error({ title: "Could not save party", description: msg });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(camp: PartyCamp) {
    if (!canManage) return;
    setError(null);
    try {
      const res = await api<{
        ok?: boolean;
        deactivated?: boolean;
        message?: string;
      }>(`/api/admin/camps/${camp.id}`, { method: "DELETE" });
      if (res.deactivated) {
        adminToast.warning({
          title: "Party deactivated",
          description:
            res.message ||
            "Candidates are still linked — remove them to delete fully.",
        });
      } else {
        adminToast.success({
          title: "Party deleted",
          description: camp.name,
        });
      }
      if (editingId === camp.id) closeDrawer();
      await loadCamps(electionId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Delete failed";
      setError(msg);
      adminToast.error({ title: "Could not delete party", description: msg });
    }
  }

  const colorPresets = asIndependent
    ? INDEPENDENT_COLORS.map((c) => c.hex)
    : PRESET_COLORS;

  const electionLabel = selectedElection
    ? `${selectedElection.title} ${selectedElection.year}`
    : "this election";

  if (!pageReady) {
    return <AdminPageLoading label="Loading parties…" />;
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-election-navy sm:text-2xl">
            Political parties
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Register and manage party camps for the selected election. Active
            parties appear when adding candidates.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            onClick={openCreate}
            disabled={!electionId}
            className="shrink-0"
          >
            <Plus strokeWidth={ICON_STROKE} />
            Add party
          </Button>
        ) : null}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-end sm:gap-4 sm:p-4">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <SearchableSelect
            label="Election"
            value={electionId}
            onChange={setElectionId}
            options={elections.map((el) => ({
              value: el.id,
              label: `${el.title} ${el.year}${
                el.status ? ` · ${el.status}` : ""
              }`,
            }))}
            placeholder="Select election"
          />
        </div>
        <div className="relative min-w-0 flex-1">
          <Label htmlFor="party-search" className="sr-only">
            Search parties
          </Label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={ICON_STROKE}
          />
          <Input
            id="party-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, abbreviation, or motto"
            className="h-10 pl-9"
          />
        </div>
        <div
          role="tablist"
          aria-label="Status filter"
          className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-md border border-border bg-background p-1"
        >
          {(
            [
              ["all", "All"],
              ["active", "Active"],
              ["inactive", "Inactive"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={statusFilter === value}
              onClick={() => setStatusFilter(value)}
              className={cn(
                "inline-flex h-full items-center justify-center rounded-[5px] px-3 text-xs font-medium transition-colors",
                statusFilter === value
                  ? "bg-election-navy text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      {/* Parties table */}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-election-navy">
              Registered parties
            </h2>
            <p className="text-xs text-muted-foreground">
              {filteredCamps.length} of {camps.length} for {electionLabel}
            </p>
          </div>
        </div>

        {listLoading && camps.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Loading parties…
          </p>
        ) : camps.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-muted/40">
              <Flag
                className="h-5 w-5 text-election-navy"
                strokeWidth={ICON_STROKE}
              />
            </div>
            <h3 className="text-sm font-semibold text-election-navy">
              No parties registered
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Add a regular party or an Independent slot so candidates can be
              assigned under this election.
            </p>
            {canManage && electionId ? (
              <Button
                type="button"
                onClick={openCreate}
                className="mt-5"
                size="sm"
              >
                <Plus strokeWidth={ICON_STROKE} />
                Add party
              </Button>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[40%]">Party</TableHead>
                <TableHead className="hidden md:table-cell">Abbr.</TableHead>
                <TableHead className="hidden lg:table-cell">Motto</TableHead>
                <TableHead>Colour</TableHead>
                <TableHead>Status</TableHead>
                {canManage ? (
                  <TableHead className="w-12 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCamps.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={canManage ? 6 : 5}
                    className="h-[129px] text-center align-middle"
                  >
                    <p className="text-sm font-medium text-election-navy">
                      No matching parties
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Try a different search or status filter.
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                filteredCamps.map((camp) => {
                  const independent = isIndependentParty(camp.name);
                  const swatch =
                    camp.color ||
                    PARTY_PREVIEW_COLORS[camp.name] ||
                    "#6B7280";
                  return (
                    <TableRow key={camp.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <PartyAvatar camp={camp} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-medium text-foreground">
                                {camp.name}
                              </span>
                              {independent ? (
                                <Badge
                                  variant="secondary"
                                  className="rounded-md px-1.5 py-0 text-[10px] font-medium"
                                >
                                  <Users
                                    className="mr-1 h-3 w-3"
                                    strokeWidth={ICON_STROKE}
                                  />
                                  1 candidate
                                </Badge>
                              ) : null}
                            </div>
                            {camp.flagBearerName ? (
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                Flag bearer · {camp.flagBearerName}
                              </p>
                            ) : (
                              <p className="mt-0.5 text-xs text-muted-foreground md:hidden">
                                {camp.shortName}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs uppercase tracking-wide text-muted-foreground md:table-cell">
                        {camp.shortName}
                      </TableCell>
                      <TableCell className="hidden max-w-[220px] truncate text-muted-foreground lg:table-cell">
                        {independent
                          ? "Independent"
                          : camp.motto || (
                              <span className="italic text-muted-foreground/70">
                                No motto
                              </span>
                            )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span
                            className="h-4 w-4 rounded border border-black/10"
                            style={{ backgroundColor: swatch }}
                            title={swatch}
                          />
                          <span className="hidden font-mono text-[11px] uppercase text-muted-foreground sm:inline">
                            {swatch}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {camp.isActive !== false ? (
                          <Badge
                            variant="outline"
                            className="rounded-md border-emerald-200 bg-emerald-50 font-medium text-emerald-800"
                          >
                            Active
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="rounded-md font-medium text-muted-foreground"
                          >
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      {canManage ? (
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-md"
                                aria-label={`Actions for ${camp.name}`}
                              >
                                <MoreHorizontal
                                  className="h-4 w-4"
                                  strokeWidth={ICON_STROKE}
                                />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem
                                onClick={() => startEdit(camp)}
                                className="gap-2"
                              >
                                <Pencil
                                  className="h-3.5 w-3.5"
                                  strokeWidth={ICON_STROKE}
                                />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => void onDelete(camp)}
                                className="gap-2 text-destructive focus:text-destructive"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  strokeWidth={ICON_STROKE}
                                />
                                {camp.isActive ? "Remove" : "Delete"}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Create / edit drawer */}
      <Sheet
        open={drawerOpen}
        onOpenChange={(open) => {
          if (!open) closeDrawer();
          else setDrawerOpen(true);
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
        >
          <SheetHeader className="border-b border-border px-6 py-5 text-left">
            <SheetTitle className="text-election-navy">
              {editingId
                ? "Edit party"
                : asIndependent
                  ? "Add Independent party"
                  : "Add party"}
            </SheetTitle>
            <SheetDescription>
              {editingId
                ? "Update camp details for this election."
                : "Create a party camp that candidates can join."}
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={onSubmit}
            className="flex min-h-0 flex-1 flex-col"
            id="party-form"
          >
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {!editingId ? (
                <div>
                  <Label>Party type</Label>
                  {fieldHint(
                    "Independent slots allow exactly one candidate and use a colour identity.",
                  )}
                  <div
                    role="radiogroup"
                    aria-label="Party type"
                    className="mt-2 grid grid-cols-2 gap-2"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={!asIndependent}
                      onClick={() => setAsIndependent(false)}
                      className={cn(
                        "rounded-md border px-3 py-2.5 text-left transition",
                        !asIndependent
                          ? "border-election-navy bg-election-navy/[0.04] ring-1 ring-election-navy"
                          : "border-border hover:border-election-navy/30",
                      )}
                    >
                      <span className="block text-sm font-medium text-foreground">
                        Regular party
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        Full slate & branding
                      </span>
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={asIndependent}
                      onClick={() => {
                        setAsIndependent(true);
                        setColor(pickRandomIndependentColor().hex);
                      }}
                      className={cn(
                        "rounded-md border px-3 py-2.5 text-left transition",
                        asIndependent
                          ? "border-election-navy bg-election-navy/[0.04] ring-1 ring-election-navy"
                          : "border-border hover:border-election-navy/30",
                      )}
                    >
                      <span className="block text-sm font-medium text-foreground">
                        Independent
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        One candidate only
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}

              {!asIndependent || editingId ? (
                <>
                  <div>
                    <Label htmlFor="party-name">Party name</Label>
                    {fieldHint("Official name shown on ballots and results.")}
                    <Input
                      id="party-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Alliance"
                      required={!asIndependent}
                      className="mt-2"
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <Label htmlFor="party-short">Abbreviation</Label>
                    {fieldHint(
                      "Short code for compact displays. Defaults from the party name if left blank.",
                    )}
                    <Input
                      id="party-short"
                      value={shortName}
                      onChange={(e) =>
                        setShortName(e.target.value.toUpperCase())
                      }
                      placeholder="e.g. ALLIANCE"
                      className="mt-2 font-mono uppercase"
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <Label htmlFor="party-motto">Motto</Label>
                    {fieldHint("Optional campaign line for party profiles.")}
                    <Input
                      id="party-motto"
                      value={motto}
                      onChange={(e) => setMotto(e.target.value)}
                      placeholder="Optional motto"
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="party-flagbearer">Flag bearer</Label>
                    {fieldHint("Optional lead figure associated with this camp.")}
                    <Input
                      id="party-flagbearer"
                      value={flagBearerName}
                      onChange={(e) => setFlagBearerName(e.target.value)}
                      placeholder="Optional flag bearer"
                      className="mt-2"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <Label htmlFor="party-motto-ind">Motto</Label>
                  {fieldHint("Optional. Defaults to “Independent candidate”.")}
                  <Input
                    id="party-motto-ind"
                    value={motto}
                    onChange={(e) => setMotto(e.target.value)}
                    placeholder="Independent candidate"
                    className="mt-2"
                  />
                </div>
              )}

              <ColorPickerField
                label={asIndependent ? "Independent colour" : "Party colour"}
                value={color}
                onChange={setColor}
                presets={colorPresets}
                description="Used on result bars, badges, and party identity."
              />

              {!asIndependent || editingId ? (
                <FileDropzone
                  label="Party logo"
                  accept="image/*"
                  hint="PNG, JPG, or WebP"
                  description="Square logos work best. Shown on party profiles and candidate cards."
                  maxSizeLabel="Max 5MB"
                  maxBytes={5 * 1024 * 1024}
                  fileName={logoFileName}
                  preview={
                    logoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoDataUrl}
                        alt="Logo preview"
                        className="h-14 w-14 rounded-md border border-border object-cover"
                      />
                    ) : null
                  }
                  onFile={(file) => {
                    setLogoFileName(file.name);
                    void readFileAsDataUrl(file)
                      .then(setLogoDataUrl)
                      .catch(() => {
                        setFieldError("Could not read the selected image.");
                        setLogoFileName(null);
                      });
                  }}
                  onClear={() => {
                    setLogoDataUrl(null);
                    setLogoFileName(null);
                  }}
                />
              ) : null}

              <div className="flex items-start justify-between gap-4 rounded-md border border-border px-3 py-3">
                <div className="min-w-0">
                  <Label htmlFor="party-active" className="text-sm">
                    Active
                  </Label>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Active parties appear when officers add candidates.
                  </p>
                </div>
                <Switch
                  id="party-active"
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  className="data-[state=checked]:bg-election-navy"
                />
              </div>

              {fieldError ? (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                >
                  {fieldError}
                </div>
              ) : null}
            </div>

            <SheetFooter className="gap-2 border-t border-border px-6 py-4 sm:space-x-0">
              <Button
                type="button"
                variant="outline"
                onClick={closeDrawer}
                disabled={busy}
                className="rounded-md"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={busy || !electionId}
                className="rounded-md"
              >
                {busy
                  ? "Saving…"
                  : editingId
                    ? "Save changes"
                    : asIndependent
                      ? "Add Independent"
                      : "Add party"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export default function PartiesPage() {
  return (
    <Suspense fallback={<AdminPageLoading label="Loading parties…" />}>
      <PartiesPageInner />
    </Suspense>
  );
}
