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
];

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

const FACULTY_MAJORS: Record<string, string[]> = {
  "Faculty of Law": ["Law"],
  "School of Information, Technology & Communications": [
    "Computer Science",
    "Information System",
    "Telecommunication",
  ],
  "School of Arts and Sciences": [
    "English",
    "French",
    "Islamic Studies",
    "Christian Religious Studies",
    "History",
    "Geography",
    "Development Studies",
    "Political Science",
    "Psychology",
  ],
  "School of Agriculture & Environment Sciences": [
    "Agriculture",
    "Agricultural Economics",
    "Agribusiness Management",
    "Agricultural Extension & Community Development",
    "Production & Protection Department",
    "Crop Production",
    "Horticulture",
    "Crop Protection",
    "Soil Science",
    "Veterinary Science",
    "Animal Production & Management",
    "Fisheries & Aquaculture",
    "Food Science & Technology",
    "Environmental Science",
    "Climate Change and Sustainable Development",
  ],
  "School of Business & Public Administration": [
    "Economics",
    "Banking and Finance",
    "Islamic Finance",
    "Accountancy",
    "Accounting & Finance",
    "Public Administration",
    "Marketing",
    "Management",
    "Human Resource Management",
    "Tourism & Hospitality Management",
    "Procurement & Supply Chain Management",
  ],
  "School of Engineering & Architecture": ["Community Building and Design"],
  "School of Education": [
    "English (Education)",
    "History (Education)",
    "Geography (Education)",
    "French (Education)",
    "Islamic Studies (Education)",
    "Mathematics (Education)",
    "Agricultural Science (Education)",
    "Biology (Education)",
    "Chemistry (Education)",
    "Physics (Education)",
    "Economics (Education)",
  ],
  "School of Journalism & Digital Media": ["Journalism"],
  "School of Medicine & Allied Health Sciences": [
    "Medicine",
    "Dentistry",
    "Pharmacy",
    "Medical Laboratory Science",
    "Nursing",
    "Public Health & Environment",
  ],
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
  "School of Engineering and Architecture": "SEA",
  "School of Engineering & Architecture": "SEA",
  "School of Medicine and Allied Health Sciences": "SMAH",
  "School of Medicine & Allied Health Sciences": "SMAH",
  "School of Information communication and Technology": "SITC",
  "School of Information, Technology & Communications": "SITC",
};

export const normalizeFacultyName = (faculty: string): string => {
  return FACULTY_NAME_ALIASES[faculty] || faculty;
};

export const getFacultyMajors = (faculty: string): string[] => {
  return FACULTY_MAJORS[normalizeFacultyName(faculty)] || [];
};

export const getAllMajors = (): string[] => {
  return Object.values(FACULTY_MAJORS)
    .flat()
    .sort((a, b) => a.localeCompare(b));
};

export const getMajorFaculty = (major: string): string => {
  for (const [faculty, majors] of Object.entries(FACULTY_MAJORS)) {
    if (majors.includes(major)) return faculty;
  }
  return "";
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

export const renderResponsiveFaculty = (faculty: string) => (
  <>
    <span className="md:hidden" title={faculty}>
      {getFacultyAcronym(faculty)}
    </span>
    <span className="hidden md:inline">{faculty}</span>
  </>
);
