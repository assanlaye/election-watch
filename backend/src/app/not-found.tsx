import Link from "next/link";

/**
 * App Router requires an explicit not-found entry for production builds
 * (Next.js 15: "Invariant: no direct app page entry found for /_not-found").
 */
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          404
        </p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          That admin route does not exist or was moved.
        </p>
        <Link
          href="/admin"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-2xl bg-election-navy px-4 text-sm font-bold text-white"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
