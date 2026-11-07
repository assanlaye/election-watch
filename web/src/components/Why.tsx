import { Reveal } from "@/components/Reveal";

const pillars = [
  {
    index: "01",
    title: "Made for UTG",
    body: "Student unions and campus races, not a generic voting product bolted onto the university.",
  },
  {
    index: "02",
    title: "Fair and readable",
    body: "A clear layout so every student can follow the election without digging through noise.",
  },
  {
    index: "03",
    title: "One app for the race",
    body: "From the open window to final standings, the whole election lives in the same place.",
  },
];

export function Why() {
  return (
    <section id="why" className="scroll-mt-20 bg-ground py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
            Why Election Watch
          </p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            Built for campus elections that stay fair and readable.
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-mute sm:text-lg">
            A student election experience shaped around how campus races actually
            run.
          </p>
        </Reveal>

        <ol className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {pillars.map((pillar, i) => (
            <li key={pillar.index} className="relative">
              <Reveal delay={i * 120}>
                <span className="font-display text-5xl font-semibold tabular-nums text-navy/10">
                  {pillar.index}
                </span>
                <h3 className="mt-3 text-xl font-bold tracking-tight text-navy">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-mute">
                  {pillar.body}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
