let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    ctx = ctx ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, duration: number, type: OscillatorType, gain: number, delay = 0, enabled = true) {
  if (!enabled) return;
  const audio = getCtx();
  if (!audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(amp).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export const playBeep = (enabled: boolean) => tone(660, 0.1, "triangle", 0.06, 0, enabled);

export const playShutter = (enabled: boolean) => {
  tone(1200, 0.045, "square", 0.05, 0, enabled);
  tone(520, 0.09, "triangle", 0.08, 0.04, enabled);
  tone(880, 0.12, "sine", 0.05, 0.12, enabled);
};
