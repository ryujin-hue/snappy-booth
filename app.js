/* ============ Snappy Booth — App Logic ============ */
(() => {
  'use strict';

  const FILTERS = [
    { id: 'none',  label: 'Normal',      css: 'none' },
    { id: 'warm',  label: 'Retro',       css: 'sepia(.28) saturate(1.35) contrast(1.05) brightness(1.04)' },
    { id: 'bw',    label: 'B&W',         css: 'grayscale(1) contrast(1.15)' },
    { id: 'vivid', label: 'Pop',         css: 'saturate(1.65) contrast(1.12)' },
    { id: 'fade',  label: 'Fade',        css: 'contrast(.88) brightness(1.12) saturate(.78) sepia(.12)' },
    { id: 'cool',  label: 'Cool',        css: 'hue-rotate(14deg) saturate(1.15) contrast(1.06)' },
    { id: 'sepia', label: 'Sepia',       css: 'sepia(.8) contrast(1.03)' },
    { id: 'noir',  label: 'Noir',        css: 'grayscale(1) contrast(1.5) brightness(.9)' },
  ];

  const THEMES = [
    { id: 'cream',  label: 'Krim Klasik',  bg: '#FFF6E5', ink: '#1E1A2B', accent: '#FF5D8F', accent2: '#FFD23F', pattern: 'dots',    title: 'SNAPPY BOOTH' },
    { id: 'pink',   label: 'Pink Pop',     bg: '#FFD9E8', ink: '#2A1530', accent: '#FF3D7F', accent2: '#FFE066', pattern: 'stripes', title: 'SWEET MOMENTS' },
    { id: 'mint',   label: 'Mint Arcade',  bg: '#D6F7F1', ink: '#123A3A', accent: '#00A896', accent2: '#FF9F1C', pattern: 'checker', title: 'ARCADE SNAPS' },
    { id: 'dark',   label: 'Disco Malam',  bg: '#1E1A2B', ink: '#FFF6E5', accent: '#FF5D8F', accent2: '#4ECDC4', pattern: 'stars',   title: 'MIDNIGHT CLUB' },
    { id: 'sunset', label: 'Sunset',       bg: '#FFE7C7', ink: '#3A1F2B', accent: '#FF6B4A', accent2: '#FFC857', pattern: 'dots',    title: 'GOLDEN HOUR' },
  ];

  const LAYOUTS = [
    { id: 'strip4', label: 'Strip 4',  slots: 4 },
    { id: 'strip2', label: 'Strip 2',  slots: 2 },
    { id: 'single', label: '1 Foto',   slots: 1 },
    { id: 'grid',   label: 'Grid 2×2', slots: 4 },
  ];

  const STICKERS = ['✨', '⭐', '❤️', '😎', '🎉', '🌈', '🧸', '🍒', '💌', '🦋', '🔥', '😍', '🎀', '☀️', '🪩', '🐣'];

  const state = {
    filter: 'warm',
    timer: 3,
    layout: 'strip4',
    theme: 'cream',
    shots: [],          // { id, dataUrl }
    stickers: [],       // { id, emoji, nx, ny, rot, scale }
    selectedSticker: null,
    caption: '',
    showDate: true,
    mirror: true,
    facingMode: 'user',
    sound: true,
    stream: null,
    uploadedImage: null,
    capturing: false,
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    video: $('video'), uploaded: $('uploaded-preview'), placeholder: $('camera-placeholder'),
    cameraBox: $('camera-box'), cameraStatus: $('camera-status'), cameraHint: $('camera-hint'),
    countdown: $('countdown'), flash: $('flash'), fileInput: $('file-input'),
    btnStart: $('btn-start-camera'), btnCamera: $('btn-camera'), btnSwitch: $('btn-switch'),
    btnMirror: $('btn-mirror'), btnShutter: $('btn-shutter'), btnSound: $('btn-sound'),
    btnHelp: $('btn-help'), helpDialog: $('help-dialog'), btnCloseHelp: $('btn-close-help'),
    filterList: $('filter-list'), timerList: $('timer-list'), layoutList: $('layout-list'),
    themeList: $('theme-list'), stickerList: $('sticker-list'),
    canvas: $('strip-canvas'), previewEmpty: $('preview-empty'),
    shotsRow: $('shots-row'), slotCount: $('slot-count'), shutterNote: $('shutter-note'),
    captionInput: $('caption-input'), dateToggle: $('date-toggle'),
    btnClearStickers: $('btn-clear-stickers'), btnDownload: $('btn-download'),
    btnShare: $('btn-share'), btnPrint: $('btn-print'), btnReset: $('btn-reset'),
    status: $('status'),
  };

  const imgCache = new Map();
  let renderVersion = 0;
  let lastRendered = null;
  let audioCtx = null;
  let statusTimer = null;

  const uid = () => Math.random().toString(36).slice(2, 9);
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const chosen = (list, id) => list.find((item) => item.id === id) || list[0];
  const currentLayout = () => chosen(LAYOUTS, state.layout);
  const currentTheme = () => chosen(THEMES, state.theme);
  const currentFilter = () => chosen(FILTERS, state.filter);

  function status(msg) {
    el.status.textContent = msg;
    el.status.classList.add('is-on');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => el.status.classList.remove('is-on'), 3000);
  }

  /* ---------- sound (Web Audio, no assets) ---------- */
  function tone(freq, duration, type = 'sine', gain = 0.08, startOffset = 0) {
    if (!state.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime + startOffset;
      const osc = audioCtx.createOscillator();
      const amp = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      amp.gain.setValueAtTime(gain, t);
      amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(amp).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch { /* audio unavailable — silent fallback */ }
  }
  const beep = () => tone(660, 0.1, 'triangle', 0.06);
  function playShutter() {
    tone(1200, 0.045, 'square', 0.05);
    tone(520, 0.09, 'triangle', 0.08, 0.04);
    tone(880, 0.12, 'sine', 0.05, 0.12);
  }

  /* ---------- chips ---------- */
  function makeChips(container, items, activeId, onSelect, renderItem) {
    container.innerHTML = '';
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (item.id === activeId ? ' is-active' : '');
      btn.dataset.id = item.id;
      btn.setAttribute('aria-pressed', String(item.id === activeId));
      btn.innerHTML = renderItem ? renderItem(item) : item.label;
      btn.addEventListener('click', () => onSelect(item.id));
      container.appendChild(btn);
    });
  }

  function renderControls() {
    makeChips(el.filterList, FILTERS, state.filter, (id) => {
      state.filter = id;
      applyLiveFilter();
      renderControls();
      renderStrip();
    }, (f) => `<span class="chip__dot" style="background:${filterSwatch(f.id)}"></span>${f.label}`);

    makeChips(el.timerList, [
      { id: '0', label: 'Matikan' }, { id: '3', label: '3 detik' }, { id: '5', label: '5 detik' },
    ], String(state.timer), (id) => {
      state.timer = Number(id);
      renderControls();
      status(state.timer ? `Timer ${state.timer} detik aktif` : 'Timer dimatikan');
    });

    makeChips(el.layoutList, LAYOUTS, state.layout, (id) => {
      state.layout = id;
      renderControls();
      renderShots();
      renderStrip();
    });

    makeChips(el.themeList, THEMES, state.theme, (id) => {
      state.theme = id;
      renderControls();
      renderStrip();
    }, (t) => `<span class="chip__dot" style="background:${t.bg}"></span>${t.label}`);

    makeChips(el.stickerList, STICKERS.map((e) => ({ id: e, label: e })), '', (emoji) => {
      addSticker(emoji);
    }, (s) => s.label);
    el.stickerList.querySelectorAll('.chip').forEach((c) => c.classList.add('sticker-chip'));
  }

  function filterSwatch(id) {
    return ({
      none: '#F2F2F2', warm: '#E8B67A', bw: '#8C8C8C', vivid: '#FF5D8F',
      fade: '#E5D9C8', cool: '#7EC8E3', sepia: '#C38B4F', noir: '#363636',
    })[id] || '#ccc';
  }

  function applyLiveFilter() {
    document.documentElement.style.setProperty('--live-filter', currentFilter().css);
  }

  function updateCounts() {
    const total = currentLayout().slots;
    el.slotCount.textContent = `${state.shots.length}/${total} FOTO`;
    el.shutterNote.textContent = state.shots.length >= total
      ? 'Slot penuh • hapus foto untuk jepret lagi'
      : `Tekan tombol atau Spasi • sisa ${total - state.shots.length} slot`;
  }

  /* ---------- camera ---------- */
  function showPlaceholder(show, title, desc) {
    el.placeholder.classList.toggle('hidden', !show);
    if (title) el.placeholder.querySelector('.placeholder__title').textContent = title;
    if (desc) el.placeholder.querySelector('.placeholder__desc').textContent = desc;
  }

  function stopCamera() {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
      state.stream = null;
    }
  }

  async function startCamera(facing = state.facingMode) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showPlaceholder(true, 'Kamera tidak tersedia', 'Browser ini tidak mendukung akses kamera. Unggah foto dari galeri untuk tetap bermain.');
      el.cameraStatus.textContent = 'Mode Unggah';
      return false;
    }
    stopCamera();
    state.uploadedImage = null;
    el.uploaded.classList.add('hidden');
    el.cameraStatus.textContent = 'Menyala…';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      state.stream = stream;
      state.facingMode = facing;
      el.video.srcObject = stream;
      await el.video.play().catch(() => {});
      showPlaceholder(false);
      el.cameraStatus.textContent = 'Kamera Aktif';
      el.cameraBox.classList.toggle('mirrored', state.mirror && facing === 'user');
      return true;
    } catch {
      stopCamera();
      showPlaceholder(true, 'Kamera belum menyala', 'Izin kamera ditolak atau tidak tersedia. Kamu tetap bisa unggah foto dari galeri!');
      el.cameraStatus.textContent = 'Mode Unggah';
      return false;
    }
  }

  function handleUpload(file) {
    if (!file || !file.type.startsWith('image/')) {
      status('Pilih file gambar (JPG, PNG, WebP)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        stopCamera();
        state.uploadedImage = img;
        el.video.srcObject = null;
        el.uploaded.src = reader.result;
        el.uploaded.classList.remove('hidden');
        el.cameraBox.classList.remove('mirrored');
        showPlaceholder(false);
        el.cameraStatus.textContent = 'Foto Galeri';
        el.cameraHint.textContent = 'Foto siap! Tekan SNAP! untuk memasukkan ke strip';
        status('Foto berhasil dimuat dari galeri ✦');
      };
      img.onerror = () => status('Gagal membaca gambar');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    el.fileInput.value = '';
  }

  function captureRawFrame() {
    const src = state.uploadedImage || (el.video.readyState >= 2 ? el.video : null);
    if (!src) { status('Kamera belum siap — aktifkan kamera atau unggah foto'); return null; }
    const w = src.videoWidth || src.naturalWidth;
    const h = src.videoHeight || src.naturalHeight;
    if (!w || !h) { status('Ukuran gambar belum terbaca, coba lagi'); return null; }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (!state.uploadedImage && state.mirror && state.facingMode === 'user') {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(src, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.92);
  }

  async function runCountdown(seconds) {
    el.btnShutter.classList.add('is-busy');
    for (let i = seconds; i > 0; i--) {
      el.countdown.textContent = String(i);
      el.countdown.classList.remove('is-on');
      void el.countdown.offsetWidth; // restart animation
      el.countdown.classList.add('is-on');
      beep();
      await delay(720);
    }
    el.countdown.textContent = '';
    el.countdown.classList.remove('is-on');
    el.btnShutter.classList.remove('is-busy');
  }

  function playFlash() {
    el.flash.classList.remove('is-on');
    void el.flash.offsetWidth;
    el.flash.classList.add('is-on');
  }

  async function takeShot() {
    if (state.capturing) return;
    if (state.shots.length >= currentLayout().slots) {
      status('Slot sudah penuh! Hapus salah satu foto atau ganti layout');
      return;
    }
    if (!state.stream && !state.uploadedImage) {
      const ok = await startCamera();
      if (!ok) { status('Aktifkan kamera atau unggah foto dulu ya ✦'); return; }
    }
    state.capturing = true;
    if (state.timer > 0) await runCountdown(state.timer);
    const raw = captureRawFrame();
    if (raw) {
      playFlash();
      playShutter();
      state.shots.push({ id: uid(), dataUrl: raw });
      renderShots();
      await renderStrip();
      if (state.shots.length >= currentLayout().slots) status('Strip lengkap! Tambah stiker & unduh PNG ✦');
    }
    state.capturing = false;
  }

  /* ---------- shots UI ---------- */
  function renderShots() {
    const total = currentLayout().slots;
    el.shotsRow.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const shot = state.shots[i];
      const slot = document.createElement('div');
      slot.className = 'shot-slot';
      if (shot) {
        const img = document.createElement('img');
        img.src = shot.dataUrl;
        img.alt = `Foto ${i + 1}`;
        slot.appendChild(img);
        const tools = document.createElement('div');
        tools.className = 'shot-slot__tools';
        const retake = document.createElement('button');
        retake.type = 'button';
        retake.textContent = '↻';
        retake.title = 'Jepret ulang foto ini';
        retake.setAttribute('aria-label', `Jepret ulang foto ${i + 1}`);
        retake.addEventListener('click', () => retakeShot(i));
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '✕';
        remove.title = 'Hapus foto ini';
        remove.setAttribute('aria-label', `Hapus foto ${i + 1}`);
        remove.addEventListener('click', () => {
          state.shots.splice(i, 1);
          renderShots();
          renderStrip();
        });
        tools.append(retake, remove);
        slot.appendChild(tools);
      } else {
        slot.innerHTML = `<span class="shot-slot__empty" aria-hidden="true">＋</span><small>SLOT ${i + 1}</small>`;
      }
      el.shotsRow.appendChild(slot);
    }
    updateCounts();
  }

  async function retakeShot(i) {
    state.shots.splice(i, 1);
    renderShots();
    await renderStrip();
    takeShot();
  }

  /* ---------- strip composition ---------- */
  function loadImage(src) {
    if (imgCache.has(src)) return imgCache.get(src);
    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
    imgCache.set(src, promise);
    return promise;
  }

  function getGeometry(layoutId) {
    if (layoutId === 'single') {
      const W = 900, pad = 56, headerH = 140, footerH = 150, gap = 0;
      const sw = W - pad * 2, sh = Math.round(sw / 1.25);
      return { W, H: headerH + sh + footerH, pad, headerH, footerH, gap,
        slots: [{ x: pad, y: headerH, w: sw, h: sh }] };
    }
    if (layoutId === 'grid') {
      const W = 900, pad = 56, headerH = 140, footerH = 150, gap = 20;
      const sw = Math.floor((W - pad * 2 - gap) / 2), sh = Math.round(sw / 1.22);
      return { W, H: headerH + sh * 2 + gap + footerH, pad, headerH, footerH, gap,
        slots: [
          { x: pad, y: headerH, w: sw, h: sh },
          { x: pad + sw + gap, y: headerH, w: sw, h: sh },
          { x: pad, y: headerH + sh + gap, w: sw, h: sh },
          { x: pad + sw + gap, y: headerH + sh + gap, w: sw, h: sh },
        ] };
    }
    // strip4 / strip2
    const W = 640, pad = 42, headerH = 132, footerH = 140, gap = 18;
    const count = layoutId === 'strip2' ? 2 : 4;
    const sw = W - pad * 2, sh = Math.round(sw / 1.28);
    const slots = Array.from({ length: count }, (_, i) => ({
      x: pad, y: headerH + i * (sh + gap), w: sw, h: sh,
    }));
    return { W, H: headerH + count * sh + (count - 1) * gap + footerH, pad, headerH, footerH, gap, slots };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawPattern(ctx, theme, W, H) {
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = theme.accent;
    ctx.strokeStyle = theme.accent;
    if (theme.pattern === 'dots') {
      for (let y = 20; y < H; y += 28) {
        for (let x = 20; x < W; x += 28) {
          ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (theme.pattern === 'stripes') {
      ctx.lineWidth = 5;
      for (let i = -H; i < W + H; i += 28) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
      }
    } else if (theme.pattern === 'checker') {
      for (let y = 0; y < H; y += 34) {
        for (let x = 0; x < W; x += 34) {
          if (((x + y) / 34) % 2 === 0) ctx.fillRect(x, y, 17, 17);
        }
      }
    } else if (theme.pattern === 'stars') {
      ctx.font = '22px serif';
      ctx.textAlign = 'center';
      for (let y = 36; y < H; y += 62) {
        for (let x = 36; x < W; x += 64) {
          ctx.fillText('✦', x + ((y / 62) % 2) * 30, y);
        }
      }
    }
    ctx.restore();
  }

  function drawCover(ctx, img, x, y, w, h, filterCss) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const ir = iw / ih;
    const sr = w / h;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (ir > sr) { sw = img.height * sr; sx = (img.width - sw) / 2; }
    else { sh = img.width / sr; sy = (img.height - sh) / 2; }
    ctx.save();
    ctx.filter = filterCss || 'none';
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function drawTextFit(ctx, text, x, y, maxWidth, startSize, minSize, family, weight) {
    let size = startSize;
    ctx.font = `${weight} ${size}px ${family}`;
    while (ctx.measureText(text).width > maxWidth && size > minSize) {
      size -= 2;
      ctx.font = `${weight} ${size}px ${family}`;
    }
    ctx.fillText(text, x, y);
    return size;
  }

  async function renderStrip(forExport = false) {
    const version = ++renderVersion;
    const g = getGeometry(state.layout);
    const theme = currentTheme();
    const filterCss = currentFilter().css;
    const canvas = el.canvas;
    canvas.dataset.layout = state.layout;
    canvas.width = g.W;
    canvas.height = g.H;
    const ctx = canvas.getContext('2d');

    // Background + pattern
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, g.W, g.H);
    drawPattern(ctx, theme, g.W, g.H);

    // Outer frames
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 6;
    roundRect(ctx, 12, 12, g.W - 24, g.H - 24, 18);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = theme.accent;
    roundRect(ctx, 24, 24, g.W - 48, g.H - 48, 12);
    ctx.stroke();
    ctx.restore();

    // Header
    const display = '"Bricolage Grotesque", "Arial Rounded MT Bold", system-ui, sans-serif';
    const mono = '"Space Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    roundRect(ctx, g.W / 2 - 190, 42, 380, 56, 12);
    ctx.fillStyle = theme.accent2;
    ctx.fill();
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = theme.ink;
    drawTextFit(ctx, theme.title, g.W / 2, 71, 350, 36, 22, display, '800');
    ctx.fillStyle = theme.ink;
    ctx.font = `700 13px ${mono}`;
    ctx.fillText('✦  FOTO STRIP INSTAN  ✦', g.W / 2, 116);
    ctx.restore();

    // Load shot images
    const images = await Promise.all(state.shots.map((s) => loadImage(s.dataUrl).catch(() => null)));
    if (version !== renderVersion) return;

    // Slots
    for (let i = 0; i < g.slots.length; i++) {
      const r = g.slots[i];
      const img = images[i];
      ctx.save();
      if (img) {
        roundRect(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.clip();
        drawCover(ctx, img, r.x, r.y, r.w, r.h, filterCss);
      } else {
        roundRect(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.fillStyle = theme.accent2;
        ctx.globalAlpha = 0.22;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.setLineDash([9, 7]);
        ctx.strokeStyle = theme.ink;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = theme.ink;
        ctx.globalAlpha = 0.45;
        ctx.textAlign = 'center';
        ctx.font = `800 44px ${display}`;
        ctx.fillText('📷', r.x + r.w / 2, r.y + r.h / 2 - 22);
        ctx.font = `700 16px ${mono}`;
        ctx.fillText(`SNAP ${String(i + 1).padStart(2, '0')}`, r.x + r.w / 2, r.y + r.h / 2 + 28);
      }
      ctx.restore();

      // Slot border & number badge
      roundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.arc(r.x + 24, r.y + 24, 17, 0, Math.PI * 2);
      ctx.fillStyle = theme.accent2;
      ctx.fill();
      ctx.strokeStyle = theme.ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = theme.ink;
      ctx.font = `700 12px ${mono}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1).padStart(2, '0'), r.x + 24, r.y + 25);
      ctx.restore();
    }

    // Footer
    const footerY = g.H - g.footerH;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const caption = (state.caption || '').trim() || 'KEEP SMILING! ✦';
    ctx.fillStyle = theme.ink;
    drawTextFit(ctx, caption, g.W / 2, footerY + 54, g.W - 90, 28, 15, display, '800');
    if (state.showDate) {
      const dateStr = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric',
      }).format(new Date()).toUpperCase();
      ctx.font = `700 13px ${mono}`;
      ctx.fillStyle = theme.accent;
      ctx.fillText(`✦ ${dateStr} ✦`, g.W / 2, footerY + 98);
    }
    ctx.restore();

    // Stickers
    state.stickers.forEach((st) => {
      ctx.save();
      ctx.translate(st.nx * g.W, st.ny * g.H);
      ctx.rotate(st.rot);
      const fontSize = Math.round(g.W * 0.09 * st.scale);
      ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,.25)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
      ctx.fillText(st.emoji, 0, 0);
      ctx.restore();
      if (!forExport && st.id === state.selectedSticker) {
        ctx.save();
        ctx.translate(st.nx * g.W, st.ny * g.H);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, fontSize * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(fontSize * 0.55, -fontSize * 0.55, 12, 0, Math.PI * 2);
        ctx.fillStyle = theme.ink;
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `700 15px ${mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×', fontSize * 0.55, -fontSize * 0.55 + 1);
        ctx.restore();
      }
    });

    el.previewEmpty.classList.toggle('hidden', state.shots.length > 0);
    if (version === renderVersion) lastRendered = { geometry: g, forExport };
  }

  /* ---------- stickers ---------- */
  function addSticker(emoji) {
    const g = getGeometry(state.layout);
    const st = {
      id: uid(), emoji,
      nx: 0.25 + Math.random() * 0.5,
      ny: 0.12 + Math.random() * 0.76,
      rot: (Math.random() - 0.5) * 0.35,
      scale: 1,
    };
    state.stickers.push(st);
    state.selectedSticker = st.id;
    renderStrip();
    status(`Stiker ${emoji} ditempel — geser untuk atur posisi`);
  }

  function removeSticker(id) {
    state.stickers = state.stickers.filter((s) => s.id !== id);
    if (state.selectedSticker === id) state.selectedSticker = null;
    renderStrip();
  }

  function canvasPoint(e) {
    const rect = el.canvas.getBoundingClientRect();
    const g = getGeometry(state.layout);
    return {
      x: (e.clientX - rect.left) * (g.W / rect.width),
      y: (e.clientY - rect.top) * (g.H / rect.height),
      g,
    };
  }

  function hitSticker(x, y, g) {
    for (let i = state.stickers.length - 1; i >= 0; i--) {
      const st = state.stickers[i];
      const sx = st.nx * g.W, sy = st.ny * g.H;
      const r = g.W * 0.075 * st.scale;
      // removal badge check
      if (st.id === state.selectedSticker && Math.hypot(x - (sx + r * 0.62), y - (sy + r * 0.62)) < 18) {
        return { sticker: st, remove: true };
      }
      if (Math.hypot(x - sx, y - sy) < r) return { sticker: st, remove: false };
    }
    return null;
  }

  let dragging = null;
  el.canvas.addEventListener('pointerdown', (e) => {
    const { x, y, g } = canvasPoint(e);
    const hit = hitSticker(x, y, g);
    if (!hit) { state.selectedSticker = null; renderStrip(); return; }
    if (hit.remove) { removeSticker(hit.sticker.id); return; }
    state.selectedSticker = hit.sticker.id;
    dragging = { sticker: hit.sticker, ox: x - hit.sticker.nx * g.W, oy: y - hit.sticker.ny * g.H, moved: false };
    el.canvas.classList.add('is-dragging');
    el.canvas.setPointerCapture(e.pointerId);
    renderStrip();
  });
  el.canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const { x, y, g } = canvasPoint(e);
    dragging.moved = true;
    dragging.sticker.nx = Math.max(0.04, Math.min(0.96, (x - dragging.ox) / g.W));
    dragging.sticker.ny = Math.max(0.03, Math.min(0.97, (y - dragging.oy) / g.H));
    renderStrip();
  });
  const endDrag = () => { dragging = null; el.canvas.classList.remove('is-dragging'); };
  el.canvas.addEventListener('pointerup', endDrag);
  el.canvas.addEventListener('pointercancel', endDrag);
  el.canvas.addEventListener('dblclick', (e) => {
    const { x, y, g } = canvasPoint(e);
    const hit = hitSticker(x, y, g);
    if (hit) removeSticker(hit.sticker.id);
  });

  /* ---------- export ---------- */
  async function getBlob() {
    await renderStrip(true);
    return new Promise((resolve, reject) => {
      el.canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('toBlob failed')), 'image/png');
    });
  }

  function fileStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  }

  async function download() {
    if (!state.shots.length) { status('Ambil minimal satu foto dulu ya ✦'); return; }
    try {
      const blob = await getBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `snappy-booth-${fileStamp()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      status('PNG berhasil diunduh! Selamat cetak ✦');
    } catch { status('Gagal menyiapkan PNG, coba lagi'); }
  }

  async function share() {
    if (!state.shots.length) { status('Ambil minimal satu foto dulu ya ✦'); return; }
    try {
      const blob = await getBlob();
      const file = new File([blob], `snappy-booth-${fileStamp()}.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Snappy Booth ✦', text: 'Foto strip dari Snappy Booth!' });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 15000);
        status('Bagikan tidak didukung di browser ini — PNG sudah diunduh');
      }
    } catch (err) {
      if (err && err.name !== 'AbortError') status('Gagal membagikan, coba Unduh PNG');
    }
  }

  async function printStrip() {
    if (!state.shots.length) { status('Ambil minimal satu foto dulu ya ✦'); return; }
    await renderStrip(true);
    const sheet = document.createElement('div');
    sheet.className = 'print-sheet';
    const img = document.createElement('img');
    img.src = el.canvas.toDataURL('image/png');
    sheet.appendChild(img);
    document.body.appendChild(sheet);
    try { window.print(); } catch { status('Menu cetak tidak tersedia — gunakan Unduh PNG'); }
    setTimeout(() => sheet.remove(), 1000);
  }

  function resetAll() {
    state.shots = [];
    state.stickers = [];
    state.selectedSticker = null;
    state.caption = '';
    el.captionInput.value = '';
    state.showDate = true;
    el.dateToggle.checked = true;
    renderShots();
    renderStrip();
    status('Studio dibersihkan, siap jepret lagi ✦');
  }

  /* ---------- wire up ---------- */
  el.btnStart.addEventListener('click', () => startCamera());
  el.btnCamera.addEventListener('click', async () => {
    if (state.stream) {
      stopCamera();
      el.video.srcObject = null;
      showPlaceholder(true, 'Kamera dimatikan', 'Nyalakan lagi kapan saja, atau unggah foto dari galeri.');
      el.cameraStatus.textContent = 'Mati';
    } else {
      await startCamera();
    }
  });
  el.btnSwitch.addEventListener('click', () => {
    state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
    el.cameraBox.classList.toggle('mirrored', state.mirror && state.facingMode === 'user');
    startCamera(state.facingMode);
    status(state.facingMode === 'user' ? 'Kamera depan' : 'Kamera belakang');
  });
  el.btnMirror.addEventListener('click', () => {
    state.mirror = !state.mirror;
    el.btnMirror.classList.toggle('is-active', state.mirror);
    el.btnMirror.setAttribute('aria-pressed', String(state.mirror));
    el.cameraBox.classList.toggle('mirrored', state.mirror && state.facingMode === 'user');
  });
  el.fileInput.addEventListener('change', (e) => handleUpload(e.target.files[0]));
  el.btnShutter.addEventListener('click', takeShot);
  el.btnSound.addEventListener('click', () => {
    state.sound = !state.sound;
    el.btnSound.textContent = state.sound ? '🔊' : '🔇';
    el.btnSound.setAttribute('aria-label', state.sound ? 'Matikan suara' : 'Nyalakan suara');
    el.btnSound.setAttribute('aria-pressed', String(state.sound));
    if (state.sound) beep();
  });
  el.btnHelp.addEventListener('click', () => el.helpDialog.showModal());
  el.btnCloseHelp.addEventListener('click', () => el.helpDialog.close());
  el.helpDialog.addEventListener('click', (e) => {
    if (e.target === el.helpDialog) el.helpDialog.close();
  });

  el.captionInput.addEventListener('input', (e) => {
    state.caption = e.target.value;
    renderStrip();
  });
  el.dateToggle.addEventListener('change', (e) => {
    state.showDate = e.target.checked;
    renderStrip();
  });
  el.btnClearStickers.addEventListener('click', () => {
    state.stickers = [];
    state.selectedSticker = null;
    renderStrip();
    status('Semua stiker dibersihkan');
  });
  el.btnDownload.addEventListener('click', download);
  el.btnShare.addEventListener('click', share);
  el.btnPrint.addEventListener('click', printStrip);
  el.btnReset.addEventListener('click', resetAll);

  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || el.helpDialog.open) return;
    if (e.code === 'Space') { e.preventDefault(); takeShot(); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedSticker) {
      e.preventDefault();
      removeSticker(state.selectedSticker);
    }
  });

  /* ---------- init ---------- */
  renderControls();
  applyLiveFilter();
  renderShots();
  renderStrip();
  startCamera(); // auto-request; gracefully falls back to upload mode
})();
