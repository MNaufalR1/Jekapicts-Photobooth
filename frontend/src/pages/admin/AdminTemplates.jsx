import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Save, Loader2, X } from "lucide-react";
import { api, BACKEND_URL } from "@/lib/api";

const LAYOUTS = ["strip-2", "strip-4", "grid-4", "square-1"];
const FONTS = ["Outfit", "Inter", "Playfair Display", "JetBrains Mono"];

export default function AdminTemplates() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [bgAssets, setBgAssets] = useState([]);
  const [overlayAssets, setOverlayAssets] = useState([]);
  const [form, setForm] = useState({
    name: "", description: "", layout: "strip-4",
    bg_color: "#fafafa", bg_image: null, overlay_image: null,
    text_top: "", text_bottom: "",
    font_family: "Outfit", text_color: "#0a0a0a", accent_color: "#7c3aed",
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/templates");
      setItems(data);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    api.get("/assets", { params: { kind: "template_bg" } }).then(({ data }) => setBgAssets(data)).catch(() => {});
    api.get("/assets", { params: { kind: "overlay" } }).then(({ data }) => setOverlayAssets(data)).catch(() => {});
  }, []);

  const save = async () => {
    if (!form.name) return;
    setCreating(true);
    try {
      await api.post("/templates", form);
      setForm({ ...form, name: "", description: "", text_top: "", text_bottom: "", bg_image: null, overlay_image: null });
      load();
    } finally { setCreating(false); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete template?")) return;
    try { await api.delete(`/templates/${id}`); load(); } catch (e) { alert(e?.response?.data?.detail || "Failed"); }
  };

  return (
    <div data-testid="admin-templates-page">
      <div className="mb-8">
        <div className="label-mono mb-2">Library</div>
        <h1 className="text-3xl md:text-4xl font-display tracking-tight">Templates</h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl border bg-card p-6">
          <div className="font-display text-lg mb-4">Create new</div>
          <div className="space-y-3">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" data-testid="tmpl-name" className="w-full h-11 px-3 rounded-xl border bg-background text-sm" />
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" className="w-full h-11 px-3 rounded-xl border bg-background text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.layout} onChange={(e) => setForm({ ...form, layout: e.target.value })} className="h-11 px-3 rounded-xl border bg-background text-sm">
                {LAYOUTS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
              <select value={form.font_family} onChange={(e) => setForm({ ...form, font_family: e.target.value })} className="h-11 px-3 rounded-xl border bg-background text-sm">
                {FONTS.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <input value={form.text_top} onChange={(e) => setForm({ ...form, text_top: e.target.value })} placeholder="Top text" className="w-full h-11 px-3 rounded-xl border bg-background text-sm" />
            <input value={form.text_bottom} onChange={(e) => setForm({ ...form, text_bottom: e.target.value })} placeholder="Bottom text" className="w-full h-11 px-3 rounded-xl border bg-background text-sm" />
            <div className="grid grid-cols-3 gap-2 items-center">
              <label className="text-xs label-mono">BG</label>
              <input type="color" value={form.bg_color} onChange={(e) => setForm({ ...form, bg_color: e.target.value })} className="w-full h-11 rounded-xl" />
              <span className="text-xs font-mono">{form.bg_color}</span>
              <label className="text-xs label-mono">Text</label>
              <input type="color" value={form.text_color} onChange={(e) => setForm({ ...form, text_color: e.target.value })} className="w-full h-11 rounded-xl" />
              <span className="text-xs font-mono">{form.text_color}</span>
              <label className="text-xs label-mono">Accent</label>
              <input type="color" value={form.accent_color} onChange={(e) => setForm({ ...form, accent_color: e.target.value })} className="w-full h-11 rounded-xl" />
              <span className="text-xs font-mono">{form.accent_color}</span>
            </div>

            {/* Background image picker */}
            {bgAssets.length > 0 && (
              <div>
                <div className="label-mono text-[10px] mb-1.5 mt-2">Background image (optional)</div>
                <div className="grid grid-cols-5 gap-2 max-h-40 overflow-y-auto">
                  <button type="button" onClick={() => setForm({ ...form, bg_image: null })} className={`aspect-square rounded-lg border-2 text-[10px] flex items-center justify-center ${!form.bg_image ? "ring-2 ring-brand-violet" : ""}`}>None</button>
                  {bgAssets.map((a) => {
                    const src = `${BACKEND_URL}${a.url}`;
                    return (
                      <button type="button" key={a.id} onClick={() => setForm({ ...form, bg_image: src })} data-testid={`tmpl-bg-${a.id}`} className={`aspect-square rounded-lg overflow-hidden border-2 ${form.bg_image === src ? "ring-2 ring-brand-violet" : ""}`}>
                        <img src={src} alt={a.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── BARU: Overlay image picker ─────────────────────────────────── */}
            {overlayAssets.length > 0 && (
              <div>
                <div className="label-mono text-[10px] mb-1.5 mt-2">Template Overlay (frame PNG transparan)</div>
                <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, overlay_image: null })}
                    className={`aspect-square rounded-lg border-2 text-[10px] flex items-center justify-center ${!form.overlay_image ? "ring-2 ring-brand-violet" : ""}`}
                  >
                    None
                  </button>
                  {overlayAssets.map((a) => {
                    const src = `${BACKEND_URL}${a.url}`;
                    return (
                      <button
                        type="button"
                        key={a.id}
                        onClick={() => setForm({ ...form, overlay_image: src })}
                        className={`aspect-square rounded-lg overflow-hidden border-2 ${form.overlay_image === src ? "ring-2 ring-brand-violet" : ""}`}
                      >
                        <img src={src} alt={a.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
                {/* Indikator overlay yang dipilih */}
                {form.overlay_image && (
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground px-1">
                    <span>✓ Frame dipilih</span>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, overlay_image: null })}
                      className="flex items-center gap-1 hover:text-destructive transition-colors"
                    >
                      <X className="w-3 h-3" /> Hapus
                    </button>
                  </div>
                )}
              </div>
            )}
            {/* ─────────────────────────────────────────────────────────────────── */}

            <button onClick={save} disabled={creating || !form.name} data-testid="tmpl-create-btn" className="w-full h-11 rounded-xl gradient-bg text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60">
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Create template
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          {loading ? <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /> : (
            <div className="grid sm:grid-cols-2 gap-4">
              {items.map((t, i) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="rounded-3xl border p-3 group" style={{ background: t.bg_color }}
                  data-testid={`admin-tmpl-${i}`}
                >
                  <div className="aspect-[3/4] rounded-2xl flex flex-col p-3 gap-1.5">
                    <div className="text-[9px] uppercase tracking-widest text-center font-semibold opacity-70" style={{ color: t.text_color }}>{t.text_top || t.name}</div>
                    <div className={`flex-1 grid gap-1.5 ${t.layout === "grid-4" ? "grid-cols-2 grid-rows-2" : t.layout === "square-1" ? "" : t.layout === "strip-2" ? "grid-rows-2" : "grid-rows-4"}`}>
                      {Array.from({ length: t.layout === "square-1" ? 1 : t.layout === "strip-2" ? 2 : 4 }).map((_, j) => <div key={j} className="rounded-md bg-gradient-to-br from-zinc-400/70 to-zinc-700/70" />)}
                    </div>
                    <div className="text-[9px] text-center opacity-70" style={{ color: t.text_color }}>{t.text_bottom || "Jekapicts"}</div>
                  </div>
                  <div className="mt-2 flex items-center justify-between px-1 gap-2">
                    <div className="text-sm font-medium truncate" style={{ color: t.text_color }}>
                      {t.name}
                      {t.is_preset && <span className="ml-1 text-[10px] uppercase opacity-60">preset</span>}
                      {/* ── BARU: badge kalau template punya overlay ── */}
                      {t.overlay_image && <span className="ml-1 text-[10px] uppercase opacity-60 text-green-500">● frame</span>}
                    </div>
                    {!t.is_preset && (
                      <button onClick={() => remove(t.id)} className="w-7 h-7 rounded-lg bg-foreground/10 hover:bg-destructive hover:text-white flex items-center justify-center">
                        <Trash2 className="w-3.5 h-3.5" style={{ color: t.text_color }} />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}