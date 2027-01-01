/** Camera permission & button audit against the built bundle. */
import { boot } from "./harness.mjs";

const assert = (cond, msg) => {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`✓ ${msg}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (win, el) => el.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
const fakeStream = () => ({ getTracks: () => [{ stop() {} }] });

// 1. Denied permission → actionable message → retry after granting works
{
  let allow = false;
  let calls = 0;
  const { win, doc, errors } = boot({
    getUserMedia: async () => {
      calls++;
      if (!allow) throw new win.DOMException("denied", "NotAllowedError");
      return fakeStream();
    },
  });
  await wait(40);
  assert(doc.getElementById("camera-status").textContent === "SIAP", "tidak ada auto-prompt izin saat memuat");
  click(win, doc.getElementById("btn-start-camera"));
  await wait(60);
  assert(doc.getElementById("camera-status").textContent === "MODE UNGGAH", "izin ditolak → status MODE UNGGAH");
  assert(doc.getElementById("placeholder-title").textContent === "Izin kamera ditolak", "pesan izin ditolak spesifik");
  assert(!doc.getElementById("btn-start-camera").disabled, "tombol Aktifkan Kamera tetap aktif untuk dicoba lagi");

  allow = true;
  click(win, doc.getElementById("btn-start-camera"));
  await wait(60);
  assert(calls === 2, "klik tombol memicu permintaan kamera baru");
  assert(doc.getElementById("camera-status").textContent === "KAMERA DEPAN", "izin diberikan → kamera aktif");
  assert(doc.getElementById("camera-placeholder").classList.contains("hidden"), "placeholder hilang");
  assert(errors.length === 0, "tanpa error runtime pada skenario izin ditolak → diizinkan");
}

// 2. Camera busy / overconstrained → fallback to simple { video: true } constraints
{
  const seen = [];
  const { win, doc } = boot({
    getUserMedia: async (constraints) => {
      seen.push(constraints);
      if (seen.length === 1) throw new win.DOMException("busy", "NotReadableError");
      return fakeStream();
    },
  });
  await wait(40);
  click(win, doc.getElementById("btn-start-camera"));
  await wait(60);
  assert(seen.length === 2, "NotReadableError memicu fallback constraints");
  assert(seen[1].video === true, "fallback memakai { video: true }");
  assert(doc.getElementById("camera-status").textContent === "KAMERA DEPAN", "fallback berhasil menyalakan kamera");
}

// 3. Insecure context → clear HTTPS guidance, no hanging prompt
{
  const { win, doc } = boot({ secureContext: false });
  await wait(40);
  click(win, doc.getElementById("btn-start-camera"));
  await wait(40);
  assert(doc.getElementById("placeholder-title").textContent === "HTTPS diperlukan untuk kamera", "konteks non-HTTPS memberi panduan jelas");
  assert(doc.getElementById("btn-start-camera").disabled === false, "tombol tetap responsif di non-HTTPS");
}

// 4. Pending permission prompt → timeout guard frees the button
{
  const { win, doc } = boot({
    getUserMedia: () => new Promise(() => {}),
    timeoutScale: 0.005, // 12s → 60ms
  });
  await wait(20);
  click(win, doc.getElementById("btn-start-camera"));
  await wait(5);
  assert(doc.getElementById("btn-start-camera").disabled === true, "tombol berstatus memuat saat prompt menggantung");
  await wait(100);
  assert(doc.getElementById("btn-start-camera").disabled === false, "timeout membebaskan tombol kembali");
  assert(doc.getElementById("placeholder-title").textContent === "Izin kamera belum dijawab", "pesan timeout menjelaskan langkah selanjutnya");
  assert(doc.getElementById("camera-status").textContent === "MODE UNGGAH", "status berpindah ke MODE UNGGAH");
}

console.log("\nCAMERA AUDIT PASSED");
