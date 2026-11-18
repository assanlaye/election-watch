import Image from "next/image";

import { Reveal } from "@/components/Reveal";
import { PWA_APP_URL } from "@/lib/social";

/** Same palette as the app vote station / association grid. */
const ASSOC_TILES = [
  { bg: "#162B5A", fg: "#ffffff" },
  { bg: "#F2D6C4", fg: "#0f1729" },
  { bg: "#D7E4F2", fg: "#0f1729" },
  { bg: "#F07A2A", fg: "#ffffff" },
  { bg: "#2E9E3E", fg: "#ffffff" },
  { bg: "#7B5EA7", fg: "#ffffff" },
] as const;

const COMING_SOON: { label: string; logo?: string }[] = [
  { label: "AESSA" },
  { label: "AESA" },
  { label: "ECOMANSA" },
  { label: "EDUSA" },
  { label: "JSA" },
  { label: "LSA" },
  { label: "SoSHSA", logo: "/brand/sosha-logo.jpg" },
  { label: "SAPEH" },
  { label: "UTG DA" },
  { label: "UNIGAMSA" },
  { label: "UTG NSA", logo: "/brand/nsa-logo.jpeg" },
  { label: "SSA", logo: "/brand/ssa-logo.jpg" },
  { label: "FoUTG" },
];

const tile =
  "rounded-[1.75rem] bg-white p-5 shadow-bento sm:p-6 transition-[box-shadow,transform] duration-300 hover:shadow-bento-lg";

/**
 * Light Apple-style bento: soft grey canvas, white tiles, quiet shadows.
 * Owns alerts, parties, associations, and vote from anywhere.
 */
export function ElectionBento() {
  const carouselItems = [...COMING_SOON, ...COMING_SOON];

  return (
    <section
      id="inside"
      className="scroll-mt-20 bg-[#F5F5F7] py-20 text-navy-ink [hyphens:none] sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
            Inside the app
          </p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            Alerts and associations in one glance.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-mute sm:text-lg">
            The parts of Election Watch you feel day to day on campus.
          </p>
        </Reveal>

        <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {/* Notifications */}
          <Reveal className="col-span-2 md:col-span-2" delay={60}>
          <article
            className={`${tile} motion-hover-lift flex h-full flex-col justify-between`}
          >
            <p className="text-xs font-semibold tracking-tight text-mute">
              Campus alerts
            </p>
            <div className="relative mt-4 min-h-[148px]">
              <div className="motion-notif-back absolute inset-x-3 top-7 scale-[0.96] rounded-2xl bg-navy/80 p-3.5 opacity-80 shadow-soft">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-8 w-8 shrink-0 rounded-lg bg-white/15" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-white/55">
                        Election Watch
                      </p>
                      <span className="text-[10px] text-white/45">2m</span>
                    </div>
                    <p className="mt-1 text-[12px] font-semibold text-white/90">
                      Polling stations updated
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-white/55">
                      Faraba campus map refreshed for election day.
                    </p>
                  </div>
                </div>
              </div>
              <div className="relative z-10 rounded-2xl bg-navy p-3.5 shadow-bento-lg">
                <div className="flex items-start gap-3">
                  <Image
                    src="/brand/marble-utg-logo.png"
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 shrink-0 rounded-lg bg-white/10 object-contain p-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-white/55">
                        Election Watch
                      </p>
                      <span className="text-[10px] text-white/45">now</span>
                    </div>
                    <p className="mt-1 text-[13px] font-semibold leading-snug text-white">
                      Voting is open for UTGSU 2026
                    </p>
                    <p className="mt-1 text-[12px] leading-snug text-white/70">
                      The voting window is open for eligible students.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-5 text-sm text-mute">
              Election alerts land as clear banners, not noise.
            </p>
          </article>
          </Reveal>

          {/* Live associations with logos */}
          <Reveal className="col-span-2 md:col-span-2" delay={140}>
          <article
            className={`${tile} motion-hover-lift flex h-full flex-col justify-between`}
          >
            <p className="text-xs font-semibold tracking-tight text-mute">
              Live now
            </p>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-navy sm:text-xl">
              UTGSU and ITCA
            </h3>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-3 py-5 shadow-soft ring-1 ring-black/[0.06]">
                <Image
                  src="/brand/utgsu-logo-clear.png"
                  alt="UTGSU logo"
                  width={120}
                  height={120}
                  unoptimized
                  className="h-20 w-20 object-contain sm:h-24 sm:w-24"
                />
                <p className="mt-3 text-xs font-semibold tracking-tight text-navy">
                  UTGSU
                </p>
              </div>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-3 py-5 shadow-soft ring-1 ring-black/[0.06]">
                <Image
                  src="/brand/itca-logo-clear.png"
                  alt="ITCA logo"
                  width={280}
                  height={120}
                  unoptimized
                  className="h-16 w-full object-contain sm:h-20"
                />
                <p className="mt-3 text-xs font-semibold tracking-tight text-navy">
                  ITCA
                </p>
              </div>
            </div>
            <p className="mt-5 text-sm text-mute">
              Both races are open in the app today.
            </p>
          </article>
          </Reveal>

          {/* Associations carousel + waitlist */}
          <Reveal className="col-span-2 md:col-span-2" delay={200}>
          <article className={`${tile} motion-hover-lift h-full`}>
            <p className="text-xs font-semibold tracking-tight text-mute">
              Campus associations
            </p>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-navy">
              More races on the way
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-mute">
              Coming Soon associations scroll here until their races open.
            </p>
            <div className="assoc-carousel relative mt-4 -mx-5 overflow-hidden sm:-mx-6">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-white to-transparent sm:w-10"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-white to-transparent sm:w-10"
              />
              <div className="assoc-carousel-track flex w-max gap-2.5 px-5 sm:gap-3 sm:px-6">
                {carouselItems.map((assoc, i) => {
                  const palette = ASSOC_TILES[i % ASSOC_TILES.length];
                  return (
                    <div
                      key={`${assoc.label}-${i}`}
                      className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-[1.25rem] px-1.5 shadow-soft sm:h-[100px] sm:w-[100px]"
                      style={
                        assoc.logo
                          ? { backgroundColor: "#ffffff" }
                          : {
                              backgroundColor: palette.bg,
                              color: palette.fg,
                            }
                      }
                    >
                      <span
                        className={`absolute right-1.5 top-1.5 z-10 rounded-full px-1.5 py-0.5 text-[9px] font-semibold tracking-tight ${
                          assoc.logo
                            ? "bg-black/10 text-navy"
                            : "bg-black/15"
                        }`}
                      >
                        Soon
                      </span>
                      {assoc.logo ? (
                        <Image
                          src={assoc.logo}
                          alt={`${assoc.label} logo`}
                          width={120}
                          height={120}
                          className="h-[78%] w-[78%] object-contain"
                        />
                      ) : (
                        <span
                          className="text-center text-[11px] font-extrabold tracking-wide sm:text-xs"
                          style={{ color: palette.fg }}
                        >
                          {assoc.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </article>
          </Reveal>

          {/* iPhone / PWA CTA */}
          <Reveal className="col-span-2 md:col-span-2" delay={260} variant="scale">
          <article className="relative flex h-full flex-col justify-between overflow-hidden rounded-[1.75rem] bg-navy p-5 text-white shadow-bento-lg sm:p-6">
            <div className="relative z-10 max-w-[58%]">
              <p className="text-xs font-semibold tracking-tight text-gold">
                Safari web app
              </p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                Use Election Watch on iPhone
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-white/70">
                Open in Safari, then tap Share → Add to Home Screen for a full
                app-like experience.
              </p>
            </div>
            <a
              href={PWA_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="motion-cta relative z-10 mt-6 inline-flex w-full items-center justify-center rounded-full px-5 py-3.5 text-sm font-bold text-navy-ink shadow-soft sm:w-auto"
            >
              Open on iPhone
            </a>
            <Image
              src="/screenshots/vote.png"
              alt="Election Watch vote screen for President"
              width={720}
              height={1480}
              className="pointer-events-none absolute -bottom-[8%] right-4 top-6 w-[34%] max-w-none object-cover object-top opacity-95 sm:right-5 sm:top-7 sm:w-[36%]"
            />
          </article>
          </Reveal>

          {/* Vote CTA */}
          <Reveal className="col-span-2 md:col-span-4" delay={120}>
          <article
            className={`${tile} motion-hover-lift flex flex-col justify-between sm:flex-row sm:items-center sm:gap-6`}
          >
            <div>
              <p className="text-xs font-semibold tracking-tight text-mute">
                Vote from anywhere
              </p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-navy">
                No queues. Just your choice.
              </h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-mute">
                Pick a virtual polling station and submit when the race is open.
              </p>
            </div>
            <a
              href="#how-it-works"
              className="mt-5 inline-flex shrink-0 items-center justify-center rounded-full bg-navy px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-navy-deep sm:mt-0"
            >
              See how it works
            </a>
          </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
