import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Developer | Election Watch",
  description:
    "Meet Alassan Saine, the final-year computer science student behind Election Watch.",
};

const links = [
  {
    href: "https://alassansaine.vercel.app/",
    label: "Website",
  },
  {
    href: "https://www.linkedin.com/in/alassan-saine/",
    label: "LinkedIn",
  },
  {
    href: "https://github.com/assanlaye",
    label: "GitHub",
  },
] as const;

export default function DeveloperPage() {
  return (
    <div className="relative min-h-svh overflow-hidden bg-navy text-white">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(115deg, #0a1028 0%, #162b5a 48%, #0f1729 100%)",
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
              Back home
            </Link>
          </div>
        </header>

        <main className="mx-auto grid max-w-6xl gap-8 px-5 pb-16 pt-6 sm:gap-10 sm:px-8 sm:pb-20 sm:pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14 lg:pb-24 lg:pt-8">
          <div className="order-1 mx-auto w-full max-w-sm lg:order-2 lg:mx-0 lg:max-w-none">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[1.75rem] sm:rounded-[2rem]">
              <Image
                src="/screenshots/developerpic2.jpeg"
                alt="Alassan Saine, developer of Election Watch"
                fill
                priority
                className="object-cover object-[78%_center]"
                sizes="(max-width: 1024px) 90vw, 480px"
              />
            </div>
          </div>

          <div className="order-2 max-w-xl lg:order-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold">
              Developer
            </p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:mt-5 sm:text-5xl lg:text-[3.25rem]">
              Alassan Saine
            </h1>
            <p className="mt-5 text-base leading-8 text-white/75 sm:mt-6 sm:text-lg sm:leading-9">
              Mechanical Engineer and Final-year Computer Science student at the
              University of The Gambia, and the builder behind Election Watch.
            </p>

            <div className="mt-8 space-y-8 text-[15px] leading-8 text-white/70 sm:mt-10 sm:text-base sm:leading-9">
              <p>
                Election Watch began as a results-viewing idea for campus
                elections. After presenting it to his supervisor, Alassan was
                encouraged to turn it into a full online voting platform. That
                push shaped the product you see today: candidates, ballots, and
                live standings in one place.
              </p>
              <p>
                Beyond this project, Alassan is a Mechanical Engineer and a
                seasoned freelance software developer and engineer. He has
                shipped work across several Gambian products, most notably{" "}
                <a
                  href="https://terango.gm/jokko9.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white underline decoration-white/35 underline-offset-4 transition hover:decoration-gold"
                >
                  Jokko9
                </a>
                , which he co-built with Sulayman Colley and Mamadou Bah to help
                people through the national numbering migration. The app
                crossed{" "}
                <span className="font-semibold text-white">
                  100,000 downloads
                </span>{" "}
                and was sponsored by{" "}
                <span className="font-semibold text-white">Africell</span>, one
                of The Gambia&apos;s largest GSM operators.
              </p>
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-gold hover:bg-gold hover:text-navy-ink"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
