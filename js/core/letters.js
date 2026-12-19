// Checking single letters and syllables (drills such as «بَ بِ بُ»).
//
// Free (greedy) decoding of a lone syllable is unreliable: the model was
// trained on continuous recitation. Instead each syllable is judged by
// comparing CTC likelihoods of closed sets of candidates ("goodness of
// pronunciation"):
//   1. the expected sequence is force-aligned (Viterbi) to find the time span
//      of every syllable;
//   2. in each span, the same pattern is scored for all 28 letters → which
//      letter was heard;
//   3. for the expected letter, the vowel alternatives are scored → which
//      vowel / length / sukun / shadda was heard.

import { PHONEME_VOCAB } from './muaalem.js';
import { LETTERS, rebuild, vowelAlternatives, altLabel, item } from './alphabet.js';
import { confusionHint } from './rules.js';

const IDX = new Map(PHONEME_VOCAB.map((c, i) => [c, i]));
const BLANK = 0;
const NEG = -Infinity;
const lse = (a, b) => (a === NEG ? b : b === NEG ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));
const labelsOf = (s) => [...s].map((c) => IDX.get(c)).filter((x) => x != null && x !== BLANK);

/** CTC log-likelihood of `labels` over output frames [f0, f1). */
export function ctcScore({ logp, classes }, labels, f0, f1) {
  const N = labels.length;
  if (!N) {
    let s = 0;
    for (let f = f0; f < f1; f++) s += logp[f * classes];
    return s;
  }
  const S = 2 * N + 1;
  if (f1 - f0 < N) return NEG;
  let a = new Float64Array(S).fill(NEG), b = new Float64Array(S);
  const lab = (s) => (s & 1 ? labels[s >> 1] : BLANK);
  a[0] = logp[f0 * classes];
  a[1] = logp[f0 * classes + labels[0]];
  for (let f = f0 + 1; f < f1; f++) {
    const o = f * classes;
    for (let s = 0; s < S; s++) {
      let v = a[s];
      if (s > 0) v = lse(v, a[s - 1]);
      if (s > 1 && (s & 1) && labels[s >> 1] !== labels[(s >> 1) - 1]) v = lse(v, a[s - 2]);
      b[s] = v === NEG ? NEG : v + logp[o + lab(s)];
    }
    const t = a; a = b; b = t;
  }
  return lse(a[S - 1], a[S - 2]);
}

/**
 * Viterbi forced alignment. Returns for each label its first and last frame,
 * or null when the audio is too short.
 */
export function ctcAlign({ logp, frames, classes }, labels) {
  const N = labels.length, S = 2 * N + 1, T = frames;
  if (!N || T < N) return null;
  const back = new Uint8Array(T * S); // 0 stay, 1 from s-1, 2 from s-2
  let a = new Float64Array(S).fill(NEG), b = new Float64Array(S);
  const lab = (s) => (s & 1 ? labels[s >> 1] : BLANK);
  a[0] = logp[0]; a[1] = logp[labels[0]];
  for (let f = 1; f < T; f++) {
    const o = f * classes;
    for (let s = 0; s < S; s++) {
      let v = a[s], k = 0;
      if (s > 0 && a[s - 1] > v) { v = a[s - 1]; k = 1; }
      if (s > 1 && (s & 1) && labels[s >> 1] !== labels[(s >> 1) - 1] && a[s - 2] > v) { v = a[s - 2]; k = 2; }
      b[s] = v === NEG ? NEG : v + logp[o + lab(s)];
      back[f * S + s] = k;
    }
    const t = a; a = b; b = t;
  }
  let s = a[S - 1] >= a[S - 2] ? S - 1 : S - 2;
  const first = new Int32Array(N).fill(-1), last = new Int32Array(N).fill(-1);
  for (let f = T - 1; f >= 0; f--) {
    if (s & 1) {
      const k = s >> 1;
      if (last[k] < 0) last[k] = f;
      first[k] = f;
    }
    if (f > 0) s -= back[f * S + s];
  }
  return { first, last };
}

// Length variants: a run of madd letters (or ي of leen in names) may be held
// 1–6 counts by learners; the model counts only approximately.
const RUN_RE = /(ا{2,}|ۦ{2,}|ۥ{2,}|ي{2,})/g;
function variants(ph, lengths) {
  const out = new Set([ph]);
  const m = ph.match(RUN_RE);
  if (m && m.length === 1) {
    const run = m[0];
    for (const n of lengths) out.add(ph.replace(run, run[0].repeat(n)));
  }
  // the model often adds «ه» after a final open vowel (out of its training
  // distribution: Quranic pauses never end on a short vowel)
  for (const v of [...out]) if (/[َُِاۦۥ]$/u.test(v)) out.add(v + 'ه');
  return [...out];
}

function bestScore(L, ph, f0, f1, lengths) {
  let best = NEG;
  for (const v of variants(ph, lengths)) {
    const s = ctcScore(L, labelsOf(v), f0, f1);
    if (s > best) best = s;
  }
  return best;
}

function softmax(xs) {
  const m = Math.max(...xs);
  const e = xs.map((x) => (x === NEG ? 0 : Math.exp(x - m)));
  const z = e.reduce((p, q) => p + q, 0) || 1;
  return e.map((x) => x / z);
}

const nm = (l) => (l.p === 'ء' ? 'хамза' : l.ru);
const LEN = { name: [2, 3, 4, 5, 6], long: [2, 3, 4], default: [2, 3, 4] };

/**
 * Judge a drill.
 * @param {{logp: Float32Array, frames: number, classes: number, offset?: number}} L log-probs
 * @param {Array} items drill items from alphabet.js
 * @returns {{items: Array, score: number}}
 */
export function checkDrill(L, items) {
  const { frames, classes, logp } = L;
  const seq = items.map((it) => labelsOf(it.ph));
  const all = seq.flat();
  const al = ctcAlign(L, all);
  // span of each item: from the middle of the gap before it to the middle of the gap after it
  const spans = [];
  if (!al) {
    for (let k = 0; k < items.length; k++) spans.push([Math.floor((k * frames) / items.length), Math.floor(((k + 1) * frames) / items.length)]);
  } else {
    let pos = 0;
    const firsts = [], lasts = [];
    for (const s of seq) { firsts.push(al.first[pos]); lasts.push(al.last[pos + s.length - 1]); pos += s.length; }
    for (let k = 0; k < items.length; k++) {
      const a = k === 0 ? 0 : Math.round((lasts[k - 1] + 1 + firsts[k]) / 2);
      const b = k === items.length - 1 ? frames : Math.round((lasts[k] + 1 + firsts[k + 1]) / 2);
      spans.push([a, Math.max(a + 1, b)]);
    }
  }

  const res = items.map((it, k) => {
    const [f0, f1] = spans[k];
    const lengths = LEN[it.kind] || LEN.default;
    // is there any speech in the span?
    let speech = 0;
    for (let f = f0; f < f1; f++) speech = Math.max(speech, 1 - Math.exp(logp[f * classes]));
    const r = { ...it, f0, f1, status: 'ok', msgs: [], conf: 0 };
    if (speech < 0.35) {
      r.status = 'missing';
      r.msgs.push('Не слышно — слог пропущен или прочитан слишком тихо.');
      return r;
    }
    // 1. which letter?
    const ls = LETTERS.map((_, li) => bestScore(L, rebuild(it, li), f0, f1, lengths));
    const lp = softmax(ls);
    let best = 0;
    for (let i = 1; i < lp.length; i++) if (lp[i] > lp[best]) best = i;
    r.conf = lp[it.li];
    r.heard = best;
    const target = LETTERS[it.li];
    if (best !== it.li) {
      const h = LETTERS[best];
      const hint = confusionHint(target.p, h.p);
      r.heardT = item(it.kind, h.c, it.v).t;
      if (lp[it.li] >= 0.2) {
        r.status = 'warn';
        r.msgs.push(`«${target.c}» звучит неуверенно — похоже на «${h.c}» (${nm(h)}).${hint ? ' ' + hint : ''}`);
      } else {
        r.status = 'error';
        r.msgs.push(`Вместо «${target.c}» (${nm(target)}) слышно «${h.c}» (${nm(h)}).${hint ? ' ' + hint : ` ${target.tip}`}`);
        return r;
      }
    }
    // 2. which vowel / length / sukun / shadda?
    const alts = vowelAlternatives(it);
    if (alts.length > 1) {
      const vs = alts.map(([, ph]) => bestScore(L, ph, f0, f1, lengths));
      const vp = softmax(vs);
      let vb = 0;
      for (let i = 1; i < vp.length; i++) if (vp[i] > vp[vb]) vb = i;
      r.vconf = vp[0];
      if (vb !== 0) {
        const want = altLabel(it.kind, alts[0][0], it.v), got = altLabel(it.kind, alts[vb][0], it.v);
        const sev = vp[0] >= 0.2 ? 'warn' : 'error';
        if (sev === 'error' || r.status === 'ok') r.status = sev;
        r.msgs.push(`${sev === 'warn' ? 'Неуверенно: ' : ''}нужно — ${want}, слышно — ${got}.`);
      }
    }
    return r;
  });
  const ok = res.filter((r) => r.status === 'ok').length;
  return { items: res, score: Math.round((100 * ok) / Math.max(1, res.length)) };
}

/**
 * Which letter was pronounced? The whole recording is one syllable of the
 * given form (a letter name, or a pattern such as «Xَ» or «أَXْ»).
 * @returns {Array<{li:number, p:number}>} letters sorted by probability
 */
export function identifyLetter(L, kind = 'short', v = 'a') {
  const it = item(kind, 'ب', v);
  const lengths = LEN[kind] || LEN.default;
  const ls = LETTERS.map((_, li) => bestScore(L, rebuild(it, li), 0, L.frames, lengths));
  const p = softmax(ls);
  return LETTERS.map((_, li) => ({ li, p: p[li] })).sort((a, b) => b.p - a.p);
}

/** Which vowel (for the given letter and form)? Returns [{key, label, p}] sorted. */
export function identifyVowel(L, kind, li, v = 'a') {
  const it = item(kind, LETTERS[li].c, v);
  const alts = vowelAlternatives(it);
  const lengths = LEN[kind] || LEN.default;
  const p = softmax(alts.map(([, ph]) => bestScore(L, ph, 0, L.frames, lengths)));
  return alts.map(([key], i) => ({ key, label: altLabel(kind, key, v), p: p[i] })).sort((a, b) => b.p - a.p);
}
