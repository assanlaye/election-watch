export const STORAGE_KEYS = {
  /** Bumped so first-time funnel is: onboarding slides → OTP → tabs */
  onboardingDone: "marble_utg_onboarding_done_v2",
  theme: "marble_utg_theme_v1",
  /** Local-only flag: student has submitted a ballot this device/session era */
  ballotCast: "election_watch_ballot_cast_v2",
  ballotStation: "election_watch_ballot_station_v2",
  /** Saved cast selections (position → candidateId) for read-only Review. */
  ballotSelections: "election_watch_ballot_selections_v1",
  /** Confirmed home association for casting (e.g. ITCA). */
  homeUnit: "election_watch_home_unit_v1",
  /** Timestamp when the user dismissed the PWA install prompt. */
  pwaInstallDismissed: "election_watch_pwa_install_dismissed_v1",
  /** Last successful public app-data payloads for offline results viewing. */
  appDataCache: "election_watch_app_data_cache_v1",
  /** Last Home union/year that successfully loaded (avoids UTGSU flash). */
  lastHomeElection: "election_watch_last_home_election_v1",
} as const;
