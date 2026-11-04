import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type PartyCampDialogPayload = {
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  logoDataUrl?: string;
};

const emptyForm = {
  name: "",
  shortName: "",
  motto: "",
  color: "#0A1E8A",
  flagBearerName: "",
  logoDataUrl: undefined as string | undefined,
  logoName: undefined as string | undefined,
};

type AddPartyCampDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: PartyCampDialogPayload) => void;
  initialPayload?: PartyCampDialogPayload | null;
  mode?: "add" | "edit";
};

export default function AddPartyCampDialog({
  open,
  onOpenChange,
  onSubmit,
  initialPayload = null,
  mode = "add",
}: AddPartyCampDialogProps) {
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");

  const dialogTitle =
    mode === "edit" ? "Edit party / camp" : "Add party / camp";
  const dialogDescription =
    mode === "edit"
      ? "Update the camp label, visuals, and leadership details. Linked candidates keep their party assignment label."
      : "Register a camp label, visuals, and leadership details. Link candidates to this party from the Candidates section.";

  useEffect(() => {
    if (!open) {
      setForm(emptyForm);
      setFormError("");
    } else {
      setFormError("");
      if (initialPayload) {
        setForm({
          name: initialPayload.name ?? "",
          shortName: initialPayload.shortName ?? "",
          motto: initialPayload.motto ?? "",
          color: initialPayload.color ?? "#0A1E8A",
          flagBearerName: initialPayload.flagBearerName ?? "",
          logoDataUrl: initialPayload.logoDataUrl ?? undefined,
          logoName: initialPayload.logoDataUrl ? "Current logo" : undefined,
        });
      } else {
        setForm(emptyForm);
      }
    }
  }, [open, initialPayload]);

  const readLogoFile = (file: File | null) => {
    if (!file) {
      setForm((f) => ({ ...f, logoDataUrl: undefined, logoName: undefined }));
      return;
    }
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") {
        setForm((f) => ({
          ...f,
          logoDataUrl: result,
          logoName: file.name,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const name = form.name.trim();
    const shortName = form.shortName.trim();
    const motto = form.motto.trim();
    const flagBearerName = form.flagBearerName.trim();
    if (!name || !shortName || !motto) {
      setFormError("Fill in camp name, short name, and motto.");
      return;
    }
    if (!flagBearerName) {
      setFormError("Fill in the flag bearer name.");
      return;
    }
    onSubmit({
      name,
      shortName,
      motto,
      color: form.color,
      flagBearerName,
      logoDataUrl: form.logoDataUrl || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
          <DialogDescription>{dialogDescription}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="party-logo">Camp logo</Label>
            <Input
              id="party-logo"
              type="file"
              accept="image/*"
              onChange={(ev) =>
                readLogoFile(ev.target.files?.[0] ?? null)
              }
            />
            {form.logoDataUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-2">
                <img
                  src={form.logoDataUrl}
                  alt=""
                  className="h-12 w-12 rounded-md object-cover"
                />
                <span className="truncate text-xs text-muted-foreground">
                  {form.logoName}
                </span>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="party-name">Camp name</Label>
            <Input
              id="party-name"
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="e.g. Progressive Student Alliance"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="party-short">Short name</Label>
            <Input
              id="party-short"
              value={form.shortName}
              onChange={(e) =>
                setForm((f) => ({ ...f, shortName: e.target.value }))
              }
              placeholder="e.g. PSA"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="party-flag-bearer">Flag bearer</Label>
            <Input
              id="party-flag-bearer"
              value={form.flagBearerName}
              onChange={(e) =>
                setForm((f) => ({ ...f, flagBearerName: e.target.value }))
              }
              placeholder="Full name"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="party-motto">Motto</Label>
            <Input
              id="party-motto"
              value={form.motto}
              onChange={(e) =>
                setForm((f) => ({ ...f, motto: e.target.value }))
              }
              placeholder="Short motto or slogan"
              required
            />
          </div>

          {formError ? (
            <p className="text-sm font-medium text-destructive">{formError}</p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="party-color">Brand color</Label>
            <div className="flex items-center gap-3">
              <input
                id="party-color"
                type="color"
                value={form.color}
                onChange={(e) =>
                  setForm((f) => ({ ...f, color: e.target.value }))
                }
                className="h-10 w-14 cursor-pointer rounded-md border border-input bg-background"
                aria-label="Pick brand color"
              />
              <Input
                value={form.color}
                onChange={(e) =>
                  setForm((f) => ({ ...f, color: e.target.value }))
                }
                className="font-mono text-xs"
                placeholder="#0A1E8A"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {mode === "edit" ? "Save changes" : "Save party / camp"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
