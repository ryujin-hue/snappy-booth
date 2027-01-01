/** End-to-end DOM smoke test for the built single-file photobooth bundle. */
import { boot } from "./harness.mjs";

const assert = (cond, msg) => {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`✓ ${msg}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { win, doc, errors } = boot({
  getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }),
});
const q = (sel) => doc.querySelector(sel);
const qa = (sel) => [...doc.querySelectorAll(sel)];
const click = (el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
await wait(60);

assert(qa(".step-btn").length === 4, "4 langkah studio hadir");
assert(qa("#mode-list .chip").length === 4, "4 layout (1 foto, 1x3, 1x4, 2x2)");
assert(qa("#countdown-list .chip").length === 3, "timer 3s / 5s / 10s");
assert(qa("#filter-list .chip").length === 7, "7 filter warna");
assert(qa("#frame-list .chip").length === 5, "5 tema bingkai");
assert(qa("#border-list .chip").length === 5, "5 gaya tepi");
assert(qa("#sticker-tray button").length === 18, "18 stiker di tray");
assert(q("#camera-status").textContent === "SIAP", "kamera menunggu gesture pengguna (tanpa auto-prompt)");
click(q("#btn-start-camera"));
await wait(80);
assert(q("#camera-status").textContent === "KAMERA DEPAN", "tombol Aktifkan Kamera menyalakan kamera");
assert(q("#camera-placeholder").classList.contains("hidden"), "placeholder disembunyikan setelah kamera aktif");

click(q('#mode-list .chip[data-id="single"]'));
assert(qa("#shot-grid .shot-slot").length === 1, "layout 1 foto menampilkan 1 slot");

click(q('.step-btn[data-step="2"]'));
assert(!q("#panel-2").classList.contains("hidden"), "panel langkah 2 tampil");
click(q('#filter-list .chip[data-id="vhs"]'));
assert(doc.documentElement.style.getPropertyValue("--live-filter").includes("hue-rotate"), "filter VHS diterapkan live");
click(q('#frame-list .chip[data-id="film"]'));
assert(q('#border-list .chip[data-id="film"]').classList.contains("is-active"), "tema film mengaktifkan gaya film strip");

click(q('.step-btn[data-step="1"]'));
click(q("#btn-shutter"));
await wait(2600);
assert(qa("#shot-grid .shot-slot__img").length === 1, "jepretan menghasilkan 1 foto di slot");
assert(!q("#panel-2").classList.contains("hidden"), "setelah strip lengkap otomatis ke langkah 2");

click(q('.step-btn[data-step="3"]'));
click(q("#sticker-tray button"));
assert(!q("#sticker-tools").classList.contains("hidden"), "kontrol stiker muncul saat stiker dipilih");
click(q('[data-sticker-action="bigger"]'));
click(q('[data-sticker-action="rotate-right"]'));
click(q('[data-sticker-action="delete"]'));
assert(q("#sticker-tools").classList.contains("hidden"), "stiker bisa dihapus");

click(q('.step-btn[data-step="4"]'));
click(q("#btn-download"));
await wait(60);
click(q('#format-list .chip[data-id="pdf"]'));
assert(!q("#cutmarks-row").classList.contains("hidden"), "opsi cut marks muncul untuk PDF");
click(q("#btn-download"));
await wait(60);
click(q("#btn-save-gallery"));
await wait(100);
assert(q("#gallery-count").textContent === "(1)", "strip tersimpan ke galeri IndexedDB");
assert(qa(".gallery-card").length === 1, "kartu galeri tampil");
click(q('.gallery-card__actions button[aria-label="Hapus strip dari galeri"]'));
await wait(100);
assert(q("#gallery-count").textContent === "(0)", "strip bisa dihapus dari galeri");

assert(errors.length === 0, `tidak ada error runtime (${errors.join(" | ")})`);
console.log("\nALL SMOKE TESTS PASSED");
