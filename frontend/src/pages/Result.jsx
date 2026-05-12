import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { Download, Printer, Share2, Camera, Sparkles, Copy, Check } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { BACKEND_URL } from "@/lib/api";

export default function Result() {
  const navigate = useNavigate();
  const { finalImage, lastUpload, reset } = useSession();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!finalImage || !lastUpload) {
      navigate("/start", { replace: true });
    }
  }, [finalImage, lastUpload, navigate]);

  if (!finalImage || !lastUpload) return null;

  const shareUrl = `${window.location.origin}/share/${lastUpload.share_token}`;
  const downloadUrl = `${BACKEND_URL}/api/share/${lastUpload.share_token}/file?download=1`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const onPrint = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<html><head><title>Jekapicts Print</title><style>
      @page { size: 4R; margin: 0; }
      body { margin: 0; display:flex; align-items:center; justify-content:center; background:white; }
      img { max-width: 100%; max-height: 100vh; }
    </style></head><body><img src="${finalImage}" /></body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="min-h-screen pt-28 pb-16 px-6 md:px-12" data-testid="result-page">
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-10">
          <div className="inline-flex items-center gap-2 glass rounded-full px-3 py-1.5 mb-4">
            <Sparkles className="w-3 h-3 text-brand-violet" />
            <span className="label-mono">Photostrip ready</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-display tracking-tight">Looking gorgeous.</h1>
          <p className="text-muted-foreground mt-2">Download instantly, scan to grab on mobile, or print 4R right away.</p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-10 items-start">
          <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }} className="relative flex justify-center">
            <div className="pointer-events-none absolute inset-0 ambient-glow opacity-60 blur-3xl" />
            {lastUpload.media_type === "video" ? (
              <video src={finalImage} controls autoPlay loop muted playsInline className="relative rounded-3xl shadow-2xl max-h-[80vh] border" data-testid="result-video" />
            ) : (
              <img src={finalImage} alt="Your photostrip" data-testid="result-image" className="relative rounded-3xl shadow-2xl max-h-[80vh] border" />
            )}
          </motion.div>

          <div className="space-y-4">
            <div className="rounded-3xl border bg-card p-6 md:p-8">
              <div className="label-mono mb-3">Scan to download</div>
              <div className="flex items-center gap-6 flex-wrap">
                <div className="bg-white p-4 rounded-2xl border" data-testid="result-qr">
                  <QRCodeSVG value={shareUrl} size={160} bgColor="#ffffff" fgColor="#0a0a0a" level="M" includeMargin={false} />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <div className="text-sm text-muted-foreground mb-1">Share link</div>
                  <div className="font-mono text-xs break-all bg-foreground/5 dark:bg-white/5 rounded-xl p-3 mb-3" data-testid="result-share-url">{shareUrl}</div>
                  <button onClick={copyLink} data-testid="result-copy-button" className="inline-flex items-center gap-2 h-9 px-3 rounded-full border text-xs hover:bg-foreground/5 dark:hover:bg-white/5">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied!" : "Copy link"}
                  </button>
                  <div className="text-[11px] text-muted-foreground mt-3">Link expires in 7 days</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <a
                href={downloadUrl}
                data-testid="result-download-button"
                className="h-12 rounded-2xl gradient-bg text-white text-sm font-medium flex items-center justify-center gap-2 shadow-lg shadow-brand-violet/30 hover:shadow-brand-violet/50 transition-shadow"
              >
                <Download className="w-4 h-4" /> Download
              </a>
              <button
                onClick={onPrint}
                data-testid="result-print-button"
                className="h-12 rounded-2xl border bg-card text-sm font-medium hover:bg-foreground/5 dark:hover:bg-white/5 flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" /> Print
              </button>
              <button
                onClick={async () => {
                  if (navigator.share) {
                    try { await navigator.share({ title: "My Jekapicts photostrip", url: shareUrl }); } catch {}
                  } else { copyLink(); }
                }}
                data-testid="result-share-button"
                className="h-12 rounded-2xl border bg-card text-sm font-medium hover:bg-foreground/5 dark:hover:bg-white/5 flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" /> Share
              </button>
              <Link
                to="/start"
                onClick={reset}
                data-testid="result-again-button"
                className="h-12 rounded-2xl border bg-card text-sm font-medium hover:bg-foreground/5 dark:hover:bg-white/5 flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" /> Take another
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
