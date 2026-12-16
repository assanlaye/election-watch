import * as XLSX from "xlsx";

import { isValidMatNumber, normalizeMatNumber } from "@/lib/clerkVoter";

const MAT_HEADER_RE =
  /^(mat(number|ricule|riculation)?|student\s*id|student\s*no\.?|id\s*number)$/i;

export type RosterParseResult = {
  mats: string[];
  /** Rows that had a name/mat but failed 8-digit validation. */
  invalid: { row: number; raw: string; name?: string }[];
  /** Detected or selected mat column header. */
  matColumn: string | null;
  headers: string[];
  preview: { matNumber: string; name?: string }[];
};

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    // Excel may store mats as numbers — avoid scientific notation.
    return String(Math.trunc(value));
  }
  return String(value).trim();
}

function pickMatColumn(
  headers: string[],
  preferred?: string | null,
): { index: number; header: string } | null {
  if (preferred) {
    const idx = headers.findIndex(
      (h) => h.trim().toLowerCase() === preferred.trim().toLowerCase(),
    );
    if (idx >= 0) return { index: idx, header: headers[idx]! };
  }
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i]?.trim() ?? "";
    if (MAT_HEADER_RE.test(h)) return { index: i, header: h };
  }
  // Single-column sheet: treat the only column as mats.
  if (headers.length === 1 && headers[0]) {
    return { index: 0, header: headers[0] };
  }
  return null;
}

function nameColumnIndex(headers: string[], matIndex: number): number {
  const nameIdx = headers.findIndex((h) => /name/i.test(h.trim()));
  if (nameIdx >= 0 && nameIdx !== matIndex) return nameIdx;
  return matIndex === 0 ? 1 : 0;
}

/** Parse CSV/TSV text (first column or header-aware). */
export function parseMatLines(raw: string): string[] {
  const lines = raw.split(/\r?\n/);
  const mats: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const first = trimmed.split(/[,;\t]/)[0]?.trim() ?? "";
    if (!first || /^mat(number|ricule)?$/i.test(first)) continue;
    const mat = normalizeMatNumber(first);
    if (isValidMatNumber(mat)) mats.push(mat);
  }
  return [...new Set(mats)];
}

/**
 * Parse roster spreadsheet bytes (.xlsx / .xls) or CSV text.
 * Canonical IEC shape: columns `Student Name` + `MAT`.
 */
export function parseRosterWorkbook(
  input: ArrayBuffer | Buffer | string,
  options?: { matColumn?: string | null },
): RosterParseResult {
  if (typeof input === "string") {
    const mats = parseMatLines(input);
    return {
      mats,
      invalid: [],
      matColumn: null,
      headers: [],
      preview: mats.slice(0, 20).map((matNumber) => ({ matNumber })),
    };
  }

  const workbook = XLSX.read(input, { type: "array", cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return {
      mats: [],
      invalid: [],
      matColumn: null,
      headers: [],
      preview: [],
    };
  }
  const sheet = workbook.Sheets[sheetName]!;
  const rows = XLSX.utils.sheet_to_json<(string | number | null | undefined)[]>(
    sheet,
    { header: 1, defval: "", raw: true },
  ) as unknown[][];

  if (rows.length === 0) {
    return {
      mats: [],
      invalid: [],
      matColumn: null,
      headers: [],
      preview: [],
    };
  }

  const headerRow = (rows[0] ?? []).map((c) => cellText(c));
  const hasHeader = headerRow.some((h) => MAT_HEADER_RE.test(h) || /name/i.test(h));
  const headers = hasHeader ? headerRow : headerRow.map((_, i) => `Column ${i + 1}`);
  const dataStart = hasHeader ? 1 : 0;

  const picked = pickMatColumn(hasHeader ? headers : [], options?.matColumn);
  // If no header match, try column B (index 1) then A — matches eligiblevoters.xlsx.
  const matIndex = picked?.index ?? (headers.length > 1 ? 1 : 0);
  const matHeader = picked?.header ?? headers[matIndex] ?? "MAT";
  const nameIndex = nameColumnIndex(headers, matIndex);

  const mats: string[] = [];
  const invalid: RosterParseResult["invalid"] = [];
  const preview: RosterParseResult["preview"] = [];
  const seen = new Set<string>();

  for (let r = dataStart; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const rawMat = cellText(row[matIndex]);
    const name = cellText(row[nameIndex]) || undefined;
    if (!rawMat && !name) continue;
    const mat = normalizeMatNumber(rawMat);
    if (!isValidMatNumber(mat)) {
      if (rawMat) invalid.push({ row: r + 1, raw: rawMat, name });
      continue;
    }
    if (seen.has(mat)) continue;
    seen.add(mat);
    mats.push(mat);
    if (preview.length < 20) preview.push({ matNumber: mat, name });
  }

  return {
    mats,
    invalid,
    matColumn: matHeader,
    headers: hasHeader ? headers.filter(Boolean) : headers,
    preview,
  };
}
