const pillars = [
  {
    index: "01",
    title: "Clear ballots & candidates",
    body: "Every position, party, and manifesto sits in one place so voters know exactly who they are choosing.",
  },
  {
    index: "02",
    title: "Controlled public results",
    body: "Tallies stay private until IEC publishes a station. What students see is intentional, never a half open count.",
  },
  {
    index: "03",
    title: "Official result release",
    body: "Results go public only when a station is released, so what you see matches the official count.",
  },
];

export function Why() {
  return (
    <section id="why" className="scroll-mt-20 bg-ground py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
          Why Election Watch
        </p>
        <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
          Built for campus elections that stay fair and readable.
        </h2>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-mute sm:text-lg">
          Not a generic voting SaaS. A campus election experience built around
          clear ballots and deliberate result release.
        </p>

        <ol className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {pillars.map((pillar) => (
            <li key={pillar.index} className="relative">
              <span className="font-display text-5xl font-semibold tabular-nums text-navy/10">
                {pillar.index}
              </span>
              <h3 className="mt-3 text-xl font-bold tracking-tight text-navy">
                {pillar.title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-mute">
                {pillar.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
