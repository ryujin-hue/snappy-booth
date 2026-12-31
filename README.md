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
python3 -m http.server 8080
# lalu buka http://localhost:8080
```

> Akses kamera membutuhkan `https://` atau `localhost`. Di luar itu, fitur unggah foto tetap berfungsi.

## Build versi satu file
```bash
node build-standalone.mjs
# menghasilkan dist/index.html
```

## Struktur
| File | Isi |
| --- | --- |
| `index.html` | Struktur halaman & dialog bantuan |
| `styles.css` | Token visual retro, layout responsif, animasi & cetak |
| `app.js` | Kamera, jepretan, komposisi canvas PNG, stiker & ekspor |
| `build-standalone.mjs` | Bundler inline CSS/JS ke `dist/index.html` |
