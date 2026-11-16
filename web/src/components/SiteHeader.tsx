import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
  { href: "/developer", label: "Developer" },
];

export function SiteHeader() {
  return (
    <header className="motion-header absolute inset-x-0 top-0 z-50">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:h-20 sm:px-8">
        <Link href="/" className="flex flex-col leading-none">
          <span className="flex items-center gap-2.5">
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
          </span>
          <span className="mt-0.5 pl-[2.875rem] text-[10px] font-medium tracking-wide text-white/60 sm:text-[11px]">
            By Alassan Saine
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((link) =>
            link.href.startsWith("/#") ? (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-white/80 transition hover:text-white"
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-white/80 transition hover:text-white"
              >
                {link.label}
              </Link>
            ),
          )}
        </nav>

        <Link
          href="/developer"
          className="rounded-md bg-gold px-3.5 py-2 text-sm font-bold text-navy-ink transition hover:brightness-105 md:hidden"
        >
          Developer
        </Link>
      </div>
    </header>
  );
}
