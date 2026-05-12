import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Type, Image as ImageIcon, Sticker, ChevronLeft, Download, Sparkles, Wand2, Loader2, Palette, Save, X, Layers } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { api, BACKEND_URL } from "@/lib/api";
import { composePhotostrip, encodeGif, buildBoomerangFrames } from "@/lib/photostrip";

const STICKERS = ["⭐", "❤️", "✨", "🎉", "🌸", "🎀", "🌙", "☀️", "🎂", "💍", "🥂"];
const FONTS = ["Outfit", "Inter", "Playfair Display", "JetBrains Mono"];
const BG_PALETTE = ["#ffffff", "#fafafa", "#0a0a0a", "#1e1b4b", "#fef3c7", "#fce7f3", "#dbeafe", "#dcfce7", "#f5efe6", "#0a0118"];
const ACCENTS = ["#7c3aed", "#3b82f6", "#ec4899", "#10b981", "#f59e0b", "#a78bfa", "#ef4444"];

export default function Editor() {
  const navigate = useNavigate();
  const { captures, template, setTemplate, setFinalImage, setLastUpload, event, mediaType } = useSession();
  const [textTop, setTextTop] = useState(template?.text_top || "");
  const [textBottom, setTextBottom] = useState(template?.text_bottom || "");
  const [bg, setBg] = useState(template?.bg_color || "#0a0a0a");
  const [bgImage, setBgImage] = useState(template?.bg_image || null);
  const [textColor, setTextColor] = useState(template?.text_color || "#ffffff");
  const [accent, setAccent] = useState(template?.accent_color || "#7c3aed");
  const [font, setFont] = useState(template?.font_family || "Outfit");
  const [overlays, setOverlays] = useState([]); // {id, kind:"sticker"|"text"|"image", text|src, x, y, size}
  const [busy, setBusy] = useState(false);
  const [bgRemoving, setBgRemoving] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [layout, setLayout] = useState(template?.layout || "strip-4");
  const [workingCaptures, setWorkingCaptures] = useState(captures || []);
  const [decorations, setDecorations] = useState([]);
  const [bgAssets, setBgAssets] = useState([]);

  // ── BARU: state untuk overlay / frame template ──────────────────────────
  const [overlayAssets, setOverlayAssets] = useState([]);
  const [overlayImage, setOverlayImage] = useState(template?.overlay_image || null);
  // ────────────────────────────────────────────────────────────────────────

  const canvasRef = useRef(null);

  useEffect(() => {
    if (!captures || captures.length === 0) {
      navigate("/start", { replace: true });
    }
  }, [captures, navigate]);

  // Load decoration + bg assets + overlay assets
  useEffect(() => {
    api.get("/assets", { params: { kind: "decoration" } }).then(({ data }) => setDecorations(data)).catch(() => {});
    api.get("/assets", { params: { kind: "template_bg" } }).then(({ data }) => setBgAssets(data)).catch(() => {});
    // ── BARU: load overlay assets ─────────────────────────────────────────
    api.get("/assets", { params: { kind: "overlay" } }).then(({ data }) => setOverlayAssets(data)).catch(() => {});
    // ─────────────────────────────────────────────────────────────────────
  }, []);

  // Live preview rebuild
  useEffect(() => {
    let mounted = true;
    (async () => {
      const mergedTemplate = {
        ...(template || {}),
        layout,
        bg_color: bg,
        bg_image: bgImage,
        // ── BARU: sertakan overlay_image ke preview ──────────────────────
        overlay_image: overlayImage,
        // ────────────────────────────────────────────────────────────────
        text_color: textColor,
        accent_color: accent,
        font_family: font,
        text_top: textTop,
        text_bottom: textBottom,
      };
      try {
        const data = await composePhotostrip({ captures: workingCaptures, template: mergedTemplate, mirror: false, filter: "none" });
        if (mounted) setPreviewData(data);
      } catch { /* ignore */ }
    })();
    return () => { mounted = false; };
  // ── BARU: tambahkan overlayImage ke dependency array ──────────────────
  }, [workingCaptures, template, layout, bg, bgImage, overlayImage, textColor, accent, font, textTop, textBottom]);
  // ──────────────────────────────────────────────────────────────────────

  const addSticker = (s) => {
    setOverlays((o) => [...o, { id: Date.now() + Math.random(), kind: "sticker", text: s, x: 50, y: 50, size: 48 }]);
  };

  const addText = () => {
    const t = prompt("Add custom text", "Hello");
    if (!t) return;
    setOverlays((o) => [...o, { id: Date.now() + Math.random(), kind: "text", text: t, x: 50, y: 100, size: 28 }]);
  };

  const addDecoration = (asset) => {
    const src = `${BACKEND_URL}${asset.url}`;
    setOverlays((o) => [...o, { id: Date.now() + Math.random(), kind: "image", src, x: 80, y: 80, size: 96 }]);
  };

  const removeOverlay = (id) => setOverlays((o) => o.filter((x) => x.id !== id));

  // AI Background removal — applied to each capture
  const removeBackgrounds = async () => {
    setBgRemoving(true);
    try {
      const mod = await import("@imgly/background-removal");
      const removeBg = mod.removeBackground || mod.default;
      const newCaps = [];
      for (const cap of workingCaptures) {
        const blob = await (await fetch(cap)).blob();
        const out = await removeBg(blob);
        const url = await blobToDataUrl(out);
        const finalDataUrl = await compositeOnBackground(url, accent);
        newCaps.push(finalDataUrl);
      }
      setWorkingCaptures(newCaps);
    } catch (e) {
      alert("Background removal failed: " + (e?.message || e));
    } finally {
      setBgRemoving(false);
    }
  };

  // Render final canvas with overlays baked-in
  const renderFinal = async () => {
    const baseSrc = previewData;
    if (!baseSrc) return null;
    const baseImg = await loadImage(baseSrc);
    const canvas = document.createElement("canvas");
    canvas.width = baseImg.width; canvas.height = baseImg.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(baseImg, 0, 0);
    const scaleX = canvas.width / 400;
    const scaleY = canvas.height / 600;
    for (const ov of overlays) {
      const x = ov.x * scaleX, y = ov.y * scaleY, sz = ov.size * Math.max(scaleX, scaleY);
      if (ov.kind === "sticker") {
        ctx.font = `${sz}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        ctx.textBaseline = "top";
        ctx.fillText(ov.text, x, y);
      } else if (ov.kind === "image") {
        try {
          const im = await loadImage(ov.src);
          const ratio = im.width / im.height;
          ctx.drawImage(im, x, y, sz, sz / ratio);
        } catch { /* skip */ }
      } else {
        ctx.font = `600 ${sz}px "${font}",sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textBaseline = "top";
        ctx.fillText(ov.text, x, y);
      }
    }
    return canvas.toDataURL("image/png");
  };

  const finalize = async () => {
    setBusy(true);
    try {
      let finalImg;
      let mt = mediaType || "image";
      let ext = "png";
      if (mediaType === "gif") {
        const frames = buildBoomerangFrames(workingCaptures);
        finalImg = await encodeGif(frames, { width: 480, height: 360, delay: 100, mirror: false });
        mt = "gif";
        ext = "gif";
      } else {
        finalImg = await renderFinal();
        if (!finalImg) throw new Error("Failed to render");
      }
      setFinalImage(finalImg);
      const { data } = await api.post("/photos", {
        image_data: finalImg,
        layout,
        event_id: event?.id || null,
        template_id: template?.id || null,
        media_type: mt,
        extension: ext,
      });
      setLastUpload(data);
      navigate("/result");
    } catch (e) {
      alert("Upload failed: " + (e?.response?.data?.detail || e.message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 md:px-8" data-testid="editor-page">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => navigate(-1)} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" data-testid="editor-back">
            <ChevronLeft className="w-4 h-4" /> Back to capture
          </button>
          <h1 className="text-xl md:text-2xl font-display font-medium tracking-tight">Design your photostrip</h1>
          <button
            onClick={finalize}
            disabled={busy}
            data-testid="editor-finalize-button"
            className="inline-flex items-center gap-2 h-11 px-5 rounded-full gradient-bg text-white text-sm font-medium shadow-lg shadow-brand-violet/30 disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {busy ? "Saving..." : "Generate Final"}
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Editor sidebar */}
          <aside className="lg:col-span-4 space-y-4">

            {/* Layout */}
            <div className="rounded-3xl border bg-card p-5">
              <div className="label-mono mb-3">Layout</div>
              <div className="grid grid-cols-4 gap-2">
                {["strip-2","strip-4","grid-4","square-1"].map((l) => (
                  <button
                    key={l}
                    onClick={() => setLayout(l)}
                    data-testid={`layout-${l}`}
                    className={`h-11 rounded-xl border text-xs font-medium uppercase tracking-wider transition-all ${layout===l ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5"}`}
                  >
                    {l.replace("-", " ")}
                  </button>
                ))}
              </div>
            </div>

            {/* Text */}
            <div className="rounded-3xl border bg-card p-5">
              <div className="flex items-center gap-2 label-mono mb-3"><Type className="w-3.5 h-3.5" /> Text</div>
              <input value={textTop} onChange={(e) => setTextTop(e.target.value)} placeholder="Top text (event name)" data-testid="text-top-input" className="w-full h-11 px-3 rounded-xl border bg-background text-sm mb-2 outline-none focus:ring-2 focus:ring-brand-violet/30" />
              <input value={textBottom} onChange={(e) => setTextBottom(e.target.value)} placeholder="Bottom text (date)" data-testid="text-bottom-input" className="w-full h-11 px-3 rounded-xl border bg-background text-sm mb-3 outline-none focus:ring-2 focus:ring-brand-violet/30" />
              <div className="label-mono mb-2 mt-3">Font</div>
              <div className="grid grid-cols-2 gap-2">
                {FONTS.map((f) => (
                  <button key={f} onClick={() => setFont(f)} data-testid={`font-${f}`} className={`h-10 rounded-xl border text-sm transition-all ${font===f ? "gradient-bg text-white border-transparent" : "hover:bg-foreground/5"}`} style={{ fontFamily: f }}>{f}</button>
                ))}
              </div>
            </div>

            {/* Colors + Background Image */}
            <div className="rounded-3xl border bg-card p-5">
              <div className="flex items-center gap-2 label-mono mb-3"><Palette className="w-3.5 h-3.5" /> Colors</div>
              <div className="label-mono text-[10px] mb-1.5">Background</div>
              <div className="flex flex-wrap gap-2 mb-3">
                {BG_PALETTE.map((c) => (
                  <button key={c} onClick={() => setBg(c)} data-testid={`bg-${c}`} className={`w-8 h-8 rounded-lg border-2 transition-transform ${bg===c ? "scale-110 ring-2 ring-brand-violet" : ""}`} style={{ background: c, borderColor: c === "#ffffff" ? "#e5e5e5" : c }} />
                ))}
                <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} data-testid="bg-color-picker" className="w-8 h-8 rounded-lg cursor-pointer" />
              </div>
              <div className="label-mono text-[10px] mb-1.5">Text color</div>
              <div className="flex flex-wrap gap-2 mb-3">
                {["#ffffff", "#0a0a0a", "#3f2d20", "#7c3aed", "#3b82f6"].map((c) => (
                  <button key={c} onClick={() => setTextColor(c)} className={`w-8 h-8 rounded-lg border-2 ${textColor===c ? "scale-110 ring-2 ring-brand-violet" : ""}`} style={{ background: c }} />
                ))}
                <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-8 h-8 rounded-lg cursor-pointer" />
              </div>
              <div className="label-mono text-[10px] mb-1.5">Accent</div>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((c) => (
                  <button key={c} onClick={() => setAccent(c)} className={`w-8 h-8 rounded-lg border-2 ${accent===c ? "scale-110 ring-2 ring-brand-violet" : ""}`} style={{ background: c }} />
                ))}
              </div>

              {/* Background image picker (tetap sama) */}
              {bgAssets.length > 0 && (
                <>
                  <div className="label-mono text-[10px] mt-4 mb-1.5">Background image</div>
                  <div className="grid grid-cols-3 gap-2">
                    <button onClick={() => setBgImage(null)} data-testid="bg-image-none" className={`aspect-square rounded-lg border-2 text-[10px] flex items-center justify-center ${!bgImage ? "ring-2 ring-brand-violet" : ""}`}>None</button>
                    {bgAssets.map((a) => {
                      const src = `${BACKEND_URL}${a.url}`;
                      return (
                        <button key={a.id} onClick={() => setBgImage(src)} data-testid={`bg-image-${a.id}`} className={`aspect-square rounded-lg overflow-hidden border-2 ${bgImage === src ? "ring-2 ring-brand-violet" : ""}`}>
                          <img src={src} alt={a.name} className="w-full h-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* ── BARU: Template Frame Overlay picker ───────────────────────────── */}
            {overlayAssets.length > 0 && (
              <div className="rounded-3xl border bg-card p-5">
                <div className="flex items-center gap-2 label-mono mb-1"><Layers className="w-3.5 h-3.5" /> Template Frame</div>
                <p className="text-[10px] text-muted-foreground mb-3">
                  Pilih frame template PNG transparan. Frame akan ditampilkan di atas foto.
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {/* tombol None */}
                  <button
                    onClick={() => setOverlayImage(null)}
                    className={`aspect-square rounded-lg border-2 text-[10px] flex items-center justify-center ${!overlayImage ? "ring-2 ring-brand-violet" : ""}`}
                  >
                    None
                  </button>
                  {overlayAssets.map((a) => {
                    const src = `${BACKEND_URL}${a.url}`;
                    return (
                      <button
                        key={a.id}
                        onClick={() => setOverlayImage(src)}
                        className={`aspect-square rounded-lg overflow-hidden border-2 transition-all ${overlayImage === src ? "ring-2 ring-brand-violet scale-105" : "hover:scale-105"}`}
                        title={a.name}
                      >
                        <img src={src} alt={a.name} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
                {overlayImage && (
                  <button
                    onClick={() => setOverlayImage(null)}
                    className="mt-2 w-full h-8 rounded-xl border text-[11px] text-muted-foreground hover:bg-foreground/5 flex items-center justify-center gap-1"
                  >
                    <X className="w-3 h-3" /> Hapus frame
                  </button>
                )}
              </div>
            )}
            {/* ─────────────────────────────────────────────────────────────────── */}

            {/* Stickers & text */}
            <div className="rounded-3xl border bg-card p-5">
              <div className="flex items-center gap-2 label-mono mb-3"><Sticker className="w-3.5 h-3.5" /> Stickers & text</div>
              <div className="grid grid-cols-6 gap-2 mb-3">
                {STICKERS.map((s) => (
                  <button key={s} onClick={() => addSticker(s)} data-testid={`sticker-${s}`} className="h-11 text-2xl rounded-xl border hover:bg-foreground/5 transition-colors">{s}</button>
                ))}
              </div>
              <button onClick={addText} data-testid="add-text-button" className="w-full h-11 rounded-xl border text-sm font-medium hover:bg-foreground/5 flex items-center justify-center gap-2"><Type className="w-4 h-4" /> Add custom text</button>
            </div>

            {/* Decorations */}
            {decorations.length > 0 && (
              <div className="rounded-3xl border bg-card p-5">
                <div className="flex items-center gap-2 label-mono mb-3"><ImageIcon className="w-3.5 h-3.5" /> Decorations</div>
                <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                  {decorations.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => addDecoration(a)}
                      data-testid={`decoration-${a.id}`}
                      className="aspect-square rounded-xl border bg-foreground/5 dark:bg-white/5 hover:bg-foreground/10 transition-colors overflow-hidden flex items-center justify-center"
                      title={a.name}
                    >
                      <img src={`${BACKEND_URL}${a.url}`} alt={a.name} className="w-full h-full object-contain p-1" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* AI BG Removal */}
            <button
              onClick={removeBackgrounds}
              disabled={bgRemoving}
              data-testid="ai-bg-remove-button"
              className="w-full h-12 rounded-2xl border bg-card text-sm font-medium hover:bg-foreground/5 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {bgRemoving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {bgRemoving ? "Removing background..." : "AI Background Removal"}
            </button>
            <p className="text-[11px] text-muted-foreground -mt-2 px-1">Replaces each photo's background with your accent color. First run downloads ~30MB model.</p>
          </aside>

          {/* Canvas preview */}
          <div className="lg:col-span-8">
            <div className="rounded-3xl border bg-card p-6 md:p-10 relative overflow-hidden min-h-[600px]">
              <div className="pointer-events-none absolute -top-32 -right-32 w-96 h-96 rounded-full ambient-glow opacity-50 blur-3xl" />
              <div className="relative flex items-center justify-center">
                <div ref={canvasRef} className="relative" style={{ width: 400, height: 600 }}>
                  {previewData ? (
                    <img src={previewData} alt="preview" className="absolute inset-0 w-full h-full object-contain rounded-2xl shadow-2xl" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground"><Loader2 className="w-6 h-6 animate-spin" /></div>
                  )}
                  {overlays.map((ov) => (
                    <motion.div
                      key={ov.id}
                      drag
                      dragMomentum={false}
                      onDragEnd={(_, info) => {
                        setOverlays((arr) => arr.map((x) => x.id === ov.id ? { ...x, x: x.x + info.offset.x, y: x.y + info.offset.y } : x));
                      }}
                      className="absolute cursor-move group select-none"
                      style={{ left: ov.x, top: ov.y, fontSize: ov.kind === "image" ? undefined : ov.size, fontFamily: ov.kind === "text" ? font : undefined, color: ov.kind === "text" ? textColor : undefined, fontWeight: 600 }}
                      data-testid={`overlay-${ov.id}`}
                    >
                      {ov.kind === "image"
                        ? <img src={ov.src} alt="" draggable={false} style={{ width: ov.size, height: "auto", pointerEvents: "none" }} />
                        : <span>{ov.text}</span>}
                      <button onClick={() => removeOverlay(ov.id)} className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-destructive text-white opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px]"><X className="w-3 h-3" /></button>
                    </motion.div>
                  ))}
                </div>
              </div>
              <div className="mt-6 text-center text-xs text-muted-foreground">Drag stickers and text on the strip. Hover to remove.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

async function compositeOnBackground(cutoutDataUrl, color) {
  const img = await loadImage(cutoutDataUrl);
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, c.width, c.height);
  g.addColorStop(0, color);
  g.addColorStop(1, "#000000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0);
  return c.toDataURL("image/png");
}