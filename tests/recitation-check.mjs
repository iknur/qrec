// Regression test of the tajweed checker on professional recitations.
//
//   cd tests && npm install && node recitation-check.mjs
//
// Downloads the Muaalem-mini model and a few EveryAyah recitations into
// tests/.cache (needs ffmpeg in PATH), runs the same code as the browser
// (js/core/*) with onnxruntime-node, and prints the findings. Professional
// reciters should get (almost) no remarks; a wrong ayah must be flagged.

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
const { buildReference, analyze } = await imp('js/core/analysis.js');

async function download(url, file) {
  if (fs.existsSync(file)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

const MODEL = path.join(CACHE, 'mini_int4.onnx');
await download('https://huggingface.co/tifa613/itqan-muaalem-mini-onnx/resolve/main/mini_int4.onnx', MODEL);

async function audio(reciter, s, a) {
  const id = `${String(s).padStart(3, '0')}${String(a).padStart(3, '0')}`;
  const mp3 = path.join(CACHE, `${reciter}-${id}.mp3`);
  const raw = mp3.replace(/\.mp3$/, '.f32');
  await download(`https://everyayah.com/data/${reciter}/${id}.mp3`, mp3);
  if (!fs.existsSync(raw)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', '16000', '-f', 'f32le', raw]);
  const b = fs.readFileSync(raw);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
const sura = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/quran/${String(n).padStart(3, '0')}.json`), 'utf8'));
const concat = (arrs) => {
  const gap = new Float32Array(8000).map(() => (Math.random() - 0.5) * 0.002);
  const parts = arrs.flatMap((a) => [a, gap]);
  const out = new Float32Array(parts.reduce((n, a) => n + a.length, 0));
  let k = 0;
  for (const a of parts) { out.set(a, k); k += a.length; }
  return out;
};

const fe = new SeamlessM4TFeatureExtractor(SEAMLESS_CONFIG);
const session = await ort.InferenceSession.create(MODEL);

async function run(label, pcm, s, from, to, opts = {}) {
  const ayat = sura(s).a.slice(from - 1, to).map((x, i) => ({ ...x, s, a: from + i }));
  const dec = ctcGreedy(await phonemeLogProbs(ort, session, fe, pcm));
  const res = analyze(buildReference(ayat), dec, opts);
  console.log(`\n${label}: ${res.stats.score}%  ${JSON.stringify(res.stats)}`);
  for (const w of res.words) if (w.status !== 'ok' && w.status !== 'unread') console.log(`  [${w.status}] ${w.text}: ${w.issues.map((i) => i.msg).join(' | ')}`);
  return res;
}

let totalWords = 0, flagged = 0;
for (const reciter of ['Husary_128kbps', 'Alafasy_128kbps']) {
  for (const [s, n] of [[1, 7], [112, 4], [113, 5], [114, 6]]) {
    for (let a = 1; a <= n; a++) {
      const r = await run(`${reciter} ${s}:${a}`, await audio(reciter, s, a), s, a, a);
      totalWords += r.stats.read;
      flagged += r.stats.errors + r.stats.warnings;
    }
  }
}
console.log(`\nProfessional reciters: ${flagged} of ${totalWords} words flagged (false alarms).`);

const wrong = await run('Wrong ayah (audio 1:3, text 1:4)', await audio('Alafasy_128kbps', 1, 3), 1, 4, 4);
const skipped = await run('Al-Fatiha with ayah 5 skipped', concat(await Promise.all([1, 2, 3, 4, 6, 7].map((a) => audio('Alafasy_128kbps', 1, a)))), 1, 1, 7, { continuous: true });
const partial = await run('Al-Fatiha stopped after ayah 4', concat(await Promise.all([1, 2, 3, 4].map((a) => audio('Alafasy_128kbps', 1, a)))), 1, 1, 7, { continuous: true });

const ok = wrong.stats.errors >= 2 && skipped.words.filter((w) => w.status === 'missing').length >= 3 && partial.stats.unread >= 10;
console.log(ok ? '\nPASS: deliberate mistakes were detected.' : '\nFAIL: deliberate mistakes were not detected.');
process.exit(ok ? 0 : 1);
