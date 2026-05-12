// Compose photostrip into a canvas and return dataURL.
// layouts: strip-4 (1 col x 4), strip-2 (1 col x 2), grid-4 (2x2), square-1 (single)

const PADDING = 60;
const GAP = 30;
const PHOTO_W = 900; // base photo width

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height;
  const tr = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (ir > tr) {
    sw = img.height * tr;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / tr;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function composePhotostrip({ captures, template, mirror = true, filter = "none" }) {
  const layout = template?.layout || "strip-4";
  const bg = template?.bg_color || "#ffffff";
  const bgImageUrl = template?.bg_image || null;
  const overlayImageUrl = template?.overlay_image || null;
  const accent = template?.accent_color || "#7c3aed";
  const textColor = template?.text_color || "#0a0a0a";
  const fontFamily = template?.font_family || "Outfit";
  const textTop = template?.text_top || "";
  const textBottom = template?.text_bottom || "";

  let cols = 1, rows = captures.length;
  let photoW = PHOTO_W, photoH = Math.round(PHOTO_W * (3 / 4));

  if (layout === "strip-2") { cols = 1; rows = 2; photoH = Math.round(PHOTO_W * 3/4); }
  else if (layout === "strip-4") { cols = 1; rows = 4; photoH = Math.round(PHOTO_W * 3/4); }
  else if (layout === "grid-4") { cols = 2; rows = 2; photoW = 700; photoH = 525; }
  else if (layout === "square-1") { cols = 1; rows = 1; photoW = 1200; photoH = 1200; }

  const W = PADDING * 2 + photoW * cols + GAP * (cols - 1);
  const innerH = photoH * rows + GAP * (rows - 1);
  const headerH = textTop ? 110 : 60;
  const footerH = textBottom ? 130 : 80;
  const H = PADDING + headerH + innerH + footerH + PADDING;

  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Optional background image (covers full canvas)
  if (bgImageUrl) {
    try {
      const bgImg = await loadImage(bgImageUrl);
      drawCover(ctx, bgImg, 0, 0, W, H);
    } catch { /* ignore */ }
  }

  // Optional subtle gradient accent edge
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, accent + "00");
  grad.addColorStop(0.5, accent + "20");
  grad.addColorStop(1, accent + "00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 8);
  ctx.fillRect(0, H - 8, W, 8);

  // Header text
  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  if (textTop) {
    ctx.font = `600 44px "${fontFamily}", sans-serif`;
    ctx.fillText(textTop, W / 2, PADDING + 56);
  }

  // Draw photos
  const startY = PADDING + headerH;
  for (let i = 0; i < captures.length; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = PADDING + c * (photoW + GAP);
    const y = startY + r * (photoH + GAP);
    ctx.save();
    roundRectPath(ctx, x, y, photoW, photoH, 28);
    ctx.clip();
    // Frame fill (in case image fails)
    ctx.fillStyle = "#111";
    ctx.fillRect(x, y, photoW, photoH);
    try {
      const img = await loadImage(captures[i]);
      ctx.save();
      // Apply filter via temporary canvas if not "none"
      if (mirror) {
        ctx.translate(x + photoW, y);
        ctx.scale(-1, 1);
        if (filter && filter !== "none") ctx.filter = filter;
        drawCover(ctx, img, 0, 0, photoW, photoH);
      } else {
        if (filter && filter !== "none") ctx.filter = filter;
        drawCover(ctx, img, x, y, photoW, photoH);
      }
      ctx.restore();
    } catch (e) {
      // skip
    }
    ctx.restore();
  }

  // Footer text
  if (textBottom) {
    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.font = `500 32px "${fontFamily}", sans-serif`;
    ctx.fillText(textBottom, W / 2, H - PADDING - 30);

    if (overlayImageUrl) {
    try {
      const overlayImg = await loadImage(overlayImageUrl);
      ctx.drawImage(overlayImg, 0, 0, W, H);
    } catch { /* ignore */ }
  }
  }
  // Tiny watermark
  ctx.fillStyle = textColor + "80";
  ctx.font = `500 18px "Inter", sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText("Jekapicts", W - PADDING, H - 30);

  return canvas.toDataURL("image/png");
}

// Compose animated GIF-like sequence: returns array of dataURLs to display as boomerang
export function buildBoomerangFrames(captures) {
  return [...captures, ...captures.slice(0, -1).reverse()];
}

// Encode an animated GIF from an array of image dataURLs.
// Returns a data URL (image/gif).
export async function encodeGif(frames, { width = 480, height = 360, delay = 100, mirror = false, filter = "none" } = {}) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const enc = GIFEncoder();
  for (const src of frames) {
    const img = await loadImage(src);
    const c = document.createElement("canvas");
    c.width = width; c.height = height;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    if (mirror) { ctx.translate(width, 0); ctx.scale(-1, 1); }
    if (filter && filter !== "none") ctx.filter = filter;
    drawCover(ctx, img, 0, 0, width, height);
    ctx.restore();
    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 256, { format: "rgb444" });
    const index = applyPalette(data, palette, "rgb444");
    enc.writeFrame(index, width, height, { palette, delay });
  }
  enc.finish();
  const bytes = enc.bytes();
  // Convert to dataURL
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:image/gif;base64," + btoa(bin);
}
