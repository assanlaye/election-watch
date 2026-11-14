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
  "ebrima mbye": require("../../assets/candidates_profiles/alliance/profile_ebrima_mbye_alliance.jpeg"),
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
    if (
      typeof window !== "undefined" &&
      (window.location.hostname === "electionwatchapp.vercel.app" ||
        (window.location.hostname.endsWith(".vercel.app") &&
          window.location.hostname.startsWith("electionwatchapp-")))
    ) {
      return `${window.location.origin}${path}`;
    }
    const base =
      process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ||
      "http://localhost:4000";
    return `${base}${path}`;
  }
  return path;
}

/**
 * Normalize local (`require`) and remote photo values for expo-image.
 * On web, Metro often returns `{ uri: string }` (or a string URL) instead of a numeric asset id.
 * Pass `fallback: "box"` for rounded-rectangle portrait frames (Candidates tab).
 */
export function resolveCandidatePhoto(
  photo: string | number | { uri?: unknown; default?: unknown } | null | undefined,
  fallback: CandidatePhotoFallback = "circle",
): number | { uri: string } {
  const unknown = unknownAvatarFor(fallback);

  if (photo == null) return unknown;

  // Dummy/seed data may already store the circular asset id — swap for box frames.
  if (typeof photo === "number") {
    if (fallback === "box" && photo === images.unknownAvatar) {
      return images.unknownAvatarBox;
    }
    return photo;
  }

  if (typeof photo === "string") {
    if (!photo.length) return unknown;
    // Backend default path — use the bundled asset on device/web.
    if (isUnknownAvatarPath(photo)) return unknown;
    return { uri: absolutePhotoUri(photo) };
  }

  if (typeof photo === "object") {
    if (typeof photo.uri === "string" && photo.uri.length > 0) {
      if (isUnknownAvatarPath(photo.uri)) return unknown;
      return { uri: absolutePhotoUri(photo.uri) };
    }
    if (typeof photo.uri === "number") return photo.uri;
    if (typeof photo.default === "number") return photo.default;
    if (typeof photo.default === "string" && photo.default.length > 0) {
      return { uri: absolutePhotoUri(photo.default) };
    }
    if (
      photo.default &&
      typeof photo.default === "object" &&
      typeof (photo.default as { uri?: unknown }).uri === "string"
    ) {
      return {
        uri: absolutePhotoUri((photo.default as { uri: string }).uri),
      };
    }
  }

  return unknown;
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
