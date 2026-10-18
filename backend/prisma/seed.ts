import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const POSITIONS = [
  "President",
  "Vice President",
  "Secretary General",
  "Finance Minister",
  "Information & Communications Minister",
  "Education & Research Minister",
  "Welfare & Culture Minister",
  "Technical & Logistics Minister",
  "Agriculture & Environment Minister",
  "Gender & Health Minister",
  "Sports Minister",
  "Auditor General",
  "Justice Minister",
];

async function main() {
  console.log("Seeding Election Watch…");

  await prisma.stationCandidateVote.deleteMany();
  await prisma.stationVoteSubmission.deleteMany();
  await prisma.pollingOfficer.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.partyCamp.deleteMany();
  await prisma.pollingStation.deleteMany();
  await prisma.electionPosition.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.election.deleteMany();

  const election = await prisma.election.create({
    data: {
      title: "UTGSU",
      year: "2026",
      status: "open",
      closesAt: new Date("2026-10-20T18:00:00.000Z"),
      positions: {
        create: POSITIONS.map((name, sortOrder) => ({ name, sortOrder })),
      },
      partyCamps: {
        create: [
          {
            name: "Alliance",
            shortName: "Alliance",
            motto: "United for progress",
            color: "#d50000",
            flagBearerName: "",
            isActive: true,
          },
          {
            name: "Coalition",
            shortName: "Coalition",
            motto: "Stronger together",
            color: "#1565c0",
            flagBearerName: "",
            isActive: true,
          },
        ],
      },
    },
  });

  await prisma.candidate.createMany({
    data: [
      {
        electionId: election.id,
        name: "Sample Alliance President",
        position: "President",
        department: "Political Science",
        faculty: "School of Arts and Sciences",
        party: "Alliance",
        photoUrl: null,
        manifesto: "Seed manifesto for Phase 1.",
        shortManifesto: "Seed candidate — replace in Phase 2.",
        votes: 0,
        year: "2026",
      },
      {
        electionId: election.id,
        name: "Sample Coalition President",
        position: "President",
        department: "Law",
        faculty: "Faculty of Law",
        party: "Coalition",
        photoUrl: null,
        manifesto: "Seed manifesto for Phase 1.",
        shortManifesto: "Seed candidate — replace in Phase 2.",
        votes: 0,
        year: "2026",
      },
      {
        electionId: election.id,
        name: "Sample Independent VP",
        position: "Vice President",
        department: "Computer Science",
        faculty: "School of Information, Technology & Communications",
        party: "Independent",
        independentColor: "Turquoise",
        photoUrl: null,
        manifesto: "Seed manifesto for Phase 1.",
        shortManifesto: "Seed independent — replace in Phase 2.",
        votes: 0,
        year: "2026",
      },
    ],
  });

  await prisma.announcement.createMany({
    data: [
      {
        electionId: election.id,
        title: "Welcome to Election Watch",
        body: "Official results and candidate information for UTGSU 2026.",
        type: "info",
        approvalStatus: "approved",
        createdByRole: "superadmin",
        createdByUsername: "admin",
        approvedAt: new Date(),
        approvedBy: "admin",
      },
      {
        electionId: election.id,
        title: "Polling opens soon",
        body: "Watch this space for live updates once stations report.",
        type: "urgent",
        approvalStatus: "approved",
        createdByRole: "superadmin",
        createdByUsername: "admin",
        approvedAt: new Date(),
        approvedBy: "admin",
      },
    ],
  });

  const station = await prisma.pollingStation.create({
    data: {
      electionId: election.id,
      name: "Faculty of Law",
      location: "Kanifing Campus",
      registeredVoters: 0,
    },
  });

  const demoPassword = await bcrypt.hash("officer123", 10);
  await prisma.pollingOfficer.create({
    data: {
      username: "officer1",
      passwordHash: demoPassword,
      fullName: "Demo Polling Officer",
      status: "approved",
      assignedStationId: station.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      electionId: election.id,
      actorRole: "superadmin",
      actorName: "seed",
      action: "seed.run",
      details: "Initial UTGSU 2026 seed",
    },
  });

  console.log("Seed complete.");
  console.log("  Election:", election.title, election.year);
  console.log("  Superadmin: env SUPERADMIN_USERNAME / SUPERADMIN_PASSWORD");
  console.log("  Demo officer: officer1 / officer123 (approved)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
