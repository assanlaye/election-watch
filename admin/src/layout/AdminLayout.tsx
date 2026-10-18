import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Flag,
  BarChart3,
  Settings,
  Megaphone,
  ScrollText,
  Building2,
  LogOut,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import type { AdminRole } from "../lib/api";

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: AdminRole[];
};

const navItems: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["superadmin", "polling_officer"] },
  { to: "/candidates", label: "Candidates", icon: Users, roles: ["superadmin"] },
  { to: "/parties", label: "Parties / Camps", icon: Flag, roles: ["superadmin"] },
  { to: "/votes", label: "Vote Data", icon: BarChart3, roles: ["superadmin", "polling_officer"] },
  { to: "/operations", label: "Operations", icon: Building2, roles: ["superadmin"] },
  { to: "/users", label: "User management", icon: Users, roles: ["superadmin"] },
  { to: "/announcements", label: "Announcements", icon: Megaphone, roles: ["superadmin", "polling_officer"] },
  { to: "/audit-logs", label: "Audit logs", icon: ScrollText, roles: ["superadmin"] },
  { to: "/settings", label: "Settings", icon: Settings, roles: ["superadmin", "polling_officer"] },
];

export function AdminLayout() {
  const { session, logout } = useAuth();
  const role: AdminRole = session?.role ?? "polling_officer";
  const items = navItems.filter((item) => item.roles.includes(role));

  return (
    <div className="min-h-full flex">
      <aside className="w-64 shrink-0 bg-navy text-white flex flex-col">
        <div className="px-5 py-6 border-b border-white/10">
          <p className="text-xs uppercase tracking-wider text-white/60">Admin</p>
          <h1 className="text-lg font-bold mt-1">Election Command Center</h1>
          <p className="text-xs text-white/70 mt-2">
            {session?.username} · {session?.role}
          </p>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-white/15 text-white"
                    : "text-white/75 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => void logout()}
          className="m-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/80 hover:bg-white/10"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
