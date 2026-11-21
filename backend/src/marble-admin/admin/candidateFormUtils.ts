import type { Candidate, CandidateAchievement } from "@/data/mockData";

export type CandidateFormValues = Omit<Candidate, "id">;

export const INDEPENDENT_COLORS: Array<{ name: string; hex: string }> = [
  { name: "Slate", hex: "#64748B" },
  { name: "Teal", hex: "#0D9488" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Amber", hex: "#D97706" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Emerald", hex: "#059669" },
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Copper", hex: "#B45309" },
  { name: "Cyan", hex: "#0891B2" },
  { name: "Fuchsia", hex: "#C026D3" },
];

export function pickRandomIndependentColor() {
  const i = Math.floor(Math.random() * INDEPENDENT_COLORS.length);
  return INDEPENDENT_COLORS[i] ?? INDEPENDENT_COLORS[0]!;
}

/** Bundled UTGSU party profile images under admin `public/parties/`. */
export const UTGSU_PARTY_PROFILES: Record<string, string> = {
  Alliance: "/parties/alliance-logo.jpeg",
  Coalition: "/parties/coalition-logo.png",
};

/** Prefer SU party profiles; associations fall back to camp logos / color. */
export function partyProfileSrc(partyName: string): string | null {
  const key = partyName.trim();
  if (UTGSU_PARTY_PROFILES[key]) return UTGSU_PARTY_PROFILES[key]!;
  const lower = key.toLowerCase();
  if (lower.includes("alliance")) return UTGSU_PARTY_PROFILES.Alliance!;
  if (lower.includes("coalition")) return UTGSU_PARTY_PROFILES.Coalition!;
  return null;
}

export const PARTY_PREVIEW_COLORS: Record<string, string> = {
  Alliance: "#d50000",
  Coalition: "#1565c0",
  "Team Red": "#d50000",
  "Team Blue": "#1565c0",
  "Team Dynamic": "#d50000",
  "Team Alliance": "#d50000",
  "Innovation and Excellence": "#1565c0",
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
