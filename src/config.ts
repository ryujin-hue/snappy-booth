export type CaptureMode = "single" | "strip3" | "strip4" | "grid";
export type FilterId = "none" | "bw" | "vintage" | "vhs" | "warm" | "cool" | "glow";
export type FrameId = "cream" | "film" | "pop" | "midnight" | "golden";
export type BorderStyle = "classic" | "film" | "rounded" | "solid" | "gradient";
export type ExportFormat = "png" | "jpeg" | "pdf";
export type StepId = 1 | 2 | 3 | 4;

export interface FilterOption {
  id: FilterId;
  label: string;
  css: string;
  swatch: string;
}

export interface FrameTheme {
  id: FrameId;
  label: string;
  style: BorderStyle;
  bg: string;
  bg2?: string;
  ink: string;
  accent: string;
  accent2: string;
  pattern: "dots" | "stripes" | "checker" | "stars" | "none";
  defaultTitle: string;
}

export interface BorderOption {
  id: BorderStyle;
  label: string;
  radius: number;
}

export interface ModeOption {
  id: CaptureMode;
  label: string;
  slots: number;
  hint: string;
}

export interface PhotoShot {
  id: string;
  /** Raw (unfiltered) JPEG data URL — filters are applied at composite time. */
  dataUrl: string;
  source: "camera" | "upload";
  takenAt: number;
}

export interface StickerItem {
  id: string;
  emoji: string;
  /** Normalized coordinates relative to canvas width / height. */
  nx: number;
  ny: number;
  rotation: number; // radians
  scale: number; // 0.6 .. 2.2
}

export interface FrameOptions {
  mode: CaptureMode;
  frame: FrameId;
  border: BorderStyle;
  filter: FilterId;
  title: string;
  caption: string;
  showDate: boolean;
}

export interface GalleryEntry {
  id: string;
  createdAt: number;
  dataUrl: string;
  mode: CaptureMode;
  frame: FrameId;
  filter: FilterId;
  title: string;
  caption: string;
  width: number;
  height: number;
}

export const FILTERS: readonly FilterOption[] = [
  { id: "none", label: "Normal", css: "none", swatch: "hsl(220 14% 82%)" },
  { id: "bw", label: "B&W", css: "grayscale(1) contrast(1.12)", swatch: "hsl(220 6% 42%)" },
  {
    id: "vintage",
    label: "Vintage / Retro",
    css: "sepia(.42) saturate(.82) contrast(1.06) brightness(1.03)",
    swatch: "hsl(34 46% 58%)",
  },
  {
    id: "vhs",
    label: "VHS",
    css: "saturate(1.38) contrast(1.18) hue-rotate(-6deg) blur(.35px)",
    swatch: "hsl(300 52% 54%)",
  },
  {
    id: "warm",
    label: "Warm",
    css: "sepia(.16) saturate(1.32) contrast(1.04) brightness(1.05)",
    swatch: "hsl(22 86% 62%)",
  },
  {
    id: "cool",
    label: "Cool",
    css: "hue-rotate(12deg) saturate(1.12) contrast(1.04)",
    swatch: "hsl(198 72% 56%)",
  },
  {
    id: "glow",
    label: "Soft Glow",
    css: "brightness(1.1) contrast(.9) saturate(1.08)",
    swatch: "hsl(42 90% 78%)",
  },
] as const;

export const FRAMES: readonly FrameTheme[] = [
  {
    id: "cream",
    label: "Krim Klasik",
    style: "classic",
    bg: "#FFF6E5",
    ink: "#1E1A2B",
    accent: "#F0407A",
    accent2: "#FFD23F",
    pattern: "dots",
    defaultTitle: "SNAPPY BOOTH",
  },
  {
    id: "film",
    label: "Retro Film",
    style: "film",
    bg: "#17181C",
    ink: "#F6F1E7",
    accent: "#F5B83D",
    accent2: "#E85D3F",
    pattern: "none",
    defaultTitle: "FILM STRIP",
  },
  {
    id: "pop",
    label: "Pink Pop",
    style: "rounded",
    bg: "#FFDCE9",
    ink: "#2A1530",
    accent: "#E62E6C",
    accent2: "#FFE066",
    pattern: "stripes",
    defaultTitle: "SWEET MOMENTS",
  },
  {
    id: "midnight",
    label: "Midnight Solid",
    style: "solid",
    bg: "#171A2B",
    ink: "#F7F6F2",
    accent: "#FF5D8F",
    accent2: "#4ECDC4",
    pattern: "none",
    defaultTitle: "MIDNIGHT CLUB",
  },
  {
    id: "golden",
    label: "Golden Gradient",
    style: "gradient",
    bg: "#FFE7C2",
    bg2: "#F7A87B",
    ink: "#3A1F2B",
    accent: "#E85D3F",
    accent2: "#FFD23F",
    pattern: "stars",
    defaultTitle: "GOLDEN HOUR",
  },
] as const;

export const BORDERS: readonly BorderOption[] = [
  { id: "classic", label: "Klasik", radius: 8 },
  { id: "film", label: "Film Strip", radius: 2 },
  { id: "rounded", label: "Kartu Bulat", radius: 28 },
  { id: "solid", label: "Solid", radius: 0 },
  { id: "gradient", label: "Gradasi", radius: 16 },
] as const;

export const MODES: readonly ModeOption[] = [
  { id: "single", label: "1 Foto", slots: 1, hint: "Satu jepretan" },
  { id: "strip3", label: "1×3 Strip", slots: 3, hint: "3 pose berurutan" },
  { id: "strip4", label: "1×4 Strip", slots: 4, hint: "4 pose klasik" },
  { id: "grid", label: "2×2 Grid", slots: 4, hint: "4 pose kotak" },
] as const;

export const COUNTDOWNS = [3, 5, 10] as const;
export const STICKERS = [
  "✨", "⭐", "❤️", "😎", "🎉", "🌈", "🧸", "🍒", "💌",
  "🦋", "🔥", "😍", "🎀", "☀️", "🪩", "🐣", "📸", "💫",
] as const;

export const DISPLAY_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
export const MONO_FONT = '"JetBrains Mono", ui-monospace, monospace';

export const getFilter = (id: FilterId): FilterOption =>
  FILTERS.find((f) => f.id === id) ?? FILTERS[0]!;

export const getFrame = (id: FrameId): FrameTheme =>
  FRAMES.find((f) => f.id === id) ?? FRAMES[0]!;

export const getBorder = (id: BorderStyle): BorderOption =>
  BORDERS.find((b) => b.id === id) ?? BORDERS[0]!;

export const getMode = (id: CaptureMode): ModeOption =>
  MODES.find((m) => m.id === id) ?? MODES[3]!;

export const uid = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2, 11);
