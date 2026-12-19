// Compare a recognised phoneme string with the reference phonetic script of
// one or more ayat and explain the differences (in Russian).

import {
  RULE_INFO, MADD_RANGE, MADD_NORM, MADD_RULES, GHUNNA_RULES, LETTER_RU, HARAKA_RU, confusionHint, R,
} from './rules.js';

const CORE = 'ءبتثجحخدذرزسشصضطظعغفقكلمنهوياۥۦ۾ںـٲ';
const RESIDUALS = 'َُِڇؙ۪ۜ';
const MADD_LETTERS = new Set(['ا', 'ۦ', 'ۥ', 'ـ']);
const NASAL = new Set(['ن', 'م', 'ں', '۾']);
const HARAKAT = new Set(['َ', 'ُ', 'ِ']);
const CHUNK_RE = new RegExp(`((?:${[...CORE].map((c) => c + '+').join('|')})[${RESIDUALS}]?)`, 'gu');

/** Split a phonetic string into groups: letter run + optional residual. */
export function chunk(text) {
  const out = [];
  let m;
  CHUNK_RE.lastIndex = 0;
  while ((m = CHUNK_RE.exec(text))) {
    const t = m[1];
    const base = t[0];
    let len = 0;
    while (len < t.length && t[len] === base) len++;
    out.push({ text: t, base, len, res: t.slice(len), start: m.index, end: m.index + t.length });
  }
  return out;
}

/**
 * Build the reference: groups with ayah/word/rules attached.
 * @param {Array<{s:number,a:number,u:string,p:string,w:number[],r:number[][]}>} ayat
 */
export function buildReference(ayat) {
  const groups = [];
  const words = [];
  ayat.forEach((ay, ai) => {
    const uw = ay.u.split(' ');
    const wordBase = words.length;
    uw.forEach((t, wi) => words.push({ ayah: ai, wi, text: t, groups: [] }));
    const g = chunk(ay.p);
    const wordOf = (ph) => {
      let k = 0;
      for (let i = 0; i < ay.w.length; i++) if (ay.w[i] <= ph) k = i;
      return k;
    };
    g.forEach((gr, gi) => {
      const rules = [];
      for (const r of ay.r) {
        const [ps, pe] = r;
        if (ps === pe) { if (ps === gr.start) rules.push(r[4]); continue; }
        if (ps < gr.end && pe > gr.start) rules.push(r[4]);
      }
      const w = wordBase + wordOf(gr.start);
      const item = { ...gr, ayah: ai, word: w, rules, first: gi === 0, last: gi === g.length - 1 };
      words[w].groups.push(groups.length);
      groups.push(item);
    });
  });
  return { groups, words };
}

// ---------------------------------------------------------------- alignment

function subCost(r, p) {
  if (r.text === p.text) return 0;
  if (r.base === p.base) return r.res === p.res ? 0.25 : 0.45;
  const pair = r.base + p.base;
  if (/^(نں|ںن|م۾|۾م|ن۾|۾ن|اـ|ـا)$/.test(pair)) return 0.6;
  if (MADD_LETTERS.has(r.base) && MADD_LETTERS.has(p.base)) return 0.7;
  return 1.0;
}
const INS = 0.8, DEL = 0.8;

/**
 * Align ref groups [r0,r1) with pred groups [p0,p1).
 * freeStart: leading pred insertions cost nothing; the alignment always
 * covers the whole ref range but may stop anywhere in pred (ends free).
 * Returns {ops, pEnd}: ops = [{type:'eq'|'sub'|'del'|'ins', r, p}]
 */
function alignBlock(ref, pred, r0, r1, p0, p1, freeStart, freeEndCost = 0) {
  const n = r1 - r0, m = p1 - p0;
  const W = m + 1;
  const back = new Uint8Array((n + 1) * W); // 1 diag, 2 up(del), 3 left(ins)
  let prev = new Float32Array(W), cur = new Float32Array(W);
  for (let j = 0; j <= m; j++) { prev[j] = freeStart ? 0 : j * INS; back[j] = 3; }
  for (let i = 1; i <= n; i++) {
    cur[0] = prev[0] + DEL; back[i * W] = 2;
    const rg = ref[r0 + i - 1];
    for (let j = 1; j <= m; j++) {
      const d = prev[j - 1] + subCost(rg, pred[p0 + j - 1]);
      const u = prev[j] + DEL;
      const l = cur[j - 1] + INS;
      let v = d, b = 1;
      if (u < v) { v = u; b = 2; }
      if (l < v) { v = l; b = 3; }
      cur[j] = v; back[i * W + j] = b;
    }
    const t = prev; prev = cur; cur = t;
  }
  // choose end in pred: trailing pred insertions cost freeEndCost each
  let bestJ = m, bestV = Infinity;
  for (let j = 0; j <= m; j++) {
    const v = prev[j] + (m - j) * freeEndCost;
    if (v < bestV) { bestV = v; bestJ = j; }
  }
  const ops = [];
  let i = n, j = bestJ;
  while (i > 0 || j > 0) {
    const b = i === 0 ? 3 : j === 0 ? 2 : back[i * W + j];
    if (b === 1) {
      const r = ref[r0 + i - 1], p = pred[p0 + j - 1];
      ops.push({ type: r.text === p.text ? 'eq' : 'sub', r: r0 + i - 1, p: p0 + j - 1 });
      i--; j--;
    } else if (b === 2) { ops.push({ type: 'del', r: r0 + i - 1, p: p0 + j }); i--; }
    else {
      if (!(freeStart && i === 0)) ops.push({ type: 'ins', r: r0 + i, p: p0 + j - 1 });
      else ops.push({ type: 'lead', r: r0, p: p0 + j - 1 });
      j--;
    }
  }
  ops.reverse();
  return { ops, pEnd: p0 + bestJ };
}

/** Align full sequences; long inputs are processed block by block. */
export function align(ref, pred) {
  const n = ref.length, m = pred.length;
  if ((n + 1) * (m + 1) <= 6e6) {
    const { ops, pEnd } = alignBlock(ref, pred, 0, n, 0, m, true, 0.05);
    for (let j = pEnd; j < m; j++) ops.push({ type: 'trail', r: n, p: j });
    return ops;
  }
  // block-wise: split ref at ayah boundaries into ~800 group blocks
  const cuts = [0];
  for (let i = 1; i < n; i++) {
    if (i - cuts[cuts.length - 1] >= 800 && ref[i].first) cuts.push(i);
  }
  cuts.push(n);
  const ops = [];
  let p = 0;
  for (let b = 0; b + 1 < cuts.length; b++) {
    const r0 = cuts[b], r1 = cuts[b + 1];
    const last = b + 2 === cuts.length;
    const p1 = last ? m : Math.min(m, p + Math.ceil((r1 - r0) * 1.6) + 150);
    const res = alignBlock(ref, pred, r0, r1, p, p1, b === 0, last ? 0.05 : 0.9);
    ops.push(...res.ops);
    p = res.pEnd;
  }
  for (let j = p; j < m; j++) ops.push({ type: 'trail', r: n, p: j });
  return ops;
}

// ------------------------------------------------------------- explanation

const harakaName = (res) => HARAKA_RU[res] ?? res;
const letterName = (c) => LETTER_RU[c] || c;
const ruleName = (id) => RULE_INFO[id]?.name || '';

function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
  return many;
}
const harakatWord = (n) => `${n} ${plural(n, 'харакат', 'хараката', 'харакатов')}`;

/**
 * Explain one substitution. Returns an issue {kind, severity, msg, rule}
 * or null when the difference is within tolerance.
 * kind: 'letter' | 'haraka' | 'madd' | 'ghunna' | 'shadda' | 'qalqala' | 'tajweed'
 * severity: 'error' (явная ошибка, лахн джалий) | 'warn' (таджвид, лахн хафий)
 */
function explainSub(r, p, ctx) {
  const rules = r.rules;
  const lenient = ctx.boundaryEnd; // last group of an ayah in continuous reading
  if (r.base === p.base) {
    const issues = [];
    // length
    if (r.len !== p.len) {
      if (MADD_LETTERS.has(r.base)) {
        const mr = rules.find((x) => MADD_RULES.has(x));
        const range = mr ? MADD_RANGE[mr] : [Math.max(1, r.len - 1), r.len + 1];
        const hi = lenient ? Math.max(range[1], 7) : range[1];
        const lo = lenient ? 1 : range[0];
        if (p.len < lo || p.len > hi) {
          issues.push({
            kind: 'madd', severity: p.len < lo && p.len <= 1 && r.len >= 4 ? 'error' : 'warn', rule: mr,
            msg: `${mr ? ruleName(mr) : 'Мадд'}: протянуто ≈${harakatWord(p.len)}, норма — ${mr ? MADD_NORM[mr] : harakatWord(r.len)}.`,
          });
        }
      } else if (NASAL.has(r.base) || rules.some((x) => GHUNNA_RULES.has(x))) {
        const gr = rules.find((x) => GHUNNA_RULES.has(x));
        if (r.len >= 3 && p.len <= 1) {
          issues.push({ kind: 'ghunna', severity: 'warn', rule: gr, msg: `${gr ? ruleName(gr) : 'Гунна'}: гунна не выдержана (нужно ≈2 хараката носового звука).` });
        } else if (r.len === 2 && p.len === 1) {
          issues.push({ kind: 'shadda', severity: 'error', rule: R.TASHDEED, msg: `Пропущена шадда на букве «${letterName(r.base)}».` });
        } else if (r.len <= 1 && p.len >= 3 && !lenient) {
          issues.push({ kind: 'ghunna', severity: 'warn', rule: gr, msg: `Лишняя гунна/удвоение на «${letterName(r.base)}».` });
        } else if (r.len === 1 && p.len === 2 && !lenient) {
          issues.push({ kind: 'shadda', severity: 'warn', msg: `Лишнее удвоение буквы «${letterName(r.base)}».` });
        }
      } else if (r.len >= 2 && p.len === 1) {
        const id = rules.includes(R.IDGHAM_KAMEL) ? R.IDGHAM_KAMEL : R.TASHDEED;
        issues.push({ kind: 'shadda', severity: 'error', rule: id, msg: id === R.IDGHAM_KAMEL ? `Идгам не выполнен: буква «${letterName(r.base)}» должна быть удвоена.` : `Пропущена шадда на букве «${letterName(r.base)}».` });
      } else if (r.len === 1 && p.len >= 2 && !lenient) {
        issues.push({ kind: 'shadda', severity: 'warn', msg: `Лишнее удвоение буквы «${letterName(r.base)}».` });
      }
    }
    // residual (haraka / qalqala)
    if (r.res !== p.res && !lenient && !MADD_LETTERS.has(r.base)) {
      if (r.res === 'ڇ' && p.res === '') {
        issues.push({ kind: 'qalqala', severity: 'warn', rule: R.QALQALAH, msg: `Калькаля: на букве «${letterName(r.base)}» с сукуном не слышен отзвук.` });
      } else if (r.res === '' && p.res === 'ڇ') {
        // extra echo: usually harmless, ignore
      } else if (HARAKAT.has(r.res) || HARAKAT.has(p.res)) {
        issues.push({
          kind: 'haraka', severity: 'error',
          msg: `Огласовка буквы «${letterName(r.base)}»: нужно — ${harakaName(r.res)}, прочитано — ${harakaName(p.res)}.`,
        });
      }
    }
    return issues;
  }
  // different letters
  const pair = r.base + p.base;
  if (r.base === 'ں' && p.base === 'ن') {
    return [{ kind: 'tajweed', severity: 'warn', rule: R.IKHFAA_NOON, msg: 'Ихфа не выполнено: нун произнесён явно (как при изхаре).' }];
  }
  if (r.base === 'ن' && p.base === 'ں') {
    return [{ kind: 'tajweed', severity: 'warn', rule: R.IZHAR_NOON, msg: 'Изхар: нун нужно произнести ясно, без скрытия.' }];
  }
  if (r.base === '۾' && (p.base === 'م' || p.base === 'ن')) {
    const id = rules.includes(R.IQLAB_NOON) ? R.IQLAB_NOON : R.IKHFAA_MEEM;
    if (p.base === 'م' && p.len >= 2) return [];
    return [{ kind: 'tajweed', severity: 'warn', rule: id, msg: id === R.IQLAB_NOON ? 'Икляб не выполнен: нун перед «ба» читается как скрытый мим с гунной.' : 'Ихфа шафави: мим перед «ба» произносится мягко, с гунной.' }];
  }
  if (rules.includes(R.IDGHAM_GONNAH_NOON) || rules.includes(R.IDGHAM_KAMEL)) {
    if (p.base === 'ن' || p.base === 'ں') {
      return [{ kind: 'tajweed', severity: 'warn', rule: rules.includes(R.IDGHAM_GONNAH_NOON) ? R.IDGHAM_GONNAH_NOON : R.IDGHAM_KAMEL, msg: `Идгам не выполнен: нун должен слиться с буквой «${letterName(r.base)}».` }];
    }
  }
  if (MADD_LETTERS.has(r.base) && MADD_LETTERS.has(p.base)) {
    return [{ kind: 'haraka', severity: 'error', msg: `Долгий гласный: нужно «${letterName(r.base)}», прочитано «${letterName(p.base)}».` }];
  }
  const hint = confusionHint(r.base, p.base);
  return [{
    kind: 'letter', severity: 'error',
    msg: `Буква «${letterName(r.base)}» прочитана как «${letterName(p.base)}».${hint ? ' ' + hint : ''}`,
  }];
}

/**
 * Full analysis.
 * @param {ReturnType<typeof buildReference>} reference
 * @param {{text:string, items:Array<{start:number,end:number,prob:number}>}} decoded
 * @param {{continuous?: boolean}} opts continuous = ayat are read without stopping
 */
export function analyze(reference, decoded, opts = {}) {
  const { groups, words } = reference;
  const pred = chunk(decoded.text);
  // timing of pred groups (output frames)
  for (const g of pred) {
    const a = decoded.items[g.start], b = decoded.items[g.end - 1];
    g.t0 = a ? a.start : 0; g.t1 = b ? b.end : g.t0;
    let s = 0; for (let k = g.start; k < g.end; k++) s += decoded.items[k]?.prob ?? 1;
    g.prob = s / Math.max(1, g.end - g.start);
  }
  const ops = align(groups, pred);

  const wordRes = words.map((w) => ({ ...w, status: 'ok', issues: [], matched: 0, total: w.groups.length, t0: null, t1: null }));
  const extras = [];
  const lastAyah = groups.length ? groups[groups.length - 1].ayah : 0;

  // Head/tail of the reference that was not recited at all ("unread"):
  // the largest suffix/prefix where ≥80 % of groups are deletions.
  const n = groups.length;
  const del = new Uint8Array(n);
  for (const o of ops) if (o.type === 'del') del[o.r] = 1;
  let lastMatched = n - 1, firstMatched = 0;
  {
    let d = 0;
    for (let k = n - 1; k >= 0; k--) {
      d += del[k];
      const len = n - k;
      if (len >= 3 && d / len >= 0.8 && del[k]) lastMatched = k - 1;
    }
    d = 0;
    for (let k = 0; k < n; k++) {
      d += del[k];
      const len = k + 1;
      if (len >= 3 && d / len >= 0.8 && del[k]) firstMatched = k + 1;
    }
  }

  const touchTime = (wr, g) => {
    if (!g) return;
    wr.t0 = wr.t0 == null ? g.t0 : Math.min(wr.t0, g.t0);
    wr.t1 = wr.t1 == null ? g.t1 : Math.max(wr.t1, g.t1);
  };

  for (const o of ops) {
    if (o.type === 'lead' || o.type === 'trail') { extras.push(o); continue; }
    if (o.type === 'ins') {
      // insertion before ref group o.r (attach to previous word)
      const rPrev = groups[o.r - 1], rNext = groups[o.r];
      const pg = pred[o.p];
      const atBoundary = !rNext || rNext.first || (rPrev && rPrev.last);
      if (atBoundary && (opts.continuous || !rNext)) continue; // wasl endings, tanween etc.
      if (pg && (pg.text === 'ڇ' || /^[َُِ]$/.test(pg.res) && pg.len === 0)) continue;
      const w = rPrev ? rPrev.word : rNext ? rNext.word : 0;
      // ignore a single inserted short sound with low confidence
      if (pg && pg.prob < 0.5) continue;
      wordRes[w].issues.push({ kind: 'extra', severity: 'warn', msg: `Лишний звук «${pg ? pg.text : ''}».` });
      continue;
    }
    const r = groups[o.r];
    const wr = wordRes[r.word];
    if (o.type === 'eq') { wr.matched++; touchTime(wr, pred[o.p]); continue; }
    if (o.type === 'del') {
      if (o.r > lastMatched || o.r < firstMatched) { wr.unread = (wr.unread || 0) + 1; continue; }
      // a hamzat wasl at the start of an ayah disappears in continuous reading
      if (r.first && opts.continuous && r.rules.some((x) => x >= 31 && x <= 35)) { wr.matched++; continue; }
      // the last sound of an ayah may differ in continuous reading
      if (r.last && opts.continuous && r.ayah !== lastAyah) { wr.matched++; continue; }
      if (r.first && r.rules.some((x) => x >= 31 && x <= 35)) {
        wr.issues.push({ kind: 'haraka', severity: 'warn', rule: r.rules.find((x) => x >= 31 && x <= 35), msg: 'Начало с хамзат-уль-васль: хамза с огласовкой слышна нечётко.' });
        continue;
      }
      if (r.last && r.base === 'ا' && r.rules.includes(R.ELEWAD_MADD)) {
        wr.issues.push({ kind: 'madd', severity: 'warn', rule: R.ELEWAD_MADD, msg: 'При остановке на танвине с фатхой читается алиф (мадд иваз, 2 хараката).' });
        continue;
      }
      const mr = r.rules.find((x) => MADD_RULES.has(x));
      wr.issues.push({
        kind: mr ? 'madd' : 'missing', severity: 'error', rule: mr,
        msg: mr ? `${ruleName(mr)}: долгий гласный не прочитан.` : `Пропущен звук «${r.text}» (${letterName(r.base)}).`,
      });
      continue;
    }
    // substitution
    const pg = pred[o.p];
    touchTime(wr, pg);
    const boundaryEnd = (r.last && (opts.continuous || r.ayah === lastAyah)) || (r.first && opts.continuous && r.ayah > 0);
    let issues = explainSub(r, pg, { boundaryEnd });
    // hamzat al-wasl at the very start: the model is unreliable on the first
    // short syllable, and in continuous reading it is dropped anyway
    if (r.first && r.rules.some((x) => x >= 31 && x <= 35)) {
      if (opts.continuous && r.ayah > 0) issues = [];
      else issues.forEach((is) => { is.severity = 'warn'; });
    }
    // in continuous reading the final sound of an ayah depends on wasl/waqf
    if (r.last && opts.continuous && r.ayah !== lastAyah) issues = [];
    // the first word of a recording is the least reliable for the model
    if (r.word === 0) issues.forEach((is) => { is.severity = 'warn'; });
    if (!issues.length) wr.matched++;
    for (const is of issues) {
      // low-confidence recognitions only produce warnings
      if (pg.prob < 0.6 && is.severity === 'error') is.severity = 'warn';
      wr.issues.push(is);
    }
  }

  let ok = 0, read = 0;
  for (const w of wordRes) {
    if (w.unread && w.unread >= w.total) { w.status = 'unread'; continue; }
    read++;
    const errs = w.issues.filter((x) => x.severity === 'error').length;
    const warns = w.issues.length - errs;
    const missing = w.issues.filter((x) => x.kind === 'missing' || (x.kind === 'madd' && /не прочитан/.test(x.msg))).length;
    const missingAll = missing + w.issues.filter((x) => x.kind === 'letter').length;
    if (w.total && missing >= Math.max(1, Math.ceil(w.total * 0.8))) {
      w.status = 'missing';
      w.issues = [{ kind: 'word', severity: 'error', msg: 'Слово пропущено.' }];
      continue;
    } else if (w.total && missingAll >= Math.max(2, Math.ceil(w.total * 0.6))) {
      w.status = 'wrong';
      w.issues.unshift({ kind: 'word', severity: 'error', msg: 'Слово прочитано неверно или пропущено.' });
    } else if (errs) w.status = 'error';
    else if (warns) w.status = 'warn';
    else ok++;
    // de-duplicate identical messages
    const seen = new Set();
    w.issues = w.issues.filter((x) => (seen.has(x.msg) ? false : seen.add(x.msg)));
  }
  const stats = {
    words: words.length,
    read,
    ok,
    errors: wordRes.filter((w) => w.status === 'error' || w.status === 'wrong' || w.status === 'missing').length,
    warnings: wordRes.filter((w) => w.status === 'warn').length,
    unread: wordRes.filter((w) => w.status === 'unread').length,
    score: read ? Math.round((100 * ok) / read) : 0,
  };
  return { words: wordRes, stats, ops, pred, extras };
}
