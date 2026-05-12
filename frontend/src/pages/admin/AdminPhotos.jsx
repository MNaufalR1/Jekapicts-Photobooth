import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Download, Trash2, ExternalLink, RefreshCw, Loader2 } from "lucide-react";
import { api, BACKEND_URL } from "@/lib/api";

export default function AdminPhotos() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/photos", { params: { limit: 60 } });
      setItems(data);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const del = async (id) => {
    if (!window.confirm("Delete this photo?")) return;
    await api.delete(`/photos/${id}`);
    setItems((arr) => arr.filter((x) => x.id !== id));
  };

  return (
    <div data-testid="admin-photos-page">
      <div className="flex items-end justify-between mb-8 flex-wrap gap-3">
        <div>
          <div className="label-mono mb-2">Captures</div>
          <h1 className="text-3xl md:text-4xl font-display tracking-tight">Photos</h1>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 h-10 px-4 rounded-full border text-sm hover:bg-foreground/5">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border bg-card p-12 text-center text-muted-foreground">No photos yet.</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((p, i) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
              className="rounded-2xl border bg-card overflow-hidden group"
              data-testid={`admin-photo-${i}`}
            >
              <a href={`/share/${p.share_token}`} target="_blank" rel="noreferrer" className="block aspect-[3/4] bg-zinc-100 dark:bg-zinc-900">
                <img src={`${BACKEND_URL}/api/share/${p.share_token}/file`} alt="" className="w-full h-full object-cover" loading="lazy" />
              </a>
              <div className="p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-mono">{p.layout}</div>
                  <div className="text-muted-foreground text-[10px]">{new Date(p.created_at).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-1">
                  <a href={`${BACKEND_URL}/api/share/${p.share_token}/file?download=1`} className="w-8 h-8 rounded-lg border flex items-center justify-center hover:bg-foreground/5" title="Download">
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <a href={`/share/${p.share_token}`} target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg border flex items-center justify-center hover:bg-foreground/5" title="Open">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button onClick={() => del(p.id)} className="w-8 h-8 rounded-lg border flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground" title="Delete">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
