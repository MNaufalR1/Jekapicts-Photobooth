// Web-audio based shutter sound (no asset needed).
let ctx = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function playShutter() {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;

  // Click: short noise burst
  const buf = c.createBuffer(1, c.sampleRate * 0.08, c.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) {
    ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2);
  }
  const noise = c.createBufferSource();
  noise.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = "highpass"; filt.frequency.value = 1200;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.5, now);
  noise.connect(filt).connect(gain).connect(c.destination);
  noise.start(now);

  // Mechanical second click
  const osc = c.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(180, now + 0.05);
  osc.frequency.exponentialRampToValueAtTime(60, now + 0.15);
  const og = c.createGain();
  og.gain.setValueAtTime(0.0001, now + 0.05);
  og.gain.exponentialRampToValueAtTime(0.2, now + 0.07);
  og.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  osc.connect(og).connect(c.destination);
  osc.start(now + 0.05);
  osc.stop(now + 0.2);
}

export function playBeep(freq = 880, duration = 0.12) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g).connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}
