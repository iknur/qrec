// Tajweed rule ids (from quran-transcript TajweedRuleType) with Russian names,
// colour classes and the accepted length ranges used when checking.

export const R = {
  NORMAL_MADD: 1, LAZIM_MADD: 2, ELEWAD_MADD: 3, MONFASEL_MADD: 4, MOTTASEL_MADD: 5,
  LEEN_MADD: 6, AARED_MADD: 7, SKOON_MOSTADEER_DELETE: 8, SKOON_MOSTATEEL_MID_DELETE: 9,
  SKOON_MOSTATEEL_END_ADD: 10, TANWEEN_FATH_ALIF_MID_DELETE: 11, TANWEEN_FATAH_FOR_HAA_TANEETH_PAUSE: 12,
  IZHAR_NOON: 13, IDGHAM_GONNAH_NOON: 14, IQLAB_NOON: 15, IKHFAA_NOON: 16, IZHAR_MEEM: 17,
  IDGHAM_MEEM: 18, IKHFAA_MEEM: 19, MOSHADAD_NOON: 20, MOSHADAD_MEEM: 21, IDGHAM_KAMEL: 22,
  IDGHAM_NAQIS: 23, IZHAR: 24, TASHDEED: 25, KASR_TANWEEN_ILTIQAA_SAKENAYN: 26,
  DELETE_FIRST_ILTIQAA_SAKENAYN: 27, TASHEEL: 28, QALQALAH: 29, HAMZAT_WASL_DELETE: 30,
  HAMZAT_WASL_INSERT: 31, KASR_NOUNS_HAMZAT_WASL: 32, KASR_VERB_HAMZAT_WASL: 33,
  DAM_VERB_HAMZAT_WASL: 34, FATH_ALL_HAMZAT_WASL: 35, ILTIQAA_HAMZATAN_SECOND_MADD_YAA: 36,
  ILTIQAA_HAMZATAN_SECOND_MADD_WAW: 37,
};

// name: Russian name; cls: CSS colour class for the tajweed-coloured text
// (null = not coloured); lesson: id of the lesson that explains it.
export const RULE_INFO = {
  1: { name: 'Мадд табии (естественный, 2 хараката)', cls: 'tj-madd2', lesson: 'madd' },
  2: { name: 'Мадд лязим (обязательный, 6 харакатов)', cls: 'tj-madd6', lesson: 'madd' },
  3: { name: 'Мадд иваз (замена танвина при остановке)', cls: 'tj-madd2', lesson: 'madd' },
  4: { name: 'Мадд мунфасыль (раздельный, 2–5)', cls: 'tj-madd4', lesson: 'madd' },
  5: { name: 'Мадд муттасыль (слитный, 4–5)', cls: 'tj-madd4', lesson: 'madd' },
  6: { name: 'Мадд лин (мягкий)', cls: 'tj-madd2', lesson: 'madd' },
  7: { name: 'Мадд ʿарид лис-сукун (при остановке, 2/4/6)', cls: 'tj-madd4', lesson: 'madd' },
  8: { name: 'Непроизносимый круглый сукун', cls: 'tj-silent', lesson: 'wasl' },
  9: { name: 'Непроизносимая буква (продолговатый сукун)', cls: 'tj-silent', lesson: 'wasl' },
  10: { name: 'Буква, произносимая только при остановке', cls: 'tj-silent', lesson: 'wasl' },
  11: { name: 'Алиф танвина (читается только при остановке)', cls: 'tj-silent', lesson: 'wasl' },
  12: { name: 'Та марбута при остановке → ха', cls: null, lesson: 'waqf' },
  13: { name: 'Изхар (ясное произношение нуна)', cls: 'tj-izhar', lesson: 'noon' },
  14: { name: 'Идгам с гунной', cls: 'tj-idgham-g', lesson: 'noon' },
  15: { name: 'Икляб (нун → мим)', cls: 'tj-iqlab', lesson: 'noon' },
  16: { name: 'Ихфа (скрытие нуна)', cls: 'tj-ikhfa', lesson: 'noon' },
  17: { name: 'Изхар шафави (ясный мим)', cls: null, lesson: 'meem' },
  18: { name: 'Идгам мислейн (слияние мимов) с гунной', cls: 'tj-idgham-g', lesson: 'meem' },
  19: { name: 'Ихфа шафави (скрытие мима)', cls: 'tj-ikhfa', lesson: 'meem' },
  20: { name: 'Гунна в нуне с шаддой', cls: 'tj-ghunna', lesson: 'ghunna' },
  21: { name: 'Гунна в миме с шаддой', cls: 'tj-ghunna', lesson: 'ghunna' },
  22: { name: 'Идгам полный (без гунны)', cls: 'tj-idgham', lesson: 'idgham' },
  23: { name: 'Идгам неполный', cls: 'tj-idgham', lesson: 'idgham' },
  24: { name: 'Изхар', cls: null, lesson: 'idgham' },
  25: { name: 'Шадда (удвоение)', cls: null, lesson: 'idgham' },
  26: { name: 'Кясра для встречи двух сукунов (танвин)', cls: null, lesson: 'wasl' },
  27: { name: 'Выпадение первой из двух сакин-букв', cls: 'tj-silent', lesson: 'wasl' },
  28: { name: 'Тасхиль (облегчение хамзы)', cls: 'tj-tasheel', lesson: 'special' },
  29: { name: 'Калькаля (отзвук)', cls: 'tj-qalqala', lesson: 'qalqala' },
  30: { name: 'Хамзат-уль-васль (не читается при слитном чтении)', cls: 'tj-silent', lesson: 'wasl' },
  31: { name: 'Хамзат-уль-васль в начале чтения', cls: null, lesson: 'wasl' },
  32: { name: 'Хамзат-уль-васль с кясрой (имя)', cls: null, lesson: 'wasl' },
  33: { name: 'Хамзат-уль-васль с кясрой (глагол)', cls: null, lesson: 'wasl' },
  34: { name: 'Хамзат-уль-васль с даммой (глагол)', cls: null, lesson: 'wasl' },
  35: { name: 'Хамзат-уль-васль с фатхой (артикль)', cls: null, lesson: 'wasl' },
  36: { name: 'Две хамзы: вторая → мадд йа', cls: 'tj-madd2', lesson: 'special' },
  37: { name: 'Две хамзы: вторая → мадд вав', cls: 'tj-madd2', lesson: 'special' },
};

// Accepted length (in harakat = repeated letters) per madd rule.
// Ranges are a little wider than the fiqh limits because the model's
// counting of long vowels is approximate (±1).
export const MADD_RANGE = {
  1: [2, 3], 2: [5, 7], 3: [2, 3], 4: [2, 6], 5: [3, 7], 6: [1, 7], 7: [2, 7], 36: [2, 3], 37: [2, 3],
};
export const MADD_NORM = { 1: '2', 2: '6', 3: '2', 4: '2–5 (по тарику Шатыби 4–5)', 5: '4–5', 6: '2/4/6 при остановке', 7: '2, 4 или 6', 36: '2', 37: '2' };

export const GHUNNA_RULES = new Set([14, 15, 16, 18, 19, 20, 21]);
export const MADD_RULES = new Set([1, 2, 3, 4, 5, 6, 7, 36, 37]);

// Russian names of phonetic letters for messages
export const LETTER_RU = {
  'ء': 'хамза', 'ب': 'ба', 'ت': 'та', 'ث': 'са (межзубная)', 'ج': 'джим', 'ح': 'ха (гортанная)',
  'خ': 'ха (хрипящая)', 'د': 'даль', 'ذ': 'заль', 'ر': 'ра', 'ز': 'зай', 'س': 'син', 'ش': 'шин',
  'ص': 'сад', 'ض': 'дад', 'ط': 'то', 'ظ': 'зо', 'ع': 'айн', 'غ': 'гайн', 'ف': 'фа', 'ق': 'каф',
  'ك': 'кяф', 'ل': 'лям', 'م': 'мим', 'ن': 'нун', 'ه': 'ха (лёгкая)', 'و': 'вав', 'ي': 'йа',
  'ا': 'алиф (мадд)', 'ۦ': 'йа (мадд)', 'ۥ': 'вав (мадд)', 'ں': 'скрытый нун (ихфа)',
  '۾': 'скрытый мим (ихфа/икляб)', 'ـ': 'алиф с имале', 'ٲ': 'хамза с тасхилем',
};
export const HARAKA_RU = { 'َ': 'фатха', 'ُ': 'дамма', 'ِ': 'кясра', '': 'сукун', 'ڇ': 'сукун с калькалей', '۪': 'имале', 'ؙ': 'ишмам/ихтилас', 'ۜ': 'сакт' };

// Pairs of letters that learners typically confuse, with a makhraj hint.
export const CONFUSIONS = {
  'حه': 'ح произносится серединой горла с напряжением, ه — легко, из глубины горла.',
  'عء': 'ع — середина горла со сжатием, ء — смычка в глубине горла.',
  'صس': 'ص — твёрдая (тафхим, итбак), س — мягкая.',
  'طت': 'ط — твёрдая с итбаком и калькалей, ت — мягкая.',
  'ضد': 'ض — край языка к коренным зубам, твёрдая; د — кончик языка.',
  'ظذ': 'ظ — твёрдая межзубная, ذ — мягкая межзубная.',
  'ذز': 'ذ — кончик языка между зубами, ز — свистящая, за зубами.',
  'ظز': 'ظ — межзубная твёрдая, ز — свистящая.',
  'ثس': 'ث — кончик языка между зубами, س — свистящая за зубами.',
  'قك': 'ق — самый корень языка, твёрдая; ك — чуть ближе ко рту, мягкая.',
  'غخ': 'غ — звонкая, خ — глухая (хамс).',
  'خح': 'خ — верх горла (хрип), ح — середина горла.',
  'ںن': 'При ихфа нун не произносится явно: язык не касается нёба, звучит гунна.',
  '۾م': 'При ихфа шафави/икляб губы смыкаются мягко, с гунной.',
};
export function confusionHint(a, b) {
  return CONFUSIONS[a + b] || CONFUSIONS[b + a] || '';
}
