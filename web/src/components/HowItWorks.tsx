const steps = [
  {
    n: "1",
    title: "Election opens",
    body: "Positions, candidates, stations, and the voting window are set for the active UTGSU election year.",
  },
  {
    n: "2",
    title: "Explore the slate",
    body: "Open Election Watch to review parties, candidates, and announcements before you vote.",
  },
  {
    n: "3",
    title: "Authenticate",
    body: "Eligible voters sign in securely before the ballot unlocks. Identity is for access, not for public display of choices.",
  },
  {
    n: "4",
    title: "Cast ballot",
    body: "Pick a virtual polling station, complete the ballot, and submit. The system records one ballot per voter.",
  },
  {
    n: "5",
    title: "Results published",
    body: "When station results are released, tallies appear in the app. Until then, public counts stay private.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 relative overflow-hidden bg-navy py-20 text-white sm:py-28"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 50% 40% at 10% 20%, rgba(46,158,62,0.35), transparent), radial-gradient(ellipse 40% 50% at 90% 80%, rgba(245,197,24,0.2), transparent)",
        }}
      />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
          How it works
        </p>
        <h2 className="mt-3 max-w-xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          From open election to published results: five clear steps.
        </h2>

        <ol className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
          {steps.map((step) => (
            <li
              key={step.n}
              className="border-t border-white/20 pt-5 lg:border-t-0 lg:border-l lg:border-white/20 lg:pl-4 lg:pt-0 first:lg:border-l-0 first:lg:pl-0"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gold text-sm font-extrabold text-navy-ink">
                {step.n}
              </span>
              <h3 className="mt-4 text-lg font-bold tracking-tight">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
