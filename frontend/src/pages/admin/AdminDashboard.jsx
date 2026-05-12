import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Layers, CalendarDays, Printer, Download, Database } from "lucide-react";
import { api } from "@/lib/api";

function bytesToHuman(b) {
  if (!b) return "0 B";
  const units = ["B","KB","MB","GB"];
  let i = 0; let n = b;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${units[i]}`;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/stats").then(({ data }) => setStats(data)).catch(() => {});
  }, []);

  const cards = [
    { label: "Photos today", value: stats?.today_photos ?? "—", icon: Camera, accent: "from-violet-500 to-blue-500" },
    { label: "Total photos", value: stats?.total_photos ?? "—", icon: Camera, accent: "from-blue-500 to-cyan-500" },
    { label: "Total prints", value: stats?.total_prints ?? "—", icon: Printer, accent: "from-pink-500 to-rose-500" },
    { label: "Downloads", value: stats?.total_downloads ?? "—", icon: Download, accent: "from-emerald-500 to-teal-500" },
    { label: "Templates", value: stats?.total_templates ?? "—", icon: Layers, accent: "from-amber-500 to-orange-500" },
    { label: "Events", value: stats?.total_events ?? "—", icon: CalendarDays, accent: "from-indigo-500 to-purple-500" },
  ];

  const max7 = Math.max(1, ...(stats?.last_7_days?.map(d => d.count) || [0]));

  return (
    <div data-testid="admin-dashboard">
      <div className="flex items-end justify-between mb-8 flex-wrap gap-3">
        <div>
          <div className="label-mono mb-2">Overview</div>
          <h1 className="text-3xl md:text-4xl font-display tracking-tight">Dashboard</h1>
        </div>
        <div className="text-sm text-muted-foreground">Welcome back</div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        {cards.map((c, i) => {
          const Icon = c.icon;
          return (
            <motion.div
              key={c.label}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="rounded-3xl border bg-card p-5 relative overflow-hidden"
              data-testid={`stat-card-${i}`}
            >
              <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${c.accent} opacity-10 blur-2xl`} />
              <div className="relative">
                <div className="w-10 h-10 rounded-2xl bg-foreground/5 dark:bg-white/5 border flex items-center justify-center mb-4">
                  <Icon className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div className="text-xs label-mono mb-1">{c.label}</div>
                <div className="text-3xl font-display font-medium tracking-tight">{c.value}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-3xl border bg-card p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="label-mono">Last 7 days</div>
              <div className="text-lg font-display font-medium">Photo activity</div>
            </div>
          </div>
          <div className="flex items-end gap-3 h-40">
            {(stats?.last_7_days || []).map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full flex-1 flex items-end">
                  <motion.div
                    initial={{ height: 0 }} animate={{ height: `${(d.count / max7) * 100}%` }}
                    transition={{ duration: 0.7, delay: i * 0.05 }}
                    className="w-full rounded-t-xl gradient-bg min-h-[6px]"
                    title={`${d.count}`}
                  />
                </div>
                <div className="text-xs text-muted-foreground">{d.date}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border bg-card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-2xl border flex items-center justify-center"><Database className="w-4 h-4" strokeWidth={1.5} /></div>
            <div>
              <div className="label-mono">Storage</div>
              <div className="text-lg font-display font-medium">{bytesToHuman(stats?.storage_bytes || 0)}</div>
            </div>
          </div>
          <div className="text-sm text-muted-foreground leading-relaxed">
            Photos are stored on the Emergent object cloud. Soft-deleted photos are excluded from listings but stay in storage until purged.
          </div>
        </div>
      </div>
    </div>
  );
}
