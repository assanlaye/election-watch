export const ALL_FACULTIES = [
  "Faculty of Law",
  "School of Information, Technology & Communications",
  "School of Arts and Sciences",
  "School of Agriculture & Environment Sciences",
  "School of Business & Public Administration",
  "School of Engineering & Architecture",
  "School of Education",
  "School of Journalism & Digital Media",
  "School of Medicine & Allied Health Sciences",
] as const;

const FACULTY_NAME_ALIASES: Record<string, string> = {
  "School of Information communication and Technology":
    "School of Information, Technology & Communications",
  "School of Agriculture and Environment Sciences":
    "School of Agriculture & Environment Sciences",
  "School of Business and Public Administration":
    "School of Business & Public Administration",
  "School of Engineering and Architecture":
    "School of Engineering & Architecture",
  "School of Journalism and Digital Media":
    "School of Journalism & Digital Media",
  "School of Medicine and Allied Health Sciences":
    "School of Medicine & Allied Health Sciences",
};

const FACULTY_ACRONYMS: Record<string, string> = {
  "School of Agriculture and Environment Sciences": "SAES",
  "School of Agriculture & Environment Sciences": "SAES",
  "School of Arts and Sciences": "SAS",
  "School of Business and Public Administration": "SBPA",
  "School of Business & Public Administration": "SBPA",
  "School of Education": "SoE",
  "Faculty of Law": "FL",
  "School of Journalism and Digital Media": "SJDM",
  "School of Journalism & Digital Media": "SJDM",
  "School of Engineering and Architecture": "SAE",
  "School of Engineering & Architecture": "SAE",
  "School of Architecture and Engineering": "SAE",
  "School of Architecture & Engineering": "SAE",
  "School of Medicine and Allied Health Sciences": "SMAHS",
  "School of Medicine & Allied Health Sciences": "SMAHS",
  "School of Agriculture and Environmental Science": "SAES",
  "School of Agriculture & Environmental Science": "SAES",
  "School of Information communication and Technology": "SITC",
  "School of Information, Technology & Communications": "SITC",
};

export const normalizeFacultyName = (faculty: string): string => {
  return FACULTY_NAME_ALIASES[faculty] || faculty;
};

export const getFacultyAcronym = (faculty: string): string => {
  if (FACULTY_ACRONYMS[faculty]) return FACULTY_ACRONYMS[faculty];

  const words = faculty
    .replace(/[()]/g, "")
    .split(/\s+/)
    .map((word) => word.replace(/[^a-zA-Z]/g, ""))
    .filter(
      (word) =>
        word.length > 0 &&
        !["of", "and", "the", "for"].includes(word.toLowerCase()),
    );

  return words
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 5);
};

/** Full faculty label with acronym, matching Marble UTG profile display. */
export const getFacultyDisplayName = (faculty: string): string => {
  const normalized = normalizeFacultyName(faculty);
  const acronym = getFacultyAcronym(normalized);
  if (!acronym) return normalized;
  if (normalized.includes(`(${acronym})`)) return normalized;
  return `${normalized} (${acronym})`;
};
