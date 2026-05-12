import React from "react";
import { NavLink, Outlet, useNavigate, Navigate } from "react-router-dom";
import { LayoutDashboard, ImageIcon, Layers, CalendarDays, LogOut, Sparkles, Loader2, Sticker } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/photos", label: "Photos", icon: ImageIcon },
  { to: "/admin/templates", label: "Templates", icon: Layers },
  { to: "/admin/assets", label: "Assets", icon: Sticker },
  { to: "/admin/events", label: "Events", icon: CalendarDays },
];

export default function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!user) return <Navigate to="/admin/login" replace />;

  return (
    <div className="min-h-screen flex" data-testid="admin-layout">
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r bg-card sticky top-0 h-screen">
        <div className="p-5 flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center"><Sparkles className="w-4 h-4 text-white" /></div>
          <div>
            <div className="font-display font-semibold tracking-tight">Jekapicts</div>
            <div className="text-[10px] label-mono">Admin</div>
          </div>
        </div>
        <nav className="px-3 flex-1 space-y-1">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <NavLink
                key={n.to} to={n.to} end={n.end}
                data-testid={`admin-nav-${n.label.toLowerCase()}`}
                className={({ isActive }) => `flex items-center gap-3 h-10 px-3 rounded-xl text-sm transition-colors ${
                  isActive ? "bg-foreground/5 dark:bg-white/10 text-foreground" : "text-muted-foreground hover:bg-foreground/5 dark:hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.6} />
                {n.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="p-3 border-t">
          <div className="px-3 py-2 text-xs">
            <div className="text-muted-foreground">Signed in</div>
            <div className="font-medium truncate">{user.email}</div>
          </div>
          <button
            onClick={async () => { navigate("/"); await logout(); }}
            data-testid="admin-logout"
            className="w-full flex items-center gap-3 h-10 px-3 rounded-xl text-sm text-muted-foreground hover:bg-foreground/5 dark:hover:bg-white/5"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-6 md:p-10">
        <Outlet />
      </main>
    </div>
  );
}
