export const STORAGE_KEYS = {
  /** Bumped so first-time funnel is: onboarding slides → OTP → tabs */
  onboardingDone: "marble_utg_onboarding_done_v2",
  theme: "marble_utg_theme_v1",
  /** Local-only flag: student has submitted a ballot this device/session era */
  ballotCast: "election_watch_ballot_cast_v2",
  ballotStation: "election_watch_ballot_station_v2",
} as const;
