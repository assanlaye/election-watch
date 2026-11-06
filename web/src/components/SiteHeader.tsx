import Image from "next/image";
import Link from "next/link";

const links = [
  { href: "#why", label: "Why" },
  { href: "#inside", label: "Inside" },
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-40">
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

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-white/80 transition hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <a
          href="#how-it-works"
          className="rounded-md bg-gold px-3.5 py-2 text-sm font-bold text-navy-ink transition hover:brightness-105 md:hidden"
        >
          How it works
        </a>
      </div>
    </header>
  );
}
