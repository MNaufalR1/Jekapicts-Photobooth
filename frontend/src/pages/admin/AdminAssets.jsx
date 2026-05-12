import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Upload, Trash2, Loader2, ImageIcon, Palette } from "lucide-react";
import { api, BACKEND_URL } from "@/lib/api";

const KINDS = [
  { id: "decoration", label: "Decorations (PNG stickers)", icon: ImageIcon, hint: "Transparent PNGs that users can drag onto their photostrip." },
  { id: "template_bg", label: "Template backgrounds", icon: Palette, hint: "Photostrip background images. Users select from the Editor." },
];

export default function AdminAssets() {
  const [activeKind, setActiveKind] = useState("decoration");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/assets", { params: { kind: activeKind } });
      setItems(data);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [activeKind]); // eslint-disable-line react-hooks/exhaustive-deps

  const onUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("kind", activeKind);
        fd.append("name", file.name);
        await api.post("/assets", fd, { headers: { "Content-Type": "multipart/form-data" } });
      }
      load();
    } catch (e) {
      alert("Upload failed: " + (e?.response?.data?.detail || e.message));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete asset?")) return;
    await api.delete(`/assets/${id}`);
    load();
  };

  const active = KINDS.find(k => k.id === activeKind);

  return (
    <div data-testid="admin-assets-page">
      <div className="mb-8">
        <div className="label-mono mb-2">Library</div>
        <h1 className="text-3xl md:text-4xl font-display tracking-tight">Assets</h1>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {KINDS.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.id}
              onClick={() => setActiveKind(k.id)}
              data-testid={`asset-kind-${k.id}`}
              className={`inline-flex items-center gap-2 h-10 px-4 rounded-full border text-sm font-medium transition-all ${
                activeKind === k.id ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {k.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-3xl border bg-card p-6 mb-6 flex flex-col md:flex-row items-start md:items-center gap-3">
        <div className="flex-1">
          <div className="font-medium">Upload {active?.label}</div>
          <div className="text-sm text-muted-foreground mt-1">{active?.hint}</div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          onChange={onUpload}
          className="hidden"
          data-testid="asset-file-input"
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          data-testid="asset-upload-button"
          className="inline-flex items-center gap-2 h-11 px-5 rounded-2xl gradient-bg text-white text-sm font-medium disabled:opacity-60"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {uploading ? "Uploading..." : "Upload files"}
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border bg-card p-12 text-center text-muted-foreground">
          No {activeKind === "decoration" ? "decorations" : "background images"} yet. Upload your first one.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((a, i) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              className="rounded-2xl border bg-card overflow-hidden group relative"
              data-testid={`asset-${a.id}`}
            >
              <div className={`aspect-square ${activeKind === "decoration" ? "bg-[repeating-conic-gradient(#f4f4f5_0%_25%,#e4e4e7_0%_50%)] bg-[size:16px_16px]" : "bg-zinc-100 dark:bg-zinc-900"} flex items-center justify-center p-2`}>
                <img src={`${BACKEND_URL}${a.url}`} alt={a.name} className="max-w-full max-h-full object-contain" loading="lazy" />
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <div className="text-xs truncate" title={a.name}>{a.name}</div>
                <button onClick={() => remove(a.id)} className="w-7 h-7 rounded-lg border hover:bg-destructive hover:text-white flex items-center justify-center shrink-0">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
