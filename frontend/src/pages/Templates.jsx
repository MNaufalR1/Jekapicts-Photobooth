import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Camera } from "lucide-react";
import { api } from "@/lib/api";

const layoutCounts = { "strip-2": 2, "strip-4": 4, "grid-4": 4, "square-1": 1 };

export default function Templates() {
  const [templates, setTemplates] = useState([]);

  useEffect(() => {
    api.get("/templates").then(({ data }) => setTemplates(data.filter(t => t.is_preset))).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen pt-28 pb-16 px-6 md:px-12" data-testid="templates-page">
      <div className="max-w-7xl mx-auto">
        <div className="mb-12 text-center">
          <div className="label-mono mb-3">Photostrip Library</div>
          <h1 className="text-4xl md:text-5xl font-display tracking-tight">Beautiful templates</h1>
          <p className="text-muted-foreground mt-3 max-w-lg mx-auto">Pick a starting point. You can fully customize text, colors, stickers, and background later.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {templates.map((t, i) => {
            const cnt = layoutCounts[t.layout] || 4;
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className="rounded-3xl border p-3 hover:-translate-y-1 transition-transform"
                style={{ background: t.bg_color }}
                data-testid={`templates-page-card-${i}`}
              >
                <div className="aspect-[3/4] rounded-2xl flex flex-col p-3 gap-1.5">
                  <div className="text-[9px] uppercase tracking-widest text-center font-semibold opacity-70" style={{ color: t.text_color }}>
                    {t.text_top || t.name}
                  </div>
                  <div className={`flex-1 grid gap-1.5 ${t.layout === "grid-4" ? "grid-cols-2 grid-rows-2" : t.layout === "square-1" ? "" : t.layout === "strip-2" ? "grid-rows-2" : "grid-rows-4"}`}>
                    {Array.from({ length: cnt }).map((_, j) => (
                      <div key={j} className="rounded-lg bg-gradient-to-br from-zinc-400/70 to-zinc-700/70" />
                    ))}
                  </div>
                  <div className="text-[9px] text-center opacity-70" style={{ color: t.text_color }}>{t.text_bottom || "Jekapicts"}</div>
                </div>
                <div className="mt-3 px-1 flex items-center justify-between gap-2">
                  <div className="text-sm font-medium truncate" style={{ color: t.text_color }}>{t.name}</div>
                  <Link to="/start" className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-full bg-foreground text-background text-xs font-medium">
                    <Camera className="w-3 h-3" /> Use
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
