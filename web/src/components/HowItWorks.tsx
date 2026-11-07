import { Reveal } from "@/components/Reveal";

const steps = [
  {
    n: "1",
    title: "Election opens",
    body: "The race year goes live with a clear voting window.",
  },
  {
    n: "2",
    title: "Explore the slate",
    body: "Review parties, candidates, and announcements.",
  },
  {
    n: "3",
    title: "Sign in",
    body: "Eligible students unlock the ballot. Choices stay private.",
  },
  {
    n: "4",
    title: "Cast your ballot",
    body: "Pick a station, complete the form, and submit once.",
  },
  {
    n: "5",
    title: "See the results",
    body: "Follow the count as standings update in the app.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 relative overflow-hidden bg-navy py-20 text-white sm:py-28"
    >
      <div
        className="motion-glow pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 50% 40% at 10% 20%, rgba(46,158,62,0.35), transparent), radial-gradient(ellipse 40% 50% at 90% 80%, rgba(245,197,24,0.2), transparent)",
        }}
      />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
            How it works
          </p>
          <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            From open election to final results: five clear steps.
          </h2>
        </Reveal>

        <ol className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
          {steps.map((step, i) => (
            <li
              key={step.n}
              className="border-t border-white/20 pt-5 transition duration-300 hover:-translate-y-1 lg:border-t-0 lg:border-l lg:border-white/20 lg:pl-4 lg:pt-0 first:lg:border-l-0 first:lg:pl-0"
            >
              <Reveal delay={i * 100}>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gold text-sm font-extrabold text-navy-ink">
                  {step.n}
                </span>
                <h3 className="mt-4 text-lg font-bold tracking-tight">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/70">
                  {step.body}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
