import Image from "next/image";

import { Reveal } from "@/components/Reveal";

const track = [
  { year: "2025", role: "Faculty representative, SITC" },
  { year: "2024", role: "Debate club organizer" },
  { year: "2023", role: "Volunteer, student welfare drive" },
];

export function BeforeYouVote() {
  return (
    <section
      id="decide"
      className="scroll-mt-20 overflow-hidden bg-white py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
            Before you vote
          </p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl lg:text-5xl">
            Read the plan. Check the record. Then cast your ballot.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-mute sm:text-lg">
            Open a profile and decide with context, not a name on a poster.
          </p>
        </Reveal>

        <div className="mt-14 grid items-end gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div className="space-y-5">
            <Reveal variant="left">
              <div className="motion-hover-lift relative overflow-hidden rounded-[1.75rem] bg-[#F5F5F7] p-6 shadow-bento sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-navy-deep">
                  Manifesto
                </p>
                <p className="mt-5 font-display text-2xl font-semibold leading-snug tracking-tight text-navy sm:text-3xl">
                  “Transparent budgets, clearer campus services, and a union that
                  answers to students.”
                </p>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-mute">
                  Open the full manifesto on any candidate before election day.
                  Promises in their own words, not a slogan on a poster.
                </p>
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gold/20 blur-2xl"
                />
              </div>
            </Reveal>

            <Reveal variant="left" delay={140}>
              <div className="motion-hover-lift rounded-[1.75rem] bg-navy p-6 text-white shadow-bento-lg sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
                  Track record
                </p>
                <ul className="mt-6 space-y-4">
                  {track.map((item, i) => (
                    <li key={item.year} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-gold" />
                        {i < track.length - 1 ? (
                          <span className="mt-1 w-px flex-1 bg-white/20" />
                        ) : null}
                      </div>
                      <div className={i < track.length - 1 ? "pb-4" : undefined}>
                        <p className="text-xs font-semibold text-gold/90">
                          {item.year}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-white/90 sm:text-base">
                          {item.role}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-sm leading-relaxed text-white/60">
                  See where they have served before you put them on the ballot.
                </p>
              </div>
            </Reveal>
          </div>

          <Reveal variant="right" delay={180} className="relative mx-auto w-full max-w-[260px] lg:mx-0 lg:max-w-[300px] lg:justify-self-end">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-8 rounded-full bg-navy/5 blur-2xl"
            />
            <Image
              src="/screenshots/candidate-list.webp"
              alt="Candidate profiles in Election Watch"
              width={640}
              height={1280}
              unoptimized
              className="relative h-auto w-full object-contain drop-shadow-2xl"
            />
            <p className="mt-5 text-center text-sm text-mute lg:text-left">
              Open any candidate profile in the app.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
