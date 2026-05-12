import React, { useState } from "react";
import { useNavigate, Link, Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogIn, Loader2, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiErrorDetail } from "@/lib/api";

export default function AdminLogin() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@admin.com");
  const [password, setPassword] = useState("admin123");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/admin" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate("/admin");
    } catch (ex) {
      setErr(formatApiErrorDetail(ex?.response?.data?.detail) || ex.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden" data-testid="admin-login-page">
      <div className="pointer-events-none absolute inset-0 ambient-glow opacity-50 blur-3xl" />
      <Link to="/" className="absolute top-6 left-6 inline-flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg gradient-bg flex items-center justify-center"><Sparkles className="w-4 h-4 text-white" /></div>
        <span className="font-display font-semibold tracking-tight">Jekapicts</span>
      </Link>

      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative w-full max-w-sm">
        <div className="rounded-3xl border bg-card p-8">
          <div className="label-mono mb-2">Admin access</div>
          <h1 className="text-3xl font-display tracking-tight mb-1">Welcome back</h1>
          <p className="text-sm text-muted-foreground mb-6">Sign in to manage your booth.</p>

          <form onSubmit={onSubmit} className="space-y-3">
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
              placeholder="Email" data-testid="admin-email-input"
              className="w-full h-12 px-4 rounded-2xl border bg-background outline-none focus:ring-2 focus:ring-brand-violet/30 text-sm"
            />
            <input
              type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
              placeholder="Password" data-testid="admin-password-input"
              className="w-full h-12 px-4 rounded-2xl border bg-background outline-none focus:ring-2 focus:ring-brand-violet/30 text-sm"
            />
            {err && <div className="text-sm text-destructive">{err}</div>}
            <button type="submit" disabled={busy} data-testid="admin-login-submit"
              className="w-full h-12 rounded-2xl gradient-bg text-white font-medium flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              Sign in
            </button>
          </form>
          <div className="mt-5 text-xs text-muted-foreground">Default: admin@admin.com / admin123</div>
        </div>
      </motion.div>
    </div>
  );
}
