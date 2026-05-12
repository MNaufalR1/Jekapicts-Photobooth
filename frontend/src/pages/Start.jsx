import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Camera, ArrowRight, Hash, Sparkles, Calendar } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/contexts/SessionContext";

export default function Start() {
  const navigate = useNavigate();
  const { setTemplate, setEvent, reset } = useSession();
  const [templates, setTemplates] = useState([]);
  const [selected, setSelected] = useState(null);
  const [sessionCode, setSessionCode] = useState("");
  const [eventInfo, setEventInfo] = useState(null);
  const [codeError, setCodeError] = useState("");
  const [count, setCount] = useState(4);
  const [mediaType, setMediaType] = useState("image"); // image|gif|video

  useEffect(() => {
    api.get("/templates").then(({ data }) => {
      const items = data.filter(t => t.is_preset || !t.name?.startsWith("TEST_"));
      setTemplates(items);
      const preset = items.find(t => t.is_preset);
      if (preset) setSelected(preset);
    }).catch(() => {});
  }, []);

  const verifyCode = async () => {
    setCodeError("");
    if (!sessionCode.trim()) { setEventInfo(null); return; }
    try {
      const { data } = await api.get(`/events/code/${sessionCode.trim().toUpperCase()}`);
      setEventInfo(data);
    } catch (e) {
      setEventInfo(null);
      setCodeError("Session not found");
    }
  };

  const start = () => {
    if (!selected) return;
    reset();
    setTemplate(selected);
    setEvent(eventInfo);
    navigate(`/booth?count=${count}&mode=${mediaType}`);
  };

  const layoutCounts = {
    "strip-2": 2, "strip-4": 4, "grid-4": 4, "square-1": 1,
  };

  return (
    <div className="relative min-h-screen pt-28 pb-20 px-6 md:px-12 max-w-7xl mx-auto" data-testid="start-page">
      <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 w-[900px] h-[600px] ambient-glow opacity-50 blur-3xl" />

      <div className="relative grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <div className="label-mono mb-3">Step 01</div>
          <h1 className="text-4xl md:text-5xl tracking-tight font-medium mb-3">Pick your photostrip</h1>
          <p className="text-muted-foreground mb-8 max-w-lg">Choose a layout and aesthetic. You can still tweak text and stickers later in the editor.</p>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {templates.map((t) => {
              const isActive = selected?.id === t.id;
              const cnt = layoutCounts[t.layout] || 4;
              return (
                <motion.button
                  key={t.id}
                  onClick={() => { setSelected(t); setCount(cnt); }}
                  whileHover={{ y: -3 }}
                  data-testid={`template-option-${t.id}`}
                  className={`relative text-left rounded-3xl border p-3 transition-all ${
                    isActive ? "ring-2 ring-brand-violet shadow-xl shadow-brand-violet/20" : "hover:border-foreground/30"
                  }`}
                  style={{ background: t.bg_color }}
                >
                  <div className="aspect-[3/4] rounded-2xl flex flex-col p-2 gap-1.5">
                    <div className="text-[8px] uppercase tracking-widest text-center opacity-70" style={{ color: t.text_color }}>
                      {t.text_top || t.name}
                    </div>
                    <div className={`flex-1 grid gap-1 ${t.layout === "grid-4" ? "grid-cols-2 grid-rows-2" : t.layout === "square-1" ? "" : t.layout === "strip-2" ? "grid-rows-2" : "grid-rows-4"}`}>
                      {Array.from({ length: cnt }).map((_, j) => (
                        <div key={j} className="rounded-md bg-gradient-to-br from-zinc-400/70 to-zinc-700/70" />
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 px-1 pb-1 flex items-center justify-between">
                    <div className="text-xs font-medium truncate" style={{ color: t.text_color }}>{t.name}</div>
                    <div className="text-[10px] opacity-60 uppercase tracking-widest" style={{ color: t.text_color }}>{t.layout}</div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-6">
            <div className="rounded-3xl border bg-card p-6">
              <div className="label-mono mb-3">Step 02 · Capture mode</div>
              <div className="grid grid-cols-3 gap-2 mb-6">
                <button
                  onClick={() => setMediaType("image")}
                  data-testid="mode-image"
                  className={`h-12 rounded-2xl border text-sm font-medium transition-all ${mediaType === "image" ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5 dark:hover:bg-white/5"}`}
                >Photo Strip</button>
                <button
                  onClick={() => setMediaType("gif")}
                  data-testid="mode-gif"
                  className={`h-12 rounded-2xl border text-sm font-medium transition-all ${mediaType === "gif" ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5 dark:hover:bg-white/5"}`}
                >GIF / Boomerang</button>
                <button
                  onClick={() => setMediaType("video")}
                  data-testid="mode-video"
                  className={`h-12 rounded-2xl border text-sm font-medium transition-all ${mediaType === "video" ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5 dark:hover:bg-white/5"}`}
                >Video Greeting</button>
              </div>

              <div className="label-mono mb-2">Number of shots</div>
              <div className="grid grid-cols-4 gap-2 mb-6">
                {[1,2,3,4].map((n) => (
                  <button
                    key={n}
                    onClick={() => setCount(n)}
                    data-testid={`count-${n}`}
                    className={`h-11 rounded-xl border text-sm font-medium transition-all ${count === n ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5 dark:hover:bg-white/5"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div className="label-mono mb-2">Session code (optional)</div>
              <div className="flex gap-2 mb-1">
                <div className="relative flex-1">
                  <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    value={sessionCode}
                    onChange={(e) => setSessionCode(e.target.value.toUpperCase())}
                    onBlur={verifyCode}
                    placeholder="Jekapicts"
                    data-testid="session-code-input"
                    className="w-full h-11 pl-10 pr-3 rounded-xl border bg-background outline-none focus:ring-2 focus:ring-brand-violet/30 text-sm uppercase tracking-widest"
                  />
                </div>
                <button onClick={verifyCode} data-testid="verify-code-btn" className="h-11 px-4 rounded-xl border text-sm hover:bg-foreground/5 dark:hover:bg-white/5">Verify</button>
              </div>
              {codeError && <div className="text-xs text-destructive mt-1">{codeError}</div>}
              {eventInfo && (
                <div className="mt-2 p-3 rounded-xl bg-emerald-500/10 text-sm flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span className="font-medium">{eventInfo.name}</span>
                </div>
              )}
            </div>

            <motion.button
              onClick={start}
              disabled={!selected}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              data-testid="launch-booth-button"
              className="w-full h-14 rounded-2xl gradient-bg text-white font-medium shadow-xl shadow-brand-violet/30 hover:shadow-brand-violet/50 transition-shadow disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Camera className="w-5 h-5" /> Launch Photobooth <ArrowRight className="w-5 h-5" />
            </motion.button>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sparkles className="w-3 h-3" /> Tip: browser will ask for camera access. Allow it to start.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
