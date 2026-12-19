// Quran data: surah list, per-surah files, search and tajweed colouring.

import { RULE_INFO } from './core/rules.js';

export const SURAH_RU = [
  'Аль-Фатиха', 'Аль-Бакара', 'Аль Имран', 'Ан-Ниса', 'Аль-Маида', 'Аль-Анам', 'Аль-Араф', 'Аль-Анфаль', 'Ат-Тауба', 'Юнус',
  'Худ', 'Юсуф', 'Ар-Раад', 'Ибрахим', 'Аль-Хиджр', 'Ан-Нахль', 'Аль-Исра', 'Аль-Кахф', 'Марьям', 'Та Ха',
  'Аль-Анбия', 'Аль-Хаджж', 'Аль-Муминун', 'Ан-Нур', 'Аль-Фуркан', 'Аш-Шуара', 'Ан-Намль', 'Аль-Касас', 'Аль-Анкабут', 'Ар-Рум',
  'Лукман', 'Ас-Саджда', 'Аль-Ахзаб', 'Саба', 'Фатыр', 'Ясин', 'Ас-Саффат', 'Сад', 'Аз-Зумар', 'Гафир',
  'Фуссылят', 'Аш-Шура', 'Аз-Зухруф', 'Ад-Духан', 'Аль-Джасия', 'Аль-Ахкаф', 'Мухаммад', 'Аль-Фатх', 'Аль-Худжурат', 'Каф',
  'Аз-Зарият', 'Ат-Тур', 'Ан-Наджм', 'Аль-Камар', 'Ар-Рахман', 'Аль-Вакиа', 'Аль-Хадид', 'Аль-Муджадала', 'Аль-Хашр', 'Аль-Мумтахана',
  'Ас-Сафф', 'Аль-Джумуа', 'Аль-Мунафикун', 'Ат-Тагабун', 'Ат-Талак', 'Ат-Тахрим', 'Аль-Мульк', 'Аль-Калям', 'Аль-Хакка', 'Аль-Мааридж',
  'Нух', 'Аль-Джинн', 'Аль-Муззаммиль', 'Аль-Муддассир', 'Аль-Кияма', 'Аль-Инсан', 'Аль-Мурсалят', 'Ан-Наба', 'Ан-Назиат', 'Абаса',
  'Ат-Таквир', 'Аль-Инфитар', 'Аль-Мутаффифин', 'Аль-Иншикак', 'Аль-Бурудж', 'Ат-Тарик', 'Аль-Аля', 'Аль-Гашия', 'Аль-Фаджр', 'Аль-Балад',
  'Аш-Шамс', 'Аль-Лайл', 'Ад-Духа', 'Аш-Шарх', 'Ат-Тин', 'Аль-Аляк', 'Аль-Кадр', 'Аль-Баййина', 'Аз-Зальзала', 'Аль-Адийат',
  'Аль-Кариа', 'Ат-Такасур', 'Аль-Аср', 'Аль-Хумаза', 'Аль-Филь', 'Курайш', 'Аль-Маун', 'Аль-Каусар', 'Аль-Кафирун', 'Ан-Наср',
  'Аль-Масад', 'Аль-Ихлас', 'Аль-Фалак', 'Ан-Нас',
];

const base = new URL('../', import.meta.url);
const cache = new Map();
let meta = null;

export async function getMeta() {
  if (!meta) meta = await (await fetch(new URL('data/surahs.json', base))).json();
  return meta;
}

export async function getSurah(n) {
  if (!cache.has(n)) {
    cache.set(n, fetch(new URL(`data/quran/${String(n).padStart(3, '0')}.json`, base)).then((r) => r.json()));
  }
  return cache.get(n);
}

/** Ayat objects {s, a, u, i, p, w, r} for a range (inclusive). */
export async function getAyat(s, from, to) {
  const d = await getSurah(s);
  return d.a.slice(from - 1, to).map((x, k) => ({ ...x, s, a: from + k }));
}

export async function getBasmala() {
  const m = await getMeta();
  return { ...m.basmala, s: 1, a: 1, basmala: true };
}

export function surahTitle(n) {
  return `${n}. ${SURAH_RU[n - 1]}`;
}

export function audioUrl(s, a, reciter) {
  return `https://everyayah.com/data/${reciter}/${String(s).padStart(3, '0')}${String(a).padStart(3, '0')}.mp3`;
}

// ------------------------------------------------------------ normalisation

const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
export function normalizeArabic(t) {
  return t
    .replace(DIACRITICS, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ------------------------------------------------------------------ search

let index = null;
async function getIndex() {
  if (index) return index;
  const [list, m] = await Promise.all([fetch(new URL('data/search.json', base)).then((r) => r.json()), getMeta()]);
  const refs = [];
  for (const s of m.surahs) for (let a = 1; a <= s.c; a++) refs.push([s.n, a]);
  const words = list.map((t) => normalizeArabic(t).split(' '));
  const inv = new Map();
  words.forEach((ws, i) => {
    for (const w of new Set(ws)) {
      if (!inv.has(w)) inv.set(w, []);
      inv.get(w).push(i);
    }
  });
  const N = list.length;
  const idf = (w) => Math.log(1 + N / ((inv.get(w)?.length || 0) + 1));
  index = { list, refs, words, inv, idf };
  return index;
}

/**
 * Find the ayat that best match a transcript. Returns
 * [{s, a, to, score, text}] where `to` is the last ayah of a run.
 */
export async function searchAyat(text, limit = 5) {
  const ix = await getIndex();
  const q = normalizeArabic(text).split(' ').filter(Boolean);
  if (!q.length) return [];
  const score = new Map();
  for (const w of new Set(q)) {
    const ids = ix.inv.get(w);
    if (!ids || ids.length > 1500) continue;
    const v = ix.idf(w);
    for (const i of ids) score.set(i, (score.get(i) || 0) + v);
  }
  const qSet = new Set(q);
  const cand = [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60);
  const results = [];
  for (const [i] of cand) {
    // extend over following ayat of the same surah while they add matches
    let to = i, covered = new Set(ix.words[i].filter((w) => qSet.has(w)));
    let total = ix.words[i].length;
    while (to + 1 < ix.refs.length && ix.refs[to + 1][0] === ix.refs[i][0]) {
      const ws = ix.words[to + 1];
      const add = ws.filter((w) => qSet.has(w) && !covered.has(w)).length;
      if (add < Math.max(1, ws.length * 0.3)) break;
      ws.forEach((w) => qSet.has(w) && covered.add(w));
      total += ws.length;
      to++;
    }
    let s = 0;
    for (const w of covered) s += ix.idf(w);
    let qs = 0;
    for (const w of qSet) qs += ix.idf(w);
    const recall = s / qs;
    const precision = Math.min(1, covered.size / Math.max(1, new Set(q).size));
    const lenPenalty = Math.min(1, q.length / total);
    results.push({ i, to, f: 0.6 * recall + 0.25 * lenPenalty + 0.15 * precision });
  }
  results.sort((a, b) => b.f - a.f);
  const out = [];
  const seen = new Set();
  for (const r of results) {
    const key = r.i;
    if (seen.has(key)) continue;
    seen.add(key);
    const [s, a] = ix.refs[r.i];
    out.push({ s, a, to: ix.refs[r.to][1], score: Math.round(r.f * 100), text: ix.list[r.i] });
    if (out.length >= limit) break;
  }
  return out;
}

// -------------------------------------------------------- word-level diff

/** Levenshtein alignment of two word arrays (normalised comparison). */
export function diffWords(refWords, hypWords) {
  const a = refWords.map(normalizeArabic), b = hypWords.map(normalizeArabic);
  const n = a.length, m = b.length;
  const D = Array.from({ length: n + 1 }, (_, i) => new Uint16Array(m + 1).fill(0).map((_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  const sim = (x, y) => (x === y ? 0 : 1);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    D[i][j] = Math.min(D[i - 1][j - 1] + sim(a[i - 1], b[j - 1]), D[i - 1][j] + 1, D[i][j - 1] + 1);
  }
  const ops = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + sim(a[i - 1], b[j - 1])) {
      ops.push({ type: a[i - 1] === b[j - 1] ? 'eq' : 'sub', ref: refWords[i - 1], hyp: hypWords[j - 1] }); i--; j--;
    } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { ops.push({ type: 'del', ref: refWords[i - 1] }); i--; }
    else { ops.push({ type: 'ins', hyp: hypWords[j - 1] }); j--; }
  }
  return ops.reverse();
}

// ------------------------------------------------------ tajweed colouring

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Render an ayah's Uthmani text as HTML: one <span class="w"> per word,
 * with tajweed rule spans coloured. `wordOffset` gives global word ids.
 */
export function renderAyahHtml(ayah, wordOffset = 0, { tajweed = true } = {}) {
  const u = ayah.u;
  const cls = new Array(u.length).fill(null);
  const ruleAt = new Array(u.length).fill(null);
  if (tajweed) {
    for (const [, , us, ue, id] of ayah.r) {
      const info = RULE_INFO[id];
      if (!info || !info.cls) continue;
      for (let k = us; k < Math.max(ue, us + 1) && k < u.length; k++) {
        if (u[k] === ' ') continue;
        // keep the first (more specific) colour
        if (!cls[k] || info.cls.startsWith('tj-madd')) { cls[k] = info.cls; ruleAt[k] = id; }
      }
    }
  }
  let html = '';
  let w = 0;
  let k = 0;
  const words = u.split(' ');
  for (const word of words) {
    let inner = '';
    let run = '', runCls = undefined, runRule = null;
    const flush = () => {
      if (!run) return;
      inner += runCls ? `<span class="${runCls}" data-rule="${runRule}">${esc(run)}</span>` : esc(run);
      run = '';
    };
    for (let c = 0; c < word.length; c++, k++) {
      const cc = cls[k];
      if (cc !== runCls) { flush(); runCls = cc; runRule = ruleAt[k]; }
      run += word[c];
    }
    flush();
    k++; // the space
    html += `<span class="w" data-w="${wordOffset + w}">${inner}</span> `;
    w++;
  }
  return html;
}

export const ARABIC_DIGITS = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
