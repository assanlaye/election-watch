"use client";

import * as React from "react";
import { ICON_STROKE } from "@/lib/iconography";
import {
  AlertCircle,
  FileText,
  ImageIcon,
  Loader2,
  Upload,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";

export type FileDropzoneStatus = "idle" | "uploading" | "success" | "error";

type FileDropzoneProps = {
  label: string;
  accept: string;
  hint: string;
  description?: string;
  maxSizeLabel?: string;
  /** Soft max in bytes for client-side validation (default 10MB). */
  maxBytes?: number;
  fileName?: string | null;
  fileSize?: number | null;
  preview?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  /** Controlled status; defaults from fileName / internal state. */
  status?: FileDropzoneStatus;
  error?: string | null;
  onFile: (file: File) => void;
  onClear?: () => void;
  allowReplace?: boolean;
};

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPdfAccept(accept: string) {
  return accept.toLowerCase().includes("pdf");
}

export function FileDropzone({
  label,
  accept,
  hint,
  description,
  maxSizeLabel = "Max 10MB",
  maxBytes = 10 * 1024 * 1024,
  fileName,
  fileSize,
  preview,
  disabled = false,
  className,
  status: statusProp,
  error: errorProp,
  onFile,
  onClear,
  allowReplace = false,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [localSize, setLocalSize] = React.useState<number | null>(null);
  const [localUploading, setLocalUploading] = React.useState(false);

  const hasFile = Boolean(fileName);
  const resolvedError = errorProp ?? localError;
  const resolvedStatus: FileDropzoneStatus =
    statusProp ??
    (localUploading
      ? "uploading"
      : resolvedError
        ? "error"
        : hasFile
          ? "success"
          : "idle");

  const displaySize = fileSize ?? localSize;
  const PdfOrImage = isPdfAccept(accept) ? FileText : ImageIcon;

  function takeFile(file: File | undefined | null) {
    if (!file || disabled) return;
    setLocalError(null);

    if (maxBytes > 0 && file.size > maxBytes) {
      setLocalError(`File is too large. ${maxSizeLabel}.`);
      return;
    }

    const acceptParts = accept
      .split(",")
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    if (acceptParts.length > 0) {
      const type = (file.type || "").toLowerCase();
      const name = file.name.toLowerCase();
      const ok = acceptParts.some((part) => {
        if (part.startsWith(".")) return name.endsWith(part);
        if (part.endsWith("/*")) {
          return type.startsWith(part.replace("/*", "/"));
        }
        return type === part || (part === "application/pdf" && name.endsWith(".pdf"));
      });
      if (!ok) {
        setLocalError(`Unsupported file type. ${hint}`);
        return;
      }
    }

    setLocalSize(file.size);
    setLocalUploading(true);
    try {
      onFile(file);
    } finally {
      // Parent sync handlers finish immediately; keep a brief uploading beat.
      window.setTimeout(() => setLocalUploading(false), 180);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    takeFile(e.dataTransfer.files?.[0]);
  }

  function clearFile() {
    setLocalError(null);
    setLocalSize(null);
    if (inputRef.current) inputRef.current.value = "";
    onClear?.();
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        disabled={disabled || resolvedStatus === "uploading"}
        onChange={(e) => {
          takeFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {resolvedStatus === "success" && hasFile ? (
        <div className="rounded-lg border border-border bg-card">
          <div className="flex items-center gap-3 px-3 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-content-center rounded-md bg-[#EEF1F6] text-election-navy">
              <PdfOrImage className="h-4 w-4" strokeWidth={ICON_STROKE} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {fileName}
              </p>
              <p className="text-xs text-muted-foreground">
                {displaySize ? formatBytes(displaySize) : "Ready"}
                <span className="mx-1.5 text-border">·</span>
                Uploaded
              </p>
            </div>
            {allowReplace ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                aria-label={`Replace ${label.toLowerCase()}`}
                className="inline-flex h-8 shrink-0 items-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-election-navy transition hover:bg-muted"
              >
                Replace
              </button>
            ) : null}
            {onClear ? (
              <button
                type="button"
                onClick={clearFile}
                disabled={disabled}
                aria-label="Remove file"
                className="grid h-8 w-8 shrink-0 place-content-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
              >
                <X className="h-4 w-4" strokeWidth={ICON_STROKE} />
              </button>
            ) : null}
          </div>
          {preview ? (
            <div className="border-t border-border px-3 py-2.5">{preview}</div>
          ) : null}
        </div>
      ) : (
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragging(false);
          }}
          onDrop={onDrop}
          className={cn(
            "rounded-lg border border-dashed px-4 py-5 transition",
            dragging &&
              "border-election-navy/50 bg-[#EEF3FA]",
            !dragging &&
              resolvedStatus === "error" &&
              "border-red-300 bg-red-50/60",
            !dragging &&
              resolvedStatus === "uploading" &&
              "border-election-navy/30 bg-muted/20",
            !dragging &&
              resolvedStatus === "idle" &&
              "border-border bg-muted/20 hover:border-election-navy/35 hover:bg-muted/30",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          {resolvedStatus === "uploading" ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <Loader2
                className="h-5 w-5 animate-spin text-election-navy"
                strokeWidth={ICON_STROKE}
              />
              <p className="text-sm font-medium text-foreground">Uploading…</p>
              <p className="text-xs text-muted-foreground">Please wait</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 text-center sm:flex-row sm:items-start sm:text-left">
              <div
                className={cn(
                  "grid h-9 w-9 shrink-0 place-content-center rounded-md",
                  resolvedStatus === "error"
                    ? "bg-red-100 text-red-600"
                    : "bg-[#EEF1F6] text-election-navy",
                )}
              >
                {resolvedStatus === "error" ? (
                  <AlertCircle className="h-4 w-4" strokeWidth={ICON_STROKE} />
                ) : (
                  <Upload className="h-4 w-4" strokeWidth={ICON_STROKE} />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-medium text-foreground">
                  {dragging
                    ? "Drop to upload"
                    : resolvedStatus === "error"
                      ? "Upload failed"
                      : "Drag and drop, or browse"}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {resolvedStatus === "error" && resolvedError
                    ? resolvedError
                    : `${hint}. ${maxSizeLabel}.`}
                </p>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => inputRef.current?.click()}
                  className="mt-1 inline-flex h-8 items-center justify-center rounded-md border border-border bg-card px-3 text-xs font-semibold text-election-navy transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-election-navy/25"
                >
                  Browse
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {resolvedStatus === "error" && resolvedError && hasFile ? (
        <p className="flex items-start gap-1.5 text-xs text-red-600">
          <AlertCircle
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            strokeWidth={ICON_STROKE}
          />
          {resolvedError}
        </p>
      ) : null}
    </div>
  );
}
