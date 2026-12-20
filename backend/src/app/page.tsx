"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AdminPageLoading } from "@/components/AdminPageLoading";
import { getToken, validateAdminSession } from "@/lib/adminClient";

/** Resolve the officer session before choosing /admin or /login. */
export default function Home() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!getToken()) {
        router.replace("/login");
        return;
      }
      try {
        const user = await validateAdminSession();
        if (cancelled) return;
        router.replace(user ? "/admin" : "/login");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not verify session");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-background">
      <AdminPageLoading label={error ?? "Loading…"} />
    </div>
  );
}
