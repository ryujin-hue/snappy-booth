# Snappy Booth ✦ — Studio Photobooth Lokal

Aplikasi photobooth berbasis **Vite + TypeScript** (zero runtime dependency) yang memproses kamera, filter, compositing, dan galeri **100% di browser** — tanpa server atau unggah foto. Siap di-deploy ke **Cloudflare Pages** (`snappy-booth`).

## Alur Studio 4 Langkah
| Langkah | Fitur |
| --- | --- |
| **01 Ambil** | Kamera depan/belakang, cermin, hitung mundur 3/5/10s, flash & suara, layout `1 Foto`, `1×3`, `1×4`, `2×2`, jepret berurutan + batal, upload galeri, retake per slot |
| **02 Gaya** | 7 filter langsung (Normal, B&W, Vintage/Retro, VHS, Warm, Cool, Soft Glow), 5 tema bingkai, 5 gaya tepi (klasik, film strip berlubang, kartu bulat, solid, gradasi), judul acara, kapsyen & cap tarikh |
| **03 Hias** | Tap/drag stiker emoji, kontrol perkecil/perbesar/putar/hapus, retake per pose |
| **04 Simpan** | Ekspor **PNG / JPEG / PDF** (opsional cut marks), Web Share API, galeri lokal **IndexedDB** (lihat kembali, unduh ulang, hapus) |

## Privasi & Ketahanan
- Stream kamera dan foto tidak pernah keluar dari perangkat; galeri tersimpan di IndexedDB browser.
- Viewfinder & panggung pratinjau berkunci tinggi (`fixed-height stage`, `aspect-ratio`) → **zero layout shift** saat kamera menyala atau saat jepretan masuk.
- Kontrol sentuh minimum `48×48px`, safe-area `env(safe-area-inset-*)`, input `16px` (anti-zoom iOS), `prefers-reduced-motion`, tema gelap/terang.
- Fallback jelas saat izin kamera ditolak atau kamera tidak tersedia (unggah foto dari galeri).

## Pembangunan Tempatan
```bash
npm install
npm run dev        # Vite dev server
npm run typecheck  # TypeScript strict
npm run lint       # ESLint
npm run build      # typecheck + Vite single-file build → dist/
npm run preview    # pratinjau hasil build
```

> Kamera memerlukan `https://` atau `localhost`. Cloudflare Pages menyediakan HTTPS otomatis.

## ☁️ Deploy ke Cloudflare Pages
Konfigurasi yang sudah ada dipertahankan: `wrangler.toml` (`pages_build_output_dir = "dist"`), `_headers` (disalin ke `dist/_headers` saat build), dan `.github/workflows/cloudflare-pages.yml`.

- **GitHub Actions:** push ke `main` → build `npm run build` → `pages deploy dist --project-name=snappy-booth`
- **Dashboard:** Build command `npm run build`, output directory `dist`
- **Wrangler CLI:** `npm run deploy`

## Struktur
| Path | Isi |
| --- | --- |
| `index.html` | Kerangka studio 4 langkah |
| `src/main.ts` | State, kamera, jepretan, stiker, ekspor & galeri |
| `src/config.ts` | Filter, tema bingkai, gaya tepi, layout & tipe |
| `src/canvas.ts` | Compositor canvas beresolusi tinggi & hit-test stiker |
| `src/pdf.ts` | Penulis PDF 1.4 mandiri (JPEG + cut marks) |
| `src/gallery.ts` | Penyimpanan IndexedDB |
| `src/sound.ts` | Efek suara Web Audio |
| `src/styles.css` | Token desain, zero-CLS layout, motion & mobile-native |
| `vite.config.ts` | Single-file bundle + salin `_headers` |
