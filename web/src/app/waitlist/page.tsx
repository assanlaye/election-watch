import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

import { WaitlistForm } from "@/components/WaitlistForm";
import { WHATSAPP_CHANNEL_URL } from "@/lib/social";

export const metadata: Metadata = {
  title: "Join the waitlist | Election Watch",
  description:
    "Sign up for the Election Watch pilot and get invited when testing opens.",
};

export default function WaitlistPage() {
  return (
    <div className="relative min-h-svh overflow-hidden">
      <Image
        src="/brand/law-faculty.png"
        alt=""
        fill
        priority
        className="object-cover object-center"
        sizes="100vw"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(105deg, rgba(10,16,36,0.92) 0%, rgba(22,43,90,0.88) 42%, rgba(22,43,90,0.72) 70%, rgba(15,23,41,0.78) 100%)",
        }}
      />

      <div className="relative z-10">
        <header>
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:h-20 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/brand/marble-utg-logo.png"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 object-contain"
                priority
              />
              <span className="font-display text-lg font-semibold tracking-tight text-white sm:text-xl">
                Election Watch
              </span>
            </Link>
            <Link
              href="/"
              className="text-sm font-semibold text-white/75 transition hover:text-white"
            >
              Back to home
            </Link>
          </div>
        </header>

        <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14 lg:py-16">
          <div className="text-white lg:sticky lg:top-10">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
              Pilot waitlist
            </p>
            <h1 className="mt-3 max-w-md font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Be first to test Election Watch.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/75 sm:text-lg">
              Join the waitlist and we will invite you when the campus pilot run
              opens. Help shape voting, results, and candidate discovery before
              the full release.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-white/80">
              {[
                "Early access when the pilot window opens",
                "Try the ballot and results experience",
                "Share feedback that shapes the release",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <p className="mt-8 max-w-md text-sm leading-relaxed text-white/70">
              Want updates while you wait?{" "}
              <a
                href={WHATSAPP_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-gold underline decoration-gold/40 underline-offset-2 transition hover:text-white hover:decoration-white/50"
              >
                Follow progress on WhatsApp
              </a>
              .
            </p>
          </div>

          <WaitlistForm />
        </main>
      </div>
    </div>
  );
}
