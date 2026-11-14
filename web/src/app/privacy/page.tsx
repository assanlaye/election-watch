import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Privacy Policy | Election Watch",
  description:
    "How Election Watch collects, uses, and shares personal data across the student app, waitlist, and admin tools.",
};

const updated = "14 November 2026";

/** Flip to true when ready to publish. */
const PRIVACY_ENABLED = false;

export default function PrivacyPage() {
  if (!PRIVACY_ENABLED) redirect("/");

  return (
    <div className="min-h-svh bg-ground text-ink">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5 sm:h-20 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/brand/marble-utg-logo.png"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-lg font-semibold text-navy">
              Election Watch
            </span>
          </Link>
          <Link
            href="/terms"
            className="text-sm font-semibold text-mute transition hover:text-navy"
          >
            Terms of Service
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
          Legal
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-navy">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-mute">Last updated: {updated}</p>

        <div className="mt-10 space-y-10 text-[15px] leading-relaxed text-ink/85">
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              1. Who we are
            </h2>
            <p>
              This Privacy Policy explains how{" "}
              <strong>[LEGAL ENTITY / OPERATOR NAME]</strong> (“we”, “us”)
              handles personal data when you use Election Watch — the student
              app, marketing website and waitlist, and election administration
              tools (the “Service”).
            </p>
            <p>
              Privacy contact: <strong>[CONTACT EMAIL]</strong>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              2. Scope
            </h2>
            <p>This Policy covers:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Students using the Election Watch app (Clerk sign-in)</li>
              <li>Visitors who join the public pilot waitlist</li>
              <li>
                Unit administrators using the IEC / admin console
              </li>
              <li>
                Candidates and related election content published by
                administrators
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              3. Personal data we collect
            </h2>

            <h3 className="text-lg font-semibold text-navy">
              3.1 Students (app)
            </h3>
            <ul className="list-disc space-y-2 pl-5">
              <li>Full name</li>
              <li>
                University email (
                <code className="rounded bg-white px-1.5 py-0.5 text-sm">
                  @utg.edu.gm
                </code>
                )
              </li>
              <li>Matricule (8-digit mat number)</li>
              <li>One-time passcodes used to sign in (processed by Clerk)</li>
              <li>Optional profile photo (if you upload one)</li>
              <li>
                Home student association you select in the app (for casting
                scope)
              </li>
              <li>
                Device push token, platform, and home unit (if you allow
                notifications)
              </li>
              <li>
                Ballot submissions (candidate selections) and related casting
                metadata such as station and cast time
              </li>
              <li>
                Local preferences on your device (for example onboarding
                completion, theme, local “already voted” flags)
              </li>
            </ul>

            <h3 className="mt-6 text-lg font-semibold text-navy">
              3.2 Waitlist (website)
            </h3>
            <ul className="list-disc space-y-2 pl-5">
              <li>Full name</li>
              <li>Major</li>
              <li>WhatsApp contact number</li>
              <li>Optional interest / what you want to test</li>
              <li>Submission timestamp</li>
            </ul>
            <p>
              The waitlist form does not collect a personal email address. A
              synthetic placeholder email may be stored for database
              compatibility.
            </p>

            <h3 className="mt-6 text-lg font-semibold text-navy">
              3.3 Administrators
            </h3>
            <ul className="list-disc space-y-2 pl-5">
              <li>Username and hashed password</li>
              <li>Role and organization-unit assignments</li>
              <li>
                Session tokens stored in the browser while you are logged in
              </li>
              <li>
                Audit-log entries that may include username, IP address, and
                action metadata
              </li>
            </ul>

            <h3 className="mt-6 text-lg font-semibold text-navy">
              3.4 Election administration content
            </h3>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Eligible-voter matricules uploaded for roster-gated elections
              </li>
              <li>
                Candidate and party information (names, photos, departments,
                manifestos, logos, and related fields)
              </li>
              <li>Announcements and station configuration</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              4. How we use personal data
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Authenticate students and administrators</li>
              <li>
                Verify eligibility and enforce one-ballot-per-voter rules for an
                election
              </li>
              <li>Operate casting, results aggregation, and admin workflows</li>
              <li>
                Send optional push notifications about elections (with
                permission)
              </li>
              <li>
                Contact waitlist participants about the pilot and notify
                operators of new signups
              </li>
              <li>Secure the Service (rate limits, audit logs, abuse response)</li>
              <li>Improve and maintain the product</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              5. Voting privacy (what the product actually does)
            </h2>
            <p>
              Sign-in and roster checks confirm eligibility. Ballot records store
              an opaque hash derived from a voter key (for example a matricule
              key) together with your selections, so the system can prevent
              double voting. Your individual choices are not shown on a public
              profile; the app surfaces candidates and aggregate results, not a
              public “who voted for whom” feed.
            </p>
            <p>
              This is{" "}
              <strong>pseudonymous double-entry prevention</strong>, not a
              guarantee of cryptographic unlinkability against someone with
              privileged database access and the voter roster. Clear matricules
              may still be transmitted to eligibility and casting APIs during
              use, and audit logs may record IP addresses around cast events.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              6. Where data is stored
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Election database</strong> — PostgreSQL via the backend
                (hosted with our cloud provider; TLS required for hosted
                connections)
              </li>
              <li>
                <strong>Waitlist database</strong> — Neon Postgres for waitlist
                signups
              </li>
              <li>
                <strong>Clerk</strong> — student identity, email OTP, mat
                metadata, and profile images
              </li>
              <li>
                <strong>Your device</strong> — local preferences via app storage;
                Clerk session tokens via secure device storage on native
              </li>
              <li>
                <strong>Admin browser</strong> — JWT/session values in
                localStorage while using the admin console
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              7. Sharing and processors
            </h2>
            <p>
              We share personal data with service providers that help us run the
              Service, including:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Clerk (authentication)</li>
              <li>Expo / push infrastructure (notification delivery)</li>
              <li>Cloud hosts for the API and databases</li>
              <li>
                Resend (emails notifying operators of waitlist signups, when
                configured)
              </li>
            </ul>
            <p>
              Following the public WhatsApp channel is optional and governed by
              WhatsApp/Meta. We do not send your waitlist WhatsApp number to
              WhatsApp through an automated API in the current product; the
              channel link is a separate follow action.
            </p>
            <p>
              We do not sell personal data. We may disclose information if
              required by law or to protect election integrity, users, or the
              Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              8. Cookies, analytics, and tracking
            </h2>
            <p>
              The marketing site and apps, as currently implemented, do not
              include third-party product analytics SDKs (such as Sentry,
              Google Analytics, or similar) in application dependencies. The
              admin UI may store a non-tracking UI preference cookie for
              sidebar state. Session/auth storage is described above.
            </p>
            <p>
              There is no cookie consent banner in the product today because we
              do not operate a marketing cookie/tracking stack in code.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              9. Retention
            </h2>
            <p>
              <strong>
                [ASSUMPTION — confirm retention periods:]
              </strong>
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Waitlist rows: kept until manually deleted; no automated purge
                job exists in code
              </li>
              <li>
                Ballots and election records: retained for the life of the
                election dataset / as required for audit and results
              </li>
              <li>
                Admin audit logs: retained with the election database until
                removed by operators
              </li>
              <li>
                Clerk account data: retained under Clerk’s practices until the
                account is deleted in Clerk (no in-app delete flow today)
              </li>
              <li>
                Push tokens: kept while active; may be deactivated on delivery
                failure
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              10. Security
            </h2>
            <p>
              Measures implemented in the product include password hashing for
              admin accounts (bcrypt), signed admin JWTs, Clerk token
              verification for student voter routes, hashing of voter keys on
              stored ballots, CORS allowlisting, and IP-based rate limits on
              selected APIs. No security program is perfect; please use strong
              credentials and report suspected incidents to{" "}
              <strong>[CONTACT EMAIL]</strong>.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              11. Your choices and controls
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Students can sign out in the app</li>
              <li>
                Students can manage or withhold OS-level notification permission
              </li>
              <li>
                Administrators can sign out (clears local session storage)
              </li>
              <li>
                Waitlist copy states that contact details are used to invite you
                when the pilot opens
              </li>
            </ul>
            <p>
              The product does <strong>not</strong> currently provide
              self-serve account deletion, data-export download, or a consent
              checkbox beyond informational waitlist text. To request access,
              correction, or deletion of personal data we control, contact{" "}
              <strong>[CONTACT EMAIL]</strong>. We will respond as required by
              applicable law and as operationally feasible (some election
              records may need to be retained for integrity/audit).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              12. Children
            </h2>
            <p>
              The Service targets UTG students and campus election
              administrators. It is not directed at children under{" "}
              <strong>[ASSUMPTION: 18]</strong>. If you believe we have
              collected data from a child inappropriately, contact us to
              request deletion.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              13. International processing
            </h2>
            <p>
              Providers such as Clerk, Neon, Expo, and cloud hosts may process
              data in countries other than The Gambia.{" "}
              <strong>
                [ASSUMPTION: you accept cross-border processing needed to
                operate the Service.]
              </strong>
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              14. Changes
            </h2>
            <p>
              We may update this Policy. The “Last updated” date will change
              when we do. Material changes may be highlighted on the website or
              in-product where practical.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              15. Contact
            </h2>
            <p>
              Privacy questions or requests: <strong>[CONTACT EMAIL]</strong>.
              Related terms of use:{" "}
              <Link href="/terms" className="font-semibold text-navy underline">
                Terms of Service
              </Link>
              .
            </p>
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 text-sm text-mute">
            <p className="font-semibold text-navy">Reviewer notes</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                Policy mirrors implemented collection: Clerk identity, ballots,
                push tokens, admin auth/audit, waitlist (name/major/WhatsApp),
                candidate/roster admin data.
              </li>
              <li>
                Does not claim delete/export/consent-banner features that are
                absent from code.
              </li>
              <li>
                Does not claim analytics/Sentry tracking that was not found in
                dependencies.
              </li>
              <li>
                Vote-secrecy language matches FAQ + schema: not public
                profiles; hash-based double-vote control with stated limits.
              </li>
              <li>
                Bracketed items and ASSUMPTIONs need Operator confirmation.
                Have a qualified attorney review before publication.
              </li>
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
