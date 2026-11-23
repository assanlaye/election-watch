/**
 * Recreate UTGSU 2027 after `npm run db:seed` wiped it.
 * Restores the last known slate (open, Alliance/Coalition, campus stations).
 * Does not restore ballots — those existed only in Postgres.
 *
 * Usage: npx tsx prisma/restore-utgsu-2027.ts
 */
import "dotenv/config";
import { readFileSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

import { UTGSU_CAMPUS_STATIONS } from "../src/lib/homeAssociations";

const prisma = new PrismaClient();

/** Path in public/, or a data URL so Render can serve the portrait without the file. */
function photoDataUrl(publicPath: string) {
  const relative = publicPath.replace(/^\//, "");
  try {
    const body = readFileSync(path.join(process.cwd(), "public", relative));
    return `data:image/jpeg;base64,${body.toString("base64")}`;
  } catch {
    return publicPath;
  }
}

const PHOTOS: Record<string, string> = {
  "Alasan Tamba":
    "/candidates_profiles/alliance/profile_alasan_tamba_alliance_2027.jpg",
  "Amie Sowe":
    "/candidates_profiles/alliance/profile_amie_sowe_alliance_2027.jpg",
  "Amina Touray":
    "/candidates_profiles/alliance/profile_amina_touray_alliance_2027.jpg",
  "Binta Saidy":
    "/candidates_profiles/alliance/profile_binta_saidy_alliance_2027.jpg",
  "Fatim Faal":
    "/candidates_profiles/alliance/profile_fatim_faal_alliance_2027.jpg",
  "Fatoumatta Bah":
    "/candidates_profiles/alliance/profile_fatoumatta_bah_alliance_2027.jpg",
  "Jainaba Jarju":
    "/candidates_profiles/alliance/profile_janka_jarju_alliance_2027.jpg",
  "Kumba Baldeh":
    "/candidates_profiles/alliance/profile_kumba_baldeh_alliance_2027.jpg",
  "Momodou Mendy":
    "/candidates_profiles/alliance/profile_momodou_mendy_alliance_2027.jpg",
  "Ousainou Badjie":
    "/candidates_profiles/alliance/profile_ousainou_badjie_alliance_2027.jpg",
  "Pa Alieu Njie":
    "/candidates_profiles/alliance/profile_pa_alieu_njie_alliance_2027.jpg",
  "Pa Modou Jawo":
    "/candidates_profiles/alliance/profile_pa_modou_jawo_alliance_2027.jpg",
  "Sheikh Tijan Jobe":
    "/candidates_profiles/alliance/profile_sheikh_tijan_jobe_alliance_2027.jpg",
  "Abdoulie Manneh":
    "/candidates_profiles/coalition/profile_abdoulie_manneh_coalition_2027.jpg",
  "Awa Ceesay":
    "/candidates_profiles/coalition/profile_awa_ceesay_coalition_2027.jpg",
  "Binta Sanneh":
    "/candidates_profiles/coalition/profile_binta_sanneh_coalition_2027.jpg",
  "Ebrima Touray":
    "/candidates_profiles/coalition/profile_ebrima_touray_coalition_2027.jpg",
  "Fatou Jallow":
    "/candidates_profiles/coalition/profile_fatou_jallow_coalition_2027.jpg",
  "Isatou Camara":
    "/candidates_profiles/coalition/profile_isatou_camara_coalition_2027.jpg",
  "Kaddy Fofana":
    "/candidates_profiles/coalition/profile_kaddy_fofana_coalition_2027.jpg",
  "Lamin Sanyang":
    "/candidates_profiles/coalition/profile_lamin_sanyang_coalition_2027.jpg",
  "Mariama Bah":
    "/candidates_profiles/coalition/profile_mariama_bah_coalition_2027.jpg",
  "Modou Njie":
    "/candidates_profiles/coalition/profile_modou_njie_coalition_2027.jpg",
  "Musa Bojang":
    "/candidates_profiles/coalition/profile_musa_bojang_coalition_2027.jpg",
  "Ousman Jatta":
    "/candidates_profiles/coalition/profile_ousman_jatta_coalition_2027.jpg",
  "Saikou Sowe":
    "/candidates_profiles/coalition/profile_saikou_sowe_coalition_2027.jpg",
};

type Row = { name: string; party: "Alliance" | "Coalition"; gender: string; position: string };

/** Last confirmed roster. President is Jainaba Jarju (renamed from Janka in the live DB). */
const CANDIDATES: Row[] = [
  { name: "Alasan Tamba", party: "Alliance", gender: "Male", position: "Technical & Logistics Minister" },
  { name: "Amie Sowe", party: "Alliance", gender: "Female", position: "Finance Minister" },
  { name: "Amina Touray", party: "Alliance", gender: "Female", position: "Justice Minister" },
  { name: "Binta Saidy", party: "Alliance", gender: "Female", position: "Agriculture & Environment Minister" },
  { name: "Fatim Faal", party: "Alliance", gender: "Female", position: "Education & Research Minister" },
  { name: "Fatoumatta Bah", party: "Alliance", gender: "Male", position: "Gender & Health Minister" },
  { name: "Jainaba Jarju", party: "Alliance", gender: "Female", position: "President" },
  { name: "Kumba Baldeh", party: "Alliance", gender: "Female", position: "Welfare & Culture Minister" },
  { name: "Momodou Mendy", party: "Alliance", gender: "Male", position: "Secretary General" },
  { name: "Ousainou Badjie", party: "Alliance", gender: "Male", position: "Sports Minister" },
  { name: "Pa Alieu Njie", party: "Alliance", gender: "Male", position: "Vice President" },
  { name: "Pa Modou Jawo", party: "Alliance", gender: "Male", position: "Information & Communications Minister" },
  { name: "Sheikh Tijan Jobe", party: "Alliance", gender: "Male", position: "Auditor General" },
  { name: "Abdoulie Manneh", party: "Coalition", gender: "Male", position: "Agriculture & Environment Minister" },
  { name: "Awa Ceesay", party: "Coalition", gender: "Female", position: "Finance Minister" },
  { name: "Binta Sanneh", party: "Coalition", gender: "Female", position: "Technical & Logistics Minister" },
  { name: "Ebrima Touray", party: "Coalition", gender: "Male", position: "Secretary General" },
  { name: "Fatou Jallow", party: "Coalition", gender: "Female", position: "Vice President" },
  { name: "Isatou Camara", party: "Coalition", gender: "Female", position: "Gender & Health Minister" },
  { name: "Kaddy Fofana", party: "Coalition", gender: "Female", position: "Auditor General" },
  { name: "Lamin Sanyang", party: "Coalition", gender: "Male", position: "President" },
  { name: "Mariama Bah", party: "Coalition", gender: "Female", position: "Education & Research Minister" },
  { name: "Modou Njie", party: "Coalition", gender: "Male", position: "Information & Communications Minister" },
  { name: "Musa Bojang", party: "Coalition", gender: "Male", position: "Sports Minister" },
  { name: "Ousman Jatta", party: "Coalition", gender: "Male", position: "Welfare & Culture Minister" },
  { name: "Saikou Sowe", party: "Coalition", gender: "Male", position: "Justice Minister" },
];

async function main() {
  const existing = await prisma.election.findFirst({
    where: {
      year: "2027",
      OR: [{ type: "UTGSU" }, { title: "UTGSU" }],
    },
    select: { id: true, status: true, _count: { select: { candidates: true, ballots: true } } },
  });
  if (existing) {
    console.log(
      `UTGSU 2027 already exists (${existing.id}, ${existing.status}, ${existing._count.candidates} candidates, ${existing._count.ballots} ballots). Nothing changed.`,
    );
    return;
  }

  const unit = await prisma.organizationUnit.findUnique({ where: { code: "UTGSU" } });
  if (!unit) throw new Error("UTGSU organization unit missing.");

  const closesAt = new Date();
  closesAt.setDate(closesAt.getDate() + 14);
  closesAt.setHours(18, 0, 0, 0);

  const election = await prisma.election.create({
    data: {
      title: "UTGSU",
      year: "2027",
      type: "UTGSU",
      organizationUnitId: unit.id,
      status: "open",
      registeredVoters: 0,
      requiresEligibleVoters: false,
      closesAt,
      partyCamps: {
        create: [
          {
            name: "Alliance",
            shortName: "ALLIANCE",
            motto: "Unity and progress",
            color: "#d50000",
            flagBearerName: "Jainaba Jarju",
            isActive: true,
          },
          {
            name: "Coalition",
            shortName: "COALITION",
            motto: "Progress with purpose",
            color: "#1565c0",
            flagBearerName: "Lamin Sanyang",
            isActive: true,
          },
        ],
      },
      stations: {
        create: UTGSU_CAMPUS_STATIONS.map((name) => ({
          name,
          location: name,
        })),
      },
      candidates: {
        create: CANDIDATES.map((c) => ({
          name: c.name,
          position: c.position,
          party: c.party,
          gender: c.gender,
          photoUrl: PHOTOS[c.name] ? photoDataUrl(PHOTOS[c.name]) : null,
          shortManifesto: `${c.name} — ${c.party} candidate for ${c.position}.`,
          manifesto: `${c.name} is the ${c.party} candidate for ${c.position} in the UTGSU 2027 election.`,
        })),
      },
    },
    select: { id: true, status: true, closesAt: true },
  });

  const closed = await prisma.election.updateMany({
    where: {
      id: { not: election.id },
      status: "open",
      OR: [{ type: "UTGSU" }, { title: "UTGSU" }],
    },
    data: { status: "closed" },
  });

  const count = await prisma.candidate.count({ where: { electionId: election.id } });
  console.log(`Restored UTGSU 2027 (${election.id}) status=${election.status} candidates=${count}`);
  console.log(`Voting end (reset — original was wiped): ${election.closesAt?.toISOString()}`);
  console.log(`Closed other open UTGSU elections: ${closed.count}`);
  console.log("Ballots were not restored. Vote totals start at zero.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
