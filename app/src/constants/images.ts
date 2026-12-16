import { candidateProfilesByPath } from "@/constants/candidateProfilesByPath.generated";

export { candidateProfilesByPath };

export const images = {
  logo: require("../../assets/images/logo.png"),
  allianceLogo: require("../../assets/images/alliance-logo.jpeg"),
  teamSalvationLogo: require("../../assets/images/team_salvation_logo.png"),
  solutionistLogo: require("../../assets/images/the_solutionist_logo.png"),
  invalidVotesIcon: require("../../assets/icons/invalid-votes.png"),
  idCardIcon: require("../../assets/icons/id-card.png"),
  emailIcon: require("../../assets/icons/email.png"),
  utgFaraba: require("../../assets/images/utg-faraba.jpg"),
  voteHeaderStudents: require("../../assets/images/vote-header-students.jpg"),
  onboardingVoteHome: require("../../assets/images/onboarding-vote-home.jpg"),
  utgsuLogo: require("../../assets/images/utgsu-logo.png"),
  /** Fallback when a candidate has no local portrait (circular frames). */
  unknownAvatar: require("../../assets/images/unknown-avatar.png"),
  /** Fallback for box / rounded-corner portrait frames (Candidates tab, vote cards). */
  unknownAvatarBox: require("../../assets/images/unknown-avatar-box.jpg"),
};

/**
 * Local candidate portraits — keyed by normalized name.
 * Includes Alliance + Coalition files under assets/candidates_profiles/.
 */
export const candidateProfiles: Record<string, number | string | { uri: string }> = {
  "adama ndow": require("../../assets/candidates_profiles/alliance/profile_adama_ndow_alliance.jpeg"),
  "baboucarr mbye": require("../../assets/candidates_profiles/alliance/profile_baboucarr_mbye_alliance.jpeg"),
  "baboucarr mbaye": require("../../assets/candidates_profiles/alliance/profile_baboucarr_mbye_alliance.jpeg"),
  "ebrima dem ndow": require("../../assets/candidates_profiles/alliance/profile_ebrima_dem_ndow_alliance.jpeg"),
  "ebrima mbye": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/ebrima_mbye_innovation_excellence_team.jpg"),
  "ebrima mbaye": require("../../assets/candidates_profiles/alliance/profile_ebrima_mbye_alliance.jpeg"),
  "fatou darboe": require("../../assets/candidates_profiles/alliance/profile_fatou_darboe_alliance.jpeg"),
  "fatou k. sanyang": require("../../assets/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg"),
  "fatou k sanyang": require("../../assets/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg"),
  "fatou kinneh sanyang": require("../../assets/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg"),
  "isatou bah": require("../../assets/candidates_profiles/alliance/profile_isatou_bah_alliance.jpeg"),
  "ismaila fadera": require("../../assets/candidates_profiles/alliance/profile_ismaila_fadera_alliance.jpeg"),
  "muhammed bah": require("../../assets/candidates_profiles/alliance/profile_muhammmed_bah_alliance.jpeg"),
  "muhammmed bah": require("../../assets/candidates_profiles/alliance/profile_muhammmed_bah_alliance.jpeg"),
  "nyima sanyang": require("../../assets/candidates_profiles/alliance/profile_nyima_sanyang_alliance.jpeg"),
  "paul m. sanneh": require("../../assets/candidates_profiles/alliance/profile_paul_m_sanneh_alliance.jpeg"),
  "paul m sanneh": require("../../assets/candidates_profiles/alliance/profile_paul_m_sanneh_alliance.jpeg"),
  vivian: require("../../assets/candidates_profiles/alliance/profile_vivian_alliance.jpeg"),
  "vivian mendy": require("../../assets/candidates_profiles/alliance/profile_vivian_alliance.jpeg"),
  // UTGSU 2025 Alliance portraits
  "abdoulie darboe": require("../../assets/candidates_profiles/alliance/profile_abdoulie_darboe_Alliance2025.jpg"),
  "anna sen": require("../../assets/candidates_profiles/alliance/profile_anna_sen_Alliance2025.jpeg"),
  "foday camara": require("../../assets/candidates_profiles/alliance/profile_foday_camara_Alliance2025.jpg"),
  "maha m. sowe": require("../../assets/candidates_profiles/alliance/profile_maha_m_sow_Alliance2025.jpg"),
  "maha m sowe": require("../../assets/candidates_profiles/alliance/profile_maha_m_sow_Alliance2025.jpg"),
  "maha m. sow": require("../../assets/candidates_profiles/alliance/profile_maha_m_sow_Alliance2025.jpg"),
  "mamadou kebbeh": require("../../assets/candidates_profiles/alliance/profile_mamadou_kebbeh_Alliance2025.jpg"),
  "mamudou nyang": require("../../assets/candidates_profiles/alliance/profile_mamudou_nyang_Alliance2025.jpg"),
  "modou lamin drammeh": require("../../assets/candidates_profiles/alliance/profile_momolamin_drammeh_alliance2025.jpeg"),
  "momolamin drammeh": require("../../assets/candidates_profiles/alliance/profile_momolamin_drammeh_alliance2025.jpeg"),
  "momodou lamin drammeh": require("../../assets/candidates_profiles/alliance/profile_momolamin_drammeh_alliance2025.jpeg"),
  "muhammed kasseh": require("../../assets/candidates_profiles/alliance/profile_muhammed_kasseh_Alliance2025.jpeg"),
  "muhammed ngallan": require("../../assets/candidates_profiles/alliance/profile_muhammed_ngallan_Alliance2025.jpg"),
  "ousman e. camara": require("../../assets/candidates_profiles/alliance/profile_ousman_Ecamara_Alliance2025.jpg"),
  "ousman e camara": require("../../assets/candidates_profiles/alliance/profile_ousman_Ecamara_Alliance2025.jpg"),
  "sanjo jassay": require("../../assets/candidates_profiles/alliance/profile_Sanjo Jassay_Alliance2025.jpeg"),
  "zainabou ndow": require("../../assets/candidates_profiles/alliance/profile_zainabou_ndow_Alliance2025.jpg"),
  // UTGSU 2025 Coalition portraits
  "alasana jeng": require("../../assets/candidates_profiles/coalition/profile_Alasana_Jeng_Coalition2025.jpg"),
  "amadou o. bah": require("../../assets/candidates_profiles/coalition/profile_amadou_o_bah_coalition2025.jpg"),
  "amadou o bah": require("../../assets/candidates_profiles/coalition/profile_amadou_o_bah_coalition2025.jpg"),
  "bintou dibba": require("../../assets/candidates_profiles/coalition/profile_bintou_dibba_coaliton2025.jpg"),
  "ebrima jatta": require("../../assets/candidates_profiles/alliance/profile_ebrima_jatta_coalition2025.jpg"),
  "ebrima touray": require("../../assets/candidates_profiles/coalition/profile_ebrima_touray_coalition2025.jpg"),
  "modou k. drammeh": require("../../assets/candidates_profiles/coalition/profile_modou_k_drammeh_Coalition2025.jpg"),
  "modou k drammeh": require("../../assets/candidates_profiles/coalition/profile_modou_k_drammeh_Coalition2025.jpg"),
  "modou samba": require("../../assets/candidates_profiles/coalition/profile_modou_samba_Coalition2025.jpg"),
  "ousman a. baldeh": require("../../assets/candidates_profiles/coalition/profile_ousman_A_baldeh_coalition.jpg"),
  "omar m. bah": require("../../assets/candidates_profiles/coalition/profiel_omar_m_bah_coalition.jpg"),
  "omar m bah": require("../../assets/candidates_profiles/coalition/profiel_omar_m_bah_coalition.jpg"),
  "assiatou jallow": require("../../assets/candidates_profiles/coalition/profile_assiatou_jallow_coalition.jpeg"),
  "kolawole sheye victor": require("../../assets/candidates_profiles/coalition/profile_kolawole_sheye_victor_coalition.jpg"),
  "momodou l. keita": require("../../assets/candidates_profiles/coalition/profile_momodou_l_keita_coalition.jpg"),
  "momodou l keita": require("../../assets/candidates_profiles/coalition/profile_momodou_l_keita_coalition.jpg"),
  "seray sidibeh": require("../../assets/candidates_profiles/coalition/profile_seray_sidibeh_coalition.jpg"),
  "ebrima susso": require("../../assets/candidates_profiles/coalition/profile_ebrima_susso_coalition.jpg"),
  "bakary mbaye": require("../../assets/candidates_profiles/coalition/profile_backary_mbye_coaltion.jpg"),
  "bakary mbye": require("../../assets/candidates_profiles/coalition/profile_backary_mbye_coaltion.jpg"),
  "backary mbye": require("../../assets/candidates_profiles/coalition/profile_backary_mbye_coaltion.jpg"),
  "alieu jallow": require("../../assets/candidates_profiles/coalition/profile_alieu_jallow_coalition.jpeg"),
  "cherno m.b. jallow": require("../../assets/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg"),
  "cherno m. b. jallow": require("../../assets/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg"),
  "cherno a. b. jallow": require("../../assets/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg"),
  "cherno a.b. jallow": require("../../assets/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg"),
  "musa badjie": require("../../assets/candidates_profiles/coalition/profile_musa_badjie_coalition.jpeg"),
  // UTGSU 2027 Alliance (red backgrounds)
  "alasan tamba": require("../../assets/candidates_profiles/alliance/profile_alasan_tamba_alliance_2027.jpg"),
  "amie sowe": require("../../assets/candidates_profiles/alliance/profile_amie_sowe_alliance_2027.jpg"),
  "amina touray": require("../../assets/candidates_profiles/alliance/profile_amina_touray_alliance_2027.jpg"),
  "binta saidy": require("../../assets/candidates_profiles/alliance/profile_binta_saidy_alliance_2027.jpg"),
  "fatim faal": require("../../assets/candidates_profiles/alliance/profile_fatim_faal_alliance_2027.jpg"),
  "fatoumatta bah": require("../../assets/candidates_profiles/alliance/profile_fatoumatta_bah_alliance_2027.jpg"),
  "janka jarju": require("../../assets/candidates_profiles/alliance/profile_janka_jarju_alliance_2027.jpg"),
  "kumba baldeh": require("../../assets/candidates_profiles/alliance/profile_kumba_baldeh_alliance_2027.jpg"),
  "momodou mendy": require("../../assets/candidates_profiles/alliance/profile_momodou_mendy_alliance_2027.jpg"),
  "ousainou badjie": require("../../assets/candidates_profiles/alliance/profile_ousainou_badjie_alliance_2027.jpg"),
  "pa alieu njie": require("../../assets/candidates_profiles/alliance/profile_pa_alieu_njie_alliance_2027.jpg"),
  "pa modou jawo": require("../../assets/candidates_profiles/alliance/profile_pa_modou_jawo_alliance_2027.jpg"),
  "sheikh tijan jobe": require("../../assets/candidates_profiles/alliance/profile_sheikh_tijan_jobe_alliance_2027.jpg"),
  // UTGSU 2027 Coalition (blue backgrounds) — unique names only.
  // "ebrima touray" kept on 2025 asset; 2027 uses API/stored photoUrl.
  "abdoulie manneh": require("../../assets/candidates_profiles/coalition/profile_abdoulie_manneh_coalition_2027.jpg"),
  "awa ceesay": require("../../assets/candidates_profiles/coalition/profile_awa_ceesay_coalition_2027.jpg"),
  "binta sanneh": require("../../assets/candidates_profiles/coalition/profile_binta_sanneh_coalition_2027.jpg"),
  "fatou jallow": require("../../assets/candidates_profiles/coalition/profile_fatou_jallow_coalition_2027.jpg"),
  "isatou camara": require("../../assets/candidates_profiles/coalition/profile_isatou_camara_coalition_2027.jpg"),
  "kaddy fofana": require("../../assets/candidates_profiles/coalition/profile_kaddy_fofana_coalition_2027.jpg"),
  "lamin sanyang": require("../../assets/candidates_profiles/coalition/profile_lamin_sanyang_coalition_2027.jpg"),
  "mariama bah": require("../../assets/candidates_profiles/coalition/profile_mariama_bah_coalition_2027.jpg"),
  "modou njie": require("../../assets/candidates_profiles/coalition/profile_modou_njie_coalition_2027.jpg"),
  "musa bojang": require("../../assets/candidates_profiles/coalition/profile_musa_bojang_coalition_2027.jpg"),
  "ousman jatta": require("../../assets/candidates_profiles/coalition/profile_ousman_jatta_coalition_2027.jpg"),
  "saikou sowe": require("../../assets/candidates_profiles/coalition/profile_saikou_sowe_coalition_2027.jpg"),
  // ITCA 2026 Team Dynamic
  "abdulkarim bah": require("../../assets/candidates_profiles/itca/teamdynamic/abdulkarim_bah_team_dynamic.jpg"),
  "abdul kudus jallow": require("../../assets/candidates_profiles/itca/teamdynamic/abdulkudus_team_dynamic.jpg"),
  "emma bangura": require("../../assets/candidates_profiles/itca/teamdynamic/emma_bangura_team_dynamic.jpg"),
  "fatou begaye paneh": require("../../assets/candidates_profiles/itca/teamdynamic/fatou_begaye_paneh_team_dynamic.jpg"),
  "fatou samba": require("../../assets/candidates_profiles/itca/teamdynamic/fatou_samba_team_dynamic.jpg"),
  "mamadou bah": require("../../assets/candidates_profiles/itca/teamdynamic/mamadou_bah_team_dynamic.jpg"),
  "rohey m touray": require("../../assets/candidates_profiles/itca/teamdynamic/rohey_m_touray.jpg"),
  "sidat janka": require("../../assets/candidates_profiles/itca/teamdynamic/sidat_janka_team_dyamic.jpg"),
  "sulayman colley": require("../../assets/candidates_profiles/itca/teamdynamic/sulayman_colley_team_dynamic.jpg"),
  "sulayman sowe": require("../../assets/candidates_profiles/itca/teamdynamic/sulayman_sowe_team_dynamic.jpg"),
  "yahya sarr": require("../../assets/candidates_profiles/itca/teamdynamic/yahya_sarr_team_dynamic.jpg"),
  // ITCA 2026 Innovation and Excellence
  "aminata jallow": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/aminata_jallow_innovation_excellence_team.jpg"),
  "bubacarr bah": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/bubacarr_bah_innovation_excellence_team.jpg"),
  "cherno basiru jallow": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/cherno_basiru_jallow_innovation_excellence_team.jpg"),
  "goodness adewuyi": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/goodness__adewuyi_innovation_excellence_team.jpg"),
  "jordan nwabuike": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/jordan_nwabuike_innovation_excellence_team.jpg"),
  "divinehelp ezeh": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/divinehelp_ezeh_innovation_excellence_team.jpg"),
  "joshua achebe": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/joshua_achebe_innovation_exellence_team.jpg"),
  "sirre mohammed taal": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/sirre_taal_innovation_excellence_team.jpg"),
  "sirre taal": require("../../assets/candidates_profiles/itca/innovationandexcellenceteam/sirre_taal_innovation_excellence_team.jpg"),
};

/** @deprecated Prefer candidatePhotoFor — kept for existing imports. */
export const allianceProfiles = candidateProfiles;

export type CandidatePhotoSource = number | string | { uri: string };

export type CandidatePhotoFallback = "circle" | "box";

function unknownAvatarFor(fallback: CandidatePhotoFallback = "circle") {
  return fallback === "box" ? images.unknownAvatarBox : images.unknownAvatar;
}

function isUnknownAvatarPath(path: string) {
  return (
    path === "/unknown-avatar.png" ||
    path === "/unknown-avatar.jpg" ||
    path === "/unknown-avatar-box.png" ||
    path === "/unknown-avatar-box.jpg" ||
    path.endsWith("/unknown-avatar.png") ||
    path.endsWith("/unknown-avatar.jpg") ||
    path.endsWith("/unknown-avatar-box.png") ||
    path.endsWith("/unknown-avatar-box.jpg")
  );
}

/** Turn backend-relative media paths into absolute URLs for Image/fetch. */
export function absolutePhotoUri(path: string): string {
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:") ||
    path.startsWith("file:")
  ) {
    return path;
  }
  // Only rewrite backend-served portrait paths. Do NOT rewrite Metro asset
  // URIs like `/assets/...` — those must stay on the Expo packager host.
  const isBackendPortrait =
    path.startsWith("/candidates_profiles/") ||
    path.startsWith("/unknown-avatar") ||
    path.startsWith("/api/public/candidates/") ||
    path.startsWith("/api/public/camps/");
  if (isBackendPortrait) {
    if (typeof window !== "undefined") {
      const host = window.location.hostname;
      const sameOrigin =
        host === "electionwatch.live" ||
        host === "www.electionwatch.live" ||
        host === "electionwatchapp.vercel.app" ||
        (host.endsWith(".vercel.app") && host.startsWith("electionwatchapp-"));
      if (sameOrigin) {
        return `${window.location.origin}${path}`;
      }
    }
    const base =
      process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
      "http://localhost:4000";
    return `${base}${path}`;
  }
  return path;
}

/** Prefer a bundled require when the API path matches a known portrait. */
function bundledAssetForPhotoRef(photo: string): number | undefined {
  const direct = candidateProfilesByPath[photo];
  if (direct != null) return direct;
  const idx = photo.indexOf("/candidates_profiles/");
  if (idx >= 0) {
    const path = photo.slice(idx).split("?")[0];
    return candidateProfilesByPath[path];
  }
  return undefined;
}

function localAssetFromName(name: string | undefined): number | undefined {
  if (!name) return undefined;
  const local = candidatePhotoFor(name);
  return typeof local === "number" ? local : undefined;
}

/**
 * Normalize local (`require`) and remote photo values for expo-image.
 * Bundled portraits win over network URLs so lists paint immediately.
 * On web, Metro often returns `{ uri: string }` (or a string URL) instead of a numeric asset id.
 * Pass `fallback: "box"` for rounded-rectangle portrait frames (Candidates tab).
 * Pass `name` so missing/unknown API photos can still use a local portrait.
 */
export function resolveCandidatePhoto(
  photo: string | number | { uri?: unknown; default?: unknown } | null | undefined,
  fallback: CandidatePhotoFallback = "circle",
  name?: string,
): number | { uri: string } {
  const unknown = unknownAvatarFor(fallback);
  const namedLocal = localAssetFromName(name);

  if (photo == null) return namedLocal ?? unknown;

  // Dummy/seed data may already store the circular asset id — swap for box frames.
  if (typeof photo === "number") {
    if (fallback === "box" && photo === images.unknownAvatar) {
      return images.unknownAvatarBox;
    }
    return photo;
  }

  if (typeof photo === "string") {
    if (!photo.length) return namedLocal ?? unknown;
    // Backend default path — use the bundled asset on device/web.
    if (isUnknownAvatarPath(photo)) return namedLocal ?? unknown;
    const bundled = bundledAssetForPhotoRef(photo);
    if (bundled != null) return bundled;
    return { uri: absolutePhotoUri(photo) };
  }

  if (typeof photo === "object") {
    if (typeof photo.uri === "string" && photo.uri.length > 0) {
      if (isUnknownAvatarPath(photo.uri)) return namedLocal ?? unknown;
      const bundled = bundledAssetForPhotoRef(photo.uri);
      if (bundled != null) return bundled;
      return { uri: absolutePhotoUri(photo.uri) };
    }
    if (typeof photo.uri === "number") return photo.uri;
    if (typeof photo.default === "number") return photo.default;
    if (typeof photo.default === "string" && photo.default.length > 0) {
      const bundled = bundledAssetForPhotoRef(photo.default);
      if (bundled != null) return bundled;
      return { uri: absolutePhotoUri(photo.default) };
    }
    if (
      photo.default &&
      typeof photo.default === "object" &&
      typeof (photo.default as { uri?: unknown }).uri === "string"
    ) {
      const nested = (photo.default as { uri: string }).uri;
      const bundled = bundledAssetForPhotoRef(nested);
      if (bundled != null) return bundled;
      return { uri: absolutePhotoUri(nested) };
    }
  }

  return namedLocal ?? unknown;
}

export function candidatePhotoFor(
  name: string,
): CandidatePhotoSource | undefined {
  const key = name.trim().toLowerCase().replace(/\s+/g, " ");
  return candidateProfiles[key];
}

/** @deprecated Prefer candidatePhotoFor */
export function alliancePhotoFor(name: string): CandidatePhotoSource | undefined {
  return candidatePhotoFor(name);
}
