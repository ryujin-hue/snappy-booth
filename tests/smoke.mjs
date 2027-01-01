/**
 * Headless DOM smoke test for the built single-file bundle.
 * Runs in happy-dom with stubbed media/canvas/IndexedDB so the full app logic
 * (steps, capture, compositor, export, gallery) is exercised without a GPU.
 */
import { Window } from "happy-dom";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const scriptMatch = html.match(/<script type="module"[^>]*>([\s\S]*?)<\/script>/);
if (!scriptMatch) throw new Error("No inlined module script in dist/index.html");

const win = new Window({ url: "https://snappy-booth.pages.dev/" });
win.console = console;
const doc = win.document;
doc.write(html.replace(/<script type="module"[^>]*>[\s\S]*?<\/script>/, ""));

const errors = [];
win.addEventListener("error", (e) => errors.push(String(e.error ?? e.message)));
win.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));

// ---- Canvas 2D stub ----
const noop = () => {};
const stubCtx = () => ({
  fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1, filter: "none",
  font: "", textAlign: "", textBaseline: "", shadowColor: "", shadowBlur: 0,
  shadowOffsetY: 0, globalCompositeOperation: "source-over",
  fillRect: noop, strokeRect: noop, clearRect: noop, beginPath: noop,
  moveTo: noop, lineTo: noop, arcTo: noop, arc: noop, closePath: noop,
  fill: noop, stroke: noop, save: noop, restore: noop, setLineDash: noop,
  clip: noop, translate: noop, scale: noop, rotate: noop, drawImage: noop,
  fillText: noop,
  measureText: (t) => ({ width: t.length * 12 }),
  createLinearGradient: () => ({ addColorStop: noop }),
  createRadialGradient: () => ({ addColorStop: noop }),
});
const JPEG_1PX = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=";
let canvasCalls = 0;
win.HTMLCanvasElement.prototype.getContext = function () {
  canvasCalls++;
  return stubCtx();
};
win.HTMLCanvasElement.prototype.toDataURL = function (mime) {
  return mime === "image/jpeg" ? JPEG_1PX : "data:image/png;base64,iVBORw0KGgo=";
};
const blobs = [];
win.HTMLCanvasElement.prototype.toBlob = function (cb, mime) {
  blobs.push({ type: mime, width: this.width, height: this.height });
  cb(new win.Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: mime }));
};
win.URL.createObjectURL = (blob) => {
  blobs.push({ type: blob.type, captured: true });
  return "blob:smoke";
};
win.URL.revokeObjectURL = noop;

// ---- Camera stub ----
win.navigator.mediaDevices = {
  getUserMedia: async () => ({ getTracks: () => [{ stop: noop }] }),
};
Object.defineProperty(win.HTMLMediaElement.prototype, "srcObject", {
  set: () => {}, get: () => null, configurable: true,
});
Object.defineProperty(win.HTMLVideoElement.prototype, "readyState", { get: () => 4 });
Object.defineProperty(win.HTMLVideoElement.prototype, "videoWidth", { get: () => 640 });
Object.defineProperty(win.HTMLVideoElement.prototype, "videoHeight", { get: () => 480 });
win.HTMLVideoElement.prototype.play = async () => {};

// ---- IndexedDB stub ----
const store = new Map();
function fakeRequest(value) {
  const req = { result: value, onerror: null, onupgradeneeded: null };
  Object.defineProperty(req, "onsuccess", {
    set(fn) { queueMicrotask(() => fn?.({ target: req })); },
  });
  return req;
}
win.indexedDB = {
  open: () => {
    const tx = {
      onerror: null,
      objectStore: () => ({
        put: (entry) => { store.set(entry.id, entry); return fakeRequest(entry); },
        getAll: () => fakeRequest([...store.values()]),
        delete: (id) => { store.delete(id); return fakeRequest(); },
        clear: () => { store.clear(); return fakeRequest(); },
      }),
    };
    Object.defineProperty(tx, "oncomplete", {
      set(fn) { queueMicrotask(() => fn?.()); },
    });
    const db = {
      objectStoreNames: { contains: (n) => n === "strips" },
      createObjectStore: () => {},
      transaction: () => tx,
      close: noop,
    };
    return fakeRequest(db);
  },
};

// ---- Boot ----
win.eval(scriptMatch[1]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(60);

const assert = (cond, msg) => {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`✓ ${msg}`);
};

const q = (sel) => doc.querySelector(sel);
const qa = (sel) => [...doc.querySelectorAll(sel)];
const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));

assert(qa(".step-btn").length === 4, "4 langkah studio hadir");
assert(qa("#mode-list .chip").length === 4, "4 layout (1 foto, 1x3, 1x4, 2x2)");
assert(qa("#countdown-list .chip").length === 3, "timer 3s / 5s / 10s");
assert(qa("#filter-list .chip").length === 7, "7 filter warna");
assert(qa("#frame-list .chip").length === 5, "5 tema bingkai");
assert(qa("#border-list .chip").length === 5, "5 gaya tepi");
assert(qa("#sticker-tray button").length === 18, "18 stiker di tray");
assert(q("#camera-status").textContent === "KAMERA DEPAN", "kamera berhasil diinisialisasi");

// Switch to single-shot mode for a fast capture test
click(q('#mode-list .chip[data-id="single"]'));
assert(qa("#shot-grid .shot-slot").length === 1, "layout 1 foto menampilkan 1 slot");

// Step 2: filter & frame
click(q('.step-btn[data-step="2"]'));
assert(!q("#panel-2").classList.contains("hidden"), "panel langkah 2 tampil");
click(q('#filter-list .chip[data-id="vhs"]'));
assert(doc.documentElement.style.getPropertyValue("--live-filter").includes("hue-rotate"), "filter VHS diterapkan live");
click(q('#frame-list .chip[data-id="film"]'));
assert(q('#border-list .chip[data-id="film"]').classList.contains("is-active"), "tema film mengaktifkan gaya film strip");

// Step 1: capture one shot (3s countdown)
click(q('.step-btn[data-step="1"]'));
click(q("#btn-shutter"));
await wait(2600);
assert(qa("#shot-grid .shot-slot__img").length === 1, "jepretan menghasilkan 1 foto di slot");
assert(canvasCalls > 0, "compositor canvas dipanggil");
assert(q("#panel-2").classList.contains("hidden") === false, "setelah strip lengkap otomatis ke langkah 2");

// Step 3: stickers
click(q('.step-btn[data-step="3"]'));
click(q("#sticker-tray button"));
assert(!q("#sticker-tools").classList.contains("hidden"), "kontrol stiker muncul saat stiker dipilih");
click(q('[data-sticker-action="bigger"]'));
click(q('[data-sticker-action="rotate-right"]'));
click(q('[data-sticker-action="delete"]'));
assert(q("#sticker-tools").classList.contains("hidden"), "stiker bisa dihapus");

// Step 4: PNG + PDF export & local gallery
click(q('.step-btn[data-step="4"]'));
click(q("#btn-download"));
await wait(60);
assert(blobs.some((b) => b.type === "image/png"), "unduh PNG menghasilkan blob PNG");
click(q('#format-list .chip[data-id="pdf"]'));
assert(!q("#cutmarks-row").classList.contains("hidden"), "opsi cut marks muncul untuk PDF");
click(q("#btn-download"));
await wait(60);
assert(blobs.some((b) => b.type === "application/pdf"), "unduh PDF menghasilkan blob PDF");

click(q("#btn-save-gallery"));
await wait(100);
assert(q("#gallery-count").textContent === "(1)", "strip tersimpan ke galeri IndexedDB");
assert(qa(".gallery-card").length === 1, "kartu galeri tampil");
click(q('.gallery-card__actions button[aria-label="Hapus strip dari galeri"]'));
await wait(100);
assert(q("#gallery-count").textContent === "(0)", "strip bisa dihapus dari galeri");

assert(errors.length === 0, `tidak ada error runtime (${errors.join(" | ")})`);
console.log("\nALL SMOKE TESTS PASSED");
