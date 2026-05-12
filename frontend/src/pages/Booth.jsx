import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Camera, FlipHorizontal, X, RotateCcw, Aperture, Music, Music2, Sliders, Sparkles, Check, Video, Square, Loader2 } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { playShutter, playBeep } from "@/lib/sound";
import { api } from "@/lib/api";

const FILTERS = [
  { id: "none", label: "Natural", filter: "none" },
  { id: "soft", label: "Soft", filter: "brightness(1.05) contrast(0.95) saturate(0.9)" },
  { id: "vibrant", label: "Vibrant", filter: "saturate(1.4) contrast(1.05)" },
  { id: "noir", label: "Noir", filter: "grayscale(1) contrast(1.1)" },
  { id: "warm", label: "Warm", filter: "sepia(0.25) saturate(1.2) brightness(1.05)" },
  { id: "cool", label: "Cool", filter: "hue-rotate(-10deg) saturate(1.1) brightness(1.03)" },
  { id: "dreamy", label: "Dreamy", filter: "blur(0.4px) brightness(1.06) contrast(0.95) saturate(1.1)" },
];

export default function Booth() {
  const navigate = useNavigate();
  const { template, setCaptures, setMediaType, setFinalImage, setLastUpload, event, musicOn, setMusicOn } = useSession();
  const [params] = useSearchParams();
  const targetCount = Math.min(Math.max(parseInt(params.get("count") || "4", 10), 1), 4);
  const mode = params.get("mode") || "image";

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioRef = useRef(null);
  const recorderRef = useRef(null);

  const [stream, setStream] = useState(null);
  const [error, setError] = useState("");
  const [mirror, setMirror] = useState(true);
  const [facing, setFacing] = useState("user");
  const [filterIdx, setFilterIdx] = useState(0);
  const [shots, setShots] = useState([]); // dataURLs
  const [countdown, setCountdown] = useState(null);
  const [flash, setFlash] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [beauty, setBeauty] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const [uploading, setUploading] = useState(false);

  // Setup camera
  const setupCamera = useCallback(async (facingMode) => {
    setError("");
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: mode === "video",
      });
      streamRef.current = s;
      setStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => {});
      }
    } catch (e) {
      setError(e?.message || "Cannot access camera. Please grant permission.");
    }
  }, [mode]);

  useEffect(() => {
    setupCamera(facing);
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, [facing, setupCamera]);

  // Music background
  useEffect(() => {
    if (musicOn) {
      if (!audioRef.current) {
        // Lightweight royalty-free ambient (use HTMLAudio + remote source)
        const a = new Audio("https://cdn.pixabay.com/download/audio/2022/03/15/audio_8c1a59c1c5.mp3?filename=ambient-piano-amp-strings-10711.mp3");
        a.loop = true; a.volume = 0.3;
        audioRef.current = a;
      }
      audioRef.current.play().catch(() => {});
    } else if (audioRef.current) {
      audioRef.current.pause();
    }
    return () => { if (audioRef.current) audioRef.current.pause(); };
  }, [musicOn]);

  const captureFrame = () => {
    const v = videoRef.current;
    if (!v) return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (mirror) {
      ctx.translate(c.width, 0); ctx.scale(-1, 1);
    }
    // Apply filter
    const f = FILTERS[filterIdx]?.filter || "none";
    ctx.filter = beauty ? `${f === "none" ? "" : f + " "}blur(0.6px) brightness(1.05) saturate(1.05)` : f;
    ctx.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.92);
  };

  const runCountdown = async (seconds = 3) => {
    for (let s = seconds; s >= 1; s--) {
      setCountdown(s);
      playBeep(s === 1 ? 1320 : 880, 0.12);
      await new Promise(r => setTimeout(r, 800));
    }
    setCountdown(null);
  };

  const captureSingle = async () => {
    await runCountdown(3);
    const data = captureFrame();
    if (!data) return null;
    setFlash(true);
    playShutter();
    setTimeout(() => setFlash(false), 500);
    return data;
  };

  const startSession = async () => {
    if (capturing) return;
    setCapturing(true);
    const collected = [];
    try {
      if (mode === "video") {
        // Record 10s of video using MediaRecorder
        if (!streamRef.current) return;
        await runCountdown(3);
        const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
          ? "video/webm;codecs=vp9,opus"
          : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
            ? "video/webm;codecs=vp8,opus"
            : "video/webm";
        const chunks = [];
        const rec = new MediaRecorder(streamRef.current, { mimeType });
        recorderRef.current = rec;
        rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
        setRecording(true);
        setRecordSecs(0);
        rec.start();
        const startTs = Date.now();
        const tick = setInterval(() => setRecordSecs(Math.round((Date.now() - startTs) / 1000)), 250);
        await new Promise((resolve) => {
          const stopAt = setTimeout(() => { try { rec.stop(); } catch {} }, 10000);
          rec.onstop = () => { clearTimeout(stopAt); clearInterval(tick); resolve(); };
        });
        setRecording(false);
        const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
        // Upload directly
        setUploading(true);
        const dataUrl = await blobToDataUrl(blob);
        try {
          const { data } = await api.post("/photos", {
            image_data: dataUrl,
            layout: "video",
            event_id: event?.id || null,
            template_id: template?.id || null,
            media_type: "video",
            extension: "webm",
          });
          setMediaType("video");
          setFinalImage(dataUrl);
          setLastUpload(data);
          setTimeout(() => navigate("/result"), 400);
        } catch (e) {
          alert("Upload failed: " + (e?.response?.data?.detail || e.message));
        } finally {
          setUploading(false);
        }
        return;
      }
      if (mode === "gif") {
        await runCountdown(3);
        for (let i = 0; i < 8; i++) {
          const d = captureFrame();
          if (d) collected.push(d);
          setShots([...collected]);
          if (i === 0) { setFlash(true); playShutter(); setTimeout(() => setFlash(false), 400); }
          await new Promise(r => setTimeout(r, 200));
        }
      } else {
        for (let i = 0; i < targetCount; i++) {
          const d = await captureSingle();
          if (d) collected.push(d);
          setShots([...collected]);
          if (i < targetCount - 1) await new Promise(r => setTimeout(r, 700));
        }
      }
      // Done — go to editor
      setMediaType(mode === "gif" ? "gif" : "image");
      setCaptures(collected);
      setTimeout(() => navigate("/editor"), 500);
    } finally {
      setCapturing(false);
    }
  };

  function blobToDataUrl(b) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(b);
    });
  }

  const retake = () => {
    setShots([]);
  };

  const exitBooth = () => {
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    navigate("/start");
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black text-white flex flex-col" data-testid="booth-page">
      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-20 p-4 md:p-6 flex items-center justify-between">
        <button
          onClick={exitBooth}
          data-testid="booth-exit-button"
          className="glass-strong rounded-full w-11 h-11 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="glass-strong rounded-full px-4 py-2 text-xs label-mono text-white/90 flex items-center gap-2">
          <span>{template?.name || "Photobooth"}</span>
          <span className="w-1 h-1 rounded-full bg-white/40" />
          <span>{mode === "video" ? (recording ? `REC ${recordSecs}s / 10s` : "Video greeting · 10s") : `${shots.length} / ${mode === "gif" ? 8 : targetCount}`}</span>
        </div>
        <button
          onClick={() => setMusicOn(!musicOn)}
          data-testid="booth-music-toggle"
          className="glass-strong rounded-full w-11 h-11 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
        >
          {musicOn ? <Music2 className="w-5 h-5" /> : <Music className="w-5 h-5" />}
        </button>
      </div>

      {/* Camera frame */}
      <div className="relative flex-1 p-4 md:p-8 flex items-center justify-center">
        <div className="relative w-full h-full rounded-[40px] overflow-hidden bg-zinc-900 border border-white/10">
          {error ? (
            <div className="absolute inset-0 flex items-center justify-center p-8 text-center">
              <div>
                <Camera className="w-12 h-12 mx-auto mb-4 text-white/50" strokeWidth={1.2} />
                <div className="text-lg font-medium mb-2">Camera unavailable</div>
                <div className="text-sm text-white/60 max-w-sm">{error}</div>
                <button onClick={() => setupCamera(facing)} className="mt-6 px-5 h-11 rounded-full gradient-bg text-sm font-medium" data-testid="retry-camera">Retry</button>
              </div>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay playsInline muted
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                transform: mirror ? "scaleX(-1)" : "none",
                filter: beauty ? `${FILTERS[filterIdx].filter === "none" ? "" : FILTERS[filterIdx].filter + " "}blur(0.6px) brightness(1.05)` : FILTERS[filterIdx].filter,
              }}
              data-testid="booth-video"
            />
          )}

          {/* Flash overlay */}
          <AnimatePresence>
            {flash && (
              <motion.div
                initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="absolute inset-0 bg-white pointer-events-none"
              />
            )}
          </AnimatePresence>

          {/* Countdown */}
          <AnimatePresence>
            {countdown !== null && (
              <motion.div
                key={countdown}
                initial={{ scale: 1.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <div className="text-[180px] md:text-[260px] font-display font-medium tracking-tighter text-white drop-shadow-2xl">
                  {countdown}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Recording / Uploading overlay */}
          {recording && (
            <div className="absolute top-4 left-4 glass-strong rounded-full px-4 py-2 flex items-center gap-2" data-testid="recording-indicator">
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
              <span className="text-sm font-mono">{recordSecs}s / 10s</span>
            </div>
          )}
          {uploading && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center" data-testid="uploading-overlay">
              <div className="text-center">
                <Loader2 className="w-10 h-10 animate-spin mx-auto mb-3" />
                <div className="text-sm">Uploading your video greeting...</div>
              </div>
            </div>
          )}

          {/* Filter ribbon */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
                className="absolute bottom-4 left-1/2 -translate-x-1/2 glass-strong rounded-full px-2 py-2 flex gap-1 overflow-x-auto max-w-[90%]"
              >
                {FILTERS.map((f, i) => (
                  <button
                    key={f.id}
                    onClick={() => setFilterIdx(i)}
                    data-testid={`filter-${f.id}`}
                    className={`px-4 h-9 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                      filterIdx === i ? "gradient-bg text-white" : "text-white/70 hover:text-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Thumbnails */}
          <div className="absolute top-4 right-4 flex flex-col gap-2">
            {shots.map((s, i) => (
              <motion.div
                key={i}
                initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                className="w-16 h-16 md:w-20 md:h-20 rounded-2xl overflow-hidden border-2 border-white/30 shadow-lg"
              >
                <img src={s} alt="" className="w-full h-full object-cover" />
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom controls */}
      <div className="relative px-4 md:px-8 pb-6 md:pb-10">
        <div className="mx-auto max-w-3xl glass-strong rounded-full p-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setMirror(!mirror)}
              data-testid="mirror-toggle"
              title="Mirror"
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${mirror ? "bg-white/15" : "hover:bg-white/10"}`}
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
            <button
              onClick={() => setFacing(facing === "user" ? "environment" : "user")}
              data-testid="camera-toggle"
              title="Flip camera"
              className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setBeauty(!beauty)}
              data-testid="beauty-toggle"
              title="Beauty"
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${beauty ? "bg-white/15" : "hover:bg-white/10"}`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              data-testid="filters-toggle"
              title="Filters"
              className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors ${showFilters ? "bg-white/15" : "hover:bg-white/10"}`}
            >
              <Sliders className="w-4 h-4" />
            </button>
          </div>

          <motion.button
            onClick={startSession}
            disabled={capturing}
            whileTap={{ scale: 0.95 }}
            data-testid="shutter-button"
            className="relative w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-2xl disabled:opacity-60"
          >
            <div className="w-13 h-13 rounded-full bg-white border-4 border-black/10 flex items-center justify-center">
              {mode === "video" ? (
                recording ? <Square className="w-6 h-6 text-red-500 fill-red-500" strokeWidth={1.5} /> : <Video className="w-7 h-7 text-red-500" strokeWidth={1.5} />
              ) : (
                <Aperture className="w-7 h-7 text-black" strokeWidth={1.5} />
              )}
            </div>
            {capturing && <div className="absolute inset-0 rounded-full border-4 border-brand-violet animate-pulse" />}
          </motion.button>

          <div className="flex items-center gap-1">
            {shots.length > 0 && (
              <button
                onClick={retake}
                data-testid="retake-button"
                title="Retake"
                className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4 rotate-180" />
              </button>
            )}
            {shots.length >= (mode === "gif" ? 4 : targetCount) && (
              <button
                onClick={() => { setCaptures(shots); setMediaType(mode === "gif" ? "gif" : "image"); navigate("/editor"); }}
                data-testid="finish-button"
                className="h-11 px-5 rounded-full gradient-bg text-sm font-medium flex items-center gap-2"
              >
                <Check className="w-4 h-4" /> Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
