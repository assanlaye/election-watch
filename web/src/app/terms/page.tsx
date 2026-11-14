import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Terms of Service | Election Watch",
  description:
    "Terms governing use of the Election Watch student app, marketing site, and related services.",
};

const updated = "14 November 2026";

/** Flip to true when ready to publish. */
const TERMS_ENABLED = false;

export default function TermsPage() {
  if (!TERMS_ENABLED) redirect("/");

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
            href="/privacy"
            className="text-sm font-semibold text-mute transition hover:text-navy"
          >
            Privacy Policy
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
          Legal
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-navy">
          Terms of Service
        </h1>
        <p className="mt-3 text-sm text-mute">Last updated: {updated}</p>

        <div className="prose-legal mt-10 space-y-10 text-[15px] leading-relaxed text-ink/85">
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              1. Acceptance of these Terms
            </h2>
            <p>
              These Terms of Service (“Terms”) govern your access to and use of
              Election Watch, including the student mobile/web application, the
              public marketing website, the pilot waitlist, and related election
              administration tools (together, the “Service”).
            </p>
            <p>
              By accessing or using the Service, you agree to these Terms. If
              you do not agree, do not use the Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              2. Who we are
            </h2>
            <p>
              The Service is operated by{" "}
              <strong>[LEGAL ENTITY / OPERATOR NAME]</strong> (“we”, “us”, or
              “Operator”). Contact: <strong>[CONTACT EMAIL]</strong>.
            </p>
            <p>
              Election Watch is a campus election product for University of The
              Gambia (UTG) student elections, including UTGSU and ITCA races
              that are configured in the system.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              3. Eligibility
            </h2>
            <p>Access depends on the part of the Service you use:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Student voters.</strong> You must be able to authenticate
                with a valid{" "}
                <code className="rounded bg-white px-1.5 py-0.5 text-sm">
                  @utg.edu.gm
                </code>{" "}
                email and matricule as required by the app’s sign-in flow. For
                roster-gated elections, you must also appear on the eligible
                voter list uploaded by election administrators.
              </li>
              <li>
                <strong>Casting scope.</strong> You may cast ballots for UTGSU
                elections and for the student association you confirm as your
                home unit in the app (for example ITCA), when those elections
                are open.
              </li>
              <li>
                <strong>IEC / unit administrators.</strong> Access to the admin
                console requires credentials issued by the Operator or
                authorized unit administrators, and an active account
                assignment.
              </li>
              <li>
                <strong>Marketing site and waitlist.</strong> The public website
                and waitlist are generally available without an account.
              </li>
            </ul>
            <p>
              The Service does not implement an age gate in software.{" "}
              <strong>
                [ASSUMPTION: users must be at least 18, or the minimum age of
                digital consent in their jurisdiction, whichever is higher —
                correct if UTG policy differs.]
              </strong>
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              4. Accounts and security
            </h2>
            <p>
              <strong>Students</strong> authenticate through Clerk (email
              one-time code). You are responsible for the accuracy of the name
              and matricule you submit and for keeping access to your email
              secure.
            </p>
            <p>
              <strong>Administrators</strong> authenticate with username and
              password. Sessions use time-limited tokens. You must keep
              credentials confidential and notify us promptly if you suspect
              unauthorized access.
            </p>
            <p>
              We may deactivate administrator accounts (for example by marking
              an account inactive). The student app provides sign-out; it does
              not currently provide an in-app account-deletion flow.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              5. The Service (what Election Watch does)
            </h2>
            <p>Depending on your role, the Service may allow you to:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Browse candidates, party camps, announcements, and election
                information
              </li>
              <li>
                Select a virtual polling station and cast a ballot during an
                open election window
              </li>
              <li>View live or published aggregate results</li>
              <li>Optionally install the student experience as a PWA</li>
              <li>
                Join a pilot waitlist on the marketing site and follow the
                public WhatsApp channel for updates
              </li>
              <li>
                (Administrators) manage elections, rosters, candidates,
                announcements, stations, and result publication for their unit
              </li>
            </ul>
            <p>
              The Service is provided for campus election participation and
              administration. It is not a general social network and does not
              offer paid subscriptions or in-app purchases.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              6. Acceptable use
            </h2>
            <p>You agree not to:</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Attempt to cast more than one ballot for the same election under
                the Service’s one-vote rules
              </li>
              <li>
                Vote in elections for which you are not eligible, or for units
                outside your permitted casting scope
              </li>
              <li>
                Circumvent authentication, roster checks, rate limits, or other
                technical controls
              </li>
              <li>
                Probe, overload, or disrupt the Service, or access another
                user’s account without authorization
              </li>
              <li>
                Upload or submit unlawful, deceptive, or infringing content
                through admin tools or profile features
              </li>
              <li>
                Use the Service to harass, intimidate, or interfere with a
                lawful campus election process
              </li>
            </ul>
            <p>
              We may refuse, rate-limit, or block abusive traffic. Election
              administrators may close elections and manage rosters and content
              within their authority.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              7. Voting integrity and results
            </h2>
            <p>
              Ballots are associated with an opaque voter-key hash for
              double-voting prevention. Ballot choices are not displayed on a
              public user profile. Aggregate results may be shown while voting
              is open and/or after administrators publish results.
            </p>
            <p>
              Once results are published for an election in the Service,
              unpublishing is not supported by the product. Closing an election
              ends further casting through the Service for that race.
            </p>
            <p>
              Technical controls reduce certain forms of abuse but do not
              guarantee a perfect election. Official campus election rules of
              UTGSU, ITCA, or other associations may impose additional
              requirements outside these Terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              8. Content and intellectual property
            </h2>
            <p>
              <strong>Our materials.</strong> The Service’s branding, software,
              design, and documentation are owned by the Operator or its
              licensors. You receive a limited, non-exclusive, non-transferable
              license to use the Service as provided.
            </p>
            <p>
              <strong>Election content.</strong> Candidate profiles, photos,
              logos, manifestos, and announcements are submitted through
              administrator tools (or seeded for demonstration). By uploading
              content, administrators represent they have the rights needed to
              publish it for the election and grant the Operator a license to
              host, display, and process that content to operate the Service.
            </p>
            <p>
              <strong>Student profile images.</strong> If you set a profile
              photo through Clerk-powered profile features, you grant us
              permission to display it in connection with your account as the
              product allows.
            </p>
            <p>
              <strong>Waitlist submissions.</strong> Information you submit on
              the waitlist may be used to contact you about the pilot and to
              operate the marketing site.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              9. Fees
            </h2>
            <p>
              The Service does not currently charge students or administrators
              through in-app purchases, subscriptions, or payment processors
              integrated into the product. If that changes, we will update these
              Terms before collecting payment.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              10. Third-party services
            </h2>
            <p>
              The Service relies on third parties whose own terms and privacy
              practices may apply, including without limitation:
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Clerk (student authentication and profile data)</li>
              <li>Expo / related mobile tooling (app runtime and push delivery)</li>
              <li>
                Hosting and database providers used for the API, election data,
                and waitlist (for example cloud Postgres hosts)
              </li>
              <li>Resend (waitlist notification email, when configured)</li>
              <li>
                WhatsApp (optional public channel link for updates; joining the
                channel is governed by Meta/WhatsApp terms)
              </li>
            </ul>
            <p>
              We are not responsible for third-party services we do not control.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              11. Disclaimers
            </h2>
            <p>
              THE SERVICE IS PROVIDED “AS IS” AND “AS AVAILABLE.” TO THE MAXIMUM
              EXTENT PERMITTED BY LAW, WE DISCLAIM WARRANTIES OF
              MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND
              NON-INFRINGEMENT. We do not warrant that the Service will be
              uninterrupted, error-free, or free of unauthorized access, or that
              election outcomes will be free of human or technical error.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              12. Limitation of liability
            </h2>
            <p>
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, THE OPERATOR AND ITS
              CONTRIBUTORS WILL NOT BE LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL,
              CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR LOST VOTES, LOST DATA,
              OR ELECTION DISPUTES ARISING FROM USE OF THE SERVICE. OUR
              AGGREGATE LIABILITY FOR CLAIMS RELATING TO THE SERVICE WILL NOT
              EXCEED{" "}
              <strong>
                [ASSUMPTION: GMD 0 / the amount you paid us for the Service in
                the 12 months before the claim — currently GMD 0 for typical
                users]
              </strong>
              .
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              13. Indemnification
            </h2>
            <p>
              You agree to defend and indemnify the Operator against claims
              arising from your misuse of the Service, your content uploads
              (including admin-uploaded materials), or your violation of these
              Terms or applicable law, to the extent permitted by law.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              14. Suspension and termination
            </h2>
            <p>
              We may suspend or restrict access to parts of the Service to
              protect election integrity, security, or lawful operation,
              including by closing elections, deactivating admin accounts,
              enforcing roster gates, or rate-limiting abusive traffic. You may
              stop using the Service at any time and students may sign out in
              the app.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              15. Changes
            </h2>
            <p>
              We may update these Terms from time to time. The “Last updated”
              date will change when we do. Continued use after changes become
              effective constitutes acceptance of the updated Terms, except
              where additional consent is required by law.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              16. Governing law
            </h2>
            <p>
              These Terms are governed by the laws of{" "}
              <strong>
                [ASSUMPTION: The Gambia]
              </strong>
              , without regard to conflict-of-law rules. Courts located in{" "}
              <strong>[VENUE — e.g., Banjul]</strong> will have exclusive
              jurisdiction, except where mandatory consumer protections require
              otherwise.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-navy">
              17. Contact
            </h2>
            <p>
              Questions about these Terms:{" "}
              <strong>[CONTACT EMAIL]</strong>. Privacy-related requests are
              described in our{" "}
              <Link href="/privacy" className="font-semibold text-navy underline">
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="rounded-2xl border border-line bg-white p-6 text-sm text-mute">
            <p className="font-semibold text-navy">Reviewer notes</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                No paid plans, Stripe/IAP, or AI/LLM features were found in
                product code — those sections are omitted or stated as absent.
              </li>
              <li>
                Student deletion/ban APIs are not implemented; Terms do not
                promise those self-serve rights.
              </li>
              <li>
                Published results cannot be unpublished in the product —
                reflected in §7.
              </li>
              <li>
                Bracketed items and ASSUMPTIONs must be confirmed by the
                Operator.
              </li>
              <li>
                This draft is not legal advice. Have a qualified attorney review
                before publication.
              </li>
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
