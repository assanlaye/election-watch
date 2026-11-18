import Image from "next/image";

import { DownloadAndroidButton } from "@/components/DownloadAndroidButton";
import { PWA_APP_URL } from "@/lib/social";

export function Hero() {
  return (
    <section className="relative z-0 overflow-hidden bg-navy text-white">
      <Image
        src="/brand/utg-faraba.jpg"
        alt=""
        fill
        priority
        className="motion-kenburns object-cover object-center"
        sizes="100vw"
      />
      {/* Mobile: darker vertical wash so type + single phone read cleanly */}
      <div
        className="absolute inset-0 lg:hidden"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,14,40,0.94) 0%, rgba(22,43,90,0.88) 42%, rgba(10,16,36,0.92) 100%)",
        }}
      />
      <div
        className="absolute inset-0 hidden lg:block"
        style={{
          background:
            "linear-gradient(105deg, rgba(10,30,138,0.88) 0%, rgba(22,43,90,0.78) 42%, rgba(22,43,90,0.45) 70%, rgba(15,23,41,0.55) 100%)",
        }}
      />
      <div
        className="motion-glow pointer-events-none absolute inset-0 hidden opacity-40 lg:block"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 50% at 70% 40%, rgba(245,197,24,0.18), transparent 60%)",
        }}
      />

      {/* Mobile stack */}
      <div className="relative z-10 mx-auto flex max-w-lg flex-col px-5 pb-8 pt-24 sm:px-8 lg:hidden">
        <div className="flex flex-col items-center pt-2 text-center">
          <p className="reveal font-display text-[1.85rem] font-semibold leading-[1.05] tracking-tight text-gold">
            Election Watch
          </p>
          <h1 className="reveal reveal-delay-1 mt-3 max-w-[18rem] text-[1.35rem] font-extrabold leading-snug tracking-tight text-white">
            Transparent campus elections, end to end
          </h1>
          <p className="reveal reveal-delay-2 mt-3 max-w-[17.5rem] text-[13px] leading-relaxed text-white/70">
            The campus race, clear from slate to standings.
          </p>
          <div className="reveal reveal-delay-3 mt-6 flex w-full max-w-xs flex-col items-stretch gap-3">
            <DownloadAndroidButton fullWidth />
            <a
              href={PWA_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center rounded-full border border-white/35 px-5 py-3.5 text-sm font-semibold text-white transition duration-300 hover:border-white/70 hover:bg-white/10"
            >
              Open on iPhone
            </a>
          </div>
        </div>

        <div className="reveal reveal-delay-4 relative mx-auto mt-8 w-[min(82%,300px)] overflow-hidden rounded-t-[1.75rem]">
          <div className="relative aspect-[9/11] w-full">
            <Image
              src="/brand/results-hero.png"
              alt="Election Watch results screen"
              fill
              priority
              unoptimized
              className="object-cover object-top drop-shadow-2xl"
              sizes="300px"
            />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
            style={{
              background:
                "linear-gradient(to top, rgba(10,16,36,0.95), transparent)",
            }}
          />
        </div>
      </div>

      {/* Desktop */}
      <div className="relative z-10 mx-auto hidden min-h-[100svh] max-w-6xl items-center px-5 pb-16 pt-28 sm:px-8 lg:flex lg:pb-20 lg:pt-24">
        <div className="max-w-lg lg:max-w-xl">
          <p className="reveal font-display text-4xl font-semibold tracking-tight text-gold sm:text-5xl lg:text-6xl">
            Election Watch
          </p>
          <h1 className="reveal reveal-delay-1 mt-4 text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-[2.75rem]">
            Transparent campus elections, end to end
          </h1>
          <p className="reveal reveal-delay-2 mt-5 max-w-md text-base leading-relaxed text-white/80 sm:text-lg">
            Built for UTG students to cast their ballot from home, campus, or
            anywhere with a connection.
          </p>
          <div className="reveal reveal-delay-3 mt-8 flex flex-wrap items-center gap-3">
            <DownloadAndroidButton />
            <a
              href={PWA_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-md border border-white/35 px-5 py-3 text-sm font-semibold text-white transition duration-300 hover:border-white/70 hover:bg-white/10"
            >
              Open on iPhone
            </a>
            <a
              href="#features"
              className="inline-flex items-center justify-center rounded-md border border-white/35 px-5 py-3 text-sm font-semibold text-white transition duration-300 hover:border-white/70 hover:bg-white/10"
            >
              Explore features
            </a>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute right-6 top-14 z-[5] hidden w-[min(78vw,420px)] justify-end sm:right-8 sm:w-[min(58vw,480px)] lg:flex lg:right-10 lg:top-16 lg:w-[42vw] lg:max-w-[560px] xl:w-[40vw] xl:max-w-[600px]">
        <div className="reveal reveal-delay-2 relative w-full -translate-x-[12%] sm:-translate-x-[16%] lg:-translate-x-[20%] xl:-translate-x-[24%]">
          <div className="motion-phone-float">
            <Image
              src="/screenshots/hero-image.webp"
              alt="Election Watch app: sign in and home screens"
              width={1200}
              height={960}
              priority
              unoptimized
              className="h-auto w-full object-contain object-right drop-shadow-2xl"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
