"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AppScreensCarousel,
  DatabaseSchemaDiagram,
  SystemArchitectureDiagram,
  VotingStepsDiagram,
} from "./Diagrams";

type Slide = {
  id: string;
  section?: string;
  title: string;
  body?: string;
  bullets?: string[];
  columns?: { heading: string; items: string[] }[];
  table?: { headers: string[]; rows: string[][] };
  visual?: "architecture" | "schema" | "voting" | "screens";
  variant?: "title" | "content";
  footer?: string;
};

const SLIDES: Slide[] = [
  {
    id: "title",
    variant: "title",
    title: "Election Watch",
    body: "A multi-organization campus election platform for the University of The Gambia",
    footer: "Alassan Saine  ·  Assanlaye\nSystem Architecture Presentation",
  },
  {
    id: "outline",
    section: "1",
    title: "Outline",
    bullets: [
      "Introduction and objectives",
      "System architecture",
      "Main components and student app screens",
      "Authentication model",
      "Data model, database schema, and voting process",
      "Security design and planned improvements",
      "Conclusion",
    ],
  },
  {
    id: "intro",
    section: "2",
    title: "Introduction",
    bullets: [
      "UTG runs multiple elections: UTGSU and faculty associations",
      "Students need one place to view candidates, cast ballots, and see results",
      "IEC officers need tools to manage elections, monitor turnout, and publish results",
      "Goal: a shared online platform with clear organization boundaries",
    ],
  },
  {
    id: "objectives",
    section: "2",
    title: "Objectives",
    bullets: [
      "Provide a student Progressive Web App for browsing and voting",
      "Provide an IEC admin console for election lifecycle management",
      "Enforce multi-organization casting rules (UTGSU + home association)",
      "Store all election state in one PostgreSQL database",
      "Prepare a clear path for stronger security before production",
    ],
  },
  {
    id: "architecture",
    section: "3",
    title: "System architecture",
    body: "Layered runtime: clients → edge hosts → API services → data & identity.",
    visual: "architecture",
  },
  {
    id: "components",
    section: "3",
    title: "Main components",
    columns: [
      {
        heading: "Student app (app/)",
        items: [
          "Expo / React Native Web",
          "Browse candidates and parties",
          "Cast ballots online",
          "View results and announcements",
        ],
      },
      {
        heading: "Backend (backend/)",
        items: [
          "Next.js API on port 4000",
          "IEC admin interface",
          "Election business rules",
          "Prisma → PostgreSQL",
        ],
      },
      {
        heading: "Web (web/)",
        items: [
          "Marketing / landing pages",
          "This presentation",
          "Not part of election logic",
        ],
      },
    ],
  },
  {
    id: "screens",
    section: "3",
    title: "Student app screens",
    body: "Main screens of the Progressive Web App.",
    visual: "screens",
  },
  {
    id: "api-overview",
    section: "3",
    title: "API overview",
    body: "All clients talk to the backend over HTTPS. Four route groups:",
    table: {
      headers: ["Route group", "Users", "Auth"],
      rows: [
        ["/api/public/*", "Anyone / students", "None or Clerk (some)"],
        ["/api/voter/*", "Students", "Clerk bearer"],
        ["/api/auth/*", "IEC officers", "Login → JWT"],
        ["/api/admin/*", "IEC officers", "Admin JWT"],
      ],
    },
  },
  {
    id: "api-public",
    section: "3",
    title: "Public APIs",
    table: {
      headers: ["Method", "Route", "Purpose"],
      rows: [
        ["GET", "/api/public/app-data", "Bundled election snapshot + tallies"],
        ["GET", "/api/public/elections", "Election catalog"],
        ["GET", "/api/public/eligible-elections", "Open races for home unit"],
        ["GET", "/api/public/voter-eligibility", "Can this voter cast?"],
        ["POST", "/api/public/app-signup", "Count registered voter (Clerk)"],
        ["POST", "/api/public/push-token", "Register Expo push token"],
        ["POST", "/api/public/web-push-subscription", "Register web push"],
        ["GET", "/api/public/web-push-vapid-public-key", "VAPID public key"],
        ["GET", "/api/public/candidates/:id/photo", "Candidate photo"],
        ["GET", "/api/public/candidates/:id/banner", "Candidate banner"],
        ["GET", "/api/public/candidates/:id/manifesto", "Manifesto text"],
        ["GET", "/api/public/candidates/:id/manifesto-pdf", "Manifesto PDF"],
        ["GET", "/api/public/camps/:id/logo", "Party camp logo"],
      ],
    },
  },
  {
    id: "api-voter-auth",
    section: "3",
    title: "Voter & auth APIs",
    table: {
      headers: ["Method", "Route", "Purpose"],
      rows: [
        ["GET", "/api/voter/ballots", "Read own ballot / cast status"],
        ["POST", "/api/voter/ballots", "Cast ballot"],
        ["POST", "/api/auth/login", "IEC officer login → JWT"],
        ["GET", "/api/auth/me", "Current officer session"],
      ],
    },
  },
  {
    id: "api-admin-1",
    section: "3",
    title: "Admin APIs — elections & results",
    table: {
      headers: ["Method", "Route", "Purpose"],
      rows: [
        ["GET / POST", "/api/admin/elections", "List / create elections"],
        ["GET / PATCH / DELETE", "/api/admin/elections/:id", "Read / update / delete"],
        ["PATCH", "/api/admin/elections/:id/status", "Change draft/open/closed"],
        ["POST", "/api/admin/elections/:id/publish", "Publish results snapshot"],
        ["POST", "/api/admin/elections/:id/reset-ballots", "Clear ballots"],
        ["GET / POST", "/api/admin/elections/:id/voters", "Eligible voter roster"],
        ["GET", "/api/admin/results/live", "Live tallies"],
        ["POST", "/api/admin/results/publish", "Publish release"],
        ["POST", "/api/admin/results/unpublish", "Unpublish release"],
        ["GET", "/api/admin/dashboard", "IEC dashboard stats"],
        ["GET", "/api/admin/audit-logs", "Audit trail"],
      ],
    },
  },
  {
    id: "api-admin-2",
    section: "3",
    title: "Admin APIs — candidates, camps & content",
    table: {
      headers: ["Method", "Route", "Purpose"],
      rows: [
        ["GET / POST", "/api/admin/candidates", "List / create candidates"],
        ["PATCH / DELETE", "/api/admin/candidates/:id", "Update / delete candidate"],
        ["GET / POST", "/api/admin/camps", "List / create party camps"],
        ["PATCH / DELETE", "/api/admin/camps/:id", "Update / delete camp"],
        ["GET / POST", "/api/admin/stations", "Polling stations"],
        ["GET / POST", "/api/admin/announcements", "List / create announcements"],
        ["PATCH", "/api/admin/announcements/:id/approve", "Approve announcement"],
        ["PATCH", "/api/admin/announcements/:id/reject", "Reject announcement"],
        ["GET / POST", "/api/admin/submissions", "Candidate submissions"],
        ["POST", "/api/admin/submissions/:id/approve", "Approve submission"],
        ["POST", "/api/admin/submissions/:id/reject", "Reject submission"],
        ["GET / POST", "/api/admin/officers", "List / create officers"],
      ],
    },
  },
  {
    id: "auth",
    section: "4",
    title: "Authentication",
    columns: [
      {
        heading: "Students — Clerk",
        items: [
          "UTG email + one-time password",
          "Home association stored once",
          "Used for voter identity",
        ],
      },
      {
        heading: "IEC officers — JWT",
        items: [
          "Username and password login",
          "Role: chairman or unit_admin",
          "Access limited to assigned unit",
        ],
      },
    ],
    body: "Student and officer authentication are deliberately separate.",
  },
  {
    id: "multiorg",
    section: "5",
    title: "Multi-organization model",
    bullets: [
      "UTGSU: university-wide race (Alliance / Coalition)",
      "Associations: ITCA (Team Dynamic / Innovation and Excellence); ECOMANSA & SoSHSA (Team Red / Team Blue)",
      "Students may browse any election",
      "Students may vote only in UTGSU and their confirmed home association",
      "Party families are isolated — they do not cross organization types",
    ],
  },
  {
    id: "datamodel",
    section: "5",
    title: "Data model overview",
    bullets: [
      "Election is the aggregate root — candidates, camps, stations, ballots, and releases hang off it",
      "OrganizationUnit scopes IEC officers via AdminAssignment",
      "Ballot stores opaque voterKeyHash + selectionsJson; station links campus origin (e.g. SITC)",
      "ResultsRelease / snapshotHash support published, auditable tallies",
      "DevicePushToken and WebPushSubscription fan out announcements",
    ],
  },
  {
    id: "schema",
    section: "5",
    title: "Database schema",
    body: "PostgreSQL via Prisma. Boxes show primary keys, foreign keys, and uniqueness constraints.",
    visual: "schema",
  },
  {
    id: "voting",
    section: "6",
    title: "Voting process",
    visual: "voting",
    footer: "The server checks election status, cast scope, completeness, and uniqueness before storing a ballot.",
  },
  {
    id: "security-now",
    section: "7",
    title: "Security — current design",
    table: {
      headers: ["Requirement", "Current approach"],
      rows: [
        ["Eligibility", "Clerk @utg.edu.gm + home association scope"],
        ["Uniqueness", "One ballot per election (hashed voter key)"],
        ["Anonymity", "Opaque voterKeyHash on ballot records"],
        ["Integrity", "Audit log + publish snapshot hash (SHA-256)"],
        ["Access control", "Unit-scoped admin assignments"],
      ],
    },
  },
  {
    id: "security-next",
    section: "7",
    title: "Security — planned improvements",
    bullets: [
      "Hide public tallies until the election closes or results are published",
      "Require Clerk identity for every cast ballot (no client-invented voter key)",
      "Limit exposure of individual ballot selections after casting",
      "Use production Clerk keys for real OTP at scale",
      "Optional IEC mat-number roster for gated UTGSU elections (later)",
    ],
  },
  {
    id: "conclusion",
    section: "8",
    title: "Conclusion",
    bullets: [
      "Election Watch separates student and IEC concerns behind one API",
      "PostgreSQL holds authoritative election state",
      "Multi-organization rules keep UTGSU and associations isolated",
      "Core product flows are implemented; further security hardening is planned",
    ],
  },
  {
    id: "qa",
    variant: "title",
    title: "Questions",
    body: "Thank you.",
    footer: "Admin: localhost:4000/admin\nSlides: /presentation",
  },
];

export default function PresentationPage() {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index]!;
  const total = SLIDES.length;

  const go = useCallback(
    (next: number) => {
      setIndex(Math.max(0, Math.min(total - 1, next)));
    },
    [total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        go(0);
      } else if (e.key === "End") {
        e.preventDefault();
        go(total - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, total]);

  const isTitle = slide.variant === "title";

  return (
    <div
      className="relative flex h-full w-full flex-col text-[#1a2744]"
      style={{
        background: "#f7f5f0",
      }}
      onClick={(e) => {
        const x = e.clientX;
        const w = window.innerWidth;
        if (x > w * 0.7) go(index + 1);
        else if (x < w * 0.3) go(index - 1);
      }}
    >
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-[#1a2744]/10 px-8 py-3">
        <div className="flex items-center gap-3">
          <img src="/presentation/logo.png" alt="" className="h-7 w-7 object-contain" />
          <span className="text-sm font-semibold tracking-wide">Election Watch</span>
        </div>
        <div className="font-mono text-xs text-[#1a2744]/50">
          {index + 1} / {total}
        </div>
      </header>

      <main
        className={`flex flex-1 px-10 py-8 md:px-16 lg:px-24 ${
          isTitle ? "items-center justify-center" : "items-start overflow-y-auto pb-20"
        }`}
      >
        <div key={slide.id} className={`w-full ${isTitle ? "max-w-3xl text-center" : "max-w-4xl"}`}>
          {slide.section && !isTitle ? (
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#1a2744]/45">
              Section {slide.section}
            </p>
          ) : null}

          <h1
            className={`font-[family-name:var(--font-display)] font-semibold leading-tight tracking-tight ${
              isTitle ? "text-5xl md:text-6xl" : "text-3xl md:text-4xl"
            }`}
          >
            {slide.title}
          </h1>

          {slide.body ? (
            <p
              className={`mt-4 whitespace-pre-line leading-relaxed text-[#1a2744]/70 ${
                isTitle ? "text-xl md:text-2xl" : "text-base md:text-lg"
              }`}
            >
              {slide.body}
            </p>
          ) : null}

          {slide.bullets ? (
            <ul className="mt-8 space-y-3">
              {slide.bullets.map((item) => (
                <li key={item} className="flex gap-3 text-lg leading-snug text-[#1a2744]/85">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1a2744]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {slide.columns ? (
            <div
              className={`mt-8 grid gap-4 ${
                slide.columns.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              }`}
            >
              {slide.columns.map((col) => (
                <div key={col.heading} className="border border-[#1a2744]/15 bg-white p-5">
                  <h2 className="text-base font-semibold text-[#1a2744]">{col.heading}</h2>
                  <ul className="mt-3 space-y-2">
                    {col.items.map((item) => (
                      <li key={item} className="text-sm leading-snug text-[#1a2744]/70">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : null}

          {slide.table ? (
            <div className="mt-8 overflow-hidden border border-[#1a2744]/15 bg-white">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#1a2744]/15 bg-[#1a2744]/[0.04]">
                    {slide.table.headers.map((h) => (
                      <th key={h} className="px-4 py-3 font-semibold text-[#1a2744]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slide.table.rows.map((row) => (
                    <tr key={row.join("|")} className="border-b border-[#1a2744]/8 last:border-0">
                      {row.map((cell, i) => (
                        <td
                          key={`${cell}-${i}`}
                          className={`px-4 py-3 text-[#1a2744]/80 ${i === 0 ? "font-medium" : ""}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {slide.visual === "architecture" ? <SystemArchitectureDiagram /> : null}
          {slide.visual === "schema" ? <DatabaseSchemaDiagram /> : null}
          {slide.visual === "voting" ? <VotingStepsDiagram /> : null}
          {slide.visual === "screens" ? <AppScreensCarousel /> : null}

          {slide.footer ? (
            <p
              className={`whitespace-pre-line text-sm text-[#1a2744]/45 ${
                isTitle ? "mt-10" : "mt-8"
              }`}
            >
              {slide.footer}
            </p>
          ) : null}
        </div>
      </main>

      <footer className="absolute bottom-0 left-0 right-0 flex items-center justify-between border-t border-[#1a2744]/10 bg-[#f7f5f0] px-8 py-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(index - 1);
          }}
          disabled={index === 0}
          className="px-3 py-1.5 text-sm font-medium text-[#1a2744]/70 disabled:opacity-30"
        >
          ← Previous
        </button>

        <div className="flex gap-1.5">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={(e) => {
                e.stopPropagation();
                go(i);
              }}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-5 bg-[#1a2744]" : "w-1.5 bg-[#1a2744]/25"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(index + 1);
          }}
          disabled={index === total - 1}
          className="px-3 py-1.5 text-sm font-medium text-[#1a2744]/70 disabled:opacity-30"
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
