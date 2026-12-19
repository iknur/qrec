// Inference worker: Whisper (speech-to-text) via transformers.js and the
// Muaalem phoneme model via onnxruntime-web. Everything runs on-device.

import { pipeline, env, SeamlessM4TFeatureExtractor } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import * as ort from 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.mjs';
import { phonemeLogProbs, ctcGreedy, SEAMLESS_CONFIG } from './core/muaalem.js';

ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
env.allowLocalModels = false;

export const MODELS = {
  asr: {
    quran: { id: 'yaltaieh/whisper-base-ar-quran-onnx', dtype: 'q8', size: 76 },
    arabic: { id: 'onnx-community/whisper-small', dtype: 'q8', size: 250 },
  },
  phonemes: {
    url: 'https://huggingface.co/tifa613/itqan-muaalem-mini-onnx/resolve/main/mini_int4.onnx',
    size: 133,
  },
};

const MODEL_CACHE = 'qrec-models-v1';
let asr = null, asrKey = null, asrDevice = null;
let phSession = null, phDevice = null;
let fe = null;

const post = (msg) => self.postMessage(msg);

async function hasWebGPU() {
  try {
    if (!navigator.gpu) return false;
    const a = await navigator.gpu.requestAdapter();
    return !!a;
  } catch { return false; }
}

async function fetchCached(url, onProgress) {
  const cache = await caches.open(MODEL_CACHE);
  const hit = await cache.match(url);
  if (hit) {
    onProgress?.(1);
    return new Uint8Array(await hit.arrayBuffer());
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} при загрузке модели`);
  const total = +res.headers.get('content-length') || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) onProgress?.(got / total);
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.length; }
  try {
    await cache.put(url, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } }));
  } catch (e) { /* quota: run without caching */ }
  return buf;
}

let phBytes = null; // kept in memory to rebuild the session after a GPU loss
let gpuBroken = false;

async function loadPhonemes(prefer, id) {
  if (phSession && (prefer === 'auto' || prefer === phDevice)) return;
  const buf = phBytes || (phBytes = await fetchCached(MODELS.phonemes.url, (p) => post({ type: 'progress', id, model: 'phonemes', p })));
  post({ type: 'status', id, text: 'Инициализация модели таджвида…' });
  const gpu = prefer !== 'wasm' && !gpuBroken && (await hasWebGPU());
  const providers = gpu ? ['webgpu', 'wasm'] : ['wasm'];
  try {
    phSession = await ort.InferenceSession.create(buf, { executionProviders: providers, graphOptimizationLevel: 'all' });
    phDevice = gpu ? 'webgpu' : 'wasm';
  } catch (e) {
    if (!gpu) throw e;
    phSession = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'] });
    phDevice = 'wasm';
  }
  fe = fe || new SeamlessM4TFeatureExtractor(SEAMLESS_CONFIG);
}

async function loadAsr(key, prefer, id) {
  if (asr && asrKey === key) return;
  const m = MODELS.asr[key] || MODELS.asr.quran;
  // Quantised Whisper is far faster on multi-threaded WASM than on WebGPU
  // (q8 kernels fall back to slow paths there), so it always runs on WASM.
  const gpu = false;
  const files = {};
  const progress_callback = (d) => {
    if (d.status === 'progress' && d.total) {
      files[d.file] = [d.loaded, d.total];
      let l = 0, t = 0;
      for (const [a, b] of Object.values(files)) { l += a; t += b; }
      post({ type: 'progress', id, model: 'asr', p: l / t });
    }
  };
  const make = (device) => pipeline('automatic-speech-recognition', m.id, {
    dtype: m.dtype,
    device,
    progress_callback,
  });
  try {
    asr = await make(gpu ? 'webgpu' : 'wasm');
    asrDevice = gpu ? 'webgpu' : 'wasm';
  } catch (e) {
    if (!gpu) throw e;
    asr = await make('wasm');
    asrDevice = 'wasm';
  }
  asrKey = key;
}

self.onmessage = async (ev) => {
  const { id, cmd } = ev.data;
  try {
    if (cmd === 'transcribe') {
      const { audio, model = 'quran', device = 'auto' } = ev.data;
      post({ type: 'status', id, text: 'Загрузка модели распознавания…' });
      await loadAsr(model, device, id);
      post({ type: 'status', id, text: 'Распознавание речи…' });
      const t = performance.now();
      const out = await asr(audio, {
        language: 'arabic', task: 'transcribe',
        chunk_length_s: 30, stride_length_s: 5,
        return_timestamps: audio.length > 30 * 16000 ? true : false,
      });
      post({ type: 'result', id, result: { text: out.text.trim(), chunks: out.chunks || null, ms: performance.now() - t, device: asrDevice } });
    } else if (cmd === 'phonemes') {
      const { audio, device = 'auto' } = ev.data;
      post({ type: 'status', id, text: 'Загрузка модели таджвида…' });
      await loadPhonemes(device, id);
      post({ type: 'status', id, text: 'Анализ произношения…' });
      const t = performance.now();
      const onP = (p) => post({ type: 'progress', id, model: 'analyze', p });
      let lp;
      try {
        lp = await phonemeLogProbs(ort, phSession, fe, audio, onP);
      } catch (e) {
        // e.g. WebGPU device lost (sleep, driver reset, backgrounded tab):
        // rebuild the session on WASM and retry once.
        if (phDevice !== 'webgpu') throw e;
        console.warn('WebGPU failed, retrying on WASM:', e);
        gpuBroken = true;
        try { await phSession.release(); } catch {}
        phSession = null;
        await loadPhonemes('wasm', id);
        post({ type: 'status', id, text: 'Анализ произношения (WASM)…' });
        lp = await phonemeLogProbs(ort, phSession, fe, audio, onP);
      }
      const dec = ctcGreedy(lp);
      const result = { ...dec, ms: performance.now() - t, device: phDevice };
      // drills (js/core/letters.js) score candidates on the raw log-probs
      if (ev.data.withLogp) result.lp = lp;
      self.postMessage({ type: 'result', id, result }, ev.data.withLogp ? [lp.logp.buffer] : []);
    } else if (cmd === 'preload') {
      const { what, model = 'quran', device = 'auto' } = ev.data;
      if (what === 'phonemes') await loadPhonemes(device, id);
      else await loadAsr(model, device, id);
      post({ type: 'result', id, result: { ok: true } });
    } else if (cmd === 'cached') {
      const cache = await caches.open(MODEL_CACHE);
      const ph = !!(await cache.match(MODELS.phonemes.url));
      post({ type: 'result', id, result: { phonemes: ph } });
    }
  } catch (e) {
    post({ type: 'error', id, error: String(e && e.message ? e.message : e) });
  }
};
