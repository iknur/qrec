// The Arabic alphabet for beginners: letters, makharij, sifat, Russian
// pronunciation tips, syllable builders (display text + phonetic reference in
// the Muaalem phonetic script) and the "basics of reading" course.

// ---------------------------------------------------------------- letters
// c: letter, p: phonetic letter, ru: Russian name, ar: Arabic name,
// tr: approximate sound, g: makhraj group, mk: makhraj, tip: pronunciation,
// heavy: tafkhim (isti'la), qal: qalqala, join: connects to the next letter.
export const LETTERS = [
  { c: 'ا', p: 'ء', ru: 'алиф', ar: 'أَلِف', tr: 'ʾ (хамза) / а', g: 'throat', mk: 'Хамза — самая дальняя часть горла (у голосовых связок). Алиф без огласовки — долгий «а» из полости рта (джауф).', tip: 'Огласованный алиф — это хамза: короткая смычка горла, как пауза в «не-а». Не проглатывайте её в начале слова.', join: false },
  { c: 'ب', p: 'ب', ru: 'ба', ar: 'بَاء', tr: 'б', g: 'lips', mk: 'Обе губы с плотным смыканием.', tip: 'Как русское «б», но не оглушается в конце. С сукуном — калькаля (лёгкий отзвук).', qal: true, join: true },
  { c: 'ت', p: 'ت', ru: 'та', ar: 'تَاء', tr: 'т', g: 'tongue', mk: 'Кончик языка с основанием (корнями) верхних резцов.', tip: 'Мягкое «т» с лёгким выходом воздуха (хамс). Не путайте с твёрдой ط.', join: true },
  { c: 'ث', p: 'ث', ru: 'са', ar: 'ثَاء', tr: 'θ (англ. think)', g: 'tongue', mk: 'Кончик языка с краями верхних резцов (межзубный).', tip: 'Как английское th в «think»: кончик языка между зубами, глухо. Это не русское «с».', join: true },
  { c: 'ج', p: 'ج', ru: 'джим', ar: 'جِيم', tr: 'дж', g: 'tongue', mk: 'Середина языка с твёрдым нёбом (вместе с ش и ي).', tip: 'Слитное «дж», без разделения на «д» и «ж». С сукуном — калькаля.', qal: true, join: true },
  { c: 'ح', p: 'ح', ru: 'ха (гортанная)', ar: 'حَاء', tr: 'ḥ', g: 'throat', mk: 'Середина горла.', tip: 'Глухой выдох из середины горла с напряжением мышц, без хрипа. В русском такого звука нет; не заменяйте его на «х» или лёгкую ه.', join: true },
  { c: 'خ', p: 'خ', ru: 'ха (хрипящая)', ar: 'خَاء', tr: 'х (глубокое)', g: 'throat', mk: 'Ближняя (верхняя) часть горла.', tip: 'Как русское «х», но глубже, с лёгким хрипом. Буква тафхима: произносится «полным ртом».', heavy: true, join: true },
  { c: 'د', p: 'د', ru: 'даль', ar: 'دَال', tr: 'д', g: 'tongue', mk: 'Кончик языка с основанием верхних резцов.', tip: 'Как «д», не оглушается. С сукуном — калькаля.', qal: true, join: false },
  { c: 'ذ', p: 'ذ', ru: 'заль', ar: 'ذَال', tr: 'ð (англ. this)', g: 'tongue', mk: 'Кончик языка с краями верхних резцов (межзубный).', tip: 'Как английское th в «this»: звонкий, язык между зубами. Не путайте с ز.', join: false },
  { c: 'ر', p: 'ر', ru: 'ра', ar: 'رَاء', tr: 'р', g: 'tongue', mk: 'Кончик языка со спинкой ближе к нёбу, чем у ن.', tip: 'Одно касание кончиком языка, без долгого дребезжания (такрир допускается лишь едва заметный). Обычно твёрдая.', join: false },
  { c: 'ز', p: 'ز', ru: 'зай', ar: 'زَاي', tr: 'з', g: 'tongue', mk: 'Кончик языка у резцов, со свистом (сафир).', tip: 'Как русское «з», звонкое и со свистом.', join: false },
  { c: 'س', p: 'س', ru: 'син', ar: 'سِين', tr: 'с', g: 'tongue', mk: 'Кончик языка у резцов, со свистом (сафир).', tip: 'Как русское «с», мягкое. Не путайте с твёрдой ص.', join: true },
  { c: 'ش', p: 'ش', ru: 'шин', ar: 'شِين', tr: 'ш', g: 'tongue', mk: 'Середина языка с твёрдым нёбом; воздух растекается по рту (тафашши).', tip: 'Как русское «ш», но мягче и шире.', join: true },
  { c: 'ص', p: 'ص', ru: 'сад', ar: 'صَاد', tr: 'с (твёрдое)', g: 'tongue', mk: 'Кончик языка у резцов, со свистом; спинка языка поднята к нёбу (итбак).', tip: 'Твёрдое, «полное» с: корень языка поднят, звук глубже, чем у س.', heavy: true, join: true },
  { c: 'ض', p: 'ض', ru: 'дад', ar: 'ضَاد', tr: 'ḍ', g: 'tongue', mk: 'Боковой край языка (один или оба) с верхними коренными зубами.', tip: 'Твёрдый звонкий звук, которого нет в русском: язык прижимается боковым краем к коренным зубам. Не заменяйте его на د или ظ.', heavy: true, join: true },
  { c: 'ط', p: 'ط', ru: 'то', ar: 'طَاء', tr: 'т (твёрдое)', g: 'tongue', mk: 'Кончик языка с основанием верхних резцов; спинка языка прижата к нёбу (итбак).', tip: 'Самая твёрдая буква: «полный рот», без придыхания. С сукуном — калькаля.', heavy: true, qal: true, join: true },
  { c: 'ظ', p: 'ظ', ru: 'зо', ar: 'ظَاء', tr: 'ð (твёрдое)', g: 'tongue', mk: 'Кончик языка с краями верхних резцов; спинка языка поднята (итбак).', tip: 'Как ذ (язык между зубами), но твёрдо, «полным ртом».', heavy: true, join: true },
  { c: 'ع', p: 'ع', ru: 'айн', ar: 'عَيْن', tr: 'ʿ', g: 'throat', mk: 'Середина горла.', tip: 'Звонкий звук из середины горла с его сжатием. Не путайте с хамзой (ء): у ع голос продолжается.', join: true },
  { c: 'غ', p: 'غ', ru: 'гайн', ar: 'غَيْن', tr: 'ғ (гх)', g: 'throat', mk: 'Ближняя (верхняя) часть горла.', tip: 'Звонкая пара к خ, похожа на картавое французское «r». Буква тафхима.', heavy: true, join: true },
  { c: 'ف', p: 'ف', ru: 'фа', ar: 'فَاء', tr: 'ф', g: 'lips', mk: 'Внутренняя сторона нижней губы с кончиками верхних резцов.', tip: 'Как русское «ф».', join: true },
  { c: 'ق', p: 'ق', ru: 'каф', ar: 'قَاف', tr: 'қ (глубокое к)', g: 'tongue', mk: 'Самая дальняя часть языка (корень) с мягким нёбом.', tip: 'Глубокое твёрдое «к» из самого корня языка. С сукуном — калькаля.', heavy: true, qal: true, join: true },
  { c: 'ك', p: 'ك', ru: 'кяф', ar: 'كَاف', tr: 'к', g: 'tongue', mk: 'Корень языка чуть ближе ко рту, чем у ق, с нёбом.', tip: 'Как русское «к», мягче, с лёгким выходом воздуха.', join: true },
  { c: 'ل', p: 'ل', ru: 'лям', ar: 'لَام', tr: 'л', g: 'tongue', mk: 'Передние боковые края языка с дёснами верхних зубов.', tip: 'Среднее «л» (не «ль» и не твёрдое «л»). Твёрдое — только в слове Аллах после фатхи или даммы.', join: true },
  { c: 'م', p: 'م', ru: 'мим', ar: 'مِيم', tr: 'м', g: 'lips', mk: 'Обе губы; гунна — из носа.', tip: 'Как русское «м». С шаддой — гунна около 2 харакатов.', join: true },
  { c: 'ن', p: 'ن', ru: 'нун', ar: 'نُون', tr: 'н', g: 'tongue', mk: 'Кончик языка с дёснами верхних резцов; гунна — из носа.', tip: 'Как русское «н». С шаддой — гунна около 2 харакатов.', join: true },
  { c: 'ه', p: 'ه', ru: 'ха (лёгкая)', ar: 'هَاء', tr: 'h (англ. hat)', g: 'throat', mk: 'Самая дальняя часть горла.', tip: 'Лёгкий выдох, как английское h. Это не русское «х» (то ближе к خ).', join: true },
  { c: 'و', p: 'و', ru: 'вав', ar: 'وَاو', tr: 'w (англ. we)', g: 'lips', mk: 'Обе губы, округлённые без смыкания.', tip: 'Как английское w: губы округляются. Не заменяйте на русское «в» (зубы не касаются губы).', join: false },
  { c: 'ي', p: 'ي', ru: 'йа', ar: 'يَاء', tr: 'й', g: 'tongue', mk: 'Середина языка с твёрдым нёбом.', tip: 'Как русское «й».', join: true },
];
LETTERS.forEach((l, i) => (l.i = i));

export const GROUPS = {
  throat: { ru: 'Горло', desc: 'Шесть букв выходят из горла: из дальней части — ء ه, из середины — ع ح, из ближней — غ خ.' },
  tongue: { ru: 'Язык', desc: 'Большинство букв образуется языком: от корня (ق ك) до кончика (ت د ط, س ز ص, ث ذ ظ, ن ل ر).' },
  lips: { ru: 'Губы', desc: 'ف — нижняя губа и верхние резцы; ب م و — обе губы.' },
};

// Letters that learners typically confuse (for contrast drills).
export const SIMILAR = [
  ['س', 'ص'], ['ت', 'ط'], ['د', 'ض'], ['ذ', 'ز', 'ظ'], ['ث', 'س'], ['ه', 'ح'], ['ء', 'ع'],
  ['ك', 'ق'], ['خ', 'ح'], ['غ', 'خ'], ['ض', 'ظ'], ['ه', 'خ'],
];
const SIMILAR_OF = (c) => [...new Set(SIMILAR.filter((g) => g.includes(c)).flat().filter((x) => x !== c))];

/** Letter by its character ('ء' and 'أ' map to alif). */
export const letterOf = (c) => LETTERS.find((l) => l.c === c || l.p === c || (c === 'أ' && l.c === 'ا'));

// ----------------------------------------------------------- sifat (short)
const SIFAT = {
  hams: new Set('فحثهشخصسكت'),
  shidda: new Set('ءجدقطبكت'),
  tawassut: new Set('لنعمر'),
  istila: new Set('خصضغطقظ'),
  itbaq: new Set('صضطظ'),
  qalqala: new Set('قطبجد'),
  safir: new Set('صزس'),
};
export function sifatOf(l) {
  const c = l.p;
  const out = [];
  out.push(SIFAT.hams.has(c) ? 'хамс — глухая, с выходом воздуха' : 'джахр — звонкая, воздух задерживается');
  out.push(SIFAT.shidda.has(c) ? 'шидда — звук прерывается' : SIFAT.tawassut.has(c) ? 'тавассут — промежуточная' : 'рахава — звук тянется');
  out.push(SIFAT.istila.has(c) ? 'истиля — твёрдая (тафхим)' : 'истифаль — мягкая');
  if (SIFAT.itbaq.has(c)) out.push('итбак — язык прилегает к нёбу');
  if (SIFAT.qalqala.has(c)) out.push('калькаля — отзвук при сукуне');
  if (SIFAT.safir.has(c)) out.push('сафир — свист');
  if (c === 'ر') out.push('такрир — склонность к дребезжанию (его сдерживают)', 'инхираф — отклонение');
  if (c === 'ل') out.push('инхираф — отклонение');
  if (c === 'ش') out.push('тафашши — растекание воздуха');
  if (c === 'ض') out.push('иститаля — протяжённость');
  if (c === 'ن' || c === 'م') out.push('гунна — носовой звук');
  return out;
}

/** Positional forms (isolated, initial, medial, final) using ZWJ. */
export function formsOf(l) {
  const z = '‍';
  const c = l.c;
  return l.join ? [c, c + z, z + c + z, z + c] : [c, c, z + c, z + c];
}

// --------------------------------------------------------------- syllables
// A syllable item: {t: display, ph: phonetic reference, kind, li: letter index,
// v: vowel key}. `variants(li)` rebuilds the same pattern for another letter
// (letter judgement) and `vowels` lists the alternatives for the same letter
// (vowel judgement).
const FATHA = 'َ', KASRA = 'ِ', DAMMA = 'ُ', SUKUN = 'ْ', SHADDA = 'ّ';
const V = { a: FATHA, i: KASRA, u: DAMMA };
const LONG = { a: 'اا', i: 'ۦۦ', u: 'ۥۥ' };
const hamzaSeat = (v) => (v === 'i' ? 'إ' : 'أ');
const disp = (l, v) => (l.c === 'ا' ? hamzaSeat(v) : l.c);
const qal = (l) => (l.qal ? 'ڇ' : '');
const nasalDouble = (l) => (l.p === 'ن' || l.p === 'م' ? l.p.repeat(4) : l.p.repeat(2));

export const PATTERNS = {
  // short vowel: بَ بِ بُ
  short: {
    ru: 'с огласовкой', keys: ['a', 'i', 'u'],
    t: (l, v) => disp(l, v) + V[v],
    ph: (l, v) => l.p + V[v],
    alt: (l) => [['a', l.p + FATHA], ['i', l.p + KASRA], ['u', l.p + DAMMA], ['', l.p], ['aa', l.p + FATHA + LONG.a], ['ii', l.p + KASRA + LONG.i], ['uu', l.p + DAMMA + LONG.u]],
  },
  // tanween: بً بٍ بٌ (read in wasl, as in the Qaida: ban bin bun)
  tanween: {
    ru: 'с танвином', keys: ['a', 'i', 'u'],
    t: (l, v) => (l.c === 'ا' ? (v === 'a' ? 'ءً' : v === 'i' ? 'ءٍ' : 'ءٌ') : l.c + (v === 'a' ? 'ً' + (l.c === 'ء' ? '' : 'ا') : v === 'i' ? 'ٍ' : 'ٌ')),
    ph: (l, v) => l.p + V[v] + 'ن',
    alt: (l) => [['a', l.p + FATHA + 'ن'], ['i', l.p + KASRA + 'ن'], ['u', l.p + DAMMA + 'ن'], ['a1', l.p + FATHA], ['i1', l.p + KASRA], ['u1', l.p + DAMMA]],
  },
  // long vowels: بَا بِي بُو
  long: {
    ru: 'долгие гласные', keys: ['a', 'i', 'u'],
    t: (l, v) => (l.c === 'ا' ? (v === 'a' ? 'آ' : v === 'i' ? 'إِي' : 'أُو') : l.c + V[v] + (v === 'a' ? 'ا' : v === 'i' ? 'ي' : 'و')),
    ph: (l, v) => l.p + V[v] + LONG[v],
    alt: (l) => [['a', l.p + FATHA + LONG.a], ['i', l.p + KASRA + LONG.i], ['u', l.p + DAMMA + LONG.u], ['a1', l.p + FATHA], ['i1', l.p + KASRA], ['u1', l.p + DAMMA]],
  },
  // sukun: أَبْ إِبْ أُبْ
  sukun: {
    ru: 'с сукуном', keys: ['a', 'i', 'u'],
    t: (l, v) => hamzaSeat(v) + V[v] + (l.c === 'ا' ? 'ء' : l.c) + SUKUN,
    ph: (l, v) => 'ء' + V[v] + l.p + qal(l),
    alt: (l, v) => [['', 'ء' + V[v] + l.p + qal(l)], ['a', 'ء' + V[v] + l.p + FATHA], ['i', 'ء' + V[v] + l.p + KASRA], ['u', 'ء' + V[v] + l.p + DAMMA]],
  },
  // shadda: أَبَّ إِبِّ أُبُّ
  shadda: {
    ru: 'с шаддой', keys: ['a', 'i', 'u'],
    t: (l, v) => hamzaSeat(v) + V[v] + l.c + SHADDA + V[v],
    ph: (l, v) => 'ء' + V[v] + nasalDouble(l) + V[v],
    alt: (l, v) => [['', 'ء' + V[v] + nasalDouble(l) + V[v]], ['1', 'ء' + V[v] + l.p + V[v]]],
  },
};

// Letter names as read in the alphabet (pause form). Madd lengths are free
// (2, 4 or 6) when checking.
const NAME_PH = {
  'ا': 'ءَلِف', 'ب': 'بَاا', 'ت': 'تَاا', 'ث': 'ثَاا', 'ج': 'جِۦۦم', 'ح': 'حَاا', 'خ': 'خَاا', 'د': 'دَاال',
  'ذ': 'ذَاال', 'ر': 'رَاا', 'ز': 'زَااي', 'س': 'سِۦۦن', 'ش': 'شِۦۦن', 'ص': 'صَاادڇ', 'ض': 'ضَاادڇ', 'ط': 'طَاا',
  'ظ': 'ظَاا', 'ع': 'عَيين', 'غ': 'غَيين', 'ف': 'فَاا', 'ق': 'قَااف', 'ك': 'كَااف', 'ل': 'لَاام', 'م': 'مِۦۦم',
  'ن': 'نُۥۥن', 'ه': 'هَاا', 'و': 'وَااو', 'ي': 'يَاا',
};
export const nameOf = (l) => NAME_PH[l.c];

/** Make a drill item. kind: 'name' or a PATTERNS key. */
export function item(kind, c, v = 'a') {
  const l = letterOf(c);
  if (kind === 'name') return { kind, li: l.i, v: '', t: l.ar, ph: NAME_PH[l.c] };
  const P = PATTERNS[kind];
  return { kind, li: l.i, v, t: P.t(l, v), ph: P.ph(l, v) };
}

/** Phonetic of the same item pattern for another letter. */
export function rebuild(it, li) {
  const l = LETTERS[li];
  return it.kind === 'name' ? NAME_PH[l.c] : PATTERNS[it.kind].ph(l, it.v);
}

/** Alternatives for the same letter: [[key, phonetic], …]; first = correct for its v. */
export function vowelAlternatives(it) {
  if (it.kind === 'name') return [];
  const alts = PATTERNS[it.kind].alt(LETTERS[it.li], it.v);
  const k = it.kind === 'sukun' || it.kind === 'shadda' ? 0 : alts.findIndex(([key]) => key === it.v);
  return k > 0 ? [alts[k], ...alts.slice(0, k), ...alts.slice(k + 1)] : alts;
}

// Russian description of a vowel alternative key (for messages)
export function altLabel(kind, key, v) {
  const short = { a: 'фатха', i: 'кясра', u: 'дамма', '': 'сукун (без гласного)' };
  if (kind === 'short') return short[key] || `долгий «${{ aa: 'а', ii: 'и', uu: 'у' }[key]}» (протянуто)`;
  if (kind === 'tanween') return key.endsWith('1') ? `${short[key[0]]} без «н»` : `танвин (${short[key]})`;
  if (kind === 'long') return key.endsWith('1') ? `короткая ${short[key[0]]}` : `долгий «${{ a: 'а', i: 'и', u: 'у' }[key]}»`;
  if (kind === 'sukun') return key === '' ? 'сукун' : `${short[key]} вместо сукуна`;
  if (kind === 'shadda') return key === '' ? 'шадда' : 'без удвоения';
  return key;
}

/** Drills for one letter (letter page). */
export function letterDrills(l) {
  const c = l.c;
  const d = [
    { id: 'name', title: 'Название буквы', items: [item('name', c)] },
    { id: 'short', title: 'Огласовки: фатха, кясра, дамма', items: ['a', 'i', 'u'].map((v) => item('short', c, v)) },
    { id: 'tanween', title: 'Танвин', items: ['a', 'i', 'u'].map((v) => item('tanween', c, v)) },
    { id: 'long', title: 'Долгие гласные (мадд)', items: ['a', 'i', 'u'].map((v) => item('long', c, v)) },
    { id: 'sukun', title: l.qal ? 'Сукун (с калькалей)' : 'Сукун', items: ['a', 'i', 'u'].map((v) => item('sukun', c, v)) },
  ];
  if (c !== 'ا') d.push({ id: 'shadda', title: 'Шадда', items: ['a', 'i', 'u'].map((v) => item('shadda', c, v)) });
  const sim = SIMILAR_OF(l.p === 'ء' ? 'ء' : c);
  if (sim.length) {
    d.push({ id: 'contrast', title: 'Сравните: ' + [c, ...sim].join(' — '), items: [c, ...sim, c].map((x) => item('short', x, 'a')) });
  }
  return d;
}

// ------------------------------------------------------------------ course
const row = (kind, letters, v = 'a') => [...letters].map((c) => item(kind, c, v));

export const ABC_LESSONS = [
  {
    id: 'alphabet', title: 'Арабский алфавит', short: '28 букв, их названия и звуки',
    html: `<p>В арабском алфавите 28 букв (хамза ء считается вместе с алифом). Пишут и читают <b>справа налево</b>. Заглавных букв нет. В письме обозначаются только согласные и долгие гласные; короткие гласные — значками над и под буквой (огласовками).</p>
<p>Нажмите на букву в таблице, чтобы открыть её страницу: махрадж, сыфат, формы написания и упражнения с проверкой голосом.</p>
<p>Ниже — названия букв группами. Прочитайте каждую строку вслух (с короткими паузами между буквами) и проверьте себя.</p>`,
    grid: true,
    drills: [
      ['ا ب ت ث', 'name', 'ابتث'], ['ج ح خ', 'name', 'جحخ'], ['د ذ ر ز', 'name', 'دذرز'], ['س ش ص ض', 'name', 'سشصض'],
      ['ط ظ ع غ', 'name', 'طظعغ'], ['ف ق ك ل', 'name', 'فقكل'], ['م ن ه و ي', 'name', 'منهوي'],
    ],
  },
  {
    id: 'forms', title: 'Формы букв и соединение', short: 'Отдельная, начальная, средняя и конечная форма',
    html: `<p>Большинство букв соединяется с соседними и меняет форму в зависимости от положения в слове: <b>отдельная</b>, <b>начальная</b>, <b>срединная</b> и <b>конечная</b>.</p>
<p>Шесть букв — <span class="ar">ا د ذ ر ز و</span> — соединяются только с предыдущей буквой, но не со следующей. После них слово продолжается начальной формой.</p>
<p>Похожие по форме буквы различаются точками: <span class="ar">ب ت ث</span>, <span class="ar">ج ح خ</span>, <span class="ar">د ذ</span>, <span class="ar">ر ز</span>, <span class="ar">س ش</span>, <span class="ar">ص ض</span>, <span class="ar">ط ظ</span>, <span class="ar">ع غ</span>, <span class="ar">ف ق</span>.</p>
<p>Та марбута <span class="ar">ة</span> пишется на конце слова и читается как «т» (при остановке — как ه). Алиф максура <span class="ar">ى</span> — алиф в форме йа без точек.</p>`,
    forms: true,
    drills: [['بَ تَ ثَ', 'short', 'بتث'], ['جَ حَ خَ', 'short', 'جحخ'], ['سَ شَ', 'short', 'سش'], ['صَ ضَ', 'short', 'صض'], ['طَ ظَ', 'short', 'طظ'], ['عَ غَ', 'short', 'عغ'], ['فَ قَ', 'short', 'فق']],
  },
  {
    id: 'makharij', title: 'Места выхода звуков (махрадж)', short: 'Горло, язык, губы, нос',
    html: `<p><b>Махрадж</b> — место, где образуется звук. Чтобы найти махрадж буквы, произнесите её с сукуном после хамзы с огласовкой: <span class="ar">أَبْ، أَتْ، أَثْ</span> — там, где звук обрывается, и есть её махрадж.</p>
<ul>
<li><b>Полость рта и горла (джауф)</b> — долгие гласные <span class="ar">ا و ي</span>.</li>
<li><b>Горло</b>: дальняя часть — <span class="ar">ء ه</span>; середина — <span class="ar">ع ح</span>; ближняя — <span class="ar">غ خ</span>.</li>
<li><b>Язык</b>: корень — <span class="ar">ق</span>, чуть ближе — <span class="ar">ك</span>; середина — <span class="ar">ج ش ي</span>; боковой край — <span class="ar">ض</span>; передний край — <span class="ar">ل</span>; кончик — <span class="ar">ن ر</span>, <span class="ar">ت د ط</span>, <span class="ar">س ز ص</span>, <span class="ar">ث ذ ظ</span>.</li>
<li><b>Губы</b>: <span class="ar">ف</span> — нижняя губа и верхние резцы; <span class="ar">ب م و</span> — обе губы.</li>
<li><b>Нос (хайшум)</b> — гунна у <span class="ar">ن م</span>.</li>
</ul>`,
    drills: [
      ['Горло: ء ه ع ح غ خ', 'sukun', 'اهعحغخ'], ['Корень языка: ق ك', 'sukun', 'قك'], ['Середина языка: ج ش ي', 'sukun', 'جشي'],
      ['Край языка: ض ل', 'sukun', 'ضل'], ['Кончик языка: ن ر', 'sukun', 'نر'], ['ت د ط', 'sukun', 'تدط'],
      ['س ز ص', 'sukun', 'سزص'], ['ث ذ ظ', 'sukun', 'ثذظ'], ['Губы: ف ب م و', 'sukun', 'فبمو'],
    ],
  },
  {
    id: 'harakat', title: 'Огласовки: фатха, кясра, дамма', short: 'Короткие гласные а, и, у',
    html: `<p><b>Фатха</b> <span class="ar">بَ</span> — чёрточка над буквой, звук «а». <b>Кясра</b> <span class="ar">بِ</span> — чёрточка под буквой, звук «и». <b>Дамма</b> <span class="ar">بُ</span> — маленький вав над буквой, звук «у».</p>
<p>Огласовка длится <b>один харакат</b> — очень коротко. Не растягивайте её: иначе получится долгий гласный, и смысл слова может измениться. После твёрдых букв (<span class="ar">خ ص ض غ ط ق ظ</span>) фатха звучит ближе к «о», а кясра остаётся «и».</p>`,
    drills: [
      ['بَ بِ بُ', 'short3', 'ب'], ['تَ تِ تُ', 'short3', 'ت'], ['سَ سِ سُ', 'short3', 'س'], ['صَ صِ صُ', 'short3', 'ص'],
      ['حَ حِ حُ', 'short3', 'ح'], ['عَ عِ عُ', 'short3', 'ع'], ['قَ قِ قُ', 'short3', 'ق'], ['كَ كِ كُ', 'short3', 'ك'],
      ['بَ تَ ثَ جَ', 'short', 'بتثج'], ['دِ ذِ رِ زِ', 'short', 'دذرز', 'i'], ['فُ قُ كُ لُ', 'short', 'فقكل', 'u'],
    ],
  },
  {
    id: 'tanween', title: 'Танвин', short: 'Двойные огласовки: ан, ин, ун',
    html: `<p><b>Танвин</b> — удвоенная огласовка на конце слова: <span class="ar">بًا</span> «бан», <span class="ar">بٍ</span> «бин», <span class="ar">بٌ</span> «бун». Он обозначает звук «н» без буквы нун (нун сакин). При фатхе-танвине обычно дописывается алиф, который не читается.</p>
<p>При остановке на слове танвин не произносится; танвин с фатхой при остановке читается как долгое «а» (мадд иваз). Правила нуна сакин и танвина (изхар, идгам, икляб, ихфа) — в курсе таджвида.</p>`,
    drills: [['بًا بٍ بٌ', 'tanween3', 'ب'], ['تًا تٍ تٌ', 'tanween3', 'ت'], ['دًا دٍ دٌ', 'tanween3', 'د'], ['سًا سٍ سٌ', 'tanween3', 'س'], ['قًا قٍ قٌ', 'tanween3', 'ق']],
    link: 'noon',
  },
  {
    id: 'madd', title: 'Долгие гласные', short: 'Алиф, вав и йа удлинения',
    html: `<p>Долгие гласные тянутся <b>два хараката</b> — вдвое дольше короткой огласовки:</p>
<ul><li><span class="ar">بَا</span> — фатха + алиф: долгое «а»;</li><li><span class="ar">بِي</span> — кясра + йа с сукуном: долгое «и»;</li><li><span class="ar">بُو</span> — дамма + вав с сукуном: долгое «у».</li></ul>
<p>Это <b>естественный мадд</b> (мадд табии). Если после него идёт хамза или сукун, мадд удлиняется до 4–6 харакатов — подробнее в уроке таджвида о маддах.</p>`,
    drills: [['بَا بِي بُو', 'long3', 'ب'], ['تَا تِي تُو', 'long3', 'ت'], ['نَا نِي نُو', 'long3', 'ن'], ['قَا قِي قُو', 'long3', 'ق'], ['بَ بَا — تَ تَا', 'pairs', 'بت']],
    link: 'madd',
  },
  {
    id: 'sukun', title: 'Сукун и калькаля', short: 'Буква без гласного',
    html: `<p><b>Сукун</b> <span class="ar">ْ</span> — маленький кружок над буквой: буква произносится без гласного и присоединяется к предыдущему слогу: <span class="ar">أَبْ</span> «аб».</p>
<p>Пять букв <span class="ar">ق ط ب ج د</span> (<span class="ar">قُطْبُ جَدٍّ</span>) при сукуне произносятся с <b>калькалей</b> — лёгким отзвуком, чтобы звук не пропал: <span class="ar">أَقْ، أَطْ، أَبْ، أَجْ، أَدْ</span>. Отзвук не должен превращаться в гласный.</p>
<p>Буквы <span class="ar">ح ه ث ف ش خ ص س ك ت</span> (хамс) при сукуне произносятся с лёгким выходом воздуха.</p>`,
    drills: [['أَبْ إِبْ أُبْ', 'sukun3', 'ب'], ['Калькаля: ق ط ب ج د', 'sukun', 'قطبجد'], ['Хамс: ح ه ث ف', 'sukun', 'حهثف'], ['ش خ ص س ك ت', 'sukun', 'شخصسكت'], ['أَعْ أَحْ أَغْ أَخْ', 'sukun', 'عحغخ']],
    link: 'qalqala',
  },
  {
    id: 'shadda', title: 'Шадда', short: 'Удвоение согласного',
    html: `<p><b>Шадда</b> <span class="ar">ّ</span> обозначает удвоенную букву: первая — с сукуном, вторая — с огласовкой: <span class="ar">أَبَّ</span> = <span class="ar">أَبْ + بَ</span> «аб-ба». Звук нужно задержать.</p>
<p>Нун и мим с шаддой (<span class="ar">إِنَّ، ثُمَّ</span>) всегда читаются с <b>гунной</b> — носовым звуком длиной около 2 харакатов.</p>`,
    drills: [['أَبَّ إِبِّ أُبُّ', 'shadda3', 'ب'], ['أَتَّ أَدَّ أَسَّ', 'shadda', 'تدس'], ['Гунна: أَنَّ أَمَّ', 'shadda', 'نم']],
    link: 'ghunna',
  },
  {
    id: 'similar', title: 'Похожие звуки', short: 'Пары, которые чаще всего путают',
    html: `<p>Ошибки в буквах (лахн джалий) меняют смысл слова. Особенно внимательно различайте пары:</p>
<ul>
<li><span class="ar">س — ص</span>, <span class="ar">ت — ط</span>, <span class="ar">د — ض</span>, <span class="ar">ذ — ظ</span>: мягкая и твёрдая буква. У твёрдой поднимается корень языка, звук «полный».</li>
<li><span class="ar">ه — ح</span>: лёгкий выдох и напряжённый звук из середины горла.</li>
<li><span class="ar">ء — ع</span>: смычка горла и звонкое сжатие середины горла.</li>
<li><span class="ar">ك — ق</span>: ق глубже, из самого корня языка.</li>
<li><span class="ar">ث — س</span>, <span class="ar">ذ — ز</span>: межзубные (язык между зубами) и свистящие.</li>
<li><span class="ar">خ — ح</span>, <span class="ar">غ — خ</span>: хрип в верхней части горла и чистый выдох; звонкая и глухая.</li>
</ul>`,
    drills: [['سَ صَ', 'short', 'سص'], ['تَ طَ', 'short', 'تط'], ['دَ ضَ', 'short', 'دض'], ['ذَ زَ ظَ', 'short', 'ذزظ'], ['ثَ سَ', 'short', 'ثس'], ['هَ حَ', 'short', 'هح'], ['أَ عَ', 'short', 'اع'], ['كَ قَ', 'short', 'كق'], ['خَ حَ', 'short', 'خح'], ['غَ خَ', 'short', 'غخ']],
  },
  {
    id: 'muqattaat', title: 'Отдельные буквы в Коране', short: 'Мукатта‘ат: الٓمٓ، يسٓ، قٓ',
    html: `<p>29 сур начинаются с отдельных букв (<b>аль-хуруф аль-мукатта‘а</b>), которые читаются своими названиями: <span class="ar">الٓمٓ</span> — «алиф лям мим», <span class="ar">يسٓ</span> — «йа син».</p>
<p>Названия из трёх букв с долгим гласным в середине (<span class="ar">لَامْ، مِيمْ، صَادْ، قَافْ، سِينْ، كَافْ، نُونْ</span>) тянутся <b>6 харакатов</b> (мадд лязим); названия из двух букв (<span class="ar">حَا، يَا، طَا، هَا، رَا</span>) — 2 хараката; в <span class="ar">عَيْن</span> — 4 или 6. Алиф не тянется.</p>
<p>Прочитайте аяты ниже и проверьте себя — проверка учитывает длину маддов.</p>`,
    practice: [[2, 1, 'الٓمٓ'], [19, 1, 'كٓهيعٓصٓ'], [20, 1, 'طه'], [26, 1, 'طسٓمٓ'], [36, 1, 'يسٓ'], [38, 1, 'صٓ'], [40, 1, 'حمٓ'], [42, 2, 'عٓسٓقٓ'], [50, 1, 'قٓ'], [68, 1, 'نٓ']],
  },
];

/** Expand a lesson drill spec [title, kind, letters, vowel] into items. */
const KIND3 = { short: 'фатха, кясра, дамма', tanween: 'танвин', long: 'долгие а, и, у', sukun: 'сукун после а, и, у', shadda: 'шадда' };
const VOWEL_RU = { a: 'с фатхой', i: 'с кясрой', u: 'с даммой' };
function autoTitle(kind, letters, v) {
  const ls = [...letters].map((c) => letterOf(c).c).join(' ');
  if (kind.endsWith('3')) return `${letterOf(letters).ru}: ${KIND3[kind.slice(0, -1)]}`;
  if (kind === 'pairs') return `Коротко и долго: ${ls}`;
  if (kind === 'short') return `Буквы ${VOWEL_RU[v]}: ${ls}`;
  if (kind === 'name') return `Названия букв: ${ls}`;
  return `${PATTERNS[kind].ru[0].toUpperCase()}${PATTERNS[kind].ru.slice(1)}: ${ls}`;
}

export function expandDrill([title, kind, letters, v = 'a']) {
  // titles written only in Arabic just repeat the syllables: describe them instead
  if (!/[а-яё]/i.test(title)) title = autoTitle(kind, letters, v);
  let items;
  if (kind.endsWith('3')) {
    const k = kind.slice(0, -1);
    items = ['a', 'i', 'u'].map((x) => item(k, letters, x));
  } else if (kind === 'pairs') {
    items = [...letters].flatMap((c) => [item('short', c, 'a'), item('long', c, 'a')]);
  } else items = row(kind, letters, v);
  return { title, items };
}
