"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CaretLeft,
  ChartBar,
  CheckSquare,
  ClipboardText,
  Flag,
  List,
  Megaphone,
  PaperPlaneTilt,
  Plus,
  SignOut,
  SquaresFour,
  Users,
} from "@phosphor-icons/react";

import {
  SidebarIcon,
  type SidebarIconComponent,
} from "@/components/icons/SidebarIcon";
import { AdminPageLoading } from "@/components/AdminPageLoading";
import { Toaster } from "@/components/ui/sonner";
import {
  api,
  clearSession,
  validateAdminSession,
  type AdminUser,
} from "@/lib/adminClient";
import { cn } from "@/lib/utils";

const NAVY = "#162B5A";
const ICON_IDLE = "#9AA3B2";
/** Persists preferred desktop mode: "1" = icon rail, "0" = pinned open. */
const SIDEBAR_RAIL_KEY = "ew_iec_sidebar_collapsed";

const NAV_GROUPS: {
  label: string;
  items: { href: string; label: string; icon: SidebarIconComponent }[];
}[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: SquaresFour },
      { href: "/admin/results", label: "Results", icon: ChartBar },
      { href: "/admin/publish", label: "Publish results", icon: PaperPlaneTilt },
    ],
  },
  {
    label: "Manage",
    items: [
      { href: "/admin/elections", label: "Elections", icon: CheckSquare },
      { href: "/admin/parties", label: "Parties", icon: Flag },
      { href: "/admin/candidates", label: "Candidates", icon: Users },
      { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    ],
  },
  {
    label: "System",
    items: [{ href: "/admin/audit", label: "Audit logs", icon: ClipboardText }],
  },
];

function persistRailMode(rail: boolean) {
  try {
    localStorage.setItem(SIDEBAR_RAIL_KEY, rail ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  /** Desktop preferred: icon rail (hover expands temporarily). */
  const [railMode, setRailMode] = useState(false);
  /** Temporary expand while pointer is over the rail. */
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [electionLabel, setElectionLabel] = useState("Live election");
  const menuRef = useRef<HTMLDivElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      setRailMode(localStorage.getItem(SIDEBAR_RAIL_KEY) === "1");
    } catch {
      /* ignore */
    }
    void (async () => {
      try {
        const u = await validateAdminSession();
        if (cancelled) return;
        if (!u) {
          router.replace("/login");
          setSessionChecked(true);
          return;
        }
        setUser(u);
        setSessionError(null);
        setSessionChecked(true);
      } catch (err) {
        if (cancelled) return;
        setSessionError(
          err instanceof Error ? err.message : "Could not verify session",
        );
        setSessionChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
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

  useEffect(() => {
    return () => {
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    };
  }, []);

  /** Visually expanded: pinned open, or rail with hover peek. */
  const expanded = !railMode || hovered;

  function onRailEnter() {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    if (railMode) setHovered(true);
  }

  function onRailLeave() {
    if (!railMode) return;
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    // Short delay so moving onto the peek panel / arrow doesn't flicker shut.
    leaveTimer.current = setTimeout(() => setHovered(false), 120);
  }

  function onArrowClick() {
    if (railMode) {
      // Hover peek → pin permanently open.
      setRailMode(false);
      setHovered(false);
      persistRailMode(false);
      return;
    }
    // Pinned open → collapse to rail.
    setRailMode(true);
    setHovered(false);
    persistRailMode(true);
  }

  if (!sessionChecked || !user) {
    return (
      <div className="min-h-screen bg-background">
        <AdminPageLoading label={sessionError ?? "Loading…"} />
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

  const showLabels = expanded;
  const peeking = railMode && hovered;

  return (
    <div className="min-h-screen bg-background">
      {sidebarOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] md:hidden"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Fixed viewport sidebar — never scrolls with page content */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 transition-[width,transform] duration-300 ease-out md:translate-x-0",
          // Reserved rail width when minimized so hover peek overlays content.
          railMode ? "w-[240px] md:w-[72px]" : "w-[240px]",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
        onMouseEnter={onRailEnter}
        onMouseLeave={onRailLeave}
      >
        <aside
          className={cn(
            "flex h-full flex-col overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width,box-shadow] duration-300 ease-out",
            peeking
              ? "w-[240px] shadow-[8px_0_24px_rgba(15,23,42,0.08)]"
              : "w-full",
          )}
        >
          <div
            className={cn(
              "flex shrink-0 items-center pb-2 pt-4",
              showLabels ? "gap-2 px-3" : "justify-center px-2",
            )}
          >
            <div className="grid h-11 w-11 shrink-0 place-content-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" className="h-10 w-10 object-contain" />
            </div>
            <div
              className={cn(
                "min-w-0 flex-1 overflow-hidden transition-[opacity,max-width] duration-300",
                showLabels
                  ? "max-w-[160px] opacity-100"
                  : "pointer-events-none max-w-0 opacity-0",
              )}
            >
              <p className="truncate text-base font-extrabold tracking-tight text-foreground">
                {unitCode} IEC
              </p>
              <p className="truncate text-[11px] font-medium text-muted-foreground/80">
                {electionLabel}
              </p>
            </div>
            {/* Arrow only when expanded (peek or pinned) — never on bare rail */}
            {showLabels ? (
              <button
                type="button"
                onClick={onArrowClick}
                aria-label={
                  railMode ? "Keep sidebar open" : "Collapse sidebar"
                }
                aria-expanded={!railMode}
                className="hidden h-7 w-7 shrink-0 place-content-center rounded-full border border-border bg-white text-[#64748B] shadow-sm transition hover:bg-muted hover:text-foreground md:grid"
              >
                <SidebarIcon icon={CaretLeft} size={14} color="currentColor" />
              </button>
            ) : null}
          </div>

          <nav className="sidebar-scroll min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto pb-4 pt-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                {showLabels ? (
                  <p className="mb-1.5 px-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9AA3B2]">
                    {group.label}
                  </p>
                ) : (
                  <div className="mx-auto mb-1.5 h-px w-8 bg-border/80" />
                )}
                <ul className="space-y-1">
                  {group.items.map((link) => {
                    const active = isActive(link.href);
                    return (
                      <li key={link.href} className="relative">
                        {active && showLabels ? (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute left-0 top-1/2 z-10 h-8 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[1px_0_0_rgba(22,43,90,0.06)]"
                            style={{ backgroundColor: NAVY }}
                          />
                        ) : null}
                        <Link
                          href={link.href}
                          title={!showLabels ? link.label : undefined}
                          onClick={() => setSidebarOpen(false)}
                          className={cn(
                            "relative flex items-center transition-colors",
                            showLabels
                              ? "gap-2.5 py-2.5 pl-5 pr-3.5"
                              : "mx-2 justify-center rounded-xl px-0 py-2.5",
                            active
                              ? showLabels
                                ? "font-semibold text-[#0F172A]"
                                : "bg-[#162B5A]/10 font-semibold text-[#0F172A]"
                              : "font-medium text-[#9AA3B2] hover:bg-muted/50 hover:text-[#475569]",
                          )}
                        >
                          <SidebarIcon
                            icon={link.icon}
                            color={active ? NAVY : ICON_IDLE}
                          />
                          <span
                            className={cn(
                              "truncate text-sm leading-none transition-[opacity,max-width] duration-300",
                              showLabels
                                ? "max-w-[160px] opacity-100"
                                : "max-w-0 overflow-hidden opacity-0",
                            )}
                          >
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

          <div
            className={cn(
              "mt-auto shrink-0 border-t border-sidebar-border",
              showLabels ? "p-3" : "p-2",
            )}
          >
            <button
              type="button"
              title={!showLabels ? "Sign out" : undefined}
              className={cn(
                "flex w-full items-center text-sm font-medium text-[#9AA3B2] transition-colors hover:bg-muted/50 hover:text-destructive",
                showLabels
                  ? "gap-2.5 px-2 py-2.5"
                  : "justify-center rounded-xl px-0 py-2.5",
              )}
              onClick={() => {
                clearSession();
                setSidebarOpen(false);
                router.replace("/login");
              }}
            >
              <SidebarIcon icon={SignOut} color={ICON_IDLE} />
              <span
                className={cn(
                  "transition-[opacity,max-width] duration-300",
                  showLabels
                    ? "max-w-[120px] opacity-100"
                    : "max-w-0 overflow-hidden opacity-0",
                )}
              >
                Sign out
              </span>
            </button>
          </div>
        </aside>
      </div>

      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col transition-[padding] duration-300 ease-out",
          // Content stays on rail width while peeking so the page doesn’t jump.
          railMode ? "md:pl-[72px]" : "md:pl-[240px]",
        )}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:hidden">
          <button
            type="button"
            className="grid h-10 w-10 place-content-center rounded-2xl border border-border bg-card shadow-card"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <SidebarIcon icon={List} color={NAVY} />
          </button>
          <span className="text-xs font-bold text-muted-foreground">
            Admin Dashboard
          </span>
          <Link
            href="/admin/elections"
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-election-navy px-3 text-xs font-bold text-white shadow-card"
          >
            <SidebarIcon icon={Plus} size={16} color="currentColor" />
            Create
          </Link>
        </div>

        <div className="hidden items-center justify-end gap-2 px-6 pb-1 pt-3 md:flex">
          <Link
            href="/admin/elections"
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-election-navy px-3.5 text-sm font-bold text-white shadow-card transition hover:opacity-95"
          >
            <SidebarIcon icon={Plus} size={16} color="currentColor" />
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
                  <SidebarIcon icon={SignOut} size={16} color="currentColor" />
                  Log out
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex-1 overflow-x-hidden px-3 pb-6 pt-2 md:px-6 md:pb-8">
          {children}
        </div>
      </div>
      <Toaster />
    </div>
  );
}
