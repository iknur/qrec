// Regression test of the letter/syllable checker (js/core/letters.js) on
// real recitation audio:
//  - letter names: the huruf muqatta'at (الٓمٓ، يسٓ …) from three reciters;
//  - one-syllable Quran words from the quran.com word-by-word audio
//    (مَا، لَا، فِى، أَنْ، إِذْ …), alone and joined into a drill row.
// Each sample is checked with the correct target (should pass) and with a
// wrong target letter (should be flagged).
//
//   cd tests && npm install && node letters-check.mjs

import * as ort from 'onnxruntime-node';
import { SeamlessM4TFeatureExtractor } from '@huggingface/transformers';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CACHE = path.join(HERE, '.cache');
fs.mkdirSync(CACHE, { recursive: true });
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { phonemeLogProbs, ctcGreedy, SEAMLESS_CONFIG } = await imp('js/core/muaalem.js');
const { checkDrill, identifyLetter } = await imp('js/core/letters.js');
const { item, LETTERS, SIMILAR } = await imp('js/core/alphabet.js');

async function download(url, file) {
  if (fs.existsSync(file)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}
function pcm(mp3) {
  const raw = mp3.replace(/\.mp3$/, '.f32');
  if (!fs.existsSync(raw)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 'f32le', raw]);
  const b = fs.readFileSync(raw);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
const pad3 = (n) => String(n).padStart(3, '0');
async function ayah(reciter, s, a) {
  const f = path.join(CACHE, `${reciter}-${pad3(s)}${pad3(a)}.mp3`);
  await download(`https://everyayah.com/data/${reciter}/${pad3(s)}${pad3(a)}.mp3`, f);
  return pcm(f);
}
async function word(s, a, w) {
  const id = `${pad3(s)}_${pad3(a)}_${pad3(w)}`;
  const f = path.join(CACHE, `wbw-${id}.mp3`);
  await download(`https://audio.qurancdn.com/wbw/${id}.mp3`, f);
  return pcm(f);
}
const join = (arrs, gap = 0.5) => {
  const g = new Float32Array(Math.round(gap * 16000)).map(() => (Math.random() - 0.5) * 0.002);
  const parts = arrs.flatMap((a, i) => (i ? [g, a] : [a]));
  const out = new Float32Array(parts.reduce((n, a) => n + a.length, 0));
  let k = 0;
  for (const a of parts) { out.set(a, k); k += a.length; }
  return out;
};

const MODEL = path.join(CACHE, 'mini_int4.onnx');
await download('https://huggingface.co/tifa613/itqan-muaalem-mini-onnx/resolve/main/mini_int4.onnx', MODEL);
const fe = new SeamlessM4TFeatureExtractor(SEAMLESS_CONFIG);
const session = await ort.InferenceSession.create(MODEL);
const logprobs = (x) => phonemeLogProbs(ort, session, fe, x);

// a different letter to use as a wrong target: a similar one if known
const wrongOf = (c) => {
  const sim = SIMILAR.find((g) => g.includes(c));
  if (sim) return sim.find((x) => x !== c);
  const i = LETTERS.findIndex((l) => l.c === c);
  return LETTERS[(i + 7) % LETTERS.length].c;
};

let n = 0, pass = 0, nWrong = 0, caught = 0;
const fmt = (r) => r.items.map((x) => `${x.t}:${x.status}${x.msgs.length ? ' (' + x.msgs.join(' ') + ')' : ''}`).join('  ');

async function trial(label, audio, items, { verbose = false } = {}) {
  const L = await logprobs(audio);
  const good = checkDrill(L, items);
  n += items.length;
  pass += good.items.filter((x) => x.status === 'ok').length;
  // wrong target: replace each item's letter in turn
  let c = 0;
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    const wc = wrongOf(LETTERS[it.li].c);
    const bad = items.slice();
    bad[k] = item(it.kind, wc, it.v);
    const r = checkDrill(L, bad);
    nWrong++;
    if (r.items[k].status !== 'ok') { caught++; c++; }
    else if (verbose) console.log(`    missed: target ${bad[k].t} for audio ${it.t}`);
  }
  console.log(`${label}: ${good.score}%  wrong-letter caught ${c}/${items.length}   heard: ${ctcGreedy(L).text}`);
  if (good.score < 100 || verbose) console.log('   ', fmt(good));
}

// 1. letter names (muqatta'at)
const MUQ = [[2, 1, 'الم'], [20, 1, 'طه'], [26, 1, 'طسم'], [36, 1, 'يس'], [38, 1, 'ص'], [40, 1, 'حم'], [42, 2, 'عسق'], [50, 1, 'ق'], [68, 1, 'ن'], [19, 1, 'كهيعص'], [7, 1, 'المص'], [10, 1, 'الر']];
for (const rec of ['Husary_128kbps', 'Husary_Muallim_128kbps', 'Minshawy_Murattal_128kbps']) {
  for (const [s, a, letters] of MUQ) {
    let audio = await ayah(rec, s, a);
    if (s === 10) audio = audio.slice(0, Math.round(audio.length * 0.42)); // الٓر is followed by the ayah text
    if (s === 68) audio = audio.slice(0, Math.round(16000 * 2.2));
    if (s === 38 || s === 50) audio = audio.slice(0, Math.round(audio.length * 0.42)); // صٓ/قٓ + the rest of the ayah
    await trial(`${rec.slice(0, 14)} ${s}:${a} names ${letters}`, audio, [...letters].map((c) => item('name', c)));
  }
}

// 2. one-syllable words, alone and as a drill row
const WORDS = [
  [[2, 2, 3], 'long', 'ل', 'a'], [[2, 77, 6], 'long', 'م', 'a'], [[2, 152, 4], 'long', 'ل', 'i'], [[7, 61, 4], 'long', 'ب', 'i'],
  [[2, 11, 6], 'long', 'ف', 'i'], [[17, 26, 2], 'long', 'ذ', 'a'],
  [[2, 6, 7], 'sukun', 'م', 'a'], [[2, 131, 1], 'sukun', 'ذ', 'i'], [[3, 127, 6], 'sukun', 'و', 'a'], [[6, 15, 4], 'sukun', 'ن', 'i'], [[7, 117, 4], 'sukun', 'ن', 'a'],
];
const clips = [];
for (const [[s, a, w], kind, c, v] of WORDS) {
  const audio = await word(s, a, w);
  clips.push(audio);
  await trial(`word ${s}:${a}:${w} ${kind}`, audio, [item(kind, c, v)]);
}
await trial('row of 6 long syllables', join(clips.slice(0, 6)), WORDS.slice(0, 6).map(([, k, c, v]) => item(k, c, v)));
await trial('row of 5 sukun syllables', join(clips.slice(6)), WORDS.slice(6).map(([, k, c, v]) => item(k, c, v)));
// vowel errors: a long-vowel word checked as short / with another vowel
{
  const L = await logprobs(clips[1]); // مَا
  const r1 = checkDrill(L, [item('long', 'م', 'u')]);
  const r2 = checkDrill(L, [item('short', 'م', 'a')]);
  const r3 = checkDrill(await logprobs(clips[6]), [item('short', 'م', 'a')]); // أَمْ as «مَ»
  console.log(`vowel checks: مَا as «مُو» → ${r1.items[0].status}; مَا as «مَ» → ${r2.items[0].status}`);
  console.log(`   ${fmt(r1)} | ${fmt(r2)} | ${fmt(r3)}`);
  n += 0;
  nWrong += 2;
  caught += (r1.items[0].status !== 'ok') + (r2.items[0].status !== 'ok');
}

// 3. "which letter did I say?" on single-letter names
{
  let ok = 0, tot = 0;
  for (const rec of ['Husary_128kbps', 'Husary_Muallim_128kbps', 'Minshawy_Murattal_128kbps']) {
    for (const [s, a, c, cut] of [[68, 1, 'ن', 2.2], [50, 1, 'ق', 0], [38, 1, 'ص', 0]]) {
      let audio = await ayah(rec, s, a);
      audio = audio.slice(0, cut ? Math.round(16000 * cut) : Math.round(audio.length * 0.42));
      const top = identifyLetter(await logprobs(audio), 'name');
      tot++;
      if (LETTERS[top[0].li].c === c) ok++;
      console.log(`identify ${rec.slice(0, 14)} ${s}:${a} (${c}) → ${top.slice(0, 3).map((x) => `${LETTERS[x.li].c} ${Math.round(x.p * 100)}%`).join(', ')}`);
    }
  }
  n += tot; pass += ok;
}

console.log(`\nCorrect targets accepted: ${pass}/${n}.  Wrong targets flagged: ${caught}/${nWrong}.`);
const ok = pass / n >= 0.85 && caught / nWrong >= 0.8;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
