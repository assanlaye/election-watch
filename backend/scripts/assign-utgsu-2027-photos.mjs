import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

const PHOTOS = {
  // Alliance — red backgrounds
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
  "Janka Jarju":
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
  // Coalition — blue backgrounds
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

function norm(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

async function main() {
  const election = await p.election.findFirst({
    where: { type: { equals: "UTGSU", mode: "insensitive" }, year: "2027" },
  });
  if (!election) throw new Error("UTGSU 2027 not found");

  const candidates = await p.candidate.findMany({
    where: { electionId: election.id },
    select: { id: true, name: true, party: true },
  });

  const byNorm = new Map(
    Object.entries(PHOTOS).map(([k, v]) => [norm(k), v]),
  );

  let updated = 0;
  const missing = [];
  for (const c of candidates) {
    const path = byNorm.get(norm(c.name));
    if (!path) {
      missing.push(c.name);
      continue;
    }
    await p.candidate.update({
      where: { id: c.id },
      data: { photoUrl: path },
    });
    updated += 1;
    console.log(`✓ ${c.party} ${c.name} → ${path}`);
  }

  console.log(`\nUpdated ${updated}/${candidates.length}`);
  if (missing.length) console.log("Missing mapping:", missing);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => p.$disconnect());
