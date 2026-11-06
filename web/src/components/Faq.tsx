"use client";

import { useState } from "react";

const items = [
  {
    q: "How does Election Watch keep elections trustworthy?",
    a: "Authenticated ballots are recorded once per voter. Public results only appear after an intentional station release, so you never see a half open tally. Once published, results stay published.",
  },
  {
    q: "Are my vote choices private?",
    a: "Sign in verifies that you are eligible to vote. Your ballot selections are not shown on a public profile. The app shows candidates and, after release, aggregate results, not who voted for whom.",
  },
  {
    q: "Who can vote?",
    a: "Eligible UTGSU students who can authenticate in Election Watch during an open election window, after selecting a virtual polling station.",
  },
  {
    q: "How are results released?",
    a: "Results are released station by station (or for all stations) when the count is ready. Until then, public tallies stay at zero even if ballots have already been cast.",
  },
  {
    q: "Is this the same as cryptographic zero knowledge voting?",
    a: "No. Election Watch is a campus election system with controlled result release, not a zero knowledge crypto protocol. Integrity comes from authenticated ballots, a single source of truth, and deliberate publish gates.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-20 bg-ground py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
          FAQ
        </p>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
          Common questions
        </h2>

        <ul className="mt-10 divide-y divide-line border-y border-line">
          {items.map((item, index) => {
            const isOpen = open === index;
            return (
              <li key={item.q}>
                <button
                  type="button"
                  className="flex w-full items-start justify-between gap-4 py-5 text-left"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : index)}
                >
                  <span className="text-base font-bold text-navy sm:text-lg">
                    {item.q}
                  </span>
                  <span
                    className={`mt-1 shrink-0 text-xl font-light text-mute transition ${
                      isOpen ? "rotate-45 text-navy" : ""
                    }`}
                    aria-hidden
                  >
                    +
                  </span>
                </button>
                {isOpen ? (
                  <p className="pb-5 pr-10 text-[15px] leading-relaxed text-mute">
                    {item.a}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
