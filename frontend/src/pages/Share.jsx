import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Download, Sparkles, ImageOff, Loader2, Camera } from "lucide-react";
import { api, BACKEND_URL } from "@/lib/api";

export default function Share() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/share/${token}`);
        setInfo(data);
      } catch (e) {
        setErr(e?.response?.data?.detail || "Link not found or expired");
      } finally { setLoading(false); }
    })();
  }, [token]);

  const fileUrl = `${BACKEND_URL}/api/share/${token}/file`;
  const downloadUrl = `${BACKEND_URL}/api/share/${token}/file?download=1`;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden" data-testid="share-page">
      <div className="pointer-events-none absolute inset-0 ambient-glow opacity-50 blur-3xl" />
      <Link to="/" className="absolute top-6 left-6 inline-flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg gradient-bg flex items-center justify-center"><Sparkles className="w-4 h-4 text-white" /></div>
        <span className="font-display font-semibold tracking-tight">LiCoWa</span>
      </Link>

      <motion.div
        initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5 }}
        className="relative max-w-md w-full text-center"
      >
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            <div className="text-sm text-muted-foreground">Loading your photostrip...</div>
          </div>
        ) : err ? (
          <div className="rounded-3xl border bg-card p-10">
            <ImageOff className="w-12 h-12 mx-auto text-muted-foreground" strokeWidth={1.2} />
            <h1 className="mt-4 text-2xl font-display font-medium">Oops!</h1>
            <p className="text-muted-foreground mt-1 text-sm">{err}</p>
            <Link to="/" className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-full gradient-bg text-white text-sm font-medium">
              <Camera className="w-4 h-4" /> Start a new booth
            </Link>
          </div>
        ) : (
          <>
            <div className="label-mono mb-3">Your photostrip</div>
            <h1 className="text-3xl md:text-4xl font-display tracking-tight">Tap to download.</h1>
            <p className="text-muted-foreground mt-2 text-sm">Saved & ready. Print or share with friends.</p>

            <motion.div initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="mt-6">
              {info.media_type === "video" ? (
                <video src={fileUrl} controls autoPlay loop muted playsInline className="rounded-3xl shadow-2xl border w-full" data-testid="share-video" />
              ) : (
                <img src={fileUrl} alt="Photostrip" className="rounded-3xl shadow-2xl border w-full" data-testid="share-image" />
              )}
            </motion.div>

            <a
              href={downloadUrl}
              data-testid="share-download-button"
              className="mt-6 inline-flex items-center gap-2 h-12 px-6 rounded-full gradient-bg text-white font-medium shadow-xl shadow-brand-violet/30"
            >
              <Download className="w-4 h-4" /> Download
            </a>
            <div className="mt-4 text-xs text-muted-foreground">
              Link expires {new Date(info.expires_at).toLocaleDateString()}
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
