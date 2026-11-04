"use client";

import * as React from "react";
import { Upload } from "lucide-react";

import { PillArrowButton } from "@/components/ui/pill-arrow-button";
import { cn } from "@/lib/utils";

type FileDropzoneProps = {
  label: string;
  accept: string;
  hint: string;
  maxSizeLabel?: string;
  fileName?: string | null;
  preview?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  onFile: (file: File) => void;
};

export function FileDropzone({
  label,
  accept,
  hint,
  maxSizeLabel = "Max file size: 10MB",
  fileName,
  preview,
  disabled = false,
  className,
  onFile,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  function takeFile(file: File | undefined | null) {
    if (!file || disabled) return;
    onFile(file);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    takeFile(e.dataTransfer.files?.[0]);
  }

  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="rounded-2xl border border-border bg-card p-3 shadow-sm">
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
            "flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 transition",
            dragging
              ? "border-[#3B8FE8] bg-[#E8F3FC]"
              : "border-border bg-muted/30",
            disabled && "opacity-50",
          )}
        >
          <Upload
            className={cn(
              "mb-2 h-6 w-6",
              dragging ? "text-[#3B8FE8]" : "text-muted-foreground",
            )}
            strokeWidth={1.75}
          />
          <p className="text-sm font-semibold text-foreground">
            Drop file here
          </p>
        </div>

        <div className="my-3 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs font-medium text-muted-foreground">or</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            takeFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <PillArrowButton
          label="Browse file"
          compact
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        />

        <p className="mt-3 text-center text-xs font-medium text-muted-foreground">
          {hint}
        </p>
        <p className="mt-0.5 text-center text-[11px] text-muted-foreground/80">
          {maxSizeLabel}
        </p>

        {fileName ? (
          <p className="mt-3 truncate rounded-lg bg-muted/40 px-3 py-2 text-center text-xs font-semibold text-foreground">
            {fileName}
          </p>
        ) : null}

        {preview ? <div className="mt-3">{preview}</div> : null}
      </div>
    </div>
  );
}
