import { ALL_FACULTIES } from "@/constants/faculties";
import { candidatePhotoFor } from "@/constants/images";
import type { Candidate, PartyCamp, UserAppData } from "./types";
import { POSITIONS } from "./types";

const remotePhoto = (seed: string) =>
  `https://api.dicebear.com/9.x/avataaars/png?seed=${encodeURIComponent(seed)}&backgroundColor=b6e3f4`;

const photoFor = (name: string, seed: string) =>
  candidatePhotoFor(name) ?? remotePhoto(seed);

/**
 * Official UTGSU 2026 results (UTGSU_2026_Election Results.pdf).
 * Per row: first candidate = Alliance, second = Coalition.
 */
const dummyCandidates: Candidate[] = [
  // President
  {
    id: "pres-alliance",
    name: "Ismaila Fadera",
    position: "President",
    department: "Law",
    faculty: "Faculty of Law",
    party: "Alliance",
    photo: photoFor("Ismaila Fadera", "IsmailaFadera"),
    shortManifesto: "Student-first leadership for every faculty.",
    manifesto:
      "I will fight for fair representation, clearer campus services, and a union that listens across all schools.",
    votes: 2225,
    year: "4th year",
  },
  {
    id: "pres-coalition",
    name: "Ousman A. Baldeh",
    position: "President",
    department: "Political Science",
    faculty: "School of Arts and Sciences",
    party: "Coalition",
    photo: photoFor("Ousman A. Baldeh", "OusmanBaldeh"),
    shortManifesto: "Practical reforms and stronger student advocacy.",
    manifesto:
      "My focus is visible leadership, stronger advocacy for academic resources, and accountable student government.",
    votes: 2022,
    year: "3rd year",
  },

  // Vice President
  {
    id: "vp-alliance",
    name: "Adama Ndow",
    position: "Vice President",
    department: "Computer Science",
    faculty: "School of Information, Technology & Communications",
    party: "Alliance",
    photo: photoFor("Adama Ndow", "AdamaNdow"),
    shortManifesto: "Strong support for student welfare and campus voice.",
    manifesto:
      "As Vice President I will back practical reforms, closer faculty outreach, and accountable union leadership.",
    votes: 2238,
    year: "3rd year",
  },
  {
    id: "vp-coalition",
    name: "Seray Sidibeh",
    position: "Vice President",
    department: "Public Administration",
    faculty: "School of Business & Public Administration",
    party: "Coalition",
    photo: photoFor("Seray Sidibeh", "SeraySidibeh"),
    shortManifesto: "Open communication with students.",
    manifesto:
      "I will strengthen the link between union leadership and the student body with clear, consistent outreach.",
    votes: 1951,
    year: "2nd year",
  },

  // Finance
  {
    id: "fin-alliance",
    name: "Musa Badjie",
    position: "Finance Minister",
    department: "Accounting & Finance",
    faculty: "School of Business & Public Administration",
    party: "Alliance",
    photo: photoFor("Musa Badjie", "MusaBadjie"),
    shortManifesto: "Clear budgets students can trust.",
    manifesto:
      "My focus is responsible spending, published budgets, and fair allocation of union funds across faculties.",
    votes: 2229,
    year: "4th year",
  },
  {
    id: "fin-coalition",
    name: "Baboucarr Mbaye",
    position: "Finance Minister",
    department: "Economics",
    faculty: "School of Business & Public Administration",
    party: "Coalition",
    photo: photoFor("Baboucarr Mbaye", "BaboucarrMbaye"),
    shortManifesto: "Fair allocation of union funds.",
    manifesto:
      "I will push for transparent budgeting and student-centred spending priorities.",
    votes: 1945,
    year: "3rd year",
  },

  // Information & Communications
  {
    id: "info-alliance",
    name: "Ebrima Mbaye",
    position: "Information & Communications Minister",
    department: "Mass Communication",
    faculty: "School of Journalism & Digital Media",
    party: "Alliance",
    photo: photoFor("Ebrima Mbaye", "EbrimaMbaye"),
    shortManifesto: "Faster updates and stronger campus messaging.",
    manifesto:
      "I will modernize how the union shares news so every student gets timely, clear information.",
    votes: 2650,
    year: "3rd year",
  },
  {
    id: "info-coalition",
    name: "Kolawole Sheye Victor",
    position: "Information & Communications Minister",
    department: "Information Systems",
    faculty: "School of Information, Technology & Communications",
    party: "Coalition",
    photo: photoFor("Kolawole Sheye Victor", "KolawoleVictor"),
    shortManifesto: "Creative outreach backed by digital engagement.",
    manifesto:
      "I want student communication to be engaging, consistent, and easy to find across campus channels.",
    votes: 1472,
    year: "2nd year",
  },

  // Education & Research
  {
    id: "edu-alliance",
    name: "Fatou Darboe",
    position: "Education & Research Minister",
    department: "Education",
    faculty: "School of Education",
    party: "Alliance",
    photo: photoFor("Fatou Darboe", "FatouDarboe"),
    shortManifesto: "Better academic support and research access.",
    manifesto:
      "I will push for stronger academic resources, peer support programs, and research opportunities for students.",
    votes: 2287,
    year: "4th year",
  },
  {
    id: "edu-coalition",
    name: "Momodou L. Keita",
    position: "Education & Research Minister",
    department: "Biology",
    faculty: "School of Arts and Sciences",
    party: "Coalition",
    photo: photoFor("Momodou L. Keita", "MomodouKeita"),
    shortManifesto: "Stronger learning support across faculties.",
    manifesto:
      "My plan focuses on tutoring access, research mentorship, and fair academic advocacy.",
    votes: 1897,
    year: "3rd year",
  },

  // Welfare & Culture (PDF: Social & Culture)
  {
    id: "welfare-alliance",
    name: "Assiatou Jallow",
    position: "Welfare & Culture Minister",
    department: "Sociology",
    faculty: "School of Arts and Sciences",
    party: "Alliance",
    photo: photoFor("Assiatou Jallow", "AssiatouJallow"),
    shortManifesto: "Inclusive welfare and vibrant campus culture.",
    manifesto:
      "I will expand welfare support and cultural programs that bring students together across schools.",
    votes: 2314,
    year: "3rd year",
  },
  {
    id: "welfare-coalition",
    name: "Fatou Kinneh Sanyang",
    position: "Welfare & Culture Minister",
    department: "Development Studies",
    faculty: "School of Arts and Sciences",
    party: "Coalition",
    photo: photoFor("Fatou Kinneh Sanyang", "FatouKinnehSanyang"),
    shortManifesto: "Student welfare rooted in community.",
    manifesto:
      "I will prioritize student welfare services and inclusive cultural activities on campus.",
    votes: 1857,
    year: "2nd year",
  },

  // Technical & Logistics
  {
    id: "tech-alliance",
    name: "Ebrima Susso",
    position: "Technical & Logistic Minister",
    department: "Engineering",
    faculty: "School of Engineering & Architecture",
    party: "Alliance",
    photo: photoFor("Ebrima Susso", "EbrimaSusso"),
    shortManifesto: "Reliable logistics and smarter campus systems.",
    manifesto:
      "I will improve event logistics, digital tools, and the practical systems students rely on every day.",
    votes: 3001,
    year: "4th year",
  },
  {
    id: "tech-coalition",
    name: "Ebrima Dem Ndow",
    position: "Technical & Logistic Minister",
    department: "Computer Science",
    faculty: "School of Information, Technology & Communications",
    party: "Coalition",
    photo: photoFor("Ebrima Dem Ndow", "EbrimaDemNdow"),
    shortManifesto: "Efficient technical support for union programs.",
    manifesto:
      "My focus is dependable logistics planning and technical support for student activities.",
    votes: 1212,
    year: "3rd year",
  },

  // Agriculture & Environment
  {
    id: "agri-alliance",
    name: "Alieu Jallow",
    position: "Agriculture & Environment Minister",
    department: "Agriculture",
    faculty: "School of Agriculture & Environment Sciences",
    party: "Alliance",
    photo: photoFor("Alieu Jallow", "AlieuJallow"),
    shortManifesto: "Greener campus and stronger agri programs.",
    manifesto:
      "I will promote campus sustainability, environmental awareness, and support for agriculture students.",
    votes: 2418,
    year: "3rd year",
  },
  {
    id: "agri-coalition",
    name: "Paul M. Sanneh",
    position: "Agriculture & Environment Minister",
    department: "Environmental Science",
    faculty: "School of Agriculture & Environment Sciences",
    party: "Coalition",
    photo: photoFor("Paul M. Sanneh", "PaulSanneh"),
    shortManifesto: "Practical environmental action on campus.",
    manifesto:
      "I will champion greener policies and practical support for agriculture and environment students.",
    votes: 1731,
    year: "4th year",
  },

  // Gender & Health
  {
    id: "health-alliance",
    name: "Nyima Sanyang",
    position: "Gender & Health Minister",
    department: "Nursing",
    faculty: "School of Medicine & Allied Health Sciences",
    party: "Alliance",
    photo: photoFor("Nyima Sanyang", "NyimaSanyang"),
    shortManifesto: "Health access and gender equity on campus.",
    manifesto:
      "I will champion student health services, gender equity, and safer, more supportive campus spaces.",
    votes: 2498,
    year: "3rd year",
  },
  {
    id: "health-coalition",
    name: "Omar M. Bah",
    position: "Gender & Health Minister",
    department: "Public Health",
    faculty: "School of Medicine & Allied Health Sciences",
    party: "Coalition",
    photo: photoFor("Omar M. Bah", "OmarBah"),
    shortManifesto: "Accessible health support for every student.",
    manifesto:
      "My priority is expanding health outreach and gender-inclusive student support services.",
    votes: 1550,
    year: "2nd year",
  },

  // Auditor General
  {
    id: "audit-alliance",
    name: "Bakary Mbaye",
    position: "Auditor General",
    department: "Accounting & Finance",
    faculty: "School of Business & Public Administration",
    party: "Alliance",
    photo: photoFor("Bakary Mbaye", "BakaryMbaye"),
    shortManifesto: "Independent audits students can trust.",
    manifesto:
      "I will ensure transparent review of union finances and publish clear audit findings.",
    votes: 1910,
    year: "4th year",
  },
  {
    id: "audit-coalition",
    name: "Isatou Bah",
    position: "Auditor General",
    department: "Economics",
    faculty: "School of Business & Public Administration",
    party: "Coalition",
    photo: photoFor("Isatou Bah", "IsatouBah"),
    shortManifesto: "Accountability in every union account.",
    manifesto:
      "My focus is rigorous oversight and accessible reporting of how student funds are used.",
    votes: 2287,
    year: "3rd year",
  },

  // Sports
  {
    id: "sports-alliance",
    name: "Vivian",
    position: "Sports Minister",
    department: "Physical Education",
    faculty: "School of Education",
    party: "Alliance",
    photo: photoFor("Vivian", "VivianSports"),
    shortManifesto: "Stronger sports programs for every faculty.",
    manifesto:
      "I will expand inter-faculty sports, training support, and inclusive athletic opportunities.",
    votes: 2029,
    year: "2nd year",
  },
  {
    id: "sports-coalition",
    name: "Cherno M.B. Jallow",
    position: "Sports Minister",
    department: "Sports Science",
    faculty: "School of Education",
    party: "Coalition",
    photo: photoFor("Cherno M.B. Jallow", "ChernoJallow"),
    shortManifesto: "Competitive sports and campus fitness.",
    manifesto:
      "I will build competitive teams, better facilities access, and year-round sports engagement.",
    votes: 2161,
    year: "3rd year",
  },
];

const dummyCamps: PartyCamp[] = [
  {
    id: "alliance",
    name: "Alliance",
    shortName: "ALLIANCE",
    motto: "Together for students",
    color: "#d50000",
    flagBearerName: "Ismaila Fadera",
    isActive: true,
  },
  {
    id: "coalition",
    name: "Coalition",
    shortName: "COALITION",
    motto: "Progress with purpose",
    color: "#1565c0",
    flagBearerName: "Ousman A. Baldeh",
    isActive: true,
  },
];

const positionsWithCandidates = POSITIONS.filter((position) =>
  dummyCandidates.some((candidate) => candidate.position === position),
);

/** President race turnout from the official announcement. */
const presidentVotesCast = 2225 + 2022;
const presidentInvalid = 47;

/** Approximate share of presidential ballots per faculty / polling station. */
const stationWeights: Record<(typeof ALL_FACULTIES)[number], number> = {
  "Faculty of Law": 0.1,
  "School of Information, Technology & Communications": 0.14,
  "School of Arts and Sciences": 0.16,
  "School of Agriculture & Environment Sciences": 0.08,
  "School of Business & Public Administration": 0.15,
  "School of Engineering & Architecture": 0.1,
  "School of Education": 0.1,
  "School of Journalism & Digital Media": 0.08,
  "School of Medicine & Allied Health Sciences": 0.09,
};

const approvedStationVoteTotalsByName = Object.fromEntries(
  ALL_FACULTIES.map((faculty) => [
    faculty,
    Math.round(presidentVotesCast * stationWeights[faculty]),
  ]),
);

export const dummyUserAppData: UserAppData = {
  candidates: dummyCandidates,
  positions: [...positionsWithCandidates],
  announcements: [
    {
      id: "a1",
      title: "Final election results published",
      body: "The UTGSU Electoral Commission has released the final announcement of the 2026 election results.",
      date: "2026-05-02",
      type: "result",
      approvalStatus: "approved",
    },
    {
      id: "a2",
      title: "Congratulations to the 24th Executive Council",
      body: "Newly elected officers are urged to serve with integrity, accountability, and dedication to student welfare.",
      date: "2026-05-02",
      type: "info",
      approvalStatus: "approved",
    },
    {
      id: "a3",
      title: "Thanks to polling officials and students",
      body: "The Electoral Commission thanks all candidates, students, polling officials, and observers for a peaceful election.",
      date: "2026-05-02",
      type: "urgent",
      approvalStatus: "approved",
    },
  ],
  pollingStations: ALL_FACULTIES.map((faculty, index) => ({
    id: `ps${index + 1}`,
    name: faculty,
    location: faculty.includes("Law") ? "Kanifing" : "Faraba",
  })),
  partyCamps: dummyCamps,
  recordedTotalVotes: presidentVotesCast,
  recordedInvalidVotes: presidentInvalid,
  registeredVoters: 5200,
  approvedStationVoteTotalsByName,
};
