import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, Moon, Sun, LayoutDashboard, Sparkles, Menu, X } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";

export default function Navbar() {
  const { theme, toggle } = useTheme();
  const { user } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Hide navbar on fullscreen camera, share page & admin
  if (
    location.pathname.startsWith("/booth") ||
    location.pathname.startsWith("/share") ||
    location.pathname.startsWith("/admin")
  ) return null;

  const links = [
    { to: "/", label: "Home" },
    { to: "/templates", label: "Templates" },
    { to: "/gallery", label: "Gallery" },
  ];

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-5xl"
    >
      <nav className="glass rounded-full pl-6 pr-3 py-2.5 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5" data-testid="navbar-logo">
          <div className="relative w-7 h-7 rounded-lg gradient-bg flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" strokeWidth={2} />
          </div>
          <span className="font-display font-semibold text-lg tracking-tight">Jekapicts</span>
        </Link>

        <div className="hidden md:flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              data-testid={`nav-link-${l.label.toLowerCase()}`}
              className={`px-4 py-1.5 text-sm rounded-full transition-colors ${
                location.pathname === l.to
                  ? "bg-foreground/5 dark:bg-white/10 text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={toggle}
            data-testid="theme-toggle"
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-full hover:bg-foreground/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
          </button>
          {user ? (
            <Link
              to="/admin"
              data-testid="nav-admin-link"
              className="w-9 h-9 rounded-full hover:bg-foreground/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
              title="Admin Dashboard"
            >
              <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} />
            </Link>
          ) : (
            <Link
              to="/admin/login"
              data-testid="nav-admin-login"
              className="hidden sm:inline-flex px-3 h-9 rounded-full hover:bg-foreground/5 dark:hover:bg-white/10 items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Admin
            </Link>
          )}
          <Link
            to="/start"
            data-testid="nav-launch-booth"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full gradient-bg text-white text-sm font-medium shadow-lg shadow-brand-violet/20 hover:shadow-brand-violet/40 transition-shadow"
          >
            <Camera className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Launch</span>
          </Link>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            data-testid="navbar-mobile-toggle"
            aria-label="Toggle menu"
            className="md:hidden w-9 h-9 rounded-full hover:bg-foreground/5 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden mt-2 glass rounded-3xl p-2"
            data-testid="navbar-mobile-menu"
          >
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMobileOpen(false)}
                data-testid={`nav-mobile-link-${l.label.toLowerCase()}`}
                className={`block px-4 py-3 text-sm rounded-2xl transition-colors ${
                  location.pathname === l.to ? "bg-foreground/5 dark:bg-white/10" : "hover:bg-foreground/5 dark:hover:bg-white/5"
                }`}
              >
                {l.label}
              </Link>
            ))}
            <Link
              to="/admin/login"
              onClick={() => setMobileOpen(false)}
              data-testid="nav-mobile-link-admin"
              className="block px-4 py-3 text-sm rounded-2xl hover:bg-foreground/5 dark:hover:bg-white/5"
            >
              Admin
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
