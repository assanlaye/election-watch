import { PrismaClient } from "@prisma/client";

/** Keep in sync with src/lib/candidatePhotos.ts name map (seed paths). */
const PHOTO_BY_NAME = {
  "adama ndow":
    "/candidates_profiles/alliance/profile_adama_ndow_alliance.jpeg",
  "baboucarr mbye":
    "/candidates_profiles/alliance/profile_baboucarr_mbye_alliance.jpeg",
  "baboucarr mbaye":
    "/candidates_profiles/alliance/profile_baboucarr_mbye_alliance.jpeg",
  "ebrima dem ndow":
    "/candidates_profiles/alliance/profile_ebrima_dem_ndow_alliance.jpeg",
  "ebrima mbye":
    "/candidates_profiles/alliance/profile_ebrima_mbye_alliance.jpeg",
  "ebrima mbaye":
    "/candidates_profiles/alliance/profile_ebrima_mbye_alliance.jpeg",
  "fatou darboe":
    "/candidates_profiles/alliance/profile_fatou_darboe_alliance.jpeg",
  "fatou k. sanyang":
    "/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg",
  "fatou k sanyang":
    "/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg",
  "fatou kinneh sanyang":
    "/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg",
  "isatou bah":
    "/candidates_profiles/alliance/profile_isatou_bah_alliance.jpeg",
  "ismaila fadera":
    "/candidates_profiles/alliance/profile_ismaila_fadera_alliance.jpeg",
  "muhammed bah":
    "/candidates_profiles/alliance/profile_muhammmed_bah_alliance.jpeg",
  "muhammmed bah":
    "/candidates_profiles/alliance/profile_muhammmed_bah_alliance.jpeg",
  "nyima sanyang":
    "/candidates_profiles/alliance/profile_nyima_sanyang_alliance.jpeg",
  "paul m. sanneh":
    "/candidates_profiles/alliance/profile_paul_m_sanneh_alliance.jpeg",
  "paul m sanneh":
    "/candidates_profiles/alliance/profile_paul_m_sanneh_alliance.jpeg",
  vivian: "/candidates_profiles/alliance/profile_vivian_alliance.jpeg",
  "vivian mendy":
    "/candidates_profiles/alliance/profile_vivian_alliance.jpeg",
  "abdoulie darboe":
    "/candidates_profiles/alliance/profile_abdoulie_darboe_Alliance2025.jpg",
  "anna sen":
    "/candidates_profiles/alliance/profile_anna_sen_Alliance2025.jpeg",
  "foday camara":
    "/candidates_profiles/alliance/profile_foday_camara_Alliance2025.jpg",
  "maha m. sowe":
    "/candidates_profiles/alliance/profile_maha_m_sow_Alliance2025.jpg",
  "maha m sowe":
    "/candidates_profiles/alliance/profile_maha_m_sow_Alliance2025.jpg",
  "mamadou kebbeh":
    "/candidates_profiles/alliance/profile_mamadou_kebbeh_Alliance2025.jpg",
  "mamudou nyang":
    "/candidates_profiles/alliance/profile_mamudou_nyang_Alliance2025.jpg",
  "modou lamin drammeh":
    "/candidates_profiles/alliance/profile_momolamin_drammeh_alliance2025.jpeg",
  "muhammed kasseh":
    "/candidates_profiles/alliance/profile_muhammed_kasseh_Alliance2025.jpeg",
  "muhammed ngallan":
    "/candidates_profiles/alliance/profile_muhammed_ngallan_Alliance2025.jpg",
  "ousman e. camara":
    "/candidates_profiles/alliance/profile_ousman_Ecamara_Alliance2025.jpg",
  "ousman e camara":
    "/candidates_profiles/alliance/profile_ousman_Ecamara_Alliance2025.jpg",
  "sanjo jassay":
    "/candidates_profiles/alliance/profile_sanjo_jassay_Alliance2025.jpeg",
  "zainabou ndow":
    "/candidates_profiles/alliance/profile_zainabou_ndow_Alliance2025.jpg",
  "alasana jeng":
    "/candidates_profiles/coalition/profile_Alasana_Jeng_Coalition2025.jpg",
  "amadou o. bah":
    "/candidates_profiles/coalition/profile_amadou_o_bah_coalition2025.jpg",
  "amadou o bah":
    "/candidates_profiles/coalition/profile_amadou_o_bah_coalition2025.jpg",
  "bintou dibba":
    "/candidates_profiles/coalition/profile_bintou_dibba_coaliton2025.jpg",
  "ebrima jatta":
    "/candidates_profiles/alliance/profile_ebrima_jatta_coalition2025.jpg",
  "ebrima touray":
    "/candidates_profiles/coalition/profile_ebrima_touray_coalition2025.jpg",
  "modou k. drammeh":
    "/candidates_profiles/coalition/profile_modou_k_drammeh_Coalition2025.jpg",
  "modou k drammeh":
    "/candidates_profiles/coalition/profile_modou_k_drammeh_Coalition2025.jpg",
  "modou samba":
    "/candidates_profiles/coalition/profile_modou_samba_Coalition2025.jpg",
  "ousman a. baldeh":
    "/candidates_profiles/coalition/profile_ousman_A_baldeh_coalition.jpg",
  "ousman a baldeh":
    "/candidates_profiles/coalition/profile_ousman_A_baldeh_coalition.jpg",
  "omar m. bah":
    "/candidates_profiles/coalition/profiel_omar_m_bah_coalition.jpg",
  "omar m bah":
    "/candidates_profiles/coalition/profiel_omar_m_bah_coalition.jpg",
  "assiatou jallow":
    "/candidates_profiles/coalition/profile_assiatou_jallow_coalition.jpeg",
  "kolawole sheye victor":
    "/candidates_profiles/coalition/profile_kolawole_sheye_victor_coalition.jpg",
  "momodou l. keita":
    "/candidates_profiles/coalition/profile_momodou_l_keita_coalition.jpg",
  "momodou l keita":
    "/candidates_profiles/coalition/profile_momodou_l_keita_coalition.jpg",
  "seray sidibeh":
    "/candidates_profiles/coalition/profile_seray_sidibeh_coalition.jpg",
  "ebrima susso":
    "/candidates_profiles/coalition/profile_ebrima_susso_coalition.jpg",
  "bakary mbaye":
    "/candidates_profiles/coalition/profile_backary_mbye_coaltion.jpg",
  "bakary mbye":
    "/candidates_profiles/coalition/profile_backary_mbye_coaltion.jpg",
  "alieu jallow":
    "/candidates_profiles/coalition/profile_alieu_jallow_coalition.jpeg",
  "cherno m.b. jallow":
    "/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg",
  "cherno m. b. jallow":
    "/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg",
  "musa badjie":
    "/candidates_profiles/coalition/profile_musa_badjie_coalition.jpeg",
};

function key(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

const p = new PrismaClient();
const all = await p.candidate.findMany({
  select: { id: true, name: true, photoUrl: true },
});
let updated = 0;
const missing = [];
for (const c of all) {
  const next = PHOTO_BY_NAME[key(c.name)] ?? null;
  if (!next) {
    missing.push(c.name);
    continue;
  }
  if (next !== c.photoUrl) {
    await p.candidate.update({
      where: { id: c.id },
      data: { photoUrl: next },
    });
    updated++;
  }
}
console.log({ total: all.length, updated, missing });
await p.$disconnect();
