import type React from "react";
import type { CandidateAchievement } from "@/data/mockData";
import {
  ALL_FACULTIES,
  getAllMajors,
  getFacultyMajors,
  getMajorFaculty,
} from "./faculty";
import {
  createEmptyAchievement,
  INDEPENDENT_COLORS,
  PARTY_PREVIEW_COLORS,
  type CandidateFormValues,
} from "./candidateFormUtils";

type CandidateEditorFormProps = {
  mode: "add" | "update";
  positions: string[];
  candidateForm: CandidateFormValues;
  setCandidateForm: React.Dispatch<React.SetStateAction<CandidateFormValues>>;
  candidateAchievementsForm: CandidateAchievement[];
  setCandidateAchievementsForm: React.Dispatch<
    React.SetStateAction<CandidateAchievement[]>
  >;
  onSubmit: (event: React.FormEvent) => void;
  onCancelEdit?: () => void;
  onPhotoUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onBannerUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onManifestoPdfUpload: (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => Promise<void>;
  isManifestoProcessing: boolean;
  manifestoUploadStatus: string;
};

const CandidateEditorForm = ({
  mode,
  positions,
  candidateForm,
  setCandidateForm,
  candidateAchievementsForm,
  setCandidateAchievementsForm,
  onSubmit,
  onCancelEdit,
  onPhotoUpload,
  onBannerUpload,
  onManifestoPdfUpload,
  isManifestoProcessing,
  manifestoUploadStatus,
}: CandidateEditorFormProps) => {
  const updateAchievementField = (
    index: number,
    field: keyof CandidateAchievement,
    value: string,
  ) => {
    setCandidateAchievementsForm((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addAchievementEntry = () => {
    setCandidateAchievementsForm((current) => [
      ...current,
      createEmptyAchievement(),
    ]);
  };

  const removeAchievementEntry = (index: number) => {
    setCandidateAchievementsForm((current) => {
      const next = current.filter((_, itemIndex) => itemIndex !== index);
      return next.length > 0 ? next : [createEmptyAchievement()];
    });
  };

  const submitLabel = mode === "add" ? "Add Candidate" : "Update Candidate";
  const title = mode === "add" ? "Add Candidate" : "Update Candidate";

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <h3 className="text-lg font-black text-foreground">{title}</h3>
      <form
        className="mt-3 grid min-w-0 gap-3 md:grid-cols-2 [&_input]:min-w-0 [&_input]:w-full [&_select]:min-w-0 [&_select]:w-full [&_textarea]:min-w-0 [&_textarea]:w-full"
        onSubmit={onSubmit}
      >
        <input
          value={candidateForm.name}
          onChange={(event) =>
            setCandidateForm((current) => ({
              ...current,
              name: event.target.value,
            }))
          }
          placeholder="Candidate name"
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <select
          value={candidateForm.position}
          onChange={(event) =>
            setCandidateForm((current) => ({
              ...current,
              position: event.target.value,
            }))
          }
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        >
          {positions.map((position) => (
            <option key={position} value={position}>
              {position}
            </option>
          ))}
        </select>

        <select
          value={candidateForm.faculty}
          onChange={(event) => {
            const faculty = event.target.value;
            setCandidateForm((current) => ({
              ...current,
              faculty,
              department:
                current.department &&
                getFacultyMajors(faculty).includes(current.department)
                  ? current.department
                  : "",
            }));
          }}
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">Select Faculty</option>
          {ALL_FACULTIES.map((faculty) => (
            <option key={faculty} value={faculty}>
              {faculty}
            </option>
          ))}
        </select>

        <select
          value={candidateForm.department}
          onChange={(event) => {
            const major = event.target.value;
            setCandidateForm((current) => ({
              ...current,
              department: major,
              faculty: current.faculty || getMajorFaculty(major),
            }));
          }}
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">Select Major</option>
          {(candidateForm.faculty
            ? getFacultyMajors(candidateForm.faculty)
            : getAllMajors()
          ).map((major) => (
            <option key={major} value={major}>
              {major}
            </option>
          ))}
        </select>

        <select
          value={candidateForm.year}
          onChange={(event) =>
            setCandidateForm((current) => ({
              ...current,
              year: event.target.value,
            }))
          }
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="2nd year">2nd year</option>
          <option value="3rd year">3rd year</option>
          <option value="4th year">4th year</option>
        </select>

        <select
          value={candidateForm.party}
          onChange={(event) =>
            setCandidateForm((current) => ({
              ...current,
              party: event.target.value,
              independentColor:
                event.target.value === "Independent"
                  ? current.independentColor || "Gray"
                  : "",
            }))
          }
          className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="Alliance">Alliance</option>
          <option value="Coalition">Coalition</option>
          <option value="Independent">Independent</option>
        </select>

        <div className="md:col-span-2 flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
          <span
            className="h-3.5 w-3.5 rounded-full border border-black/20"
            style={{
              backgroundColor:
                candidateForm.party === "Independent"
                  ? INDEPENDENT_COLORS.find(
                      (color) =>
                        color.name ===
                        (candidateForm.independentColor || "Gray"),
                    )?.hex || "#6B7280"
                  : PARTY_PREVIEW_COLORS[candidateForm.party] || "#6B7280",
            }}
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-muted-foreground">
            {candidateForm.party} color preview
          </p>
        </div>

        {candidateForm.party === "Independent" && (
          <div className="md:col-span-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Independent Color
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {INDEPENDENT_COLORS.map((color) => {
                const active = candidateForm.independentColor === color.name;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() =>
                      setCandidateForm((current) => ({
                        ...current,
                        independentColor: color.name,
                      }))
                    }
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "border-election-info bg-election-info/10 text-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-black/20"
                      style={{ backgroundColor: color.hex }}
                      aria-hidden="true"
                    />
                    <span>{color.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Upload Manifesto (PDF)
          </label>
          <input
            type="file"
            accept="application/pdf"
            onChange={onManifestoPdfUpload}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
          {isManifestoProcessing && (
            <p className="mt-2 text-xs text-muted-foreground">
              Processing manifesto PDF...
            </p>
          )}
          {manifestoUploadStatus && (
            <p className="mt-2 text-xs text-muted-foreground">
              {manifestoUploadStatus}
            </p>
          )}
        </div>

        <textarea
          value={candidateForm.manifesto}
          readOnly
          placeholder="Extracted manifesto text will appear here"
          className="min-h-24 rounded-xl border border-border bg-muted/20 px-3 py-2 text-sm md:col-span-2"
        />

        <div className="md:col-span-2 rounded-xl border border-border bg-background p-3">
          <div className="mb-3 flex items-center justify-between gap-3">
            <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Achievements Timeline Entries
            </label>
            <button
              type="button"
              onClick={addAchievementEntry}
              className="rounded-lg border border-border px-2 py-1 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Add Milestone
            </button>
          </div>

          <div className="space-y-3">
            {candidateAchievementsForm.map((achievement, index) => (
              <div
                key={index}
                className="rounded-lg border border-border/70 bg-card/30 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted-foreground">
                    Milestone {index + 1}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeAchievementEntry(index)}
                    className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Remove
                  </button>
                </div>

                <div className="grid gap-2 md:grid-cols-2">
                  <input
                    value={achievement.year}
                    onChange={(event) =>
                      updateAchievementField(index, "year", event.target.value)
                    }
                    placeholder="Year (e.g. 2024)"
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                  <input
                    value={achievement.tag || ""}
                    onChange={(event) =>
                      updateAchievementField(index, "tag", event.target.value)
                    }
                    placeholder="Tag (e.g. CAMPUS IMPACT)"
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                  <input
                    value={achievement.title}
                    onChange={(event) =>
                      updateAchievementField(index, "title", event.target.value)
                    }
                    placeholder="Milestone title"
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm md:col-span-2"
                  />
                  <textarea
                    value={achievement.description}
                    onChange={(event) =>
                      updateAchievementField(
                        index,
                        "description",
                        event.target.value,
                      )
                    }
                    placeholder="Milestone description"
                    className="min-h-20 rounded-lg border border-border bg-background px-3 py-2 text-sm md:col-span-2"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Upload Candidate Banner
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={onBannerUpload}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
        </div>

        {candidateForm.bannerImage && (
          <div className="md:col-span-2 overflow-hidden rounded-xl border border-border bg-background">
            <img
              src={candidateForm.bannerImage}
              alt="Candidate banner preview"
              className="h-28 w-full object-cover"
            />
          </div>
        )}

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Upload Candidate Photo
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={onPhotoUpload}
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          />
        </div>

        {candidateForm.photo && (
          <div className="md:col-span-2 flex items-center gap-3 rounded-xl border border-border bg-background px-3 py-2">
            <img
              src={candidateForm.photo}
              alt="Candidate preview"
              className="h-12 w-12 rounded-full object-cover"
            />
            <span className="text-xs text-muted-foreground">Photo ready</span>
          </div>
        )}

        <div className="md:col-span-2 flex flex-wrap gap-2">
          <button
            type="submit"
            className="rounded-xl bg-election-navy px-4 py-2 text-sm font-semibold text-white"
          >
            {submitLabel}
          </button>
          {mode === "update" && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>
    </section>
  );
};

export default CandidateEditorForm;
