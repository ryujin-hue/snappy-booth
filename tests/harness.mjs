import { Window } from "happy-dom";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const script = html.match(/<script type="module"[^>]*>([\s\S]*?)<\/script>/)?.[1];
if (!script) throw new Error("No inlined module script in dist/index.html");
const markup = html.replace(/<script type="module"[^>]*>[\s\S]*?<\/script>/, "");

export function boot({ getUserMedia, secureContext = true, timeoutScale = 1 } = {}) {
  const win = new Window({ url: "https://snappy-booth.pages.dev/" });
  win.console = console;
  win.document.write(markup);

  if (secureContext === false) {
    Object.defineProperty(win, "isSecureContext", { value: false, configurable: true });
  }

  const noop = () => {};
  const ctx = () => ({
    fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1, filter: "none",
    font: "", textAlign: "", textBaseline: "", shadowColor: "", shadowBlur: 0,
    shadowOffsetY: 0, globalCompositeOperation: "source-over",
    fillRect: noop, strokeRect: noop, clearRect: noop, beginPath: noop,
    moveTo: noop, lineTo: noop, arcTo: noop, arc: noop, closePath: noop,
    fill: noop, stroke: noop, save: noop, restore: noop, setLineDash: noop,
    clip: noop, translate: noop, scale: noop, rotate: noop, drawImage: noop,
    fillText: noop, measureText: (t) => ({ width: t.length * 12 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  });
  const JPEG_1PX = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k=";
  win.HTMLCanvasElement.prototype.getContext = ctx;
  win.HTMLCanvasElement.prototype.toDataURL = (mime) =>
    mime === "image/jpeg" ? JPEG_1PX : "data:image/png;base64,iVBORw0KGgo=";
  win.HTMLCanvasElement.prototype.toBlob = (cb, mime) =>
    cb(new win.Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: mime }));
  win.URL.createObjectURL = () => "blob:smoke";
  win.URL.revokeObjectURL = noop;

  Object.defineProperty(win.HTMLMediaElement.prototype, "srcObject", {
    set: () => {}, get: () => null, configurable: true,
  });
  Object.defineProperty(win.HTMLVideoElement.prototype, "readyState", { get: () => 4, configurable: true });
  Object.defineProperty(win.HTMLVideoElement.prototype, "videoWidth", { get: () => 640, configurable: true });
  Object.defineProperty(win.HTMLVideoElement.prototype, "videoHeight", { get: () => 480, configurable: true });
  win.HTMLVideoElement.prototype.play = async () => {};

  const store = new Map();
  function fakeRequest(value) {
    const req = { result: value, onerror: null, onupgradeneeded: null };
    Object.defineProperty(req, "onsuccess", { set(fn) { queueMicrotask(() => fn?.({ target: req })); } });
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
      Object.defineProperty(tx, "oncomplete", { set(fn) { queueMicrotask(() => fn?.()); } });
      return fakeRequest({
        objectStoreNames: { contains: (n) => n === "strips" },
        createObjectStore: () => {},
        transaction: () => tx,
        close: noop,
      });
    },
  };

  if (getUserMedia) win.navigator.mediaDevices = { getUserMedia };
  const rawSetTimeout = win.setTimeout.bind(win);
  win.setTimeout = (fn, ms, ...args) => rawSetTimeout(fn, ms * timeoutScale, ...args);

  const errors = [];
  win.addEventListener("error", (e) => errors.push(String(e.error ?? e.message)));
  win.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));

  win.eval(script);
  return { win, doc: win.document, errors, store };
}
