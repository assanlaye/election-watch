"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  ClipboardList,
  Flag,
  LayoutGrid,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  Send,
  UsersRound,
  Vote,
  type LucideIcon,
} from "lucide-react";

import {
  api,
  clearSession,
  getStoredUser,
  type AdminUser,
} from "@/lib/adminClient";
import { cn } from "@/lib/utils";

const NAVY = "#162B5A";

const NAV_GROUPS: {
  label: string;
  items: { href: string; label: string; icon: LucideIcon }[];
}[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutGrid },
      { href: "/admin/results", label: "Results", icon: BarChart3 },
      { href: "/admin/publish", label: "Publish results", icon: Send },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/admin/elections", label: "Elections", icon: Vote },
      { href: "/admin/parties", label: "Parties", icon: Flag },
      { href: "/admin/candidates", label: "Candidates", icon: UsersRound },
      { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    ],
  },
  {
    label: "System",
    items: [{ href: "/admin/audit", label: "Audit logs", icon: ClipboardList }],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [electionLabel, setElectionLabel] = useState("Live election");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const u = getStoredUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
  }, [router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // Light label only — never poll the heavy live-tallies endpoint from the shell.
    api<{
      elections: { title: string; year: string; status: string }[];
    }>("/api/admin/elections")
      .then((d) => {
        if (cancelled) return;
        const open =
          d.elections.find((e) => e.status === "open") ?? d.elections[0];
        if (open) setElectionLabel(`${open.title} ${open.year}`);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Checking session…
      </div>
    );
  }

  const initials = user.username.slice(0, 2).toUpperCase();
  const unitCode =
    user.activeUnitCode || user.assignments?.[0]?.unitCode || "UTGSU";

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  }

  return (
    <div className="flex min-h-screen bg-background">
      {sidebarOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] md:hidden"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[240px] shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-transform md:sticky md:top-0 md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-4 pb-2 pt-4">
          <div className="grid h-11 w-11 place-content-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-10 w-10 object-contain" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold tracking-tight text-foreground">
              {unitCode} IEC
            </p>
            <p className="truncate text-[11px] font-medium text-muted-foreground/80">
              {electionLabel}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-4 overflow-hidden pb-4 pt-1">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9AA3B2]">
                {group.label}
              </p>
              <ul className="space-y-1">
                {group.items.map((link) => {
                  const Icon = link.icon;
                  const active = isActive(link.href);
                  return (
                    <li key={link.href} className="relative">
                      {active ? (
                        /*
                          Full capsule centered on the sidebar edge; left half
                          is clipped by aside overflow-x-hidden so only the
                          soft inward bulge remains (reference “tucked pill”).
                        */
                        <span
                          aria-hidden
                          className="pointer-events-none absolute left-0 top-1/2 z-10 h-8 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[1px_0_0_rgba(22,43,90,0.06)]"
                          style={{ backgroundColor: NAVY }}
                        />
                      ) : null}
                      <Link
                        href={link.href}
                        onClick={() => setSidebarOpen(false)}
                        className={cn(
                          "relative flex items-center gap-2.5 py-2.5 pl-5 pr-3.5 transition-colors",
                          active
                            ? "font-semibold text-[#0F172A]"
                            : "font-medium text-[#9AA3B2] hover:bg-muted/50 hover:text-[#475569]",
                        )}
                      >
                        <Icon
                          size={18}
                          strokeWidth={active ? 2.25 : 1.85}
                          className="shrink-0"
                          color={active ? NAVY : "#9AA3B2"}
                          absoluteStrokeWidth
                        />
                        <span className="truncate text-sm leading-none">
                          {link.label}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-auto border-t border-sidebar-border p-3">
          <button
            type="button"
            className="flex w-full items-center gap-2.5 px-2 py-2.5 text-sm font-medium text-[#9AA3B2] transition-colors hover:bg-muted/50 hover:text-destructive"
            onClick={() => {
              clearSession();
              setSidebarOpen(false);
              router.replace("/login");
            }}
          >
            <LogOut size={18} strokeWidth={1.85} className="shrink-0" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:hidden">
          <button
            type="button"
            className="grid h-10 w-10 place-content-center rounded-2xl border border-border bg-card shadow-card"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={16} />
          </button>
          <span className="text-xs font-bold text-muted-foreground">
            Admin Dashboard
          </span>
          <Link
            href="/admin/elections"
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-election-navy px-3 text-xs font-bold text-white shadow-card"
          >
            <Plus size={14} strokeWidth={2.5} />
            Create
          </Link>
        </div>

        <div className="hidden items-center justify-end gap-2 px-6 pb-1 pt-3 md:flex">
          <Link
            href="/admin/elections"
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-election-navy px-3.5 text-sm font-bold text-white shadow-card transition hover:opacity-95"
          >
            <Plus size={16} strokeWidth={2.5} />
            Create election
          </Link>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              className="grid h-10 w-10 place-content-center rounded-2xl border border-border bg-card text-xs font-bold text-primary shadow-card"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {initials}
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-12 z-20 w-48 rounded-2xl border border-border bg-card p-1 shadow-soft">
                <p className="px-3 py-2 text-xs font-semibold text-muted-foreground">
                  {user.username}
                </p>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-destructive hover:bg-muted"
                  onClick={() => {
                    clearSession();
                    router.replace("/login");
                  }}
                >
                  <LogOut size={14} /> Log out
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-x-hidden px-3 pb-6 pt-2 md:px-6 md:pb-8">
          {children}
        </div>
      </div>
    </div>
  );
}
