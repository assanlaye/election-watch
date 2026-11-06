import Image from "next/image";

const features = [
  {
    title: "Browse candidates",
    body: "Filter by position, see party and faculty tags, and open profiles before election day.",
    image: "/screenshots/candidates.png",
    alt: "Candidates list screen",
    bullets: [
      "Position filters",
      "Party and faculty tags",
      "Level and manifesto details",
    ],
    bulletColor: "bg-green-utg",
  },
  {
    title: "Explore political parties",
    body: "Find Alliance, Coalition, and every camp on the ballot: logos, flag bearers, and more.",
    image: "/screenshots/parties.png",
    alt: "Political parties screen",
    bullets: [
      "Search political parties",
      "Camp logos and short names",
      "Jump into party details",
    ],
    bulletColor: "bg-gold",
  },
  {
    title: "See published results",
    body: "Public tallies appear only after station results are released, never a half open count.",
    image: "/screenshots/results.png",
    alt: "Election results screen",
    bullets: [
      "Filter by position and faculty",
      "Clear vote bars and percentages",
      "Published results stay published",
    ],
    bulletColor: "bg-navy-deep",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 bg-white py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
          Features
        </p>
        <h2 className="mt-3 max-w-3xl font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
          Everything you need for a clear campus election.
        </h2>

        <div className="mt-10 space-y-14">
          {features.map((feature, i) => {
            const reverse = i % 2 === 1;
            return (
              <article
                key={feature.title}
                className="grid items-center gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10"
              >
                <div className={reverse ? "lg:order-2" : undefined}>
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
                </div>

                <div
                  className={`relative mx-auto w-full max-w-[200px] sm:max-w-[240px] lg:max-w-[280px] ${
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
                    className="h-auto w-full object-contain drop-shadow-xl"
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
