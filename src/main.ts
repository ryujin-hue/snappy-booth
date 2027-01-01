import "./styles.css";
import {
  BORDERS,
  COUNTDOWNS,
  FILTERS,
  FRAMES,
  MODES,
  STICKERS,
  getFilter,
  getFrame,
  getMode,
  uid,
  type BorderStyle,
  type CaptureMode,
  type ExportFormat,
  type FilterId,
  type FrameId,
  type FrameOptions,
  type GalleryEntry,
  type PhotoShot,
  type StepId,
  type StickerItem,
} from "./config";
import { getGeometry, renderComposition, stickerHitTest, type StripGeometry } from "./canvas";
import { buildPdf } from "./pdf";
import { clearStrips, deleteStrip, listStrips, saveStrip } from "./gallery";
import { playBeep, playShutter } from "./sound";

const byId = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const el = {
  studio: byId<HTMLDivElement>("studio"),
  video: byId<HTMLVideoElement>("video"),
  uploaded: byId<HTMLImageElement>("uploaded-preview"),
  placeholder: byId<HTMLDivElement>("camera-placeholder"),
  placeholderTitle: byId<HTMLParagraphElement>("placeholder-title"),
  placeholderDesc: byId<HTMLParagraphElement>("placeholder-desc"),
  cameraMeta: byId<HTMLDivElement>("camera-meta"),
  cameraStatus: byId<HTMLSpanElement>("camera-status"),
  cameraHint: byId<HTMLSpanElement>("camera-hint"),
  countdown: byId<HTMLDivElement>("countdown"),
  flash: byId<HTMLDivElement>("flash"),
  stage: byId<HTMLDivElement>("stage"),
  cameraView: byId<HTMLDivElement>("camera-view"),
  stripView: byId<HTMLDivElement>("strip-view"),
  stripCanvas: byId<HTMLCanvasElement>("strip-canvas"),
  galleryPreviewImg: byId<HTMLImageElement>("gallery-preview-img"),
  galleryBack: byId<HTMLButtonElement>("btn-gallery-back"),
  stickerTools: byId<HTMLDivElement>("sticker-tools"),
  shutter: byId<HTMLButtonElement>("btn-shutter"),
  shutterText: byId<HTMLSpanElement>("shutter-text"),
  stageCaption: byId<HTMLParagraphElement>("stage-caption"),
  btnStartCamera: byId<HTMLButtonElement>("btn-start-camera"),
  btnSwitch: byId<HTMLButtonElement>("btn-switch"),
  btnMirror: byId<HTMLButtonElement>("btn-mirror"),
  btnCameraToggle: byId<HTMLButtonElement>("btn-camera-toggle"),
  btnSound: byId<HTMLButtonElement>("btn-sound"),
  btnTheme: byId<HTMLButtonElement>("btn-theme"),
  fileInput: byId<HTMLInputElement>("file-input"),
  modeList: byId<HTMLDivElement>("mode-list"),
  modeHint: byId<HTMLParagraphElement>("mode-hint"),
  countdownList: byId<HTMLDivElement>("countdown-list"),
  filterList: byId<HTMLDivElement>("filter-list"),
  frameList: byId<HTMLDivElement>("frame-list"),
  borderList: byId<HTMLDivElement>("border-list"),
  formatList: byId<HTMLDivElement>("format-list"),
  cutmarksRow: byId<HTMLLabelElement>("cutmarks-row"),
  cutmarksToggle: byId<HTMLInputElement>("cutmarks-toggle"),
  titleInput: byId<HTMLInputElement>("title-input"),
  captionInput: byId<HTMLInputElement>("caption-input"),
  dateToggle: byId<HTMLInputElement>("date-toggle"),
  stickerTray: byId<HTMLDivElement>("sticker-tray"),
  shotGrid: byId<HTMLDivElement>("shot-grid"),
  shotGrid3: byId<HTMLDivElement>("shot-grid-3"),
  btnClearShots: byId<HTMLButtonElement>("btn-clear-shots"),
  btnClearStickers: byId<HTMLButtonElement>("btn-clear-stickers"),
  btnDownload: byId<HTMLButtonElement>("btn-download"),
  btnShare: byId<HTMLButtonElement>("btn-share"),
  btnSaveGallery: byId<HTMLButtonElement>("btn-save-gallery"),
  galleryGrid: byId<HTMLDivElement>("gallery-grid"),
  galleryCount: byId<HTMLSpanElement>("gallery-count"),
  btnClearGallery: byId<HTMLButtonElement>("btn-clear-gallery"),
  toast: byId<HTMLDivElement>("toast"),
};

interface AppState {
  step: StepId;
  mode: CaptureMode;
  countdown: number;
  frame: FrameId;
  border: BorderStyle;
  filter: FilterId;
  format: ExportFormat;
  cutMarks: boolean;
  sound: boolean;
  mirror: boolean;
  facing: "user" | "environment";
  shots: PhotoShot[];
  stickers: StickerItem[];
  selectedSticker: string | null;
  title: string;
  caption: string;
  showDate: boolean;
  stream: MediaStream | null;
  uploaded: HTMLImageElement | null;
  capturing: boolean;
  cancelCapture: boolean;
  gallery: GalleryEntry[];
  previewEntry: GalleryEntry | null;
}

const state: AppState = {
  step: 1,
  mode: "strip4",
  countdown: 3,
  frame: "cream",
  border: "classic",
  filter: "none",
  format: "png",
  cutMarks: true,
  sound: true,
  mirror: true,
  facing: "user",
  shots: [],
  stickers: [],
  selectedSticker: null,
  title: "",
  caption: "",
  showDate: true,
  stream: null,
  uploaded: null,
  capturing: false,
  cancelCapture: false,
  gallery: [],
  previewEntry: null,
};

let geometry: StripGeometry = getGeometry(state.mode, state.border);
let renderSeq = 0;
let toastTimer = 0;
const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function toast(msg: string) {
  el.toast.textContent = msg;
  el.toast.classList.add("is-on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.toast.classList.remove("is-on"), 2800);
}

function frameOptions(): FrameOptions {
  return {
    mode: state.mode,
    frame: state.frame,
    border: state.border,
    filter: state.filter,
    title: state.title,
    caption: state.caption,
    showDate: state.showDate,
  };
}

/* ---------- chips & controls ---------- */
type ChipSpec = { id: string; label: string; dot?: string };

function renderChips(container: HTMLElement, items: readonly ChipSpec[], active: string, onPick: (id: string) => void) {
  container.innerHTML = "";
  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (item.id === active ? " is-active" : "");
    btn.dataset.id = item.id;
    btn.setAttribute("aria-pressed", String(item.id === active));
    if (item.dot) {
      const dot = document.createElement("span");
      dot.className = "chip__dot";
      dot.style.background = item.dot;
      btn.append(dot);
    }
    btn.append(document.createTextNode(item.label));
    btn.addEventListener("click", () => onPick(item.id));
    container.append(btn);
  }
}

function renderAllChips() {
  renderChips(el.modeList, MODES.map((m) => ({ id: m.id, label: m.label })), state.mode, (id) => {
    state.mode = id as CaptureMode;
    state.shots = state.shots.slice(0, getMode(state.mode).slots);
    renderAllChips();
    renderShotGrid();
    void renderStrip();
  });
  el.modeHint.textContent = getMode(state.mode).hint;

  renderChips(el.countdownList, COUNTDOWNS.map((c) => ({ id: String(c), label: `${c}s` })), String(state.countdown), (id) => {
    state.countdown = Number(id);
    renderAllChips();
  });

  renderChips(el.filterList, FILTERS.map((f) => ({ id: f.id, label: f.label, dot: f.swatch })), state.filter, (id) => {
    state.filter = id as FilterId;
    renderAllChips();
    void renderStrip();
  });

  renderChips(el.frameList, FRAMES.map((f) => ({ id: f.id, label: f.label, dot: f.bg })), state.frame, (id) => {
    state.frame = id as FrameId;
    state.border = getFrame(state.frame).style;
    renderAllChips();
    void renderStrip();
  });

  renderChips(el.borderList, BORDERS.map((b) => ({ id: b.id, label: b.label })), state.border, (id) => {
    state.border = id as BorderStyle;
    renderAllChips();
    void renderStrip();
  });

  renderChips(el.formatList, [
    { id: "png", label: "PNG" },
    { id: "jpeg", label: "JPEG" },
    { id: "pdf", label: "PDF Cetak" },
  ], state.format, (id) => {
    state.format = id as ExportFormat;
    el.cutmarksRow.classList.toggle("hidden", state.format !== "pdf");
    renderAllChips();
  });

  el.stickerTray.innerHTML = "";
  for (const emoji of STICKERS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = emoji;
    btn.setAttribute("aria-label", `Tempel stiker ${emoji}`);
    btn.addEventListener("click", () => addSticker(emoji));
    el.stickerTray.append(btn);
  }
}

function setStep(step: StepId) {
  state.step = step;
  state.previewEntry = null;
  document.querySelectorAll<HTMLButtonElement>(".step-btn").forEach((btn) => {
    const active = Number(btn.dataset.step) === step;
    btn.classList.toggle("is-active", active);
    if (active) btn.setAttribute("aria-current", "step");
    else btn.removeAttribute("aria-current");
  });
  document.querySelectorAll<HTMLElement>(".panel").forEach((panel) => {
    panel.classList.toggle("hidden", Number(panel.dataset.panel) !== step);
  });
  const showingCamera = step === 1;
  el.cameraView.classList.toggle("hidden", !showingCamera);
  el.stripView.classList.toggle("hidden", showingCamera);
  updateGalleryPreview();
  updateStickerTools();
  void renderStrip();
}

/* ---------- camera ---------- */
function showPlaceholder(show: boolean, title?: string, desc?: string) {
  el.placeholder.classList.toggle("hidden", !show);
  if (title) el.placeholderTitle.textContent = title;
  if (desc) el.placeholderDesc.textContent = desc;
}

function stopCamera() {
  state.stream?.getTracks().forEach((t) => t.stop());
  state.stream = null;
  syncCameraControls();
}

function syncCameraControls() {
  el.btnCameraToggle.textContent = state.stream ? "📷 Matikan Kamera" : "📷 Nyalakan Kamera";
}

let cameraRequestId = 0;
const CAMERA_TIMEOUT_MS = 12000;

async function requestStream(constraints: MediaStreamConstraints): Promise<MediaStream> {
  const req = navigator.mediaDevices!.getUserMedia(constraints);
  let timedOut = false;
  let timer = 0;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      timedOut = true;
      reject(new DOMException("Camera request timed out", "TimeoutError"));
    }, CAMERA_TIMEOUT_MS);
  });
  try {
    return await Promise.race([req, timeout]);
  } finally {
    window.clearTimeout(timer);
    // If the browser replied after our timeout, release that late stream immediately.
    if (timedOut) req.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => undefined);
  }
}

function cameraErrorMessage(err: unknown): { title: string; desc: string } {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return {
      title: "Izin kamera ditolak",
      desc: "Ketuk ikon gembok / titik tiga di address bar → Izinkan Kamera, lalu tekan Aktifkan Kamera lagi. Atau unggah foto dari galeri.",
    };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return { title: "Kamera tidak ditemukan", desc: "Perangkat ini tidak punya kamera. Unggah foto dari galeri untuk tetap membuat strip." };
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return { title: "Kamera sedang dipakai", desc: "Tutup aplikasi lain yang memakai kamera (WhatsApp, kamera sistem, dll.), lalu tekan Aktifkan Kamera lagi." };
  }
  if (name === "TimeoutError") {
    return { title: "Izin kamera belum dijawab", desc: "Dialog izin mungkin tidak muncul di tampilan ini. Buka halaman di tab browser biasa (HTTPS) atau unggah foto dari galeri." };
  }
  return { title: "Kamera belum menyala", desc: "Tekan Aktifkan Kamera dan izinkan akses di browser, atau unggah foto dari galeri." };
}

async function startCamera(facing = state.facing): Promise<boolean> {
  const requestId = ++cameraRequestId;
  const fail = (title: string, desc: string, status: string) => {
    stopCamera();
    showPlaceholder(true, title, desc);
    el.cameraStatus.textContent = status;
    return false;
  };

  if (window.isSecureContext === false) {
    return fail(
      "HTTPS diperlukan untuk kamera",
      "Buka halaman ini melalui https:// atau localhost agar kamera bisa diakses. Sementara itu, kamu tetap bisa unggah foto dari galeri.",
      "MODE UNGGAH"
    );
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return fail("Kamera tidak tersedia", "Browser / webview ini tidak menyediakan akses kamera. Unggah foto dari galeri untuk tetap membuat strip.", "MODE UNGGAH");
  }

  stopCamera();
  state.uploaded = null;
  el.uploaded.classList.add("hidden");
  el.cameraStatus.textContent = "MENYIAPKAN";
  el.btnStartCamera.disabled = true;
  el.btnStartCamera.textContent = "Menyalakan…";

  try {
    let stream: MediaStream;
    try {
      stream = await requestStream({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "OverconstrainedError" || name === "NotReadableError") {
        stream = await requestStream({ video: true, audio: false });
      } else {
        throw err;
      }
    }

    // Discard a stale response if a newer camera request started meanwhile.
    if (requestId !== cameraRequestId) {
      stream.getTracks().forEach((t) => t.stop());
      return false;
    }
    state.stream = stream;
    state.facing = facing;
    el.video.srcObject = stream;
    await el.video.play().catch(() => undefined);
    showPlaceholder(false);
    el.stage.classList.toggle("is-mirrored", state.mirror && facing === "user");
    el.cameraStatus.textContent = facing === "user" ? "KAMERA DEPAN" : "KAMERA BELAKANG";
    el.cameraHint.textContent = "Pilih layout & filter, lalu tekan SNAP";
    syncCameraControls();
    return true;
  } catch (err) {
    if (requestId !== cameraRequestId) return false;
    const { title, desc } = cameraErrorMessage(err);
    return fail(title, desc, "MODE UNGGAH");
  } finally {
    if (requestId === cameraRequestId) {
      el.btnStartCamera.disabled = false;
      el.btnStartCamera.textContent = "Aktifkan Kamera";
    }
  }
}

function handleUpload(file: File | undefined) {
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast("Pilih file gambar (JPG, PNG, WebP)"); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      stopCamera();
      state.uploaded = img;
      el.video.srcObject = null;
      el.uploaded.src = String(reader.result);
      el.uploaded.classList.remove("hidden");
      el.stage.classList.remove("is-mirrored");
      showPlaceholder(false);
      el.cameraStatus.textContent = "FOTO GALERI";
      el.cameraHint.textContent = "Foto siap — tekan SNAP untuk memasukkan ke slot";
      toast("Foto dimuat dari galeri ✦");
    };
    img.onerror = () => toast("Gagal membaca gambar");
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
  el.fileInput.value = "";
}

function captureRawFrame(): string | null {
  const src = state.uploaded || (el.video.readyState >= 2 ? el.video : null);
  if (!src) { toast("Kamera belum siap — nyalakan kamera atau unggah foto"); return null; }
  const w = state.uploaded ? state.uploaded.naturalWidth : el.video.videoWidth;
  const h = state.uploaded ? state.uploaded.naturalHeight : el.video.videoHeight;
  if (!w || !h) { toast("Ukuran gambar belum terbaca, coba lagi"); return null; }
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  if (!state.uploaded && state.mirror && state.facing === "user") {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, 0, 0, w, h);
  return c.toDataURL("image/jpeg", 0.92);
}

async function runCountdown(seconds: number): Promise<boolean> {
  el.shutter.classList.add("is-busy");
  for (let i = seconds; i > 0; i--) {
    if (state.cancelCapture) break;
    el.countdown.textContent = String(i);
    el.countdown.classList.remove("is-on");
    void el.countdown.offsetWidth; // restart compositor animation
    el.countdown.classList.add("is-on");
    playBeep(state.sound);
    await delay(680);
  }
  el.countdown.textContent = "";
  el.countdown.classList.remove("is-on");
  el.shutter.classList.remove("is-busy");
  return !state.cancelCapture;
}

function flashScreen() {
  el.flash.classList.remove("is-on");
  void el.flash.offsetWidth;
  el.flash.classList.add("is-on");
}

async function captureSingle(insertAt?: number): Promise<boolean> {
  if (state.countdown > 0 && !(await runCountdown(state.countdown))) return false;
  const raw = captureRawFrame();
  if (!raw) return false;
  flashScreen();
  playShutter(state.sound);
  const shot: PhotoShot = {
    id: uid(), dataUrl: raw,
    source: state.uploaded ? "upload" : "camera",
    takenAt: Date.now(),
  };
  if (insertAt === undefined) state.shots.push(shot);
  else state.shots.splice(insertAt, 0, shot);
  renderShotGrid();
  await renderStrip();
  return true;
}

async function takeSequence() {
  if (state.capturing) { state.cancelCapture = true; toast("Jepretan berurutan dibatalkan"); return; }
  const slots = getMode(state.mode).slots;
  if (state.shots.length >= slots) { toast("Semua slot penuh • hapus satu foto untuk jepret lagi"); return; }
  if (!state.stream && !state.uploaded) {
    if (!(await startCamera())) { toast("Nyalakan kamera atau unggah foto dulu ✦"); return; }
  }
  state.capturing = true;
  state.cancelCapture = false;
  el.shutterText.textContent = "BATAL";
  while (state.shots.length < slots && !state.cancelCapture) {
    const ok = await captureSingle();
    if (!ok) break;
    if (state.shots.length < slots) await delay(380);
  }
  state.capturing = false;
  state.cancelCapture = false;
  el.shutterText.textContent = "SNAP";
  el.shutter.classList.remove("is-busy");
  if (state.shots.length >= slots) {
    toast("Strip lengkap! Atur gaya, tempel stiker, lalu simpan ✦");
    if (state.step === 1) setStep(2);
  }
}

async function retakeSlot(index: number) {
  if (state.capturing) { toast("Tunggu jepretan berurutan selesai"); return; }
  if (!state.stream && !state.uploaded) {
    if (!(await startCamera())) { toast("Nyalakan kamera atau unggah foto dulu"); return; }
  }
  state.shots.splice(index, 1);
  renderShotGrid();
  await renderStrip();
  setStep(1);
  await captureSingle(index);
}

/* ---------- shot slots ---------- */
function renderShotGrid() {
  const slots = getMode(state.mode).slots;
  for (const grid of [el.shotGrid, el.shotGrid3]) {
    grid.innerHTML = "";
    for (let i = 0; i < slots; i++) {
      const shot = state.shots[i];
      const slot = document.createElement("div");
      slot.className = "shot-slot";
      if (shot) {
        const img = document.createElement("img");
        img.className = "shot-slot__img";
        img.src = shot.dataUrl;
        img.alt = `Foto ${i + 1}`;
        slot.append(img);
        const tools = document.createElement("div");
        tools.className = "shot-slot__tools";
        const retake = document.createElement("button");
        retake.type = "button"; retake.textContent = "↻";
        retake.title = "Jepret ulang slot ini";
        retake.setAttribute("aria-label", `Jepret ulang foto ${i + 1}`);
        retake.addEventListener("click", () => void retakeSlot(i));
        const remove = document.createElement("button");
        remove.type = "button"; remove.textContent = "✕";
        remove.title = "Hapus slot ini";
        remove.setAttribute("aria-label", `Hapus foto ${i + 1}`);
        remove.addEventListener("click", () => {
          state.shots.splice(i, 1);
          renderShotGrid();
          void renderStrip();
        });
        tools.append(retake, remove);
        slot.append(tools);
      } else {
        const empty = document.createElement("div");
        empty.className = "shot-slot__empty";
        empty.textContent = `SLOT ${String(i + 1).padStart(2, "0")}`;
        const tools = document.createElement("div");
        tools.className = "shot-slot__tools";
        const shoot = document.createElement("button");
        shoot.type = "button"; shoot.textContent = "📷";
        shoot.title = "Isi slot ini";
        shoot.setAttribute("aria-label", `Ambil foto untuk slot ${i + 1}`);
        shoot.addEventListener("click", () => {
          setStep(1);
          void captureSingle(i);
        });
        const spacer = document.createElement("span");
        tools.append(shoot, spacer);
        slot.append(empty, tools);
      }
      grid.append(slot);
    }
  }
  el.stageCaption.textContent = `${state.shots.length}/${slots} FOTO • tekan Spasi untuk jepret`;
}

/* ---------- strip preview & stickers ---------- */
async function renderStrip(): Promise<void> {
  document.documentElement.style.setProperty("--live-filter", getFilter(state.filter).css);
  const seq = ++renderSeq;
  const result = await renderComposition(
    el.stripCanvas,
    state.shots,
    state.stickers,
    frameOptions(),
    state.selectedSticker,
    false
  );
  if (seq !== renderSeq) return;
  geometry = getGeometry(state.mode, state.border);
  void result;
}

function addSticker(emoji: string) {
  if (state.stickers.length >= 24) { toast("Maksimal 24 stiker per strip"); return; }
  const st: StickerItem = {
    id: uid(), emoji,
    nx: 0.28 + Math.random() * 0.44,
    ny: 0.14 + Math.random() * 0.72,
    rotation: (Math.random() - 0.5) * 0.3,
    scale: 1,
  };
  state.stickers.push(st);
  state.selectedSticker = st.id;
  updateStickerTools();
  void renderStrip();
}

function removeSticker(id: string | null) {
  if (!id) return;
  state.stickers = state.stickers.filter((s) => s.id !== id);
  if (state.selectedSticker === id) state.selectedSticker = null;
  updateStickerTools();
  void renderStrip();
}

function updateStickerTools() {
  const show = state.step !== 1 && !state.previewEntry && state.selectedSticker !== null;
  el.stickerTools.classList.toggle("hidden", !show);
}

function canvasCoords(e: PointerEvent | MouseEvent) {
  const rect = el.stripCanvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (geometry.W / rect.width),
    y: (e.clientY - rect.top) * (geometry.H / rect.height),
    g: geometry,
  };
}

let drag: { sticker: StickerItem; ox: number; oy: number } | null = null;

el.stripCanvas.addEventListener("pointerdown", (e) => {
  if (state.previewEntry) return;
  const { x, y, g } = canvasCoords(e);
  const hit = stickerHitTest(x, y, g, state.stickers, state.selectedSticker);
  if (!hit) {
    state.selectedSticker = null;
    updateStickerTools();
    void renderStrip();
    return;
  }
  if (hit.remove) { removeSticker(hit.sticker.id); return; }
  state.selectedSticker = hit.sticker.id;
  drag = { sticker: hit.sticker, ox: x - hit.sticker.nx * g.W, oy: y - hit.sticker.ny * g.H };
  el.stripCanvas.classList.add("is-dragging");
  el.stripCanvas.setPointerCapture(e.pointerId);
  updateStickerTools();
  void renderStrip();
});

el.stripCanvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const { x, y, g } = canvasCoords(e);
  drag.sticker.nx = Math.max(0.04, Math.min(0.96, (x - drag.ox) / g.W));
  drag.sticker.ny = Math.max(0.03, Math.min(0.97, (y - drag.oy) / g.H));
  void renderStrip();
});
const endDrag = () => { drag = null; el.stripCanvas.classList.remove("is-dragging"); };
el.stripCanvas.addEventListener("pointerup", endDrag);
el.stripCanvas.addEventListener("pointercancel", endDrag);
el.stripCanvas.addEventListener("dblclick", (e) => {
  const { x, y, g } = canvasCoords(e);
  const hit = stickerHitTest(x, y, g, state.stickers, state.selectedSticker);
  if (hit) removeSticker(hit.sticker.id);
});

el.stickerTools.addEventListener("click", (e) => {
  const action = (e.target as HTMLElement).closest<HTMLButtonElement>("button")?.dataset.stickerAction;
  const st = state.stickers.find((s) => s.id === state.selectedSticker);
  if (!action || !st) return;
  if (action === "delete") { removeSticker(st.id); return; }
  if (action === "smaller") st.scale = Math.max(0.6, +(st.scale - 0.15).toFixed(2));
  if (action === "bigger") st.scale = Math.min(2.2, +(st.scale + 0.15).toFixed(2));
  if (action === "rotate-left") st.rotation -= Math.PI / 12;
  if (action === "rotate-right") st.rotation += Math.PI / 12;
  void renderStrip();
});

/* ---------- export ---------- */
function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function composeExport(): Promise<{ blob: Blob; ext: string }> {
  await renderComposition(el.stripCanvas, state.shots, state.stickers, frameOptions(), null, true);
  const { format } = state;
  if (format === "pdf") {
    const jpeg = base64ToBytes(el.stripCanvas.toDataURL("image/jpeg", 0.92).split(",")[1] ?? "");
    const g = getGeometry(state.mode, state.border);
    const cutYs = g.slots.flatMap((s) => [s.y / g.H, (s.y + s.h) / g.H]);
    const pdf = buildPdf(jpeg, el.stripCanvas.width, el.stripCanvas.height, state.cutMarks, cutYs);
    return { blob: new Blob([pdf as BlobPart], { type: "application/pdf" }), ext: "pdf" };
  }
  const mime = format === "jpeg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob | null>((resolve) =>
    el.stripCanvas.toBlob(resolve, mime, format === "jpeg" ? 0.92 : undefined)
  );
  if (!blob) throw new Error("Canvas export failed");
  return { blob, ext: format };
}

function triggerDownload(blob: Blob, ext: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `snappy-booth-${stamp()}.${ext}`;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

async function download() {
  if (!state.shots.length) { toast("Ambil minimal satu foto dulu ✦"); return; }
  try {
    const { blob, ext } = await composeExport();
    triggerDownload(blob, ext);
    toast(`File ${ext.toUpperCase()} berhasil diunduh ✦`);
  } catch { toast("Gagal menyiapkan file, coba lagi"); }
}

async function share() {
  if (!state.shots.length) { toast("Ambil minimal satu foto dulu ✦"); return; }
  try {
    const { blob, ext } = await composeExport();
    const file = new File([blob], `snappy-booth-${stamp()}.${ext}`, { type: blob.type });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Snappy Booth", text: "Strip foto dari Snappy Booth ✦" });
    } else {
      triggerDownload(blob, ext);
      toast("Bagikan tidak didukung di browser ini — file sudah diunduh");
    }
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError")) toast("Gagal membagikan, coba Unduh");
  }
}

/* ---------- local gallery ---------- */
async function refreshGallery() {
  try {
    state.gallery = await listStrips();
  } catch {
    state.gallery = [];
    toast("Galeri lokal tidak tersedia di browser ini");
  }
  el.galleryCount.textContent = `(${state.gallery.length})`;
  el.galleryGrid.innerHTML = "";
  if (!state.gallery.length) {
    const empty = document.createElement("div");
    empty.className = "gallery-empty";
    empty.textContent = "Belum ada strip tersimpan. Simpan hasil karyamu untuk melihatnya di sini.";
    el.galleryGrid.append(empty);
    return;
  }
  for (const entry of state.gallery) {
    const card = document.createElement("div");
    card.className = "gallery-card";
    const img = document.createElement("img");
    img.className = "gallery-card__img";
    img.src = entry.dataUrl;
    img.alt = `Strip ${entry.title || "Snappy Booth"}`;
    img.addEventListener("click", () => showGalleryPreview(entry));
    const foot = document.createElement("div");
    foot.className = "gallery-card__foot";
    const meta = document.createElement("span");
    meta.className = "gallery-card__meta";
    meta.textContent = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(entry.createdAt);
    const actions = document.createElement("div");
    actions.className = "gallery-card__actions";
    const dl = document.createElement("button");
    dl.type = "button"; dl.textContent = "⬇"; dl.title = "Unduh ulang"; dl.setAttribute("aria-label", "Unduh ulang strip");
    dl.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = entry.dataUrl;
      a.download = `snappy-booth-${new Date(entry.createdAt).getTime()}.jpg`;
      a.click();
    });
    const del = document.createElement("button");
    del.type = "button"; del.textContent = "✕"; del.title = "Hapus strip"; del.setAttribute("aria-label", "Hapus strip dari galeri");
    del.addEventListener("click", async () => {
      await deleteStrip(entry.id);
      await refreshGallery();
      toast("Strip dihapus dari galeri lokal");
    });
    actions.append(dl, del);
    foot.append(meta, actions);
    card.append(img, foot);
    el.galleryGrid.append(card);
  }
}

async function saveToGallery() {
  if (!state.shots.length) { toast("Ambil minimal satu foto dulu ✦"); return; }
  try {
    await renderComposition(el.stripCanvas, state.shots, state.stickers, frameOptions(), null, true);
    const dataUrl = el.stripCanvas.toDataURL("image/jpeg", 0.82);
    await saveStrip({
      id: uid(), createdAt: Date.now(), dataUrl,
      mode: state.mode, frame: state.frame, filter: state.filter,
      title: state.title || getFrame(state.frame).defaultTitle,
      caption: state.caption,
      width: el.stripCanvas.width, height: el.stripCanvas.height,
    });
    await refreshGallery();
    toast("Strip disimpan ke galeri lokal (IndexedDB) ✦");
  } catch { toast("Gagal menyimpan ke galeri lokal"); }
}

function showGalleryPreview(entry: GalleryEntry) {
  state.previewEntry = entry;
  updateGalleryPreview();
}
function updateGalleryPreview() {
  const entry = state.previewEntry;
  const active = entry !== null && state.step !== 1;
  el.galleryPreviewImg.classList.toggle("hidden", !active);
  el.stripCanvas.classList.toggle("hidden", active);
  el.galleryBack.classList.toggle("hidden", !active);
  if (active && entry) el.galleryPreviewImg.src = entry.dataUrl;
}

/* ---------- wiring ---------- */
document.querySelectorAll<HTMLButtonElement>(".step-btn").forEach((btn) => {
  btn.addEventListener("click", () => setStep(Number(btn.dataset.step) as StepId));
});

el.btnStartCamera.addEventListener("click", () => void startCamera());
el.btnCameraToggle.addEventListener("click", () => {
  if (state.stream) {
    stopCamera();
    el.video.srcObject = null;
    showPlaceholder(true, "Kamera dimatikan", "Nyalakan kamera lagi kapan saja, atau unggah foto dari galeri.");
    el.cameraStatus.textContent = "MATI";
    syncCameraControls();
  } else {
    void startCamera();
  }
});
el.btnSwitch.addEventListener("click", () => {
  state.facing = state.facing === "user" ? "environment" : "user";
  el.stage.classList.toggle("is-mirrored", state.mirror && state.facing === "user");
  void startCamera(state.facing);
  toast(state.facing === "user" ? "Kamera depan" : "Kamera belakang");
});
el.btnMirror.addEventListener("click", () => {
  state.mirror = !state.mirror;
  el.btnMirror.classList.toggle("is-active", state.mirror);
  el.btnMirror.setAttribute("aria-pressed", String(state.mirror));
  el.stage.classList.toggle("is-mirrored", state.mirror && state.facing === "user");
});
el.fileInput.addEventListener("change", (e) => handleUpload((e.target as HTMLInputElement).files?.[0]));
el.shutter.addEventListener("click", () => void takeSequence());
el.galleryBack.addEventListener("click", () => {
  state.previewEntry = null;
  updateGalleryPreview();
  updateStickerTools();
});

el.titleInput.addEventListener("input", (e) => {
  state.title = (e.target as HTMLInputElement).value;
  void renderStrip();
});
el.captionInput.addEventListener("input", (e) => {
  state.caption = (e.target as HTMLInputElement).value;
  void renderStrip();
});
el.dateToggle.addEventListener("change", (e) => {
  state.showDate = (e.target as HTMLInputElement).checked;
  void renderStrip();
});
el.cutmarksToggle.addEventListener("change", (e) => {
  state.cutMarks = (e.target as HTMLInputElement).checked;
});
el.btnClearShots.addEventListener("click", () => {
  state.shots = [];
  renderShotGrid();
  void renderStrip();
  toast("Semua slot dikosongkan");
});
el.btnClearStickers.addEventListener("click", () => {
  state.stickers = [];
  state.selectedSticker = null;
  updateStickerTools();
  void renderStrip();
  toast("Stiker dibersihkan");
});
el.btnDownload.addEventListener("click", () => void download());
el.btnShare.addEventListener("click", () => void share());
el.btnSaveGallery.addEventListener("click", () => void saveToGallery());
el.btnClearGallery.addEventListener("click", async () => {
  if (!state.gallery.length) return;
  await clearStrips();
  await refreshGallery();
  toast("Galeri lokal dikosongkan");
});

el.btnSound.addEventListener("click", () => {
  state.sound = !state.sound;
  el.btnSound.textContent = state.sound ? "🔊" : "🔇";
  el.btnSound.setAttribute("aria-pressed", String(state.sound));
  playBeep(state.sound);
});

const applyTheme = (theme: string) => {
  el.studio.dataset.theme = theme;
  try { localStorage.setItem("snappy-booth-theme", theme); } catch { /* private mode */ }
};
let savedTheme = "dark";
try { savedTheme = localStorage.getItem("snappy-booth-theme") ?? "dark"; } catch { /* ignore */ }
applyTheme(savedTheme);
el.btnTheme.addEventListener("click", () => applyTheme(el.studio.dataset.theme === "dark" ? "light" : "dark"));

document.addEventListener("keydown", (e) => {
  const tag = (e.target as HTMLElement).tagName.toLowerCase();
  if (tag === "input" || tag === "textarea") return;
  if (e.code === "Space") { e.preventDefault(); void takeSequence(); }
  if (e.key === "Escape" && state.capturing) state.cancelCapture = true;
  if ((e.key === "Delete" || e.key === "Backspace") && state.selectedSticker) {
    e.preventDefault();
    removeSticker(state.selectedSticker);
  }
});

/* ---------- init ---------- */
renderAllChips();
renderShotGrid();
setStep(1);
syncCameraControls();
void refreshGallery();
