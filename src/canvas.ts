import {
  DISPLAY_FONT,
  MONO_FONT,
  getBorder,
  getFilter,
  getFrame,
  type BorderStyle,
  type CaptureMode,
  type FrameOptions,
  type PhotoShot,
  type StickerItem,
} from "./config";

export interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StripGeometry {
  W: number;
  H: number;
  sidePad: number;
  pad: number;
  headerH: number;
  footerH: number;
  gap: number;
  slots: SlotRect[];
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

export function getGeometry(mode: CaptureMode, border: BorderStyle): StripGeometry {
  if (mode === "single") {
    const W = 1200, pad = 64, headerH = 150, footerH = 176, gap = 0;
    const sidePad = border === "film" ? 96 : pad;
    const w = W - sidePad * 2;
    const h = Math.round(w / 1.25);
    return { W, H: headerH + h + footerH, pad, sidePad, headerH, footerH, gap,
      slots: [{ x: sidePad, y: headerH, w, h }] };
  }
  if (mode === "grid") {
    const W = 1000, pad = 56, headerH = 150, footerH = 170, gap = 20;
    const sidePad = border === "film" ? 84 : pad;
    const w = Math.floor((W - sidePad * 2 - gap) / 2);
    const h = Math.round(w / 1.15);
    return {
      W, H: headerH + h * 2 + gap + footerH, pad, sidePad, headerH, footerH, gap,
      slots: [
        { x: sidePad, y: headerH, w, h },
        { x: sidePad + w + gap, y: headerH, w, h },
        { x: sidePad, y: headerH + h + gap, w, h },
        { x: sidePad + w + gap, y: headerH + h + gap, w, h },
      ],
    };
  }
  const count = mode === "strip3" ? 3 : 4;
  const W = 720, pad = 48, headerH = 140, footerH = 160, gap = count === 3 ? 18 : 16;
  const sidePad = border === "film" ? 76 : pad;
  const w = W - sidePad * 2;
  const h = Math.round(w / 1.28);
  const slots: SlotRect[] = Array.from({ length: count }, (_, i) => ({
    x: sidePad,
    y: headerH + i * (h + gap),
    w,
    h,
  }));
  return { W, H: headerH + count * h + (count - 1) * gap + footerH, pad, sidePad, headerH, footerH, gap, slots };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawPattern(
  ctx: CanvasRenderingContext2D,
  pattern: "dots" | "stripes" | "checker" | "stars" | "none",
  theme: ReturnType<typeof getFrame>,
  W: number,
  H: number
) {
  if (pattern === "none") return;
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = theme.accent;
  ctx.strokeStyle = theme.accent;
  if (pattern === "dots") {
    for (let y = 24; y < H; y += 30) {
      for (let x = 24; x < W; x += 30) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === "stripes") {
    ctx.lineWidth = 5;
    for (let i = -H; i < W + H; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H, H);
      ctx.stroke();
    }
  } else if (pattern === "checker") {
    for (let y = 0; y < H; y += 36) {
      for (let x = 0; x < W; x += 36) {
        if (((x + y) / 36) % 2 === 0) ctx.fillRect(x, y, 18, 18);
      }
    }
  } else if (pattern === "stars") {
    ctx.font = "22px serif";
    ctx.textAlign = "center";
    for (let y = 40; y < H; y += 72) {
      for (let x = 40; x < W; x += 72) {
        ctx.fillText("✦", x + ((y / 72) % 2) * 32, y);
      }
    }
  }
  ctx.restore();
}

function drawSprockets(ctx: CanvasRenderingContext2D, g: StripGeometry, theme: ReturnType<typeof getFrame>) {
  ctx.save();
  ctx.fillStyle = theme.bg === "#17181C" ? "#2B2C33" : theme.accent2;
  ctx.strokeStyle = theme.ink;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5;
  const holeW = 26, holeH = 20, step = 46;
  for (let y = g.headerH - 10; y < g.H - g.footerH + 10; y += step) {
    for (const x of [16, g.W - 16 - holeW]) {
      roundRect(ctx, x, y, holeW, holeH, 4);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  r: SlotRect,
  filterCss: string
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const ir = iw / ih;
  const sr = r.w / r.h;
  let sx = 0, sy = 0, sw = iw, sh = ih;
  if (ir > sr) {
    sw = ih * sr;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / sr;
    sy = (ih - sh) / 2;
  }
  ctx.save();
  ctx.filter = filterCss;
  ctx.drawImage(img, sx, sy, sw, sh, r.x, r.y, r.w, r.h);
  ctx.restore();
}

function drawVhsLines(ctx: CanvasRenderingContext2D, r: SlotRect) {
  ctx.save();
  ctx.fillStyle = "rgba(12, 8, 24, .16)";
  for (let y = r.y; y < r.y + r.h; y += 5) {
    ctx.fillRect(r.x, y, r.w, 1.5);
  }
  ctx.fillStyle = "rgba(255, 90, 180, .08)";
  ctx.fillRect(r.x, r.y + r.h * 0.68, r.w, 6);
  ctx.restore();
}

function drawGlow(ctx: CanvasRenderingContext2D, r: SlotRect) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const grad = ctx.createRadialGradient(
    r.x + r.w / 2, r.y + r.h * 0.4, r.w * 0.08,
    r.x + r.w / 2, r.y + r.h * 0.4, r.w * 0.75
  );
  grad.addColorStop(0, "rgba(255,248,230,.22)");
  grad.addColorStop(1, "rgba(255,248,230,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.restore();
}

function drawTextFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  startSize: number,
  minSize: number,
  family: string,
  weight: number
) {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  ctx.fillText(text, x, y);
}

export interface RenderResult {
  width: number;
  height: number;
}

export async function renderComposition(
  canvas: HTMLCanvasElement,
  shots: readonly PhotoShot[],
  stickers: readonly StickerItem[],
  options: FrameOptions,
  selectedStickerId: string | null = null,
  forExport = false
): Promise<RenderResult> {
  const theme = getFrame(options.frame);
  const border = getBorder(options.border);
  const filter = getFilter(options.filter);
  const g = getGeometry(options.mode, options.border);

  canvas.width = g.W;
  canvas.height = g.H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { width: g.W, height: g.H };

  // Background
  if (options.border === "gradient" || theme.bg2) {
    const grad = ctx.createLinearGradient(0, 0, g.W, g.H);
    grad.addColorStop(0, theme.bg);
    grad.addColorStop(1, theme.bg2 ?? theme.accent2);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = theme.bg;
  }
  ctx.fillRect(0, 0, g.W, g.H);
  drawPattern(ctx, theme.pattern, theme, g.W, g.H);
  if (options.border === "film") drawSprockets(ctx, g, theme);

  // Outer frame treatment
  ctx.save();
  if (options.border === "solid") {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, g.W - 14, g.H - 14);
  } else if (options.border === "rounded") {
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 3;
    roundRect(ctx, 14, 14, g.W - 28, g.H - 28, 24);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.accent;
    roundRect(ctx, 26, 26, g.W - 52, g.H - 52, 18);
    ctx.stroke();
  } else if (options.border === "film") {
    ctx.strokeStyle = theme.ink;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 12, g.W - 100, g.H - 24);
  } else if (options.border === "gradient") {
    ctx.strokeStyle = theme.ink;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    roundRect(ctx, 14, 14, g.W - 28, g.H - 28, 18);
    ctx.stroke();
  } else {
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 5;
    roundRect(ctx, 12, 12, g.W - 24, g.H - 24, 10);
    ctx.stroke();
    ctx.setLineDash([9, 7]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.accent;
    roundRect(ctx, 24, 24, g.W - 48, g.H - 48, 6);
    ctx.stroke();
  }
  ctx.restore();

  // Header
  const title = options.title.trim() || theme.defaultTitle;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (options.border === "solid") {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 22, g.W, 88);
    ctx.fillStyle = theme.ink;
    drawTextFit(ctx, title, g.W / 2, 66, g.W - 80, 38, 22, DISPLAY_FONT, 700);
  } else {
    const pillW = Math.min(g.W - 80, 420);
    roundRect(ctx, g.W / 2 - pillW / 2, 36, pillW, 58, options.border === "rounded" ? 29 : 12);
    ctx.fillStyle = theme.accent2;
    ctx.fill();
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = theme.ink;
    drawTextFit(ctx, title, g.W / 2, 66, pillW - 36, 34, 20, DISPLAY_FONT, 700);
  }
  ctx.fillStyle = theme.ink;
  ctx.globalAlpha = 0.75;
  ctx.font = `700 12px ${MONO_FONT}`;
  ctx.fillText("✦  PHOTOBOOTH STRIP  ✦", g.W / 2, g.headerH - 20);
  ctx.restore();

  // Shot images
  const images = await Promise.all(
    shots.map((shot) => loadImage(shot.dataUrl).catch(() => null))
  );

  for (let i = 0; i < g.slots.length; i++) {
    const r = g.slots[i]!;
    const img = images[i];
    ctx.save();
    roundRect(ctx, r.x, r.y, r.w, r.h, border.radius);
    ctx.clip();
    if (img) {
      drawCover(ctx, img, r, filter.css);
      if (options.filter === "vhs") drawVhsLines(ctx, r);
      if (options.filter === "glow") drawGlow(ctx, r);
    } else {
      ctx.fillStyle = theme.accent2;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = theme.ink;
      ctx.font = `700 15px ${MONO_FONT}`;
      ctx.fillText(`SNAP ${String(i + 1).padStart(2, "0")}`, r.x + r.w / 2, r.y + r.h / 2);
    }
    ctx.restore();

    roundRect(ctx, r.x, r.y, r.w, r.h, border.radius);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Slot number badge
    ctx.save();
    ctx.beginPath();
    ctx.arc(r.x + 22, r.y + 22, 15, 0, Math.PI * 2);
    ctx.fillStyle = theme.accent2;
    ctx.fill();
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = theme.ink;
    ctx.font = `700 11px ${MONO_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1).padStart(2, "0"), r.x + 22, r.y + 23);
    ctx.restore();
  }

  // Footer
  const footerY = g.H - g.footerH;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const caption = options.caption.trim() || "KEEP SMILING ✦";
  ctx.fillStyle = theme.ink;
  drawTextFit(ctx, caption, g.W / 2, footerY + 56, g.W - 96, 28, 15, DISPLAY_FONT, 700);
  if (options.showDate) {
    const dateStr = new Intl.DateTimeFormat("id-ID", {
      day: "2-digit", month: "short", year: "numeric",
    }).format(new Date()).toUpperCase();
    ctx.font = `700 12px ${MONO_FONT}`;
    ctx.fillStyle = theme.accent;
    ctx.fillText(`✦ ${dateStr} ✦`, g.W / 2, footerY + 104);
  }
  ctx.restore();

  // Stickers
  for (const st of stickers) {
    const size = Math.round(g.W * 0.09 * st.scale);
    ctx.save();
    ctx.translate(st.nx * g.W, st.ny * g.H);
    ctx.rotate(st.rotation);
    ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,.28)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.fillText(st.emoji, 0, 0);
    ctx.restore();

    if (!forExport && st.id === selectedStickerId) {
      const radius = size * 0.68;
      ctx.save();
      ctx.translate(st.nx * g.W, st.ny * g.H);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(radius * 0.72, -radius * 0.72, 14, 0, Math.PI * 2);
      ctx.fillStyle = theme.ink;
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `700 16px ${MONO_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("×", radius * 0.72, -radius * 0.72 + 1);
      ctx.restore();
    }
  }

  return { width: g.W, height: g.H };
}

export function stickerHitTest(
  x: number,
  y: number,
  g: StripGeometry,
  stickers: readonly StickerItem[],
  selectedId: string | null
): { sticker: StickerItem; remove: boolean } | null {
  for (let i = stickers.length - 1; i >= 0; i--) {
    const st = stickers[i]!;
    const sx = st.nx * g.W;
    const sy = st.ny * g.H;
    const radius = g.W * 0.065 * st.scale;
    if (selectedId === st.id) {
      const bx = sx + radius * 0.68;
      const by = sy - radius * 0.68;
      if (Math.hypot(x - bx, y - by) < 20) return { sticker: st, remove: true };
    }
    if (Math.hypot(x - sx, y - sy) < radius) return { sticker: st, remove: false };
  }
  return null;
}
