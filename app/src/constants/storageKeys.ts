export const STORAGE_KEYS = {
  /** Bumped so first-time funnel is: onboarding slides → OTP → tabs */
  onboardingDone: "marble_utg_onboarding_done_v2",
  theme: "marble_utg_theme_v1",
  /** Local-only flag: student has submitted a ballot this device/session era.
   * Bump when server ballots are wiped so testers can vote again. */
  ballotCast: "election_watch_ballot_cast_v3",
  ballotStation: "election_watch_ballot_station_v3",
  /** Saved cast selections (position → candidateId) for read-only Review. */
  ballotSelections: "election_watch_ballot_selections_v2",
  /** In-progress ballot draft (selections + step) so remounts don't snap to 8%. */
  ballotDraft: "election_watch_ballot_draft_v1",
  /** Confirmed home association plus the student it belongs to. v1 had no owner,
   * so a second student on the device inherited it; v1 values are ignored. */
  homeUnit: "election_watch_home_unit_v2",
  /** ITCA academic program (CS / IS / TELECOM) for virtual polling station. */
  itcaProgram: "election_watch_itca_program_v1",
  /** Timestamp when the user dismissed the notification enable soft prompt. */
  notificationPromptDismissed: "election_watch_notification_prompt_dismissed_v1",
  webPushPromptDismissed: "election_watch_web_push_prompt_dismissed_v1",
  /** Announcement ids already seen, stored per account. */
  announcementsSeen: "election_watch_announcements_seen_v1",
  /** Last successful public app-data payloads for offline results viewing. */
  appDataCache: "election_watch_app_data_cache_v2",
  /** Last Home union/year that successfully loaded (avoids UTGSU flash). */
  lastHomeElection: "election_watch_last_home_election_v1",
  /** Default election Home last resolved to (not one the student browsed to). */
  defaultHomeElection: "election_watch_default_home_election_v1",
} as const;
