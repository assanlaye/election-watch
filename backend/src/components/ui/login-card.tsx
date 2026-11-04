import * as React from "react";

import { cn } from "@/lib/utils";

export type LoginCardProps = {
  children: React.ReactNode;
  className?: string;
  cardClassName?: string;
};

/**
 * Centered auth shell with animated card. Used by admin login / signup flows.
 */
export default function LoginCard({
  children,
  className,
  cardClassName,
}: LoginCardProps) {
  return (
    <div
      className={cn(
        "relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-10",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url(/utg-faraba2.jpeg), url(/utg-faraba.jpg)" }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/75 to-black/85 backdrop-blur-[1px]"
      />
      <div
        className={cn(
          "relative z-10 flex w-full max-w-md flex-col gap-6 rounded-xl border border-border/80 bg-card/95 p-8 shadow-xl backdrop-blur-md",
          "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-4 duration-300",
          cardClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
