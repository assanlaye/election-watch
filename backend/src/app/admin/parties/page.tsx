"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import { FloatingField } from "@/components/ui/floating-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { api, getStoredUser } from "@/lib/adminClient";
import {
  INDEPENDENT_COLORS,
  PARTY_PREVIEW_COLORS,
  partyProfileSrc,
  pickRandomIndependentColor,
} from "@/marble-admin/admin/candidateFormUtils";
import {
  isIndependentParty,
  isUtgsuElection,
  partiesForElection,
} from "@/lib/electionRules";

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

function fieldClass() {
  return "w-full rounded-xl border border-border bg-muted/40 px-3 py-2.5 text-sm outline-none transition focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-primary/10";
}

function labelClass() {
  return "mb-1.5 block text-xs font-semibold text-muted-foreground";
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export default function PartiesPage() {
  const searchParams = useSearchParams();
  const electionIdFromUrl = searchParams.get("electionId");
  const [elections, setElections] = useState<Election[]>([]);
  const [electionId, setElectionId] = useState("");
  const [camps, setCamps] = useState<PartyCamp[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [motto, setMotto] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]!);
  const [flagBearerName, setFlagBearerName] = useState("");
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  /** Independent party = color slot, one candidate only. */
  const [asIndependent, setAsIndependent] = useState(false);

  useEffect(() => {
    const role = getStoredUser()?.role;
    setCanManage(role === "chairman" || role === "unit_admin");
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
  }

  async function loadCamps(id: string) {
    if (!id) {
      setCamps([]);
      return;
    }
    const res = await api<{ camps: PartyCamp[] }>(
      `/api/admin/camps?electionId=${id}`,
    );
    setCamps(res.camps ?? []);
  }

  useEffect(() => {
    loadElections().catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionIdFromUrl]);

  useEffect(() => {
    loadCamps(electionId).catch((e) => setError(e.message));
    resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [electionId]);

  const selectedElection = useMemo(
    () => elections.find((el) => el.id === electionId) ?? null,
    [elections, electionId],
  );

  function resetForm() {
    setEditingId(null);
    setName("");
    setShortName("");
    setMotto("");
    setColor(pickRandomIndependentColor().hex);
    setFlagBearerName("");
    setLogoDataUrl(null);
    setIsActive(true);
    setAsIndependent(false);
  }

  function startEdit(camp: PartyCamp) {
    setEditingId(camp.id);
    setName(camp.name);
    setShortName(camp.shortName);
    setMotto(camp.motto || "");
    setColor(camp.color || PRESET_COLORS[0]!);
    setFlagBearerName(camp.flagBearerName || "");
    setLogoDataUrl(camp.logoDataUrl);
    setIsActive(camp.isActive !== false);
    setAsIndependent(isIndependentParty(camp.name));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canManage || !electionId) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (asIndependent && !editingId) {
        if (!color) {
          setError("Pick a color for this Independent party.");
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
        setMessage(
          "Independent party added. Assign one candidate to it on Candidates.",
        );
        resetForm();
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
        setError("Party name is required.");
        setBusy(false);
        return;
      }
      if (editingId) {
        await api(`/api/admin/camps/${editingId}`, {
          method: "PATCH",
          json: payload,
        });
        setMessage("Party updated.");
      } else {
        await api("/api/admin/camps", {
          method: "POST",
          json: { electionId, ...payload },
        });
        setMessage("Party added.");
      }
      resetForm();
      await loadCamps(electionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(camp: PartyCamp) {
    if (!canManage) return;
    setError(null);
    setMessage(null);
    try {
      const res = await api<{
        ok?: boolean;
        deactivated?: boolean;
        message?: string;
      }>(`/api/admin/camps/${camp.id}`, { method: "DELETE" });
      setMessage(
        res.deactivated
          ? res.message || "Party deactivated (candidates still linked)."
          : "Party deleted.",
      );
      if (editingId === camp.id) resetForm();
      await loadCamps(electionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-3 shadow-card">
        <div className="min-w-[220px] flex-1">
          <SearchableSelect
            label="Election"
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
          <p className="px-2 text-sm text-muted-foreground">
            {selectedElection
              ? isUtgsuElection(selectedElection)
                ? "UTGSU defaults to Alliance & Coalition. Add an Independent with a color — each Independent gets one candidate."
                : `${partiesForElection(selectedElection).join(" & ")} are the defaults for this association. Alliance/Coalition are UTGSU-only.`
              : "Select an election to manage parties."}
          </p>
      </div>

      {error ? (
        <p className="text-sm font-semibold text-destructive">{error}</p>
      ) : null}
      {message ? (
        <p className="text-sm font-semibold text-election-success">{message}</p>
      ) : null}

      {canManage ? (
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-3xl border border-border bg-card p-4 shadow-card md:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-election-navy">
              {editingId
                ? "Edit party"
                : asIndependent
                  ? "Add Independent party"
                  : "Add party"}
            </h3>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] px-4 py-2 text-sm font-bold text-election-navy"
              >
                Cancel edit
              </button>
            ) : null}
          </div>

          {!editingId ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAsIndependent(false)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  !asIndependent
                    ? "bg-election-navy text-white"
                    : "border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy"
                }`}
              >
                Regular party
              </button>
              <button
                type="button"
                onClick={() => {
                  setAsIndependent(true);
                  setColor(pickRandomIndependentColor().hex);
                }}
                className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                  asIndependent
                    ? "bg-election-navy text-white"
                    : "border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] text-election-navy"
                }`}
              >
                Independent (1 candidate)
              </button>
            </div>
          ) : null}

          {asIndependent && !editingId ? (
            <p className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              Pick a color for this Independent party. On Candidates you can
              assign exactly one person to it.
            </p>
          ) : null}

          <div className="grid gap-3 md:grid-cols-2">
            {!asIndependent || editingId ? (
              <>
                <FloatingField
                  label="Party name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alliance"
                  required={!asIndependent}
                />
                <FloatingField
                  label="Short name"
                  value={shortName}
                  onChange={(e) => setShortName(e.target.value.toUpperCase())}
                  placeholder="e.g. ALLIANCE"
                />
              </>
            ) : null}
            {!asIndependent || editingId ? (
              <>
                <FloatingField
                  label="Motto"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  placeholder="Optional motto"
                />
                <FloatingField
                  label="Flag bearer"
                  value={flagBearerName}
                  onChange={(e) => setFlagBearerName(e.target.value)}
                  placeholder="Optional flag bearer"
                />
              </>
            ) : (
              <FloatingField
                label="Motto (optional)"
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                placeholder="Independent candidate"
              />
            )}
            <div className={asIndependent && !editingId ? "md:col-span-2" : ""}>
              <span className={labelClass()}>
                {asIndependent ? "Independent color" : "Color"}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {(asIndependent
                  ? INDEPENDENT_COLORS.map((c) => c.hex)
                  : PRESET_COLORS
                ).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      color.toLowerCase() === hex.toLowerCase()
                        ? "border-election-navy"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Color ${hex}`}
                  />
                ))}
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent"
                />
              </div>
            </div>
            {!asIndependent || editingId ? (
              <div>
                <span className={labelClass()}>Logo</span>
                <input
                  type="file"
                  accept="image/*"
                  className={fieldClass()}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    void readFileAsDataUrl(file).then(setLogoDataUrl);
                  }}
                />
                {logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoDataUrl}
                    alt="Logo preview"
                    className="mt-2 h-14 w-14 rounded-xl border border-border object-cover"
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-semibold text-election-navy">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Active (shown when adding candidates)
          </label>

          <button
            type="submit"
            disabled={busy || !electionId}
            className="inline-flex h-11 items-center justify-center rounded-full bg-election-navy px-5 text-sm font-bold text-white transition hover:opacity-95 disabled:opacity-60"
          >
            {busy
              ? "Saving…"
              : editingId
                ? "Update party"
                : asIndependent
                  ? "Add Independent"
                  : "Add party"}
          </button>
        </form>
      ) : null}

      <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
        <div className="border-b border-border px-4 py-3">
          <h3 className="text-sm font-extrabold text-election-navy">
            Parties for this election
          </h3>
        </div>
        {camps.length === 0 ? (
          <p className="px-4 py-8 text-sm text-muted-foreground">
            No parties yet. Defaults follow the election type (UTGSU:
            Alliance & Coalition; ITCA: Team Dynamic & Innovation and
            Excellence; other associations: Team Red & Team Blue).
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {camps.map((camp) => {
              const avatar =
                camp.logoDataUrl ||
                partyProfileSrc(camp.name) ||
                null;
              const swatch =
                camp.color ||
                PARTY_PREVIEW_COLORS[camp.name] ||
                "#6B7280";
              return (
                <li
                  key={camp.id}
                  className="flex flex-wrap items-center gap-3 px-4 py-3"
                >
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatar}
                      alt=""
                      className="h-11 w-11 rounded-xl border border-border object-cover"
                    />
                  ) : (
                    <span
                      className="h-11 w-11 rounded-xl border border-border"
                      style={{ backgroundColor: swatch }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-election-navy">
                      {camp.name}{" "}
                      <span className="text-xs font-semibold text-muted-foreground">
                        ({camp.shortName})
                      </span>
                      {isIndependentParty(camp.name) ? (
                        <span className="ml-2 rounded-full bg-[#EEF0F4] px-2 py-0.5 text-[10px] font-bold uppercase text-[#5B657A]">
                          1 candidate
                        </span>
                      ) : null}
                      {!camp.isActive ? (
                        <span className="ml-2 rounded-full bg-[#EEF0F4] px-2 py-0.5 text-[10px] font-bold uppercase text-[#6B7280]">
                          Inactive
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {isIndependentParty(camp.name)
                        ? "Independent · one candidate only"
                        : camp.motto || "No motto"}
                      {camp.flagBearerName
                        ? ` · Flag bearer: ${camp.flagBearerName}`
                        : ""}
                    </p>
                  </div>
                  {canManage ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(camp)}
                        className="rounded-full border border-[rgba(22,43,90,0.12)] bg-[#EEF1F6] px-3 py-1.5 text-xs font-bold text-election-navy"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDelete(camp)}
                        className="rounded-full border border-destructive/20 bg-destructive/5 px-3 py-1.5 text-xs font-bold text-destructive"
                      >
                        {camp.isActive ? "Remove" : "Delete"}
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
