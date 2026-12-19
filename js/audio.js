// Microphone recording and decoding to 16 kHz mono Float32Array.

export const SR = 16000;

export async function decodeToMono16k(arrayBuffer) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    ctx.close?.();
  }
  const len = Math.ceil(decoded.duration * SR);
  const off = new OfflineAudioContext(1, Math.max(1, len), SR);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const rendered = await off.startRendering();
  return rendered.getChannelData(0).slice();
}

/** Encode Float32 mono to a WAV Blob (for replaying segments). */
export function toWav(samples, sr = SR) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

let current = null;
export function playSamples(samples, from = 0, to = null) {
  stopPlayback();
  const a = Math.max(0, Math.floor(from * SR));
  const b = to == null ? samples.length : Math.min(samples.length, Math.ceil(to * SR));
  const url = URL.createObjectURL(toWav(samples.subarray(a, b)));
  const el = new Audio(url);
  el.onended = () => URL.revokeObjectURL(url);
  el.play();
  current = el;
  return el;
}
export function playUrl(url) {
  stopPlayback();
  const el = new Audio(url);
  el.play().catch(() => {});
  current = el;
  return el;
}
export function stopPlayback() {
  if (current) { current.pause(); current = null; }
}

/**
 * Recorder with level meter. start() → stop() resolves to Float32Array 16 kHz.
 */
export class Recorder {
  constructor({ onLevel, onTime } = {}) {
    this.onLevel = onLevel;
    this.onTime = onTime;
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
    });
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(this.analyser);
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find((m) => window.MediaRecorder?.isTypeSupported?.(m));
    this.rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.chunks = [];
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.start(250);
    this.t0 = performance.now();
    const data = new Float32Array(this.analyser.fftSize);
    const tick = () => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(data);
      let s = 0;
      for (let i = 0; i < data.length; i++) s += data[i] * data[i];
      this.onLevel?.(Math.min(1, Math.sqrt(s / data.length) * 6));
      this.onTime?.((performance.now() - this.t0) / 1000);
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  async stop() {
    cancelAnimationFrame(this.raf);
    const done = new Promise((r) => (this.rec.onstop = r));
    this.rec.stop();
    await done;
    this.stream.getTracks().forEach((t) => t.stop());
    this.analyser = null;
    await this.ctx.close();
    const blob = new Blob(this.chunks, { type: this.rec.mimeType || 'audio/webm' });
    return decodeToMono16k(await blob.arrayBuffer());
  }

  cancel() {
    try { cancelAnimationFrame(this.raf); this.rec?.stop(); } catch {}
    this.stream?.getTracks().forEach((t) => t.stop());
    this.analyser = null;
    this.ctx?.close();
  }
}

/** Trim leading/trailing silence (keeps 0.25 s margins). */
export function trimSilence(x, thr = 0.012) {
  const win = 320;
  let a = 0, b = x.length;
  const rms = (i) => { let s = 0; for (let k = i; k < i + win && k < x.length; k++) s += x[k] * x[k]; return Math.sqrt(s / win); };
  while (a + win < x.length && rms(a) < thr) a += win;
  while (b - win > a && rms(b - win) < thr) b -= win;
  a = Math.max(0, a - 4000); b = Math.min(x.length, b + 4000);
  return { audio: x.subarray(a, b), offset: a / SR };
}
