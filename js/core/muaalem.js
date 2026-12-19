// Quran phoneme recognition with the Muaalem-mini CTC model (ONNX).
// Environment-agnostic: the caller injects onnxruntime (`ort`) and a
// SeamlessM4T feature extractor (from transformers.js).

export const PHONEME_VOCAB = [
  '', 'ء', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض',
  'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ا', 'ۦ', 'ۥ',
  'َ', 'ُ', 'ِ', '۪', 'ـ', 'ٲ', 'ڇ', 'ں', '۾', 'ۜ', 'ؙ',
];

export const SEAMLESS_CONFIG = {
  feature_extractor_type: 'SeamlessM4TFeatureExtractor',
  feature_size: 80,
  num_mel_bins: 80,
  padding_side: 'right',
  padding_value: 1,
  return_attention_mask: true,
  sampling_rate: 16000,
  stride: 2,
};

// One output frame = 2 feature frames (adapter stride) = 4 x 10 ms.
export const SECONDS_PER_FRAME = 0.04;

// Seconds of padding added before/after the audio (frame times are shifted back).
export const PAD_S = 0.4;
const WIN = 250; // feature frames per window (5 s), the model's training length
const HOP = 200;

/**
 * Run the model over 16 kHz mono audio and return per-frame log-probs.
 * @returns {Promise<{logp: Float32Array, frames: number, classes: number}>}
 */
export async function phonemeLogProbs(ort, session, featureExtractor, audio, onProgress) {
  // Dither (as Kaldi does): digital silence would otherwise produce
  // -inf-like log-mels and distort the per-utterance normalisation.
  // The clip is also padded with PAD_S of quiet noise on both sides so the
  // first and last syllables get some context.
  const pad = Math.round(PAD_S * 16000);
  const x = new Float32Array(audio.length + 2 * pad);
  let seed = 12345;
  for (let i = 0; i < x.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const a = i >= pad && i < pad + audio.length ? audio[i - pad] : 0;
    x[i] = a + ((seed / 0x7fffffff) - 0.5) * 6e-5;
  }
  const { input_features } = await featureExtractor(x, { padding: true, pad_to_multiple_of: 2 });
  const [, T, D] = input_features.dims; // (1, T, 160)
  const feats = input_features.data;
  const C = PHONEME_VOCAB.length;
  const outFrames = Math.ceil(T / 2);
  const acc = new Float32Array(outFrames * C);
  const wsum = new Float32Array(outFrames);

  const starts = [];
  if (T <= WIN) starts.push(0);
  else {
    for (let s = 0; s + WIN < T; s += HOP) starts.push(s);
    let last = T - WIN;
    if (last % 2) last -= 1;
    if (last > starts[starts.length - 1]) starts.push(last);
  }

  for (let wi = 0; wi < starts.length; wi++) {
    const s = starts[wi];
    const e = Math.min(T, s + WIN);
    const len = e - s;
    const slice = feats.subarray(s * D, e * D);
    const input = new ort.Tensor('float32', new Float32Array(slice), [1, len, D]);
    const out = await session.run({ input_features: input });
    const lp = out[session.outputNames[0]];
    const n = lp.dims[1];
    const data = lp.data;
    const base = s / 2;
    for (let j = 0; j < n && base + j < outFrames; j++) {
      // triangular blending weight (never zero at the edges of the clip)
      const edgeL = wi === 0 ? n : j + 1;
      const edgeR = wi === starts.length - 1 ? n : n - j;
      const w = Math.max(1, Math.min(edgeL, edgeR));
      const o = (base + j) * C;
      for (let c = 0; c < C; c++) acc[o + c] += w * data[j * C + c];
      wsum[base + j] += w;
    }
    if (lp.dispose) lp.dispose();
    if (onProgress) onProgress((wi + 1) / starts.length);
  }
  for (let f = 0; f < outFrames; f++) {
    const w = wsum[f] || 1;
    for (let c = 0; c < C; c++) acc[f * C + c] /= w;
  }
  return { logp: acc, frames: outFrames, classes: C, offset: Math.round(PAD_S / SECONDS_PER_FRAME) };
}

/**
 * Greedy CTC decoding. Returns the phoneme string and, for each phoneme,
 * the output frame where it starts/ends and its mean probability.
 */
export function ctcGreedy({ logp, frames, classes, offset = 0 }) {
  let text = '';
  const items = [];
  let prev = 0;
  for (let f = 0; f < frames; f++) {
    let best = 0, bv = -Infinity;
    const o = f * classes;
    for (let c = 0; c < classes; c++) {
      const v = logp[o + c];
      if (v > bv) { bv = v; best = c; }
    }
    if (best !== 0 && best !== prev) {
      text += PHONEME_VOCAB[best];
      items.push({ ch: PHONEME_VOCAB[best], start: Math.max(0, f - offset), end: Math.max(0, f + 1 - offset), prob: Math.exp(bv), n: 1 });
    } else if (best !== 0 && best === prev && items.length) {
      const it = items[items.length - 1];
      it.end = Math.max(0, f + 1 - offset);
      it.prob = (it.prob * it.n + Math.exp(bv)) / (it.n + 1);
      it.n++;
    }
    prev = best;
  }
  return { text, items };
}
