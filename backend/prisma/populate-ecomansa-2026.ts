/**
 * One-shot: populate ECOMANSA 2026 with Gambian-named SBPA candidates
 * (Team Red / Team Blue, association seat set).
 *
 * Usage: npx tsx prisma/populate-ecomansa-2026.ts
 */
import { PrismaClient } from "@prisma/client";
import { seedPhotoFor } from "../src/lib/candidatePhotos";

const prisma = new PrismaClient();

const FACULTY = "School of Business & Public Administration";

const POSITIONS = [
  "President",
  "Vice President",
  "Secretary General",
  "Project Director",
  "Education & Research Minister",
  "Finance Minister",
  "Information & Communications Minister",
  "Gender & Health Minister",
  "Auditor General",
  "Technical & Logistics Minister",
  "Sports Minister",
] as const;

type SlateRow = {
  position: (typeof POSITIONS)[number];
  red: {
    name: string;
    gender: "Male" | "Female";
    department: string;
    yearLevel: string;
  };
  blue: {
    name: string;
    gender: "Male" | "Female";
    department: string;
    yearLevel: string;
  };
};

/** Gambian names only; both camps SBPA. */
const SLATE: SlateRow[] = [
  {
    position: "President",
    red: {
      name: "Lamin K. Jallow",
      gender: "Male",
      department: "Economics",
      yearLevel: "4th year",
    },
    blue: {
      name: "Fatoumatta Sanyang",
      gender: "Female",
      department: "Public Administration",
      yearLevel: "4th year",
    },
  },
  {
    position: "Vice President",
    red: {
      name: "Isatou B. Camara",
      gender: "Female",
      department: "Management",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Ousman Touray",
      gender: "Male",
      department: "Banking and Finance",
      yearLevel: "4th year",
    },
  },
  {
    position: "Secretary General",
    red: {
      name: "Modou Lamin Bah",
      gender: "Male",
      department: "Accountancy",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Mariama Njie",
      gender: "Female",
      department: "Human Resource Management",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Project Director",
    red: {
      name: "Awa Manneh",
      gender: "Female",
      department: "Procurement & Supply Chain Management",
      yearLevel: "4th year",
    },
    blue: {
      name: "Baboucarr Darboe",
      gender: "Male",
      department: "Marketing",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Education & Research Minister",
    red: {
      name: "Ebrima Ceesay",
      gender: "Male",
      department: "Economics",
      yearLevel: "2nd year",
    },
    blue: {
      name: "Haddy Joof",
      gender: "Female",
      department: "Public Administration",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Finance Minister",
    red: {
      name: "Musa Badjie",
      gender: "Male",
      department: "Accounting & Finance",
      yearLevel: "4th year",
    },
    blue: {
      name: "Amie Bojang",
      gender: "Female",
      department: "Islamic Finance",
      yearLevel: "4th year",
    },
  },
  {
    position: "Information & Communications Minister",
    red: {
      name: "Alieu Jammeh",
      gender: "Male",
      department: "Marketing",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Nyima Fatty",
      gender: "Female",
      department: "Management",
      yearLevel: "2nd year",
    },
  },
  {
    position: "Gender & Health Minister",
    red: {
      name: "Binta Sabally",
      gender: "Female",
      department: "Human Resource Management",
      yearLevel: "4th year",
    },
    blue: {
      name: "Kebba Mbye",
      gender: "Male",
      department: "Public Administration",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Auditor General",
    red: {
      name: "Yankuba Colley",
      gender: "Male",
      department: "Accountancy",
      yearLevel: "4th year",
    },
    blue: {
      name: "Jainaba Saine",
      gender: "Female",
      department: "Accounting & Finance",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Technical & Logistics Minister",
    red: {
      name: "Abdoulie Jarju",
      gender: "Male",
      department: "Procurement & Supply Chain Management",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Satou Drammeh",
      gender: "Female",
      department: "Tourism & Hospitality Management",
      yearLevel: "2nd year",
    },
  },
  {
    position: "Sports Minister",
    red: {
      name: "Omar Sonko",
      gender: "Male",
      department: "Management",
      yearLevel: "2nd year",
    },
    blue: {
      name: "Kaddy Jatta",
      gender: "Female",
      department: "Marketing",
      yearLevel: "3rd year",
    },
  },
];

async function main() {
  const election = await prisma.election.findFirst({
    where: {
      OR: [
        { type: { equals: "ECOMANSA", mode: "insensitive" } },
        { title: { equals: "ECOMANSA", mode: "insensitive" } },
      ],
      year: "2026",
    },
    include: { partyCamps: true },
    orderBy: { createdAt: "desc" },
  });

  if (!election) {
    throw new Error("ECOMANSA 2026 election not found. Create it first.");
  }

  const existing = await prisma.candidate.count({
    where: { electionId: election.id },
  });
  if (existing > 0) {
    console.log(
      `Removing ${existing} existing candidate(s) on ${election.title} ${election.year}…`,
    );
    await prisma.candidate.deleteMany({ where: { electionId: election.id } });
  }

  const rows: Array<{
    electionId: string;
    name: string;
    position: string;
    party: string;
    gender: string;
    faculty: string;
    department: string;
    yearLevel: string;
    photoUrl: string;
    shortManifesto: string;
    manifesto: string;
  }> = [];

  for (const seat of SLATE) {
    for (const [party, person] of [
      ["Team Red", seat.red],
      ["Team Blue", seat.blue],
    ] as const) {
      rows.push({
        electionId: election.id,
        name: person.name,
        position: seat.position,
        party,
        gender: person.gender,
        faculty: FACULTY,
        department: person.department,
        yearLevel: person.yearLevel,
        photoUrl: seedPhotoFor(person.name),
        shortManifesto: `${person.name} — SBPA student-first leadership for ECOMANSA.`,
        manifesto: `${person.name} stands for transparent association leadership, academic support, and student welfare across the School of Business & Public Administration.`,
      });
    }
  }

  await prisma.candidate.createMany({ data: rows });

  const redPresident = SLATE.find((s) => s.position === "President")!.red.name;
  const bluePresident = SLATE.find((s) => s.position === "President")!.blue
    .name;

  for (const camp of election.partyCamps) {
    if (camp.name === "Team Red") {
      await prisma.partyCamp.update({
        where: { id: camp.id },
        data: { flagBearerName: redPresident },
      });
    } else if (camp.name === "Team Blue") {
      await prisma.partyCamp.update({
        where: { id: camp.id },
        data: { flagBearerName: bluePresident },
      });
    }
  }

  const byPosition = await prisma.candidate.groupBy({
    by: ["position"],
    where: { electionId: election.id },
    _count: true,
  });

  console.log(
    `Populated ${rows.length} candidates on ECOMANSA 2026 (${election.id}).`,
  );
  console.log(
    byPosition
      .map((p) => `  ${p.position}: ${p._count}`)
      .sort()
      .join("\n"),
  );
  console.log(`Flag bearers: Red=${redPresident}, Blue=${bluePresident}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
