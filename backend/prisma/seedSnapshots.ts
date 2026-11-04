/**
 * Vote / roster snapshots mirrored from the Expo app:
 * - app/src/data/dummy.ts (2026)
 * - app/src/data/utgsu-2025.ts (2025)
 */

export type SeedCandidate = {
  name: string;
  position: string;
  party: "Alliance" | "Coalition";
  faculty: string;
  department: string;
  yearLevel: string;
  votes: number;
};

export type SeedCandidate2025 = {
  name: string;
  position: string;
  party: "Alliance" | "Coalition";
  stations: Record<string, number>;
};

export const FACULTIES_2026 = [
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

/** Same roster + vote totals as app dummy.ts */
export const CANDIDATES_2026: SeedCandidate[] = [
  {
    name: "Ismaila Fadera",
    position: "President",
    party: "Alliance",
    faculty: "School of Arts and Sciences",
    department: "Development Studies",
    yearLevel: "Level 400",
    votes: 2225,
  },
  {
    name: "Ousman A. Baldeh",
    position: "President",
    party: "Coalition",
    faculty: "School of Arts and Sciences",
    department: "Political Science",
    yearLevel: "Level 300",
    votes: 2022,
  },
  {
    name: "Adama Ndow",
    position: "Vice President",
    party: "Alliance",
    faculty: "School of Arts and Sciences",
    department: "Economics",
    yearLevel: "Level 400",
    votes: 2238,
  },
  {
    name: "Seray Sidibeh",
    position: "Vice President",
    party: "Coalition",
    faculty: "School of Business & Public Administration",
    department: "Public Administration",
    yearLevel: "Level 200",
    votes: 1951,
  },
  {
    name: "Muhammed Bah",
    position: "Secretary General",
    party: "Alliance",
    faculty: "Faculty of Law",
    department: "Law",
    yearLevel: "Level 400",
    votes: 2100,
  },
  {
    name: "Baboucarr Mbaye",
    position: "Finance Minister",
    party: "Alliance",
    faculty: "School of Business & Public Administration",
    department: "Accountancy",
    yearLevel: "Level 400",
    votes: 1945,
  },
  {
    name: "Musa Badjie",
    position: "Finance Minister",
    party: "Coalition",
    faculty: "School of Business & Public Administration",
    department: "Accounting & Finance",
    yearLevel: "Level 400",
    votes: 2229,
  },
  {
    name: "Ebrima Mbaye",
    position: "Information & Communications Minister",
    party: "Alliance",
    faculty: "School of Journalism & Digital Media",
    department: "Journalism",
    yearLevel: "Level 300",
    votes: 2650,
  },
  {
    name: "Kolawole Sheye Victor",
    position: "Information & Communications Minister",
    party: "Coalition",
    faculty: "School of Information, Technology & Communications",
    department: "Information Systems",
    yearLevel: "Level 200",
    votes: 1472,
  },
  {
    name: "Fatou Darboe",
    position: "Education & Research Minister",
    party: "Alliance",
    faculty: "School of Arts and Sciences",
    department: "Economics",
    yearLevel: "Level 400",
    votes: 2287,
  },
  {
    name: "Momodou L. Keita",
    position: "Education & Research Minister",
    party: "Coalition",
    faculty: "School of Arts and Sciences",
    department: "Biology",
    yearLevel: "Level 300",
    votes: 1897,
  },
  {
    name: "Fatou Kinneh Sanyang",
    position: "Welfare & Culture Minister",
    party: "Alliance",
    faculty: "School of Arts and Sciences",
    department: "Development Studies",
    yearLevel: "Level 400",
    votes: 1857,
  },
  {
    name: "Assiatou Jallow",
    position: "Welfare & Culture Minister",
    party: "Coalition",
    faculty: "School of Arts and Sciences",
    department: "Sociology",
    yearLevel: "Level 300",
    votes: 2314,
  },
  {
    name: "Ebrima Dem Ndow",
    position: "Technical & Logistics Minister",
    party: "Alliance",
    faculty: "School of Arts and Sciences",
    department: "Economics",
    yearLevel: "Level 400",
    votes: 1212,
  },
  {
    name: "Ebrima Susso",
    position: "Technical & Logistics Minister",
    party: "Coalition",
    faculty: "School of Engineering & Architecture",
    department: "Engineering",
    yearLevel: "Level 400",
    votes: 3001,
  },
  {
    name: "Paul M. Sanneh",
    position: "Agriculture & Environment Minister",
    party: "Alliance",
    faculty: "School of Agriculture & Environment Sciences",
    department: "General Agriculture",
    yearLevel: "Level 400",
    votes: 1731,
  },
  {
    name: "Alieu Jallow",
    position: "Agriculture & Environment Minister",
    party: "Coalition",
    faculty: "School of Agriculture & Environment Sciences",
    department: "Agriculture",
    yearLevel: "Level 300",
    votes: 2418,
  },
  {
    name: "Nyima Sanyang",
    position: "Gender & Health Minister",
    party: "Alliance",
    faculty: "School of Medicine & Allied Health Sciences",
    department: "Nursing (SMAHS)",
    yearLevel: "Level 400",
    votes: 2498,
  },
  {
    name: "Omar M. Bah",
    position: "Gender & Health Minister",
    party: "Coalition",
    faculty: "School of Medicine & Allied Health Sciences",
    department: "Public Health",
    yearLevel: "Level 200",
    votes: 1550,
  },
  {
    name: "Isatou Bah",
    position: "Auditor General",
    party: "Alliance",
    faculty: "School of Business & Public Administration",
    department: "Accountancy (SBPA)",
    yearLevel: "Level 400",
    votes: 2287,
  },
  {
    name: "Bakary Mbaye",
    position: "Auditor General",
    party: "Coalition",
    faculty: "School of Business & Public Administration",
    department: "Accounting & Finance",
    yearLevel: "Level 400",
    votes: 1910,
  },
  {
    name: "Vivian Mendy",
    position: "Sports Minister",
    party: "Alliance",
    faculty: "School of Arts and Sciences",
    department: "Development Studies",
    yearLevel: "Level 400",
    votes: 2029,
  },
  {
    name: "Cherno M.B. Jallow",
    position: "Sports Minister",
    party: "Coalition",
    faculty: "School of Education",
    department: "Sports Science",
    yearLevel: "Level 300",
    votes: 2161,
  },
];

export const STATIONS_2025 = [
  "ITCA",
  "GTTI",
  "AESSA",
  "SBPA 1",
  "SBPA 2",
  "SAS 1",
  "SAS 2",
  "EDUSA",
  "SMASH",
  "Kanifing",
  "Brikama",
] as const;

/** Same station tallies as app utgsu-2025.ts */
export const CANDIDATES_2025: SeedCandidate2025[] = [
  {
    "name": "Ebrima Touray",
    "position": "President",
    "party": "Coalition",
    "stations": {
      "ITCA": 122,
      "GTTI": 17,
      "AESSA": 95,
      "SBPA 1": 134,
      "SBPA 2": 212,
      "SAS 1": 115,
      "SAS 2": 172,
      "EDUSA": 200,
      "SMASH": 0,
      "Kanifing": 304,
      "Brikama": 0
    }
  },
  {
    "name": "Muhammed Ngallan",
    "position": "President",
    "party": "Alliance",
    "stations": {
      "ITCA": 111,
      "GTTI": 27,
      "AESSA": 55,
      "SBPA 1": 124,
      "SBPA 2": 208,
      "SAS 1": 201,
      "SAS 2": 259,
      "EDUSA": 207,
      "SMASH": 0,
      "Kanifing": 468,
      "Brikama": 0
    }
  },
  {
    "name": "Ebrima Jatta",
    "position": "Vice President",
    "party": "Coalition",
    "stations": {
      "ITCA": 135,
      "GTTI": 20,
      "AESSA": 93,
      "SBPA 1": 144,
      "SBPA 2": 244,
      "SAS 1": 159,
      "SAS 2": 241,
      "EDUSA": 184,
      "SMASH": 0,
      "Kanifing": 415,
      "Brikama": 0
    }
  },
  {
    "name": "Mamadou Kebbeh",
    "position": "Vice President",
    "party": "Alliance",
    "stations": {
      "ITCA": 88,
      "GTTI": 23,
      "AESSA": 53,
      "SBPA 1": 111,
      "SBPA 2": 177,
      "SAS 1": 151,
      "SAS 2": 187,
      "EDUSA": 228,
      "SMASH": 0,
      "Kanifing": 346,
      "Brikama": 0
    }
  },
  {
    "name": "Muhammed Ceesay",
    "position": "Secretary General",
    "party": "Coalition",
    "stations": {
      "ITCA": 155,
      "GTTI": 35,
      "AESSA": 104,
      "SBPA 1": 193,
      "SBPA 2": 302,
      "SAS 1": 207,
      "SAS 2": 285,
      "EDUSA": 267,
      "SMASH": 0,
      "Kanifing": 409,
      "Brikama": 0
    }
  },
  {
    "name": "Maha M. Sowe",
    "position": "Secretary General",
    "party": "Alliance",
    "stations": {
      "ITCA": 72,
      "GTTI": 10,
      "AESSA": 45,
      "SBPA 1": 63,
      "SBPA 2": 117,
      "SAS 1": 111,
      "SAS 2": 145,
      "EDUSA": 141,
      "SMASH": 0,
      "Kanifing": 370,
      "Brikama": 0
    }
  },
  {
    "name": "Modou K. Drammeh",
    "position": "Finance Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 120,
      "GTTI": 17,
      "AESSA": 79,
      "SBPA 1": 141,
      "SBPA 2": 218,
      "SAS 1": 127,
      "SAS 2": 182,
      "EDUSA": 200,
      "SMASH": 0,
      "Kanifing": 271,
      "Brikama": 0
    }
  },
  {
    "name": "Modou Lamin Drammeh",
    "position": "Finance Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 103,
      "GTTI": 23,
      "AESSA": 67,
      "SBPA 1": 116,
      "SBPA 2": 201,
      "SAS 1": 175,
      "SAS 2": 245,
      "EDUSA": 202,
      "SMASH": 0,
      "Kanifing": 489,
      "Brikama": 0
    }
  },
  {
    "name": "Amadou O. Bah",
    "position": "Information & Communications Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 169,
      "GTTI": 29,
      "AESSA": 110,
      "SBPA 1": 185,
      "SBPA 2": 300,
      "SAS 1": 172,
      "SAS 2": 257,
      "EDUSA": 273,
      "SMASH": 0,
      "Kanifing": 477,
      "Brikama": 0
    }
  },
  {
    "name": "Ousman E. Camara",
    "position": "Information & Communications Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 52,
      "GTTI": 14,
      "AESSA": 39,
      "SBPA 1": 68,
      "SBPA 2": 113,
      "SAS 1": 136,
      "SAS 2": 169,
      "EDUSA": 127,
      "SMASH": 0,
      "Kanifing": 281,
      "Brikama": 0
    }
  },
  {
    "name": "Alasana Jeng",
    "position": "Education & Research Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 101,
      "GTTI": 29,
      "AESSA": 89,
      "SBPA 1": 187,
      "SBPA 2": 273,
      "SAS 1": 130,
      "SAS 2": 220,
      "EDUSA": 232,
      "SMASH": 0,
      "Kanifing": 372,
      "Brikama": 0
    }
  },
  {
    "name": "Mamudou Nyang",
    "position": "Education & Research Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 128,
      "GTTI": 16,
      "AESSA": 57,
      "SBPA 1": 71,
      "SBPA 2": 150,
      "SAS 1": 180,
      "SAS 2": 213,
      "EDUSA": 173,
      "SMASH": 0,
      "Kanifing": 391,
      "Brikama": 0
    }
  },
  {
    "name": "Modou Samba",
    "position": "Welfare & Culture Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 124,
      "GTTI": 14,
      "AESSA": 69,
      "SBPA 1": 141,
      "SBPA 2": 221,
      "SAS 1": 143,
      "SAS 2": 183,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 312,
      "Brikama": 0
    }
  },
  {
    "name": "Anna Sen",
    "position": "Welfare & Culture Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 103,
      "GTTI": 30,
      "AESSA": 77,
      "SBPA 1": 112,
      "SBPA 2": 196,
      "SAS 1": 169,
      "SAS 2": 249,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 449,
      "Brikama": 0
    }
  },
  {
    "name": "Alieu Jallow",
    "position": "Agriculture & Environment Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 142,
      "GTTI": 23,
      "AESSA": 65,
      "SBPA 1": 144,
      "SBPA 2": 220,
      "SAS 1": 123,
      "SAS 2": 210,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 346,
      "Brikama": 0
    }
  },
  {
    "name": "Abdoulie Darboe",
    "position": "Agriculture & Environment Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 81,
      "GTTI": 20,
      "AESSA": 82,
      "SBPA 1": 107,
      "SBPA 2": 193,
      "SAS 1": 184,
      "SAS 2": 217,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 393,
      "Brikama": 0
    }
  },
  {
    "name": "Mustapha Bittaye",
    "position": "Sports Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 125,
      "GTTI": 18,
      "AESSA": 98,
      "SBPA 1": 120,
      "SBPA 2": 192,
      "SAS 1": 137,
      "SAS 2": 224,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 290,
      "Brikama": 0
    }
  },
  {
    "name": "Foday Camara",
    "position": "Sports Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 102,
      "GTTI": 27,
      "AESSA": 47,
      "SBPA 1": 136,
      "SBPA 2": 229,
      "SAS 1": 172,
      "SAS 2": 204,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 476,
      "Brikama": 0
    }
  },
  {
    "name": "Modou Lamin Darboe",
    "position": "Technical & Logistics Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 157,
      "GTTI": 24,
      "AESSA": 68,
      "SBPA 1": 204,
      "SBPA 2": 325,
      "SAS 1": 153,
      "SAS 2": 220,
      "EDUSA": 146,
      "SMASH": 0,
      "Kanifing": 434,
      "Brikama": 0
    }
  },
  {
    "name": "Sanjo Jassay",
    "position": "Technical & Logistics Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 69,
      "GTTI": 16,
      "AESSA": 60,
      "SBPA 1": 53,
      "SBPA 2": 94,
      "SAS 1": 159,
      "SAS 2": 211,
      "EDUSA": 262,
      "SMASH": 0,
      "Kanifing": 325,
      "Brikama": 0
    }
  },
  {
    "name": "Bintou Dibba",
    "position": "Gender & Health Minister",
    "party": "Coalition",
    "stations": {
      "ITCA": 167,
      "GTTI": 33,
      "AESSA": 101,
      "SBPA 1": 151,
      "SBPA 2": 253,
      "SAS 1": 175,
      "SAS 2": 277,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 434,
      "Brikama": 0
    }
  },
  {
    "name": "Zainabou Ndow",
    "position": "Gender & Health Minister",
    "party": "Alliance",
    "stations": {
      "ITCA": 66,
      "GTTI": 11,
      "AESSA": 49,
      "SBPA 1": 105,
      "SBPA 2": 170,
      "SAS 1": 140,
      "SAS 2": 154,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 335,
      "Brikama": 0
    }
  },
  {
    "name": "Muhammed Conateh",
    "position": "Auditor General",
    "party": "Coalition",
    "stations": {
      "ITCA": 130,
      "GTTI": 19,
      "AESSA": 89,
      "SBPA 1": 150,
      "SBPA 2": 226,
      "SAS 1": 128,
      "SAS 2": 182,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 323,
      "Brikama": 0
    }
  },
  {
    "name": "Muhammed Kasseh",
    "position": "Auditor General",
    "party": "Alliance",
    "stations": {
      "ITCA": 89,
      "GTTI": 25,
      "AESSA": 56,
      "SBPA 1": 106,
      "SBPA 2": 193,
      "SAS 1": 179,
      "SAS 2": 247,
      "EDUSA": 0,
      "SMASH": 0,
      "Kanifing": 434,
      "Brikama": 0
    }
  },
];
