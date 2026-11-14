import type { Candidate, CandidateAchievement } from "@/data/mockData";

export type CandidateFormValues = Omit<Candidate, "id">;

export const INDEPENDENT_COLORS: Array<{ name: string; hex: string }> = [
  { name: "Gray", hex: "#6B7280" },
  { name: "Turquoise", hex: "#14B8A6" },
  { name: "Violet", hex: "#8B5CF6" },
  { name: "Black", hex: "#111827" },
  { name: "Orange", hex: "#F97316" },
  { name: "Brown", hex: "#92400E" },
  { name: "Pink", hex: "#EC4899" },
];

export const PARTY_PREVIEW_COLORS: Record<string, string> = {
  Alliance: "#d50000",
  Coalition: "#1565c0",
  "Team Red": "#d50000",
  "Team Blue": "#1565c0",
  "Team Dynamic": "#d50000",
  "Team Alliance": "#d50000",
  "Innovation and Excellence Team": "#1565c0",
};

export const createEmptyAchievement = (): CandidateAchievement => ({
  year: "",
  title: "",
  tag: "",
  description: "",
});

export const sanitizeAchievements = (
  achievements: CandidateAchievement[],
): CandidateAchievement[] => {
  return achievements
    .map<CandidateAchievement | null>((item) => {
      const year = item.year.trim();
      const title = item.title.trim();
      const description = item.description.trim();
      const tag = item.tag?.trim() || "";

      if (!year || !title || !description) return null;

      return {
        year,
        title,
        description,
        tag: tag || undefined,
      };
    })
    .filter((item): item is CandidateAchievement => item !== null);
};
