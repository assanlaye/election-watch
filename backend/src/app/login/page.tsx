"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AdminPageLoading } from "@/components/AdminPageLoading";
import { FloatingField } from "@/components/ui/floating-field";
import { PillArrowButton } from "@/components/ui/pill-arrow-button";
import { api, getToken, setSession, validateAdminSession } from "@/lib/adminClient";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!getToken()) {
        if (!cancelled) setSessionReady(true);
        return;
      }
      try {
        const user = await validateAdminSession();
        if (cancelled) return;
        if (user) {
          router.replace("/admin");
          return;
        }
      } catch {
        // Token could not be checked. Keep the form available.
      }
      if (!cancelled) setSessionReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api<{
        token: string;
        user: {
          id: string;
          username: string;
          role: "chairman" | "unit_admin";
          isUniversityAdmin?: boolean;
          activeUnitCode?: string;
          assignments?: {
            id: string;
            unitId: string;
            unitCode: string;
            unitName: string;
            unitKind: string;
            role: string;
          }[];
        };
      }>("/api/auth/login", {
        method: "POST",
        json: { username, password },
      });
      setSession(res.token, res.user);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  if (!sessionReady) {
    return (
      <div className="min-h-screen bg-background">
        <AdminPageLoading label="Loading…" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage:
            "url(/utg-faraba2.jpeg), url(/utg-faraba.jpg)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/75 to-black/85"
      />
      <form
        onSubmit={onSubmit}
        className="relative z-10 flex w-full max-w-md flex-col gap-3.5 rounded-xl border border-border/80 bg-card/95 px-8 pb-8 pt-14 shadow-xl backdrop-blur-md"
      >
        <div className="absolute left-1/2 top-0 z-20 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white p-1.5 shadow-lg ring-1 ring-black/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="UTGSU"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="mb-1 flex flex-col items-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-election-navy">
            IEC sign in
          </h1>
        </div>
        <FloatingField
          variant="app"
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
        <FloatingField
          variant="app"
          label="Password"
          type="password"
          passwordToggle
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        {error ? (
          <p className="text-center text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <PillArrowButton
          type="submit"
          disabled={loading}
          label={loading ? "Signing in…" : "Continue"}
          centerLabel
          className="mt-1"
        />
      </form>
    </div>
  );
}
