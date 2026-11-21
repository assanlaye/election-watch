"use client";

import { useCallback, useEffect, useState } from "react";

/** Simple diagrams for an academic presentation. */

const APP_SCREENS = [
  { src: "/screenshots/home.png", label: "Home", caption: "Overview, turnout stats, and election filters" },
  { src: "/screenshots/candidates.png", label: "Candidates", caption: "Candidate list with party affiliation" },
  { src: "/screenshots/parties.png", label: "Parties", caption: "Party camps for the selected election" },
  { src: "/screenshots/vote.png", label: "Vote", caption: "Online ballot for eligible races" },
  { src: "/screenshots/results.png", label: "Results", caption: "Published tallies and seat outcomes" },
] as const;

export function AppScreensCarousel() {
  const [i, setI] = useState(0);
  const total = APP_SCREENS.length;
  const screen = APP_SCREENS[i]!;

  const go = useCallback(
    (next: number) => {
      setI(((next % total) + total) % total);
    },
    [total],
  );

  useEffect(() => {
    const id = window.setInterval(() => go(i + 1), 4500);
    return () => window.clearInterval(id);
  }, [go, i]);

  return (
    <div
      className="mt-6 flex flex-col items-center gap-5 md:flex-row md:items-start md:justify-center md:gap-10"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="relative mx-auto w-[220px] shrink-0 sm:w-[240px]">
        <div className="overflow-hidden rounded-[1.75rem] border-[3px] border-[#1a2744] bg-[#1a2744] shadow-md">
          <div className="flex h-5 items-center justify-center bg-[#1a2744]">
            <div className="h-1.5 w-12 rounded-full bg-white/25" />
          </div>
          <img
            key={screen.src}
            src={screen.src}
            alt={screen.label}
            className="aspect-[9/19] w-full bg-white object-cover object-top"
          />
        </div>
      </div>

      <div className="flex w-full max-w-sm flex-col justify-center md:pt-8">
        <p className="font-mono text-xs text-[#1a2744]/45">
          {String(i + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-[#1a2744]">
          {screen.label}
        </h2>
        <p className="mt-2 text-base text-[#1a2744]/70">{screen.caption}</p>

        <div className="mt-5 flex flex-wrap gap-2">
          {APP_SCREENS.map((s, idx) => (
            <button
              key={s.label}
              type="button"
              onClick={() => go(idx)}
              className={`rounded border px-2.5 py-1 text-xs font-medium transition ${
                idx === i
                  ? "border-[#1a2744] bg-[#1a2744] text-white"
                  : "border-[#1a2744]/20 bg-white text-[#1a2744]/70 hover:border-[#1a2744]/40"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => go(i - 1)}
            className="border border-[#1a2744]/20 bg-white px-3 py-1.5 text-sm text-[#1a2744]/80"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => go(i + 1)}
            className="border border-[#1a2744]/20 bg-white px-3 py-1.5 text-sm text-[#1a2744]/80"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}

export function SystemArchitectureDiagram() {
  return (
    <svg
      viewBox="0 0 900 340"
      className="mt-6 h-auto w-full max-h-[52vh]"
      role="img"
      aria-label="System architecture diagram"
    >
      {/* Student */}
      <rect x="40" y="40" width="180" height="100" rx="4" fill="#fff" stroke="#1a2744" strokeWidth="1.5" />
      <text x="130" y="82" textAnchor="middle" fill="#1a2744" fontSize="15" fontWeight="700">
        Student App
      </text>
      <text x="130" y="106" textAnchor="middle" fill="#4a5568" fontSize="12">
        Expo PWA (app/)
      </text>
      <text x="130" y="124" textAnchor="middle" fill="#4a5568" fontSize="11">
        Clerk OTP
      </text>

      {/* Admin */}
      <rect x="40" y="200" width="180" height="100" rx="4" fill="#fff" stroke="#1a2744" strokeWidth="1.5" />
      <text x="130" y="242" textAnchor="middle" fill="#1a2744" fontSize="15" fontWeight="700">
        IEC Admin
      </text>
      <text x="130" y="266" textAnchor="middle" fill="#4a5568" fontSize="12">
        Next.js (backend/)
      </text>
      <text x="130" y="284" textAnchor="middle" fill="#4a5568" fontSize="11">
        Password JWT
      </text>

      {/* Arrows in */}
      <line x1="220" y1="90" x2="300" y2="150" stroke="#1a2744" strokeWidth="1.5" />
      <polygon points="300,150 292,142 290,152" fill="#1a2744" />
      <line x1="220" y1="250" x2="300" y2="190" stroke="#1a2744" strokeWidth="1.5" />
      <polygon points="300,190 290,188 292,198" fill="#1a2744" />

      {/* API hub */}
      <rect x="310" y="100" width="260" height="140" rx="4" fill="#1a2744" />
      <text x="440" y="148" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="700">
        Backend API
      </text>
      <text x="440" y="174" textAnchor="middle" fill="#c5d0e0" fontSize="12">
        Next.js :4000
      </text>
      <text x="440" y="198" textAnchor="middle" fill="#c5d0e0" fontSize="12">
        /public · /voter · /admin
      </text>
      <text x="440" y="220" textAnchor="middle" fill="#a8b4c8" fontSize="11">
        Domain libraries + Prisma
      </text>

      {/* Arrow out */}
      <line x1="570" y1="170" x2="640" y2="170" stroke="#1a2744" strokeWidth="1.5" />
      <polygon points="640,170 632,164 632,176" fill="#1a2744" />

      {/* Data stores */}
      <rect x="650" y="40" width="210" height="70" rx="4" fill="#fff" stroke="#1a2744" strokeWidth="1.5" />
      <text x="755" y="70" textAnchor="middle" fill="#1a2744" fontSize="14" fontWeight="700">
        PostgreSQL
      </text>
      <text x="755" y="92" textAnchor="middle" fill="#4a5568" fontSize="11">
        Source of truth
      </text>

      <rect x="650" y="135" width="210" height="70" rx="4" fill="#fff" stroke="#1a2744" strokeWidth="1.5" />
      <text x="755" y="165" textAnchor="middle" fill="#1a2744" fontSize="14" fontWeight="700">
        Clerk
      </text>
      <text x="755" y="187" textAnchor="middle" fill="#4a5568" fontSize="11">
        Student identity
      </text>

      <rect x="650" y="230" width="210" height="70" rx="4" fill="#fff" stroke="#1a2744" strokeWidth="1.5" />
      <text x="755" y="260" textAnchor="middle" fill="#1a2744" fontSize="14" fontWeight="700">
        Push services
      </text>
      <text x="755" y="282" textAnchor="middle" fill="#4a5568" fontSize="11">
        Expo + Web Push
      </text>

      <line x1="570" y1="150" x2="640" y2="75" stroke="#1a2744" strokeWidth="1.2" strokeDasharray="4 3" />
      <line x1="570" y1="190" x2="640" y2="265" stroke="#1a2744" strokeWidth="1.2" strokeDasharray="4 3" />
    </svg>
  );
}

export function DataModelDiagram() {
  const boxes = [
    { t: "OrganizationUnit", d: "UTGSU / associations" },
    { t: "Election", d: "status, year, closesAt" },
    { t: "PartyCamp", d: "Alliance / Team Red…" },
    { t: "Candidate", d: "position, party, manifesto" },
    { t: "Ballot", d: "voterKeyHash, selections" },
    { t: "ResultsRelease", d: "snapshot + SHA-256" },
  ];
  return (
    <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {boxes.map((b) => (
        <div key={b.t} className="border border-[#1a2744]/20 bg-white px-4 py-3">
          <p className="text-sm font-semibold text-[#1a2744]">{b.t}</p>
          <p className="mt-1 text-xs text-[#4a5568]">{b.d}</p>
        </div>
      ))}
    </div>
  );
}

export function VotingStepsDiagram() {
  const steps = [
    "Sign in (Clerk OTP)",
    "Confirm home association",
    "Open eligible ballot",
    "Select one candidate per seat",
    "Server validates & stores",
  ];
  return (
    <ol className="mt-8 space-y-3">
      {steps.map((s, i) => (
        <li
          key={s}
          className="flex items-center gap-4 border border-[#1a2744]/15 bg-white px-4 py-3"
        >
          <span className="font-mono text-sm font-semibold text-[#1a2744]">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span className="text-base text-[#1a2744]">{s}</span>
        </li>
      ))}
    </ol>
  );
}
