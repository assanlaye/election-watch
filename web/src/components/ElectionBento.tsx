import Image from "next/image";

/**
 * Dark bento showcase inspired by product marketing grids, filled with
 * Election Watch onboarding ideas: live updates, candidate meet, vote from
 * home notifications, Alliance/Coalition, campus unions.
 */
export function ElectionBento() {
  return (
    <section
      id="inside"
      className="scroll-mt-20 bg-[#070b16] py-20 text-white [hyphens:none] sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
          Inside the app
        </p>
        <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Live races, real candidates, and alerts that matter.
        </h2>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
          The same beats you see in onboarding, distilled into one glance.
        </p>

        <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 md:auto-rows-[minmax(148px,auto)]">
          {/* Live updates — large hero tile */}
          <article className="col-span-2 row-span-2 flex flex-col justify-between overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-[#162B5A] via-[#0f1c3a] to-[#070b16] p-5 shadow-[0_0_40px_-12px_rgba(212,175,55,0.35)] sm:p-6 md:col-span-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold/90">
                Live election updates
              </p>
              <h3 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                All in one race view
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/65 sm:text-base">
                Vote counts, leaderboards, and clear position breakdowns as the
                campus race unfolds.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              {/* Live Activity style pill */}
              <div className="mx-auto flex max-w-[280px] items-center gap-3 rounded-full bg-black/70 px-3.5 py-2 ring-1 ring-white/15 backdrop-blur">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E11D48] opacity-60" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#E11D48]" />
                </span>
                <span className="flex-1 truncate text-xs font-semibold text-white/85">
                  UTGSU President · live
                </span>
                <span className="font-mono text-[11px] font-bold text-gold">
                  166:34
                </span>
              </div>

              <div className="rounded-2xl bg-black/50 px-4 py-5 ring-1 ring-white/10">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-white/80">
                    UTGSU 2026
                  </span>
                  <span className="rounded-full bg-[#E11D48] px-3 py-1 text-xs font-bold">
                    Vote
                  </span>
                </div>
                <p className="mt-3 font-mono text-3xl font-bold tracking-wider text-gold sm:text-4xl">
                  166:34:07
                </p>
                <p className="mt-1 text-xs text-white/45">Closes in</p>
              </div>
            </div>
          </article>

          {/* Notifications — stacked like onboarding VoteFromHome */}
          <article className="col-span-2 flex flex-col justify-between overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0e1424] p-5 md:col-span-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/45">
              Campus alerts
            </p>
            <div className="relative mt-4 min-h-[148px]">
              <div className="absolute inset-x-3 top-7 scale-[0.96] rounded-2xl bg-white/75 p-3.5 opacity-75 shadow-lg backdrop-blur-sm">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-8 w-8 shrink-0 rounded-lg bg-navy/15" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#3c3c4399]">
                        Election Watch
                      </p>
                      <span className="text-[10px] text-[#3c3c438c]">2m</span>
                    </div>
                    <p className="mt-1 text-[12px] font-bold text-black">
                      Polling stations updated
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#3c3c43d9]">
                      Faraba campus map refreshed for election day.
                    </p>
                  </div>
                </div>
              </div>
              <div className="relative z-10 rounded-2xl bg-white/95 p-3.5 shadow-xl ring-1 ring-black/5 backdrop-blur">
                <div className="flex items-start gap-3">
                  <Image
                    src="/brand/marble-utg-logo.png"
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 shrink-0 rounded-lg object-contain"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#3c3c4399]">
                        Election Watch
                      </p>
                      <span className="text-[10px] text-[#3c3c438c]">now</span>
                    </div>
                    <p className="mt-1 text-[13px] font-bold leading-snug text-black">
                      Voting is open for UTGSU 2026
                    </p>
                    <p className="mt-1 text-[12px] leading-snug text-[#3c3c43d9]">
                      Cast your ballot from anywhere on campus. No queues,
                      just your choice.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-5 text-sm font-medium text-white/70">
              Approved announcements land as clear banners, not noise.
            </p>
          </article>

          {/* Alliance / Coalition — Dynamic Profiles style */}
          <article className="col-span-1 flex flex-col justify-between rounded-[1.75rem] border border-white/10 bg-[#0e1424] p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/45">
              Party camps
            </p>
            <div className="mt-4 space-y-2">
              <div className="relative flex items-center gap-2 rounded-xl bg-[#d50000]/18 px-3 py-2.5 ring-2 ring-[#d50000]/55 shadow-[0_0_24px_-6px_rgba(213,0,0,0.55)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#d50000]" />
                <span className="text-sm font-bold">Alliance</span>
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#d50000] text-[10px] font-bold text-white">
                  ✓
                </span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#1565c0]/12 px-3 py-2.5 ring-1 ring-[#1565c0]/30">
                <span className="h-2.5 w-2.5 rounded-full bg-[#1565c0]" />
                <span className="text-sm font-bold text-white/90">Coalition</span>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-white/55">
              Color coded camps so the slate stays readable.
            </p>
          </article>

          {/* Meet candidates */}
          <article className="col-span-1 flex flex-col justify-between overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0e1424] p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/45">
              Meet the candidates
            </p>
            <div className="mt-4 flex -space-x-2">
              {(
                [
                  { label: "IF", color: "#d50000" },
                  { label: "OB", color: "#1565c0" },
                  { label: "AN", color: "#d50000" },
                ] as const
              ).map((avatar) => (
                <span
                  key={avatar.label}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0e1424] text-[10px] font-bold"
                  style={{ backgroundColor: avatar.color }}
                >
                  {avatar.label}
                </span>
              ))}
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#0e1424] bg-white/10 text-[10px] font-bold text-white/70">
                +
              </span>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-white/55">
              Profiles, parties, and manifestos before you vote.
            </p>
          </article>

          {/* Unions / associations */}
          <article className="col-span-2 rounded-[1.75rem] border border-white/10 bg-[#0e1424] p-5 md:col-span-2">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/45">
              Campus associations
            </p>
            <h3 className="mt-2 text-lg font-bold tracking-tight sm:text-xl">
              One app across student unions
            </h3>
            <div className="mt-4 flex flex-wrap gap-2">
              {["UTGSU", "AESSA", "ECOMANSA", "LSA", "ITCA"].map((union, i) => (
                <span
                  key={union}
                  className={
                    i === 0
                      ? "rounded-full border border-gold/40 bg-gold/15 px-3.5 py-1.5 text-sm font-semibold text-gold"
                      : "rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm font-semibold text-white/85"
                  }
                >
                  {union}
                </span>
              ))}
            </div>
            <p className="mt-4 text-sm text-white/55">
              Switch year and union filters the way the home screen does.
            </p>
          </article>

          {/* Vote from anywhere */}
          <article className="col-span-2 flex flex-col justify-between rounded-[1.75rem] border border-gold/30 bg-gradient-to-r from-[#162B5A] to-[#0a1e8a] p-5 shadow-[0_0_36px_-10px_rgba(212,175,55,0.4)] md:col-span-2 sm:flex-row sm:items-center sm:gap-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
                Vote from anywhere
              </p>
              <h3 className="mt-2 text-xl font-bold tracking-tight">
                No queues. Just your choice.
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">
                Pick a virtual polling station, complete the ballot, and submit
                when the race is open.
              </p>
            </div>
            <a
              href="#how-it-works"
              className="mt-5 inline-flex shrink-0 items-center justify-center rounded-full bg-gold px-5 py-3 text-sm font-bold text-navy-ink transition hover:brightness-105 sm:mt-0"
            >
              See how it works
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}
