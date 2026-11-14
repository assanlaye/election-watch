import Image from "next/image";
import Link from "next/link";

import { Reveal } from "@/components/Reveal";
import { WHATSAPP_CHANNEL_URL } from "@/lib/social";

export function SiteFooter() {
  return (
    <footer className="bg-navy-ink py-16 text-white">
      <Reveal className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <Image
              src="/brand/marble-utg-logo.png"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
            />
            <span className="font-display text-lg font-semibold">
              Election Watch
            </span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
            Campus elections for UTGSU, ITCA, and the associations still on the
            roadmap.
          </p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
            Product
          </p>
          <ul className="mt-4 space-y-2 text-sm text-white/75">
            <li>
              <a href="/waitlist" className="hover:text-white">
                Join the waitlist
              </a>
            </li>
            <li>
              <a href="#features" className="hover:text-white">
                Features
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="hover:text-white">
                How it works
              </a>
            </li>
            <li>
              <a href="#faq" className="hover:text-white">
                FAQ
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
            Community
          </p>
          <ul className="mt-4 space-y-2 text-sm text-white/75">
            <li>
              <a
                href={WHATSAPP_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Follow progress on WhatsApp
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gold">
            Legal
          </p>
          <ul className="mt-4 space-y-2 text-sm text-white/75">
            <li>
              <Link href="/privacy" className="hover:text-white">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-white">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </Reveal>

      <Reveal delay={120}>
        <div className="mx-auto mt-12 flex max-w-6xl flex-col gap-2 border-t border-white/10 px-5 pt-8 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} Election Watch. Built for UTGSU.</p>
          <p>
            Powered by{" "}
            <a
              href="https://alassansaine.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/70 underline decoration-white/25 underline-offset-2 transition hover:text-white hover:decoration-white/60"
            >
              Alassan Saine
            </a>
          </p>
        </div>
      </Reveal>
    </footer>
  );
}
