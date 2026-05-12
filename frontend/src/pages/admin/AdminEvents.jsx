import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Loader2, Copy, Check } from "lucide-react";
import { api } from "@/lib/api";

export default function AdminEvents() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(null);

  const load = async () => {
    setLoading(true);
    try { const { data } = await api.get("/events"); setItems(data); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!name) return;
    setBusy(true);
    try { await api.post("/events", { name, description: desc }); setName(""); setDesc(""); load(); }
    finally { setBusy(false); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete event?")) return;
    await api.delete(`/events/${id}`); load();
  };

  const copy = async (code) => {
    await navigator.clipboard.writeText(code);
    setCopied(code); setTimeout(() => setCopied(null), 1500);
  };

  return (
    <div data-testid="admin-events-page">
      <div className="mb-8">
        <div className="label-mono mb-2">Sessions</div>
        <h1 className="text-3xl md:text-4xl font-display tracking-tight">Events</h1>
      </div>

      <div className="rounded-3xl border bg-card p-5 mb-6 flex flex-col md:flex-row gap-3">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Event name (e.g. Sarah & Tom Wedding)" data-testid="event-name" className="flex-1 h-11 px-3 rounded-xl border bg-background text-sm" />
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" className="flex-1 h-11 px-3 rounded-xl border bg-background text-sm" />
        <button onClick={create} disabled={!name || busy} data-testid="event-create-btn" className="h-11 px-5 rounded-xl gradient-bg text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} New event
        </button>
      </div>

      {loading ? <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /> : (
        <div className="rounded-3xl border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-foreground/[0.02] dark:bg-white/[0.02]">
              <tr className="text-left">
                <th className="p-4 font-medium">Name</th>
                <th className="p-4 font-medium">Code</th>
                <th className="p-4 font-medium">Photos</th>
                <th className="p-4 font-medium">Created</th>
                <th className="p-4 font-medium w-10"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((e, i) => (
                <motion.tr key={e.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-t" data-testid={`admin-event-${i}`}>
                  <td className="p-4">
                    <div className="font-medium">{e.name}</div>
                    <div className="text-xs text-muted-foreground">{e.description}</div>
                  </td>
                  <td className="p-4">
                    <button onClick={() => copy(e.session_code)} className="inline-flex items-center gap-2 px-3 h-8 rounded-lg border font-mono text-xs hover:bg-foreground/5">
                      {e.session_code}
                      {copied === e.session_code ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </td>
                  <td className="p-4">{e.photo_count}</td>
                  <td className="p-4 text-muted-foreground">{new Date(e.created_at).toLocaleDateString()}</td>
                  <td className="p-4">
                    <button onClick={() => remove(e.id)} className="w-8 h-8 rounded-lg border hover:bg-destructive hover:text-white flex items-center justify-center">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
