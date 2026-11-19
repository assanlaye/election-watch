/**
 * One-shot: create SoSHSA 2026 (if missing) and populate SMAH candidates
 * (Team Red / Team Blue, association seat set).
 *
 * Usage: npx tsx prisma/populate-soshsa-2026.ts
 */
import { PrismaClient } from "@prisma/client";
import { seedPhotoFor } from "../src/lib/candidatePhotos";

const prisma = new PrismaClient();

const FACULTY = "School of Medicine & Allied Health Sciences";
const CODE = "SoSHSA";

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

/** Gambian names only; both camps SMAH. */
const SLATE: SlateRow[] = [
  {
    position: "President",
    red: {
      name: "Awa Ceesay",
      gender: "Female",
      department: "Medicine",
      yearLevel: "4th year",
    },
    blue: {
      name: "Momodou Lamin Sowe",
      gender: "Male",
      department: "Nursing",
      yearLevel: "4th year",
    },
  },
  {
    position: "Vice President",
    red: {
      name: "Ebrima K. Touray",
      gender: "Male",
      department: "Public Health & Environment",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Fatou Binta Jallow",
      gender: "Female",
      department: "Pharmacy",
      yearLevel: "4th year",
    },
  },
  {
    position: "Secretary General",
    red: {
      name: "Isatou Njie",
      gender: "Female",
      department: "Nursing",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Abdoulie Manneh",
      gender: "Male",
      department: "Medical Laboratory Science",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Project Director",
    red: {
      name: "Yankuba Bojang",
      gender: "Male",
      department: "Dentistry",
      yearLevel: "4th year",
    },
    blue: {
      name: "Mariama Bah",
      gender: "Female",
      department: "Public Health & Environment",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Education & Research Minister",
    red: {
      name: "Haddy Camara",
      gender: "Female",
      department: "Medicine",
      yearLevel: "2nd year",
    },
    blue: {
      name: "Ousman Darboe",
      gender: "Male",
      department: "Pharmacy",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Finance Minister",
    red: {
      name: "Lamin Sanyang",
      gender: "Male",
      department: "Medical Laboratory Science",
      yearLevel: "4th year",
    },
    blue: {
      name: "Amie Jatta",
      gender: "Female",
      department: "Nursing",
      yearLevel: "4th year",
    },
  },
  {
    position: "Information & Communications Minister",
    red: {
      name: "Binta Jammeh",
      gender: "Female",
      department: "Public Health & Environment",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Alhagie Fatty",
      gender: "Male",
      department: "Dentistry",
      yearLevel: "2nd year",
    },
  },
  {
    position: "Gender & Health Minister",
    red: {
      name: "Satou Sabally",
      gender: "Female",
      department: "Nursing",
      yearLevel: "4th year",
    },
    blue: {
      name: "Kebba Colley",
      gender: "Male",
      department: "Medicine",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Auditor General",
    red: {
      name: "Modou Lamin Badjie",
      gender: "Male",
      department: "Pharmacy",
      yearLevel: "4th year",
    },
    blue: {
      name: "Jainaba Saine",
      gender: "Female",
      department: "Medical Laboratory Science",
      yearLevel: "3rd year",
    },
  },
  {
    position: "Technical & Logistics Minister",
    red: {
      name: "Baboucarr Jarju",
      gender: "Male",
      department: "Public Health & Environment",
      yearLevel: "3rd year",
    },
    blue: {
      name: "Nyima Drammeh",
      gender: "Female",
      department: "Nursing",
      yearLevel: "2nd year",
    },
  },
  {
    position: "Sports Minister",
    red: {
      name: "Omar Sonko",
      gender: "Male",
      department: "Medicine",
      yearLevel: "2nd year",
    },
    blue: {
      name: "Kaddy Mbye",
      gender: "Female",
      department: "Dentistry",
      yearLevel: "3rd year",
    },
  },
];

async function ensureUnitAndElection() {
  const unit = await prisma.organizationUnit.upsert({
    where: { code: CODE },
    create: {
      code: CODE,
      name: "School of Medicine & Allied Health Sciences Association",
      kind: "association",
      isActive: true,
    },
    update: {
      name: "School of Medicine & Allied Health Sciences Association",
      kind: "association",
      isActive: true,
    },
  });

  let election = await prisma.election.findFirst({
    where: {
      year: "2026",
      OR: [
        { type: { equals: CODE, mode: "insensitive" } },
        { title: { equals: CODE, mode: "insensitive" } },
      ],
    },
    include: { partyCamps: true, stations: true },
    orderBy: { createdAt: "desc" },
  });

  const closesAt = new Date();
  closesAt.setDate(closesAt.getDate() + 14);
  closesAt.setHours(18, 0, 0, 0);

  if (!election) {
    election = await prisma.election.create({
      data: {
        title: CODE,
        year: "2026",
        type: CODE,
        organizationUnitId: unit.id,
        // Draft until IEC opens voting — candidates are already present.
        status: "draft",
        registeredVoters: 0,
        requiresEligibleVoters: false,
        closesAt,
        stations: {
          create: { name: CODE, location: CODE },
        },
        partyCamps: {
          create: [
            {
              name: "Team Red",
              shortName: "RED",
              motto: "SoSHSA Team Red",
              color: "#d50000",
              isActive: true,
            },
            {
              name: "Team Blue",
              shortName: "BLUE",
              motto: "SoSHSA Team Blue",
              color: "#1565c0",
              isActive: true,
            },
          ],
        },
      },
      include: { partyCamps: true, stations: true },
    });
    console.log(`Created SoSHSA 2026 election ${election.id} (draft).`);
  } else {
    await prisma.election.update({
      where: { id: election.id },
      data: {
        title: CODE,
        type: CODE,
        organizationUnitId: unit.id,
        closesAt: election.closesAt ?? closesAt,
      },
    });

    const names = new Set(
      election.partyCamps.map((c) => c.name.trim().toLowerCase()),
    );
    const shorts = new Set(
      election.partyCamps.map((c) => c.shortName.trim().toLowerCase()),
    );
    const missing: Array<{
      name: string;
      shortName: string;
      motto: string;
      color: string;
    }> = [];
    if (!names.has("team red") && !shorts.has("red")) {
      missing.push({
        name: "Team Red",
        shortName: "RED",
        motto: "SoSHSA Team Red",
        color: "#d50000",
      });
    }
    if (!names.has("team blue") && !shorts.has("blue")) {
      missing.push({
        name: "Team Blue",
        shortName: "BLUE",
        motto: "SoSHSA Team Blue",
        color: "#1565c0",
      });
    }
    if (missing.length) {
      await prisma.partyCamp.createMany({
        data: missing.map((camp) => ({
          electionId: election!.id,
          ...camp,
          isActive: true,
        })),
      });
    }

    if (
      !election.stations.some((s) => s.name.trim().toLowerCase() === "soshsa")
    ) {
      await prisma.pollingStation.create({
        data: {
          electionId: election.id,
          name: CODE,
          location: CODE,
        },
      });
    }

    election = await prisma.election.findUniqueOrThrow({
      where: { id: election.id },
      include: { partyCamps: true, stations: true },
    });
  }

  return election;
}

async function main() {
  const election = await ensureUnitAndElection();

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
    photoUrl: string | null;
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
        shortManifesto: `${person.name} — SMAH student-first leadership for SoSHSA.`,
        manifesto: `${person.name} stands for transparent association leadership, clinical training support, and student welfare across the School of Medicine & Allied Health Sciences.`,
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
    `Populated ${rows.length} candidates on SoSHSA 2026 (${election.id}, status=${election.status}).`,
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
