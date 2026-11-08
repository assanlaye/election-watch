import Image from "next/image";

import { Reveal } from "@/components/Reveal";

const features: {
  title: string;
  body: string;
  image: string;
  alt: string;
  bullets: string[];
  bulletColor: string;
  imageMaxClass?: string;
}[] = [
  {
    title: "Browse the slate",
    body: "Filter by position, party, and faculty, then open the profiles that matter to you.",
    image: "/screenshots/candidate-list.webp",
    alt: "Candidates list screen",
    bullets: [
      "Position filters",
      "Party and faculty tags",
      "Fast scan before election day",
    ],
    bulletColor: "bg-green-utg",
  },
  {
    title: "Explore political parties",
    body: "Logos, short names, and flag bearers for every camp on the ballot.",
    image: "/screenshots/parities-screenshot.webp",
    alt: "Political parties screen",
    bullets: [
      "Search political parties",
      "Camp logos and short names",
      "Jump into party details",
    ],
    bulletColor: "bg-gold",
  },
  {
    title: "Follow the results",
    body: "Live tallies and final standings with clear bars, percentages, and filters by position.",
    image: "/screenshots/results-screenshot.webp",
    alt: "Election results screen",
    bullets: [
      "Filter by position and faculty",
      "Clear vote bars and percentages",
      "Campus wide race overview",
    ],
    bulletColor: "bg-navy-deep",
    imageMaxClass: "max-w-[260px] sm:max-w-[320px] lg:max-w-[380px]",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
            Features
          </p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            Screens that carry the election.
          </h2>
        </Reveal>

        <div className="mt-10 space-y-14">
          {features.map((feature, i) => {
            const reverse = i % 2 === 1;
            return (
              <article
                key={feature.title}
                className="grid items-center gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10"
              >
                <Reveal
                  variant={reverse ? "right" : "left"}
                  className={reverse ? "lg:order-2" : undefined}
                >
                  <h3 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                    {feature.title}
                  </h3>
                  <p className="mt-4 max-w-xl text-lg leading-relaxed text-mute sm:text-xl">
                    {feature.body}
                  </p>
                  <ul className="mt-6 space-y-2.5 text-base font-medium text-navy/80 sm:text-lg">
                    {feature.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-2.5">
                        <span
                          className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${feature.bulletColor}`}
                        />
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </Reveal>

                <Reveal
                  variant={reverse ? "left" : "right"}
                  delay={160}
                  className={`relative mx-auto w-full ${
                    feature.imageMaxClass ??
                    "max-w-[200px] sm:max-w-[240px] lg:max-w-[280px]"
                  } ${
                    reverse
                      ? "lg:order-1 lg:mx-0 lg:justify-self-start"
                      : "lg:mx-0 lg:justify-self-start"
                  }`}
                >
                  <Image
                    src={feature.image}
                    alt={feature.alt}
                    width={640}
                    height={1280}
                    unoptimized
                    className="h-auto w-full object-contain drop-shadow-xl transition duration-700 ease-out hover:-translate-y-2 hover:drop-shadow-2xl"
                  />
                </Reveal>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
