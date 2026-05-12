import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Camera, Sparkles, Zap, QrCode, Layers, Printer, Music, Wand2, ArrowRight, CircleDot } from "lucide-react";
import { api } from "@/lib/api";

const HERO_IMG = "https://images.pexels.com/photos/9342943/pexels-photo-9342943.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";
const GALLERY_IMGS = [
  "https://images.unsplash.com/photo-1777670881319-d304133879fb?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHwzfHxwZW9wbGUlMjBsYXVnaGluZyUyMHBob3RvYm9vdGglMjBwYXJ0eXxlbnwwfHx8fDE3Nzg0ODQxMzJ8MA&ixlib=rb-4.1.0&q=85",
  "https://images.unsplash.com/photo-1738156684532-b79bfb589344?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHwyfHxwZW9wbGUlMjBsYXVnaGluZyUyMHBob3RvYm9vdGglMjBwYXJ0eXxlbnwwfHx8fDE3Nzg0ODQxMzJ8MA&ixlib=rb-4.1.0&q=85",
  "https://images.unsplash.com/photo-1733341128083-da64caf80055?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Njl8MHwxfHNlYXJjaHw0fHxwZW9wbGUlMjBsYXVnaGluZyUyMHBob3RvYm9vdGglMjBwYXJ0eXxlbnwwfHx8fDE3Nzg0ODQxMzJ8MA&ixlib=rb-4.1.0&q=85",
];

const FEATURES = [
  { icon: Camera, title: "Live Camera Booth", desc: "Fullscreen capture with cinematic countdown, flash, and a built-in shutter sound." },
  { icon: Layers, title: "4R Photostrip Editor", desc: "Drag-and-drop stickers, custom text, decoration assets, and live preview." },
  { icon: QrCode, title: "QR Download", desc: "Auto-generate share links with expiration. Scan, download, and print anywhere." },
  { icon: Wand2, title: "AI Background Removal", desc: "One-tap magic cutout to replace your background with any color or scene." },
  { icon: Printer, title: "Direct Print", desc: "Photostrip, 4R, and square print presets with high-resolution PNG export." },
  { icon: Music, title: "Music & Vibes", desc: "Ambient background music, beauty filter, and aesthetic presets for every event." },
];

export default function Landing() {
  const [templates, setTemplates] = useState([]);

  useEffect(() => {
    api.get("/templates").then(({ data }) => setTemplates(data.filter(t => t.is_preset).slice(0, 4))).catch(() => {});
  }, []);

  return (
    <div className="relative overflow-hidden" data-testid="landing-page">
      {/* Ambient glow background */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[800px] ambient-glow opacity-60 dark:opacity-40 blur-3xl" />

      {/* Hero */}
      <section className="relative pt-36 pb-24 md:pt-44 md:pb-32 px-6 md:px-12 max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center"
        >
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
              className="inline-flex items-center gap-2 glass rounded-full px-3 py-1.5 mb-6"
              data-testid="hero-badge"
            >
              <CircleDot className="w-3 h-3 text-brand-violet" />
              <span className="text-xs label-mono text-foreground/70">Web Photobooth · v1.0</span>
            </motion.div>
            <h1 className="text-5xl md:text-6xl lg:text-7xl tracking-tighter font-medium leading-[1.05]">
              The modern <span className="gradient-text">photobooth</span> <br className="hidden md:block" />
              built for every event.
            </h1>
            <p className="mt-6 text-base md:text-lg text-muted-foreground max-w-xl leading-relaxed">
              Capture, design, and share gorgeous photostrips in seconds. Powered by your browser,
              ready for weddings, graduations, brand activations, and pop-up booths.
            </p>
            <div className="mt-8 flex flex-wrap gap-3" data-testid="hero-cta-group">
              <Link
                to="/start"
                data-testid="hero-launch-button"
                className="group inline-flex items-center gap-2 h-12 px-6 rounded-full gradient-bg text-white font-medium shadow-lg shadow-brand-violet/30 hover:shadow-brand-violet/50 transition-all hover:-translate-y-0.5"
              >
                <Camera className="w-4 h-4" strokeWidth={2} />
                Start Photobooth
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/templates"
                data-testid="hero-templates-button"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full glass hover:bg-foreground/5 dark:hover:bg-white/10 font-medium transition-colors"
              >
                <Layers className="w-4 h-4" strokeWidth={1.5} />
                Browse Templates
              </Link>
            </div>
            <div className="mt-10 flex items-center gap-6 text-xs label-mono">
              <span>No download</span>
              <span className="text-border">/</span>
              <span>Mobile ready</span>
              <span className="text-border">/</span>
              <span>Print-perfect 4R</span>
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              {/* Hero photo card */}
              <div className="relative rounded-[40px] overflow-hidden border border-white/40 dark:border-white/10 shadow-2xl shadow-brand-violet/20 aspect-[4/5]">
                <img src={HERO_IMG} alt="Photobooth" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="glass-strong rounded-2xl p-4 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
                      <Zap className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-white">
                      <div className="text-xs label-mono text-white/70">Live capture</div>
                      <div className="text-sm font-medium">Smile! Photo in 3...</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating mini cards */}
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                className="absolute -top-6 -left-8 glass rounded-2xl p-3 flex items-center gap-2 shadow-xl"
              >
                <Sparkles className="w-4 h-4 text-brand-violet" />
                <span className="text-xs font-medium">AI cutout ready</span>
              </motion.div>
              <motion.div
                animate={{ y: [0, 8, 0] }}
                transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
                className="absolute -bottom-4 -right-4 glass rounded-2xl p-3 shadow-xl"
              >
                <div className="text-xs label-mono">Scan to download</div>
                <div className="mt-1 grid grid-cols-5 grid-rows-5 gap-[2px] w-12 h-12">
                  {Array.from({ length: 25 }).map((_, i) => (
                    <div key={i} className={`rounded-[1px] ${Math.random() > 0.4 ? "bg-foreground" : "bg-transparent"}`} />
                  ))}
                </div>
              </motion.div>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* Features bento */}
      <section className="relative py-24 md:py-32 px-6 md:px-12 max-w-7xl mx-auto" data-testid="features-section">
        <div className="flex items-end justify-between mb-12 flex-wrap gap-6">
          <div>
            <div className="label-mono mb-3">Everything you need</div>
            <h2 className="text-3xl md:text-5xl tracking-tight font-medium max-w-xl leading-tight">
              A complete booth system. <span className="text-muted-foreground">In one tab.</span>
            </h2>
          </div>
          <p className="text-muted-foreground max-w-sm">
            From the moment your guests scan the QR to the final print — every step looks and feels premium.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            const span = i === 0 ? "md:col-span-7" : i === 1 ? "md:col-span-5" : i === 4 ? "md:col-span-7" : i === 5 ? "md:col-span-5" : "md:col-span-4";
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className={`${span} relative group bg-card border rounded-3xl p-6 md:p-8 overflow-hidden hover:-translate-y-1 transition-transform`}
                data-testid={`feature-card-${i}`}
              >
                <div className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-brand-violet/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative">
                  <div className="w-11 h-11 rounded-2xl bg-foreground/5 dark:bg-white/5 border flex items-center justify-center mb-5">
                    <Icon className="w-5 h-5" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-xl md:text-2xl font-medium tracking-tight mb-2">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">{f.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Template preview */}
      <section className="relative py-24 md:py-32 px-6 md:px-12 max-w-7xl mx-auto" data-testid="templates-preview-section">
        <div className="flex items-end justify-between mb-12 flex-wrap gap-6">
          <div>
            <div className="label-mono mb-3">Photostrip Library</div>
            <h2 className="text-3xl md:text-5xl tracking-tight font-medium leading-tight">Beautiful templates. <br/>Made for moments.</h2>
          </div>
          <Link to="/templates" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {templates.map((t, i) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="rounded-3xl border p-4 hover:-translate-y-1 transition-transform"
              data-testid={`template-card-${i}`}
              style={{ background: t.bg_color }}
            >
              <div className="aspect-[3/4] rounded-2xl flex flex-col gap-2 p-3 overflow-hidden" style={{ background: t.bg_color }}>
                <div className="text-[10px] tracking-widest uppercase text-center font-semibold opacity-70" style={{ color: t.text_color }}>
                  {t.text_top || t.name}
                </div>
                <div className="flex-1 grid grid-rows-4 gap-1.5">
                  {[0,1,2,3].map((j) => (
                    <div key={j} className="rounded-md bg-gradient-to-br from-zinc-400 to-zinc-600 opacity-70" />
                  ))}
                </div>
                <div className="text-[9px] text-center opacity-60" style={{ color: t.text_color }}>{t.text_bottom || "Jekapicts"}</div>
              </div>
              <div className="mt-3 px-1 text-xs font-medium" style={{ color: t.text_color }}>{t.name}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Gallery */}
      <section className="relative py-24 md:py-32 px-6 md:px-12 max-w-7xl mx-auto" data-testid="gallery-section">
        <div className="text-center mb-12">
          <div className="label-mono mb-3">Real moments</div>
          <h2 className="text-3xl md:text-5xl tracking-tight font-medium">Made by people, captured by Jekapicts.</h2>
        </div>
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          {GALLERY_IMGS.map((src, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`relative rounded-3xl overflow-hidden border ${i === 1 ? "row-span-2 aspect-square md:aspect-[3/4]" : "aspect-square"}`}
            >
              <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 md:py-32 px-6 md:px-12 max-w-7xl mx-auto" data-testid="final-cta-section">
        <div className="relative rounded-[40px] overflow-hidden bg-foreground text-background p-10 md:p-20">
          <div className="absolute inset-0 ambient-glow opacity-60" />
          <div className="relative max-w-2xl">
            <h2 className="text-4xl md:text-6xl tracking-tighter font-medium leading-[1.05]">
              Ready when your guests are.
            </h2>
            <p className="mt-5 text-background/70 text-lg max-w-lg">
              Open the booth on any device, no installs. Capture the night, print the memory.
            </p>
            <Link
              to="/start"
              data-testid="cta-start-now"
              className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-background text-foreground font-medium hover:bg-background/90 transition-colors"
            >
              <Camera className="w-4 h-4" /> Start a session
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative py-10 px-6 md:px-12 max-w-7xl mx-auto border-t flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md gradient-bg" />
          <span className="font-display font-medium text-foreground">Jekapicts</span>
          <span>·</span>
          <span>Crafted for unforgettable events.</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/admin/login" className="hover:text-foreground">Admin</Link>
          <Link to="/templates" className="hover:text-foreground">Templates</Link>
        </div>
      </footer>
    </div>
  );
}
