"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

/** Diagrams for the academic system-architecture presentation. */

const APP_SCREENS = [
  { src: "/screenshots/home-screenshot.png", label: "Home", caption: "Overview, turnout stats, and election filters" },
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
      <div className="relative mx-auto w-[240px] shrink-0 sm:w-[280px]">
        <img
          key={screen.src}
          src={screen.src}
          alt={screen.label}
          className="h-auto w-full object-contain"
        />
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

function ArchCard({
  title,
  lines,
  dark,
}: {
  title: string;
  lines: string[];
  dark?: boolean;
}) {
  return (
    <div
      className={`min-w-0 flex-1 rounded-lg border border-[#1a2744]/20 px-3 py-2.5 shadow-sm ${
        dark ? "bg-[#1a2744] text-white" : "bg-white text-[#1a2744]"
      }`}
    >
      <p className={`text-[13px] font-bold leading-tight ${dark ? "text-white" : "text-[#1a2744]"}`}>
        {title}
      </p>
      {lines.map((line) => (
        <p
          key={line}
          className={`mt-1 text-[11px] leading-snug ${
            dark ? "text-white/75" : "text-[#1a2744]/65"
          }`}
        >
          {line}
        </p>
      ))}
    </div>
  );
}

function ArchLayer({
  label,
  children,
  tip,
}: {
  label: string;
  children: ReactNode;
  tip?: string;
}) {
  return (
    <div className="rounded-xl border border-[#1a2744]/10 bg-[#1a2744]/[0.035] px-3 py-2.5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1a2744]/45">
          {label}
        </p>
        {tip ? (
          <p className="text-[10px] font-medium text-[#1a2744]/40">{tip}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** Layered deployment / runtime architecture (HTML — SVG text was blank under Tailwind). */
export function SystemArchitectureDiagram() {
  return (
    <div
      className="mt-4 flex max-h-[58vh] flex-col gap-2 overflow-y-auto"
      role="img"
      aria-label="Layered system architecture diagram"
    >
      <ArchLayer label="Clients" tip="User-facing apps">
        <ArchCard
          title="Student PWA"
          lines={["Expo / React Native Web", "Vercel · electionwatchapp"]}
        />
        <ArchCard
          title="IEC Admin Console"
          lines={["Next.js UI in backend/", "Render · :4000/admin"]}
        />
        <ArchCard
          title="Marketing Web"
          lines={["Next.js (web/)", "Landing + this presentation"]}
        />
        <ArchCard
          title="Auth UX"
          lines={["Clerk hosted OTP", "@utg.edu.gm email"]}
        />
      </ArchLayer>

      <p className="text-center font-mono text-[10px] font-semibold text-[#1a2744]/45">
        ↓ HTTPS
      </p>

      <ArchLayer label="Edge / hosting" tip="Deploy targets">
        <ArchCard
          title="Vercel"
          lines={["Hosts student PWA", "Proxies /api → Render"]}
        />
        <ArchCard
          title="Render Web Service"
          lines={["backend/ Next.js API + Admin", "Node · Prisma Client"]}
          dark
        />
      </ArchLayer>

      <p className="text-center font-mono text-[10px] font-semibold text-[#1a2744]/45">
        ↓ Route groups
      </p>

      <ArchLayer label="Application services" tip="backend/src/app/api">
        <ArchCard
          title="/api/public/*"
          lines={["App data · media · push", "Open or light Clerk auth"]}
        />
        <ArchCard
          title="/api/voter/*"
          lines={["Cast / read ballot", "Clerk bearer JWT"]}
        />
        <ArchCard
          title="/api/admin/*"
          lines={["Elections · candidates", "Officer JWT + unit scope"]}
        />
        <ArchCard
          title="Domain libraries"
          lines={["electionLogic · audit", "tallies · orgAccess"]}
        />
      </ArchLayer>

      <p className="text-center font-mono text-[10px] font-semibold text-[#1a2744]/45">
        ↓ Persistence & identity
      </p>

      <ArchLayer label="Data & identity">
        <ArchCard
          title="PostgreSQL"
          lines={["Authoritative election state", "Prisma schema"]}
          dark
        />
        <ArchCard
          title="Clerk"
          lines={["Student identity / sessions", "OTP delivery"]}
        />
        <ArchCard
          title="Push services"
          lines={["Expo Push + Web Push VAPID", "Announcement fan-out"]}
        />
      </ArchLayer>
    </div>
  );
}

function SchemaTable({
  title,
  fields,
  accent,
}: {
  title: string;
  fields: string[];
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-md border border-[#1a2744]/20 bg-white shadow-sm">
      <div
        className={`px-2.5 py-1.5 text-[11px] font-bold ${
          accent ? "bg-[#1a2744] text-white" : "bg-[#1a2744]/90 text-white"
        }`}
      >
        {title}
      </div>
      <ul className="space-y-0.5 px-2.5 py-1.5 font-mono text-[10px] leading-snug text-[#1a2744]/80">
        {fields.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </div>
  );
}

/** Entity–relationship style view of the Prisma / PostgreSQL schema. */
export function DatabaseSchemaDiagram() {
  return (
    <div className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto" role="img" aria-label="Database schema">
      <p className="text-[11px] text-[#1a2744]/50">
        Election is the aggregate root. FK = foreign key · PK = primary key.
      </p>

      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1a2744]/40">
          Org & access
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <SchemaTable
            title="OrganizationUnit"
            fields={["id PK", "code UNIQUE", "name", "kind"]}
          />
          <SchemaTable
            title="AdminUser"
            fields={["id PK", "username UNIQUE", "passwordHash", "role"]}
          />
          <SchemaTable
            title="AdminAssignment"
            fields={["id PK", "adminId FK", "unitId FK", "role"]}
          />
          <SchemaTable
            title="Election"
            accent
            fields={[
              "id PK",
              "title+year UNIQUE",
              "type · status",
              "organizationUnitId FK",
              "registeredVoters",
              "closesAt · snapshot*",
            ]}
          />
          <SchemaTable
            title="EligibleVoter"
            fields={["id PK", "electionId FK", "matNumber", "UNIQUE(e,mat)"]}
          />
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1a2744]/40">
          Election content & ballots
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          <SchemaTable
            title="PartyCamp"
            fields={["id PK", "electionId FK", "name", "shortName", "color / logo"]}
          />
          <SchemaTable
            title="Candidate"
            fields={[
              "id PK",
              "electionId FK",
              "name · position",
              "party · faculty",
              "photo / manifesto*",
              "unopposed",
            ]}
          />
          <SchemaTable
            title="PollingStation"
            fields={["id PK", "electionId FK", "name UNIQUE/e", "location"]}
          />
          <SchemaTable
            title="Ballot"
            accent
            fields={[
              "id PK",
              "electionId FK",
              "stationId FK",
              "voterKeyHash",
              "selectionsJson",
              "UNIQUE(e,hash)",
            ]}
          />
          <SchemaTable
            title="Announcement"
            fields={["id PK", "electionId FK", "title / body", "approvalStatus"]}
          />
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#1a2744]/40">
          Releases, audit & push
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <SchemaTable
            title="ResultsRelease"
            fields={[
              "id PK",
              "electionId FK",
              "publishedById FK",
              "snapshotJson / Hash",
              "ballotCount",
            ]}
          />
          <SchemaTable
            title="AuditLog"
            fields={["id PK", "actorId FK?", "action", "entityType / Id", "unitCode · ip"]}
          />
          <SchemaTable
            title="DevicePushToken"
            fields={["id PK", "token UNIQUE", "homeUnit", "clerkUserId"]}
          />
          <SchemaTable
            title="WebPushSubscription"
            fields={["id PK", "endpoint UNIQUE", "p256dh · auth", "homeUnit"]}
          />
        </div>
      </div>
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
