// Main-thread wrapper around the inference worker.

// Two workers: one for Whisper (transformers.js has its own bundled
// onnxruntime) and one for the phoneme model (onnxruntime-web). Two runtime
// instances in the same worker conflict on WebGPU.
const workers = { asr: null, ph: null };
let seq = 0;
const pending = new Map();

function getWorker(kind) {
  if (workers[kind]) return workers[kind];
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: kind });
  workers[kind] = worker;
  worker.onmessage = (ev) => {
    const m = ev.data;
    const p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'result') { pending.delete(m.id); p.resolve(m.result); }
    else if (m.type === 'error') { pending.delete(m.id); p.reject(new Error(m.error)); }
    else p.onEvent?.(m);
  };
  worker.onerror = (e) => {
    for (const [id, p] of pending) if (p.kind === kind) { p.reject(new Error(e.message || 'Ошибка воркера')); pending.delete(id); }
    workers[kind] = null;
  };
  return worker;
}

function call(kind, msg, onEvent, transfer = []) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onEvent, kind });
    getWorker(kind).postMessage({ ...msg, id }, transfer);
  });
}

export const settings = {
  get asrModel() { return localStorage.getItem('qrec.asrModel') || 'quran'; },
  set asrModel(v) { localStorage.setItem('qrec.asrModel', v); },
  get device() { return localStorage.getItem('qrec.device') || 'auto'; },
  set device(v) { localStorage.setItem('qrec.device', v); },
  get reciter() { return localStorage.getItem('qrec.reciter') || 'Husary_128kbps'; },
  set reciter(v) { localStorage.setItem('qrec.reciter', v); },
  get noticeAccepted() { return localStorage.getItem('qrec.notice') === '1'; },
  set noticeAccepted(v) { localStorage.setItem('qrec.notice', v ? '1' : '0'); },
};

export function transcribe(audio, onEvent) {
  const a = new Float32Array(audio);
  return call('asr', { cmd: 'transcribe', audio: a, model: settings.asrModel, device: settings.device }, onEvent, [a.buffer]);
}

export function recognizePhonemes(audio, onEvent, { withLogp = false } = {}) {
  const a = new Float32Array(audio);
  return call('ph', { cmd: 'phonemes', audio: a, device: settings.device, withLogp }, onEvent, [a.buffer]);
}

export function preload(what, onEvent) {
  return call(what === 'phonemes' ? 'ph' : 'asr', { cmd: 'preload', what, model: settings.asrModel, device: settings.device }, onEvent);
}

export function cachedModels() {
  return call('ph', { cmd: 'cached' });
}

export function resetWorker() {
  for (const k of Object.keys(workers)) { workers[k]?.terminate(); workers[k] = null; }
  pending.clear();
}
