# Snappy Booth ✦

Website photobooth strip retro & playful yang berjalan **100% di browser** — tanpa server, tanpa login, tanpa unggah foto ke mana pun.

## Fitur
- 📷 Kamera langsung (depan/belakang, cermin, timer 3/5 detik, lampu kilat + suara jepret) **atau** unggah foto dari galeri
- 🎨 8 filter warna yang bisa diganti kapan saja (foto mentah disimpan lokal, filter diterapkan saat komposisi)
- 🖼 5 tema bingkai retro (Krim Klasik, Pink Pop, Mint Arcade, Disco Malam, Sunset) dengan pola dots/stripes/checker/stars
- 🧩 4 layout: Strip 4, Strip 2, 1 Foto, Grid 2×2
- ✨ Stiker emoji yang bisa ditempel, digeser, diputar/dihapus langsung di pratinjau
- ✍️ Kapsyen & cap tarikh bahasa Indonesia
- ⬇ Unduh PNG beresolusi tinggi, bagikan (Web Share API), dan cetak
- ♿ Responsif untuk HP/desktop, tombol berlabel, `prefers-reduced-motion`

## Cara jalankan
Cukup buka `index.html` di browser (atau `dist/index.html` untuk versi satu file), atau jalankan server statis:

```bash
npm run dev
# lalu buka http://localhost:8080
```

> Akses kamera membutuhkan `https://` atau `localhost`. Cloudflare Pages otomatis menyediakan HTTPS, jadi kamera langsung berfungsi saat sudah deploy.

## Build versi satu file
```bash
npm run build
# menghasilkan dist/index.html + dist/_headers
```

## ☁️ Deploy ke Cloudflare Pages

### Opsi A — GitHub Actions (disyorkan)
Workflow `.github/workflows/cloudflare-pages.yml` membina dan deploy otomatis setiap push ke `main`.
Tetapkan repository secrets:

| Secret | Kegunaan |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token Cloudflare dengan akses deploy Pages |
| `CLOUDFLARE_ACCOUNT_ID` | ID akaun Cloudflare |

### Opsi B — Sambungan Git terus di Cloudflare Dashboard
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Node.js:** `20`

### Opsi C — Wrangler CLI
```bash
npm install -g wrangler
wrangler login
npm run deploy
```

Projek bernama `snappy-booth` (boleh diubah di `wrangler.toml` dan workflow).

## Struktur
| File | Isi |
| --- | --- |
| `index.html` | Struktur halaman & dialog bantuan |
| `styles.css` | Token visual retro, layout responsif, animasi & cetak |
| `app.js` | Kamera, jepretan, komposisi canvas PNG, stiker & ekspor |
| `build-standalone.mjs` | Bundler inline CSS/JS ke `dist/index.html` + salin `_headers` |
| `_headers` | Header keselamatan Cloudflare Pages (izin kamera, no-referrer) |
| `wrangler.toml` | Konfigurasi projek Cloudflare Pages |
| `.github/workflows/cloudflare-pages.yml` | Auto-deploy ke Cloudflare Pages |
| `scripts/serve.mjs` | Server statis lokal tanpa dependency |
