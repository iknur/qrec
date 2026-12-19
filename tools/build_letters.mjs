// Builds data/letters.json: for every letter and syllable pattern of the
// alphabet course, a short Quran word that contains it. The app plays the
// word from the quran.com word-by-word audio as an example.
//
//   node tools/build_letters.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { LETTERS } = await import(pathToFileURL(path.join(ROOT, 'js/core/alphabet.js')).href);
const pad3 = (n) => String(n).padStart(3, '0');

// Juz 'Amma and al-Fatiha first: short, familiar words.
const ORDER = [1, ...Array.from({ length: 37 }, (_, i) => 78 + i), ...Array.from({ length: 76 }, (_, i) => 2 + i)];
const words = [];
for (const s of ORDER) {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, `data/quran/${pad3(s)}.json`), 'utf8'));
  d.a.forEach((ay, ai) => {
    const u = ay.u.split(' ');
    u.forEach((t, wi) => {
      const ph = ay.p.slice(ay.w[wi], ay.w[wi + 1] ?? ay.p.length);
      words.push({ s, a: ai + 1, w: wi + 1, t, ph, rank: words.length });
    });
  });
}

const V = { a: 'َ', i: 'ِ', u: 'ُ' };
const LONG = { a: 'ا', i: 'ۦ', u: 'ۥ' };
const MADD = 'اۦۥ';
const VOW = 'َُِ';
const CONS = 'ءبتثجحخدذرزسشصضطظعغفقكلمنهوي';
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function tests(l, kind, v) {
  const L = esc(l.p);
  switch (kind) {
    case 'short': return (w) => new RegExp(`^${L}${V[v]}(?![${MADD}])`, 'u').test(w.ph);
    case 'long': return (w) => new RegExp(`^${L}${V[v]}${LONG[v]}{2}(?!${LONG[v]})`, 'u').test(w.ph);
    // vowel, the letter, then another consonant (not the same letter: that is a shadda)
    case 'sukun': return (w) => new RegExp(`[${VOW}]${L}ڇ?[${CONS.replace(l.p, '')}]`, 'u').test(w.ph);
    case 'shadda': {
      const dbl = l.p === 'ن' || l.p === 'م' ? `${L}{4}` : `${L}{2}`;
      return (w) => new RegExp(`[${VOW}]${dbl}${V[v]}`, 'u').test(w.ph);
    }
    case 'tanween': {
      const mark = { a: 'ً', i: 'ٍ', u: 'ٌ' }[v];
      const c = l.c === 'ا' ? '[أإءؤئ]' : esc(l.c);
      return (w) => new RegExp(`${c}${mark}[ۭۢ]?[اى]?$`, 'u').test(w.t);
    }
  }
  return () => false;
}

const out = {};
let missing = 0;
for (const l of LETTERS) {
  const e = (out[l.c] = {});
  for (const kind of ['short', 'long', 'sukun', 'shadda', 'tanween']) {
    for (const v of ['a', 'i', 'u']) {
      const t = tests(l, kind, v);
      // shortest matching word, then the earliest in ORDER
      let best = null;
      for (const w of words) {
        if (!t(w)) continue;
        if (!best || w.ph.length < best.ph.length - 2) best = w;
        if (best.ph.length <= 4) break;
      }
      if (best) e[`${kind}_${v}`] = [best.s, best.a, best.w, best.t];
      else missing++;
    }
  }
}
// letter names: the huruf muqatta'at
out.names = {
  'ا': [2, 1], 'ل': [2, 1], 'م': [2, 1], 'ص': [38, 1], 'ر': [10, 1], 'ك': [19, 1], 'ه': [20, 1], 'ي': [36, 1],
  'ع': [42, 2], 'ط': [20, 1], 'س': [36, 1], 'ح': [40, 1], 'ق': [50, 1], 'ن': [68, 1],
};
fs.writeFileSync(path.join(ROOT, 'data/letters.json'), JSON.stringify(out));
console.log(`data/letters.json: ${LETTERS.length} letters, ${missing} patterns without an example`);
for (const c of ['ب', 'ض', 'ظ', 'ا']) console.log(c, JSON.stringify(out[c]));
