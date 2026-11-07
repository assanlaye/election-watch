"use client";

import { useState } from "react";

import { Reveal } from "@/components/Reveal";

const items = [
  {
    q: "Are my vote choices private?",
    a: "Sign in confirms you are eligible to vote. Your ballot choices are not shown on a public profile. The app shows candidates and aggregate results, not who voted for whom.",
  },
  {
    q: "Who can vote?",
    a: "Eligible UTG students who can sign in during an open election window, after selecting a virtual polling station.",
  },
  {
    q: "Which elections are supported?",
    a: "UTGSU and ITCA are live today. Other student associations appear in the app and will open as their races are ready.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-20 bg-ground py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <Reveal>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
            FAQ
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
            Common questions
          </h2>
        </Reveal>

        <ul className="mt-10 divide-y divide-line border-y border-line">
          {items.map((item, index) => {
            const isOpen = open === index;
            return (
              <li key={item.q}>
                <Reveal delay={index * 80}>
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
                      className={`mt-1 shrink-0 text-xl font-light text-mute transition duration-300 ${
                        isOpen ? "rotate-45 text-navy" : ""
                      }`}
                      aria-hidden
                    >
                      +
                    </span>
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="pb-5 pr-10 text-[15px] leading-relaxed text-mute">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
