import { transcribe, recognizePhonemes, preload, cachedModels, settings, resetWorker } from './engine.js';
import { Recorder, decodeToMono16k, playSamples, playUrl, stopPlayback, trimSilence, SR } from './audio.js';
import {
  getMeta, getAyat, getBasmala, surahTitle, SURAH_RU, audioUrl, searchAyat, diffWords,
  renderAyahHtml, ARABIC_DIGITS,
} from './quran.js';
import { buildReference, analyze } from './core/analysis.js';
import { SECONDS_PER_FRAME } from './core/muaalem.js';
import { RULE_INFO } from './core/rules.js';
import { LESSONS, LEGEND } from './lessons.js';
import {
  LETTERS, GROUPS, ABC_LESSONS, letterDrills, expandDrill, formsOf, sifatOf, item,
} from './core/alphabet.js';
import { checkDrill, identifyLetter, identifyVowel } from './core/letters.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const view = $('#view');

// ----------------------------------------------------------------- helpers

function toast(msg, ms = 3000) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('show'), ms);
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** A progress/status line bound to an element. */
function statusLine(el) {
  return {
    set(text, p = null) {
      el.hidden = false;
      el.innerHTML = `<div class="st-text">${esc(text)}</div>${p != null ? `<div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div>` : '<div class="bar indet"><i></i></div>'}`;
    },
    event(m) {
      if (m.type === 'status') this.set(m.text);
      else if (m.type === 'progress') {
        const label = m.model === 'asr' ? 'Загрузка модели распознавания' : m.model === 'phonemes' ? 'Загрузка модели таджвида' : 'Анализ';
        this.set(`${label}… ${Math.round(m.p * 100)}%`, m.p);
      }
    },
    hide() { el.hidden = true; el.innerHTML = ''; },
  };
}

/**
 * Recording widget: mic button + upload. Calls onAudio(Float32Array) when done.
 */
function recorderWidget(container, onAudio, { label = 'Записать' } = {}) {
  container.innerHTML = `
    <div class="rec">
      <button class="btn rec-btn" type="button"><span class="dot"></span><span class="lbl">${esc(label)}</span></button>
      <div class="meter" hidden><i></i></div>
      <span class="rec-time" hidden>0:00</span>
      <label class="btn ghost file-btn" title="Загрузить аудиофайл">📁 Файл<input type="file" accept="audio/*,video/*" hidden></label>
    </div>`;
  const btn = $('.rec-btn', container);
  const meter = $('.meter', container);
  const bar = $('.meter i', container);
  const time = $('.rec-time', container);
  let rec = null;
  btn.onclick = async () => {
    if (!rec) {
      stopPlayback();
      rec = new Recorder({
        onLevel: (l) => (bar.style.width = `${Math.round(l * 100)}%`),
        onTime: (t) => (time.textContent = fmtTime(t)),
      });
      try {
        await rec.start();
      } catch (e) {
        rec = null;
        toast('Нет доступа к микрофону: ' + e.message);
        return;
      }
      btn.classList.add('recording');
      $('.lbl', btn).textContent = 'Стоп';
      meter.hidden = false; time.hidden = false;
    } else {
      const r = rec;
      rec = null;
      btn.classList.remove('recording');
      $('.lbl', btn).textContent = label;
      meter.hidden = true;
      btn.disabled = true;
      try {
        const audio = await r.stop();
        if (audio.length < SR * 0.4) toast('Запись слишком короткая');
        else await onAudio(audio);
      } catch (e) {
        toast('Ошибка записи: ' + e.message);
      } finally {
        btn.disabled = false;
        time.hidden = true;
      }
    }
  };
  $('input[type=file]', container).onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const audio = await decodeToMono16k(await f.arrayBuffer());
      await onAudio(audio);
    } catch (err) {
      toast('Не удалось прочитать файл: ' + err.message);
    }
  };
  return { cancel: () => rec?.cancel() };
}

// ----------------------------------------------------------------- routing

const routes = {
  '': pageHome,
  asr: pageAsr,
  check: pageCheck,
  learn: pageLearn,
  abc: pageAbc,
  letter: pageLetter,
  history: pageHistory,
  about: pageAbout,
};
let cleanup = null;

function route() {
  stopPlayback();
  if (cleanup) { cleanup(); cleanup = null; }
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, query] = hash.split('?');
  const [name, arg] = path.split('/');
  const params = new URLSearchParams(query || '');
  const tab = name === 'letter' ? 'abc' : name || '';
  $$('nav.tabs a').forEach((a) => a.classList.toggle('active', a.dataset.r === tab));
  const fn = routes[name] || pageHome;
  view.innerHTML = '';
  window.scrollTo(0, 0);
  const r = fn(arg, params);
  if (typeof r === 'function') cleanup = r;
}
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------- home

function pageHome() {
  view.innerHTML = `
  <section class="hero">
    <h1>Таджвид-помощник</h1>
    <p>Распознавание коранической речи и проверка чтения по правилам таджвида — прямо в браузере, без отправки звука на сервер.</p>
  </section>
  <div class="cards">
    <a class="card" href="#/check"><div class="ic">🎙️</div><h3>Проверка чтения</h3><p>Выберите суру или аяты, прочитайте вслух — приложение отметит пропущенные слова, ошибки в буквах, огласовках, маддах, гунне, ихфа, калькале.</p></a>
    <a class="card" href="#/asr"><div class="ic">📝</div><h3>Распознавание речи</h3><p>Арабская и кораническая речь в текст (Whisper). Определение суры и аята по записи.</p></a>
    <a class="card" href="#/abc"><div class="ic">🔤</div><h3>Азбука</h3><p>Курс основ: 28 букв, махрадж, огласовки, сукун, шадда. Произнесите букву или слог — приложение проверит звук и огласовку.</p></a>
    <a class="card" href="#/learn"><div class="ic">📖</div><h3>Уроки таджвида</h3><p>Махрадж, сыфат, нун и мим сакин, мадды, калькаля, тафхим, вакф — с примерами для самопроверки.</p></a>
    <a class="card" href="#/history"><div class="ic">📈</div><h3>Мой прогресс</h3><p>История проверок и результаты по сурам.</p></a>
  </div>
  <section class="panel">
    <h2>Модели</h2>
    <p class="muted">При первом использовании модели скачиваются один раз и сохраняются в браузере — после этого приложение работает офлайн.</p>
    <div class="models">
      <div class="model"><b>Таджвид (фонемы)</b><span>Muaalem-mini, ≈133 МБ</span><button class="btn small" data-pre="phonemes">Скачать</button></div>
      <div class="model"><b>Распознавание (Whisper)</b><span>${settings.asrModel === 'arabic' ? 'Whisper small, ≈250 МБ' : 'Whisper base Quran, ≈76 МБ'}</span><button class="btn small" data-pre="asr">Скачать</button></div>
    </div>
    <div class="status" id="pre-st" hidden></div>
  </section>
  <div class="note">${NOTICE_SHORT}</div>`;
  const st = statusLine($('#pre-st'));
  cachedModels().then((c) => {
    if (c.phonemes) { const b = $('[data-pre=phonemes]'); if (b) { b.textContent = '✓ Загружена'; } }
  }).catch(() => {});
  $$('[data-pre]').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    try {
      await preload(b.dataset.pre, (m) => st.event(m));
      st.hide();
      b.textContent = '✓ Загружена';
    } catch (e) {
      st.set('Ошибка: ' + e.message, 0);
      b.disabled = false;
    }
  }));
}

const NOTICE_SHORT = '⚠️ Это помощник на основе искусственного интеллекта: он может ошибаться и не заменяет учителя-хафиза с иджазой, так как Коран передаётся только устно (мушафаха).';

// -------------------------------------------------------------------- ASR

function pageAsr() {
  view.innerHTML = `
  <h1>Распознавание речи</h1>
  <p class="muted">Прочитайте аят(ы) или произнесите арабскую фразу. Распознавание выполняется на вашем устройстве.</p>
  <div class="row">
    <label>Модель:
      <select id="asr-model">
        <option value="quran">Коранический арабский (Whisper base, Tarteel)</option>
        <option value="arabic">Общий арабский (Whisper small)</option>
      </select>
    </label>
  </div>
  <div id="asr-rec"></div>
  <div class="status" id="asr-st" hidden></div>
  <div id="asr-out"></div>`;
  $('#asr-model').value = settings.asrModel;
  $('#asr-model').onchange = (e) => { settings.asrModel = e.target.value; };
  const st = statusLine($('#asr-st'));
  const out = $('#asr-out');
  const w = recorderWidget($('#asr-rec'), async (audio) => {
    out.innerHTML = '';
    const { audio: a } = trimSilence(audio);
    const samples = a.slice();
    st.set('Подготовка…');
    try {
      const res = await transcribe(a, (m) => st.event(m));
      st.hide();
      out.innerHTML = `
        <div class="panel">
          <div class="out-head"><h3>Текст</h3><span class="muted small">${(res.ms / 1000).toFixed(1)} с · ${res.device === 'webgpu' ? 'WebGPU' : 'WASM'}</span></div>
          <div class="ar big" id="asr-text">${esc(res.text) || '<span class="muted">(ничего не распознано)</span>'}</div>
          <div class="row">
            <button class="btn ghost small" id="asr-copy">Копировать</button>
            <button class="btn ghost small" id="asr-play">▶ Прослушать запись</button>
          </div>
        </div>
        <div class="panel" id="asr-search"><h3>Где это в Коране?</h3><div class="muted">Поиск…</div></div>`;
      $('#asr-copy').onclick = () => navigator.clipboard.writeText(res.text).then(() => toast('Скопировано'));
      $('#asr-play').onclick = () => playSamples(samples);
      const found = res.text ? await searchAyat(res.text) : [];
      const box = $('#asr-search');
      if (!box) return;
      box.innerHTML = '<h3>Где это в Коране?</h3>' + (found.length
        ? found.map((f) => `
          <div class="found">
            <div><b>${esc(surahTitle(f.s))}</b>, аят ${f.a}${f.to > f.a ? '–' + f.to : ''} <span class="muted small">совпадение ${f.score}%</span></div>
            <div class="ar">${esc(f.text)}</div>
            <a class="btn small" href="#/check?s=${f.s}&from=${f.a}&to=${f.to}">Проверить чтение</a>
          </div>`).join('')
        : '<div class="muted">Совпадений не найдено.</div>');
    } catch (e) {
      st.set('Ошибка: ' + e.message, 0);
    }
  });
  return () => w.cancel();
}

// ------------------------------------------------------------------ check

const MAX_AYAT_RANGE = 60;

async function pageCheck(_, params) {
  const meta = await getMeta();
  const s0 = +params.get('s') || +localStorage.getItem('qrec.lastS') || 1;
  const count = (s) => meta.surahs[s - 1].c;
  const from0 = Math.max(1, Math.min(+params.get('from') || 1, count(s0)));
  const to0 = Math.max(from0, Math.min(+params.get('to') || Math.min(count(s0), from0 + 6), count(s0)));
  const mode0 = params.get('mode') || (to0 === from0 ? 'ayah' : localStorage.getItem('qrec.mode') || 'ayah');

  view.innerHTML = `
  <h1>Проверка чтения</h1>
  <div class="panel selector">
    <label>Сура
      <select id="c-s">${meta.surahs.map((s) => `<option value="${s.n}">${esc(surahTitle(s.n))} — ${esc(s.ar)} (${s.c})</option>`).join('')}</select>
    </label>
    <div class="row">
      <label>С аята <input id="c-from" type="number" min="1" inputmode="numeric"></label>
      <label>по <input id="c-to" type="number" min="1" inputmode="numeric"></label>
      <button class="btn ghost small" id="c-all">Вся сура</button>
    </div>
    <div class="row">
      <label class="radio"><input type="radio" name="mode" value="ayah"> По одному аяту</label>
      <label class="radio"><input type="radio" name="mode" value="range"> Весь отрывок одной записью</label>
    </div>
    <div class="row">
      <label class="chk"><input type="checkbox" id="c-basmala"> С басмалой</label>
      <label class="chk"><input type="checkbox" id="c-tajweed" checked> Цвета таджвида</label>
      <label class="chk"><input type="checkbox" id="c-hide"> Скрыть текст (по памяти)</label>
      <label class="chk"><input type="checkbox" id="c-whisper"> + проверка текста Whisper</label>
    </div>
  </div>
  <details class="legend"><summary>Цвета таджвида</summary><div>${LEGEND.map(([c, t]) => `<span class="${c}">■</span> ${esc(t)}`).join('<br>')}</div></details>
  <div id="c-text" class="mushaf" dir="rtl"></div>
  <div class="sticky-controls">
    <div class="cur-label" id="c-cur"></div>
    <div class="row">
      <div id="c-rec"></div>
      <button class="btn ghost" id="c-sample" title="Прослушать образец">🔊 Образец</button>
    </div>
    <div class="status" id="c-st" hidden></div>
  </div>
  <div id="c-res"></div>
  <div id="sheet" class="sheet" hidden></div>`;

  const sel = $('#c-s'), fromI = $('#c-from'), toI = $('#c-to');
  sel.value = s0; fromI.value = from0; toI.value = to0;
  $$('input[name=mode]').forEach((r) => (r.checked = r.value === mode0));
  $('#c-basmala').checked = from0 === 1 && s0 !== 1 && s0 !== 9 && localStorage.getItem('qrec.basmala') !== '0';
  $('#c-whisper').checked = localStorage.getItem('qrec.whisperCheck') === '1';

  const st = statusLine($('#c-st'));
  const state = { ayat: [], offsets: [], cur: 0, results: new Map(), rangeResult: null, audio: null, audioOffset: 0 };

  async function load() {
    const s = +sel.value;
    const c = count(s);
    let from = Math.max(1, Math.min(+fromI.value || 1, c));
    let to = Math.max(from, Math.min(+toI.value || from, c));
    if (to - from + 1 > MAX_AYAT_RANGE && mode() === 'range') {
      to = from + MAX_AYAT_RANGE - 1;
      toast(`Для одной записи — не больше ${MAX_AYAT_RANGE} аятов`);
    }
    fromI.max = c; toI.max = c;
    fromI.value = from; toI.value = to;
    localStorage.setItem('qrec.lastS', s);
    history.replaceState(null, '', `#/check?s=${s}&from=${from}&to=${to}&mode=${mode()}`);
    const ayat = await getAyat(s, from, to);
    const basOk = from === 1 && s !== 1 && s !== 9;
    $('#c-basmala').disabled = !basOk;
    if (basOk && $('#c-basmala').checked) ayat.unshift(await getBasmala());
    state.ayat = ayat;
    state.offsets = [];
    let off = 0;
    for (const a of ayat) { state.offsets.push(off); off += a.u.split(' ').length; }
    state.cur = 0;
    state.results.clear();
    state.rangeResult = null;
    $('#c-res').innerHTML = '';
    renderText();
  }

  const mode = () => $('input[name=mode]:checked')?.value || 'ayah';

  function renderText() {
    const tj = $('#c-tajweed').checked;
    const hide = $('#c-hide').checked;
    const html = state.ayat.map((a, i) => `
      <span class="ayah${mode() === 'ayah' && i === state.cur ? ' cur' : ''}${hide ? ' hidden-text' : ''}" data-i="${i}">${renderAyahHtml(a, state.offsets[i], { tajweed: tj })}${a.basmala ? '' : `<span class="num" data-i="${i}">﴿${ARABIC_DIGITS(a.a)}﴾</span>`}</span>`).join(' ');
    $('#c-text').innerHTML = html;
    if (mode() === 'ayah') $('#c-text').classList.add('by-ayah'); else $('#c-text').classList.remove('by-ayah');
    // re-apply results
    for (const [i, r] of state.results) applyWordStatus(r, state.offsets[i]);
    if (state.rangeResult) applyWordStatus(state.rangeResult, 0);
    updateCur();
  }

  function updateCur() {
    const a = state.ayat[state.cur];
    if (mode() === 'ayah' && a) {
      $('#c-cur').innerHTML = `${a.basmala ? 'Басмала' : `Аят ${a.a}`} <span class="muted">(${state.cur + 1} из ${state.ayat.length})</span>
        <button class="btn ghost tiny" id="c-prev" ${state.cur === 0 ? 'disabled' : ''}>◀</button>
        <button class="btn ghost tiny" id="c-next" ${state.cur >= state.ayat.length - 1 ? 'disabled' : ''}>▶</button>`;
      $('#c-prev').onclick = () => { state.cur--; renderText(); scrollToCur(); };
      $('#c-next').onclick = () => { state.cur++; renderText(); scrollToCur(); };
    } else {
      const first = state.ayat.find((x) => !x.basmala) || state.ayat[0];
      const last = state.ayat[state.ayat.length - 1];
      $('#c-cur').innerHTML = `${esc(SURAH_RU[(first?.s || 1) - 1])}, аяты ${first?.a}–${last?.a} — читайте слитно или с остановками`;
    }
  }
  function scrollToCur() {
    $(`.ayah[data-i="${state.cur}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function applyWordStatus(result, offset) {
    for (const w of result.words) {
      const el = $(`.w[data-w="${offset + w.index}"]`);
      if (!el) continue;
      el.classList.remove('st-ok', 'st-warn', 'st-error', 'st-unread');
      el.classList.add(w.status === 'ok' ? 'st-ok' : w.status === 'warn' ? 'st-warn' : w.status === 'unread' ? 'st-unread' : 'st-error');
    }
  }

  // ---- sample audio
  $('#c-sample').onclick = () => {
    const list = mode() === 'ayah' ? [state.ayat[state.cur]] : state.ayat;
    let k = 0;
    const next = () => {
      if (k >= list.length) return;
      const a = list[k++];
      const el = playUrl(audioUrl(a.s, a.a, settings.reciter));
      el.onended = next;
      el.onerror = () => toast('Не удалось загрузить образец (нужен интернет)');
    };
    next();
  };

  // ---- recording & analysis
  async function onAudio(raw) {
    const { audio, offset } = trimSilence(raw);
    const samples = raw;
    const isAyah = mode() === 'ayah';
    const idxs = isAyah ? [state.cur] : state.ayat.map((_, i) => i);
    const ayat = idxs.map((i) => state.ayat[i]);
    st.set('Подготовка…');
    try {
      const doWhisper = $('#c-whisper').checked;
      const dec = await recognizePhonemes(audio, (m) => st.event(m));
      const ref = buildReference(ayat);
      const res = analyze(ref, dec, { continuous: !isAyah });
      res.words.forEach((w, k) => (w.index = k));
      res.samples = samples;
      res.offset = offset;
      res.device = dec.device;
      res.ms = dec.ms;
      res.ayat = ayat;
      if (isAyah) state.results.set(state.cur, res);
      else { state.results.clear(); state.rangeResult = res; }
      renderText();
      showResults(res, isAyah ? state.offsets[state.cur] : 0);
      saveHistory(ayat, res);
      if (doWhisper) {
        st.set('Распознавание текста (Whisper)…');
        const tr = await transcribe(audio, (m) => st.event(m));
        showWhisper(tr, ayat);
      }
      st.hide();
    } catch (e) {
      console.error(e);
      st.set('Ошибка: ' + e.message, 0);
    }
  }

  function showResults(res, offset) {
    const s = res.stats;
    const isAyah = mode() === 'ayah';
    const errWords = res.words.filter((w) => w.status !== 'ok' && w.status !== 'unread');
    const cls = s.score >= 90 ? 'good' : s.score >= 70 ? 'mid' : 'bad';
    $('#c-res').innerHTML = `
      <div class="panel result">
        <div class="score ${cls}"><b>${s.score}%</b><span>слов без замечаний</span></div>
        <div class="stats">
          <span class="st-ok">✓ ${s.ok}</span>
          <span class="st-warn">таджвид: ${s.warnings}</span>
          <span class="st-error">ошибки: ${s.errors}</span>
          ${s.unread ? `<span class="st-unread">не прочитано: ${s.unread}</span>` : ''}
          <span class="muted small">${(res.ms / 1000).toFixed(1)} с · ${res.device === 'webgpu' ? 'WebGPU' : 'WASM'}</span>
        </div>
        <div class="row">
          <button class="btn ghost small" id="r-play">▶ Моя запись</button>
          ${isAyah && state.cur < state.ayat.length - 1 ? '<button class="btn small" id="r-next">Следующий аят ▶</button>' : ''}
        </div>
        ${errWords.length ? `<h3>Замечания</h3><ol class="issues">${errWords.map((w) => `
          <li data-w="${offset + w.index}">
            <span class="ar word ${w.status === 'warn' ? 'st-warn' : 'st-error'}">${esc(w.text)}</span>
            ${w.issues.map((i) => `<div class="issue ${i.severity}">${esc(i.msg)}${i.rule && RULE_INFO[i.rule]?.lesson ? ` <a href="#/learn/${RULE_INFO[i.rule].lesson}">урок →</a>` : ''}</div>`).join('')}
            ${w.t0 != null ? `<button class="btn ghost tiny" data-play="${w.index}">▶ как я прочитал</button>` : ''}
          </li>`).join('')}</ol>` : '<p class="ok-msg">Замечаний нет. Ма ша Аллах!</p>'}
        <details class="debug"><summary>Фонетика (для продвинутых)</summary>
          <div class="muted small">Эталон:</div><div class="ar mono">${esc(res.ayat.map((a) => a.p).join(' · '))}</div>
          <div class="muted small">Распознано:</div><div class="ar mono">${esc(res.pred.map((g) => g.text).join(''))}</div>
        </details>
      </div>
      <div id="c-whisper-out"></div>`;
    $('#r-play').onclick = () => playSamples(res.samples);
    $('#r-next')?.addEventListener('click', () => { state.cur++; renderText(); scrollToCur(); $('#c-res').innerHTML = ''; });
    $$('[data-play]', $('#c-res')).forEach((b) => (b.onclick = () => playWord(res, +b.dataset.play)));
    $$('.issues li', $('#c-res')).forEach((li) => li.addEventListener('mouseenter', () => flashWord(+li.dataset.w)));
  }

  function playWord(res, k) {
    const w = res.words[k];
    if (w.t0 == null) return;
    const a = res.offset + w.t0 * SECONDS_PER_FRAME - 0.15;
    const b = res.offset + w.t1 * SECONDS_PER_FRAME + 0.2;
    playSamples(res.samples, a, b);
  }

  function flashWord(gw) {
    const el = $(`.w[data-w="${gw}"]`);
    if (!el) return;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 800);
  }

  function showWhisper(tr, ayat) {
    const refWords = ayat.flatMap((a) => a.i.split(' '));
    const hyp = tr.text.split(/\s+/).filter(Boolean);
    const ops = diffWords(refWords, hyp);
    const errors = ops.filter((o) => o.type !== 'eq').length;
    const box = $('#c-whisper-out');
    if (!box) return;
    box.innerHTML = `<div class="panel"><h3>Проверка текста (Whisper)</h3>
      <div class="muted small">Распознано: <span class="ar">${esc(tr.text)}</span></div>
      <div class="ar diff">${ops.map((o) => o.type === 'eq' ? `<span>${esc(o.ref)}</span>`
        : o.type === 'sub' ? `<span class="d-sub" title="прочитано: ${esc(o.hyp)}">${esc(o.ref)}<small>${esc(o.hyp)}</small></span>`
        : o.type === 'del' ? `<span class="d-del" title="пропущено">${esc(o.ref)}</span>`
        : `<span class="d-ins" title="лишнее">+${esc(o.hyp)}</span>`).join(' ')}</div>
      <div class="muted small">${errors ? `Расхождений в словах: ${errors}` : 'Все слова совпали.'}</div></div>`;
  }

  // click on a word → details
  $('#c-text').addEventListener('click', (e) => {
    const num = e.target.closest('.num');
    if (num && mode() === 'ayah') { state.cur = +num.dataset.i; renderText(); return; }
    const wEl = e.target.closest('.w');
    if (!wEl) return;
    const gw = +wEl.dataset.w;
    const ayahIdx = +wEl.closest('.ayah').dataset.i;
    if (mode() === 'ayah' && ayahIdx !== state.cur && !state.results.has(ayahIdx)) { state.cur = ayahIdx; renderText(); return; }
    let res = null, off = 0;
    if (state.rangeResult) { res = state.rangeResult; off = 0; }
    else if (state.results.has(ayahIdx)) { res = state.results.get(ayahIdx); off = state.offsets[ayahIdx]; }
    const ruleId = +e.target.closest('[data-rule]')?.dataset.rule || null;
    showSheet(res ? res.words[gw - off] : null, res, ruleId, wEl.textContent);
  });

  function showSheet(w, res, ruleId, text) {
    const sh = $('#sheet');
    const rule = ruleId && RULE_INFO[ruleId];
    sh.innerHTML = `
      <div class="sheet-body">
        <button class="close" aria-label="Закрыть">✕</button>
        <div class="ar big">${esc(text)}</div>
        ${rule ? `<div class="rule-chip ${rule.cls || ''}">${esc(rule.name)} ${rule.lesson ? `<a href="#/learn/${rule.lesson}">урок →</a>` : ''}</div>` : ''}
        ${w ? (w.issues.length ? w.issues.map((i) => `<div class="issue ${i.severity}">${esc(i.msg)}</div>`).join('')
          : w.status === 'unread' ? '<div class="muted">Не прочитано.</div>' : '<div class="issue ok">Прочитано без замечаний.</div>') : ''}
        ${w && w.t0 != null ? '<button class="btn small" id="sh-play">▶ Как я прочитал</button>' : ''}
      </div>`;
    sh.hidden = false;
    $('.close', sh).onclick = () => (sh.hidden = true);
    $('#sh-play')?.addEventListener('click', () => playWord(res, w.index));
  }

  sel.onchange = () => { fromI.value = 1; toI.value = Math.min(count(+sel.value), 7); $('#c-basmala').checked = +sel.value !== 1 && +sel.value !== 9; load(); };
  fromI.onchange = () => { if (+toI.value < +fromI.value) toI.value = fromI.value; load(); };
  toI.onchange = load;
  $('#c-all').onclick = () => { fromI.value = 1; toI.value = count(+sel.value); load(); };
  $$('input[name=mode]').forEach((r) => (r.onchange = () => { localStorage.setItem('qrec.mode', mode()); load(); }));
  $('#c-basmala').onchange = (e) => { localStorage.setItem('qrec.basmala', e.target.checked ? '1' : '0'); load(); };
  $('#c-tajweed').onchange = renderText;
  $('#c-hide').onchange = renderText;
  $('#c-whisper').onchange = (e) => localStorage.setItem('qrec.whisperCheck', e.target.checked ? '1' : '0');

  const w = recorderWidget($('#c-rec'), onAudio, { label: 'Читать' });
  await load();
  return () => w.cancel();
}

// ---------------------------------------------------------------- history

function saveHistory(ayat, res) {
  const real = ayat.filter((a) => !a.basmala);
  const first = real[0] || ayat[0];
  const last = real[real.length - 1] || first;
  const h = JSON.parse(localStorage.getItem('qrec.history') || '[]');
  h.unshift({
    t: Date.now(), s: first.s, from: first.a, to: last.a,
    score: res.stats.score, errors: res.stats.errors, warnings: res.stats.warnings, words: res.stats.read,
    top: res.words.filter((w) => w.status !== 'ok' && w.status !== 'unread').slice(0, 5).map((w) => [w.text, w.issues[0]?.msg || '']),
  });
  localStorage.setItem('qrec.history', JSON.stringify(h.slice(0, 300)));
}

function pageHistory() {
  const h = JSON.parse(localStorage.getItem('qrec.history') || '[]');
  const bySurah = new Map();
  for (const x of h) {
    const b = bySurah.get(x.s) || { n: 0, sum: 0, best: 0 };
    b.n++; b.sum += x.score; b.best = Math.max(b.best, x.score);
    bySurah.set(x.s, b);
  }
  view.innerHTML = `
    <h1>Мой прогресс</h1>
    ${h.length ? `
    <div class="panel"><h3>По сурам</h3>
      <table class="tbl">${[...bySurah.entries()].sort((a, b) => a[0] - b[0]).map(([s, b]) => `
        <tr><td><a href="#/check?s=${s}">${esc(surahTitle(s))}</a></td><td>${b.n} попыток</td><td>средний ${Math.round(b.sum / b.n)}%</td><td>лучший ${b.best}%</td></tr>`).join('')}
      </table></div>
    <div class="panel"><h3>Последние проверки</h3>
      ${h.slice(0, 60).map((x) => `
        <div class="hist">
          <div><a href="#/check?s=${x.s}&from=${x.from}&to=${x.to}">${esc(surahTitle(x.s))} ${x.from}${x.to > x.from ? '–' + x.to : ''}</a>
            <span class="muted small">${new Date(x.t).toLocaleString('ru-RU')}</span></div>
          <div><b class="${x.score >= 90 ? 'st-ok' : x.score >= 70 ? 'st-warn' : 'st-error'}">${x.score}%</b> · ошибок ${x.errors} · таджвид ${x.warnings}</div>
          ${x.top?.length ? `<div class="small">${x.top.map(([w, m]) => `<span class="ar">${esc(w)}</span> — ${esc(m)}`).join('<br>')}</div>` : ''}
        </div>`).join('')}
      <button class="btn ghost small" id="h-clear">Очистить историю</button>
    </div>` : '<p class="muted">Пока нет проверок. <a href="#/check">Начать →</a></p>'}`;
  $('#h-clear')?.addEventListener('click', () => {
    if (confirm('Удалить всю историю проверок?')) { localStorage.removeItem('qrec.history'); route(); }
  });
}

// -------------------------------------------------------------------- abc
// Alphabet course: letters, syllable drills checked by voice.

let LETTER_EX = null;
async function letterExamples() {
  if (!LETTER_EX) LETTER_EX = fetch('data/letters.json').then((r) => r.json()).catch(() => ({}));
  return LETTER_EX;
}
const wbwUrl = ([s, a, w]) => `https://audio.qurancdn.com/wbw/${String(s).padStart(3, '0')}_${String(a).padStart(3, '0')}_${String(w).padStart(3, '0')}.mp3`;

function exampleOf(ex, it) {
  const l = LETTERS[it.li];
  if (it.kind === 'name') {
    const m = ex.names?.[l.c];
    return m ? { url: audioUrl(m[0], m[1], settings.reciter), label: `${surahTitle(m[0])}, ${m[0]}:${m[1]}` } : null;
  }
  const e = ex[l.c]?.[`${it.kind}_${it.v}`] || ex[l.c]?.[`${it.kind}_a`];
  return e ? { url: wbwUrl(e), label: `${e[3]} (${e[0]}:${e[1]})`, word: e[3] } : null;
}

// progress: best score per drill
const abcProgress = {
  get() { try { return JSON.parse(localStorage.getItem('qrec.abc') || '{}'); } catch { return {}; } },
  set(key, score) {
    const p = this.get();
    p[key] = Math.max(p[key] || 0, score);
    localStorage.setItem('qrec.abc', JSON.stringify(p));
  },
  letter(li) {
    const p = this.get();
    const v = Object.entries(p).filter(([k]) => k.startsWith(`L${li}:`)).map(([, x]) => x);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  },
};

/** One drill row: syllables, example audio, recorder, per-syllable verdict. */
async function drillWidget(container, drill, key) {
  const ex = await letterExamples();
  const best = abcProgress.get()[key];
  container.innerHTML = `
    <div class="drill">
      <div class="drill-head"><b>${esc(drill.title)}</b>${best != null ? `<span class="badge ${best >= 90 ? 'good' : best >= 60 ? 'mid' : 'bad'}">${best}%</span>` : ''}</div>
      <div class="syl-row" dir="rtl">${drill.items.map((it, k) => {
        const e = exampleOf(ex, it);
        return `<button class="syl" data-k="${k}" ${e ? `title="Пример из Корана: ${esc(e.label)}"` : 'title="Нет примера"'}><span class="ar">${esc(it.t)}</span>${e ? '<small>🔊</small>' : ''}</button>`;
      }).join('')}</div>
      <div class="drill-ctl"><div class="d-rec"></div></div>
      <div class="status" hidden></div>
      <div class="drill-res"></div>
    </div>`;
  const st = statusLine($('.status', container));
  const out = $('.drill-res', container);
  $$('.syl', container).forEach((b) => (b.onclick = () => {
    const e = exampleOf(ex, drill.items[+b.dataset.k]);
    if (!e) return;
    stopPlayback();
    const el = playUrl(e.url);
    el.onerror = () => toast('Не удалось загрузить пример (нужен интернет)');
    if (e.word) toast(`Пример: ${e.label}`, 2000);
  }));
  const w = recorderWidget($('.d-rec', container), async (raw) => {
    const { audio, offset } = trimSilence(raw);
    st.set('Подготовка…');
    out.innerHTML = '';
    try {
      const dec = await recognizePhonemes(audio, (m) => st.event(m), { withLogp: true });
      const res = checkDrill(dec.lp, drill.items);
      st.hide();
      abcProgress.set(key, res.score);
      const secs = (f) => Math.max(0, offset + (f - (dec.lp.offset || 0)) * SECONDS_PER_FRAME);
      $$('.syl', container).forEach((b, k) => {
        const r = res.items[k];
        b.classList.remove('st-ok', 'st-warn', 'st-error');
        b.classList.add(r.status === 'ok' ? 'st-ok' : r.status === 'warn' ? 'st-warn' : 'st-error');
      });
      const bad = res.items.map((r, k) => [r, k]).filter(([r]) => r.status !== 'ok');
      out.innerHTML = `
        <div class="drill-sum"><b class="${res.score >= 90 ? 'st-ok' : res.score >= 60 ? 'st-warn' : 'st-error'}">${res.score}%</b>
          ${bad.length ? '' : '<span class="ok-msg">Все слоги прочитаны верно!</span>'}
          <button class="btn ghost tiny" data-my="all">▶ Моя запись</button></div>
        ${bad.length ? `<ul class="issues">${bad.map(([r, k]) => `
          <li><span class="ar word ${r.status === 'warn' ? 'st-warn' : 'st-error'}">${esc(r.t)}</span>
            ${r.heardT ? `<span class="muted small">→ слышно</span> <span class="ar word">${esc(r.heardT)}</span>` : ''}
            ${r.msgs.map((m) => `<div class="issue ${r.status === 'warn' ? 'warn' : 'error'}">${esc(m)}</div>`).join('')}
            <button class="btn ghost tiny" data-my="${k}">▶ как я прочитал</button>
            <a class="small" href="#/letter/${r.li + 1}">о букве ${esc(LETTERS[r.li].c)} →</a>
          </li>`).join('')}</ul>` : ''}
        <details class="debug"><summary>Фонетика</summary><div class="muted small">Распознано:</div><div class="ar mono">${esc(dec.text) || '—'}</div></details>`;
      $$('[data-my]', out).forEach((b) => (b.onclick = () => {
        if (b.dataset.my === 'all') return playSamples(raw);
        const r = res.items[+b.dataset.my];
        playSamples(raw, secs(r.f0) - 0.05, secs(r.f1) + 0.1);
      }));
    } catch (e) {
      console.error(e);
      st.set('Ошибка: ' + e.message, 0);
    }
  }, { label: 'Читать' });
  return w;
}

const GRID_LABEL = { 'ح': 'ха (ḥ)', 'خ': 'ха (х)', 'ه': 'ха (h)' };
function alphabetGrid() {
  return `<div class="abc-grid" dir="rtl">${LETTERS.map((l) => {
    const p = abcProgress.letter(l.i);
    return `<a class="abc-cell${p != null ? (p >= 90 ? ' good' : p >= 60 ? ' mid' : ' bad') : ''}" href="#/letter/${l.i + 1}" title="${esc(l.ru)}"><span class="ar">${esc(l.c)}</span><small>${esc(GRID_LABEL[l.c] || l.ru)}</small></a>`;
  }).join('')}</div>`;
}

function pageAbc(id) {
  if (id) return pageAbcLesson(id);
  view.innerHTML = `
    <h1>Азбука</h1>
    <p class="muted">Основы чтения: буквы, их места выхода (махрадж), огласовки, сукун и шадда. Каждое упражнение можно прочитать вслух — приложение проверит каждый слог: какая буква прозвучала и с какой огласовкой.</p>
    <div class="lessons">${ABC_LESSONS.map((l, i) => `
      <a class="lesson-card" href="#/abc/${l.id}"><span class="n">${i + 1}</span><div><b>${esc(l.title)}</b><div class="muted small">${esc(l.short)}</div></div></a>`).join('')}
    </div>
    <h2>Буквы</h2>
    ${alphabetGrid()}
    <section class="panel" id="ident">
      <h2>Какую букву я произнёс?</h2>
      <p class="muted small">Произнесите одну букву — приложение покажет, какие буквы оно услышало. Удобно для проверки трудных звуков (ح، ع، ص، ض، ط، ظ، ق).</p>
      <div class="row">
        <label>Как произносите:
          <select id="id-kind">
            <option value="short:a">с фатхой: بَ</option>
            <option value="short:i">с кясрой: بِ</option>
            <option value="short:u">с даммой: بُ</option>
            <option value="sukun:a">с сукуном после хамзы: أَبْ</option>
            <option value="long:a">с долгим «а»: بَا</option>
            <option value="name:">название буквы: بَاء</option>
          </select>
        </label>
      </div>
      <div id="id-rec"></div>
      <div class="status" id="id-st" hidden></div>
      <div id="id-out"></div>
    </section>
    <div class="note">${NOTICE_SHORT}</div>`;
  const st = statusLine($('#id-st'));
  const sel = $('#id-kind');
  sel.value = localStorage.getItem('qrec.identKind') || 'short:a';
  sel.onchange = () => localStorage.setItem('qrec.identKind', sel.value);
  const w = recorderWidget($('#id-rec'), async (raw) => {
    const { audio } = trimSilence(raw);
    const [kind, v] = sel.value.split(':');
    st.set('Подготовка…');
    $('#id-out').innerHTML = '';
    try {
      const dec = await recognizePhonemes(audio, (m) => st.event(m), { withLogp: true });
      st.hide();
      const top = identifyLetter(dec.lp, kind, v || 'a');
      const l = LETTERS[top[0].li];
      const vow = kind === 'name' ? [] : identifyVowel(dec.lp, kind, l.i, v || 'a');
      const shown = top.filter((x, i) => i < 3 && (i === 0 || x.p >= 0.05));
      $('#id-out').innerHTML = `
        <div class="ident-res">
          ${shown.map((x, i) => {
            const L = LETTERS[x.li];
            return `<a class="ident ${i ? '' : 'top'}" href="#/letter/${L.i + 1}"><span class="ar">${esc(kind === 'name' ? L.c : item(kind, L.c, v || 'a').t)}</span><b>${Math.round(x.p * 100)}%</b><small>${esc(L.ru)}</small></a>`;
          }).join('')}
        </div>
        ${top[0].p < 0.6 ? '<p class="muted small">Модель не уверена: попробуйте произнести чётче или записать ещё раз.</p>' : ''}
        ${vow.length ? `<p class="small">Огласовка: <b>${esc(vow[0].label)}</b> <span class="muted">(${Math.round(vow[0].p * 100)}%)</span></p>` : ''}
        <div class="row"><button class="btn ghost tiny" id="id-play">▶ Моя запись</button>
        <span class="muted small">Распознано: <span class="ar">${esc(dec.text) || '—'}</span></span></div>`;
      $('#id-play').onclick = () => playSamples(raw);
    } catch (e) {
      st.set('Ошибка: ' + e.message, 0);
    }
  }, { label: 'Произнести' });
  return () => w.cancel();
}

function pageAbcLesson(id) {
  const k = ABC_LESSONS.findIndex((l) => l.id === id);
  const l = ABC_LESSONS[k];
  if (!l) { location.hash = '#/abc'; return; }
  view.innerHTML = `
    <a href="#/abc" class="back">← Азбука</a>
    <article class="lesson">
      <h1>${esc(l.title)}</h1>
      ${l.html}
      ${l.grid ? alphabetGrid() : ''}
      ${l.forms ? `<table class="tbl forms"><tr><th>Буква</th><th>Отдельно</th><th>В начале</th><th>В середине</th><th>В конце</th></tr>${LETTERS.map((x) => {
        const f = formsOf(x);
        return `<tr><td><a href="#/letter/${x.i + 1}">${esc(x.ru)}</a></td>${f.map((y) => `<td class="ar">${esc(y)}</td>`).join('')}</tr>`;
      }).join('')}</table>` : ''}
      ${l.practice ? `<h3>Практика</h3><div class="practice">${l.practice.map(([s, a, t]) => `
        <a class="btn ghost" href="#/check?s=${s}&from=${a}&to=${a}&mode=ayah"><span class="ar">${esc(t)}</span><span class="small">${esc(SURAH_RU[s - 1])}, ${s}:${a}</span></a>`).join('')}</div>` : ''}
      ${l.link ? `<p><a href="#/learn/${l.link}">Подробнее в курсе таджвида →</a></p>` : ''}
    </article>
    ${l.drills?.length ? `<h2>Упражнения</h2><p class="muted small">Нажмите на слог, чтобы услышать слово из Корана с этим звуком. Затем нажмите «Читать» и произнесите слоги строки <b>справа налево с короткими паузами</b>.</p><div id="drills"></div>` : ''}
    <div class="row nav-lessons">
      ${k > 0 ? `<a class="btn ghost" href="#/abc/${ABC_LESSONS[k - 1].id}">← ${esc(ABC_LESSONS[k - 1].title)}</a>` : '<span></span>'}
      ${k < ABC_LESSONS.length - 1 ? `<a class="btn ghost" href="#/abc/${ABC_LESSONS[k + 1].id}">${esc(ABC_LESSONS[k + 1].title)} →</a>` : '<a class="btn ghost" href="#/learn">Курс таджвида →</a>'}
    </div>`;
  const widgets = [];
  const box = $('#drills');
  if (box) {
    l.drills.forEach((spec, i) => {
      const d = document.createElement('div');
      box.appendChild(d);
      drillWidget(d, expandDrill(spec), `C${l.id}:${i}`).then((w) => widgets.push(w));
    });
  }
  return () => widgets.forEach((w) => w.cancel());
}

function pageLetter(n) {
  const l = LETTERS[(+n || 1) - 1];
  if (!l) { location.hash = '#/abc'; return; }
  const f = formsOf(l);
  const prev = LETTERS[l.i - 1], next = LETTERS[l.i + 1];
  const drills = letterDrills(l);
  view.innerHTML = `
    <a href="#/abc" class="back">← Азбука</a>
    <article class="lesson letter-page">
      <div class="letter-hero">
        <div class="ar big-letter">${esc(l.c)}</div>
        <div>
          <h1>${esc(l.ru)} <span class="ar">${esc(l.ar)}</span></h1>
          <div class="muted">Звук: ${esc(l.tr)}${l.heavy ? ' · твёрдая (тафхим)' : ''}${l.qal ? ' · калькаля' : ''}</div>
          <div class="forms-row">${['отдельно', 'в начале', 'в середине', 'в конце'].map((t, i) => `<span><span class="ar">${esc(f[i])}</span><small>${t}</small></span>`).join('')}</div>
        </div>
      </div>
      <h3>Махрадж — ${esc(GROUPS[l.g].ru.toLowerCase())}</h3>
      <p>${esc(l.mk)}</p>
      <h3>Как произносить</h3>
      <p>${esc(l.tip)}</p>
      <h3>Качества (сыфат)</h3>
      <ul class="sifat">${sifatOf(l).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${!l.join ? '<p class="muted small">Эта буква не соединяется со следующей.</p>' : ''}
    </article>
    <h2>Упражнения</h2>
    <p class="muted small">Нажмите на слог, чтобы услышать пример из Корана. Нажмите «Читать» и произнесите строку справа налево с короткими паузами — каждый слог будет проверен отдельно.</p>
    <div id="drills"></div>
    <div class="row nav-lessons">
      ${prev ? `<a class="btn ghost" href="#/letter/${prev.i + 1}">← <span class="ar">${esc(prev.c)}</span> ${esc(prev.ru)}</a>` : '<span></span>'}
      ${next ? `<a class="btn ghost" href="#/letter/${next.i + 1}">${esc(next.ru)} <span class="ar">${esc(next.c)}</span> →</a>` : ''}
    </div>`;
  const widgets = [];
  const box = $('#drills');
  drills.forEach((d) => {
    const el = document.createElement('div');
    box.appendChild(el);
    drillWidget(el, d, `L${l.i}:${d.id}`).then((w) => widgets.push(w));
  });
  return () => widgets.forEach((w) => w.cancel());
}

// ---------------------------------------------------------------- lessons

function pageLearn(id) {
  if (id) {
    const k = LESSONS.findIndex((l) => l.id === id);
    const l = LESSONS[k];
    if (!l) { location.hash = '#/learn'; return; }
    view.innerHTML = `
      <a href="#/learn" class="back">← Все уроки</a>
      <article class="lesson">
        <h1>${esc(l.title)}</h1>
        ${l.html}
        ${l.practice?.length ? `<h3>Практика</h3><div class="practice">${l.practice.map(([s, a, t]) => `
          <a class="btn ghost" href="#/check?s=${s}&from=${a}&to=${a}&mode=ayah"><b>${s}:${a}</b> ${esc(SURAH_RU[s - 1])}<br><span class="small">${esc(t)}</span></a>`).join('')}</div>` : ''}
      </article>
      <div class="row nav-lessons">
        ${k > 0 ? `<a class="btn ghost" href="#/learn/${LESSONS[k - 1].id}">← ${esc(LESSONS[k - 1].title)}</a>` : '<span></span>'}
        ${k < LESSONS.length - 1 ? `<a class="btn ghost" href="#/learn/${LESSONS[k + 1].id}">${esc(LESSONS[k + 1].title)} →</a>` : ''}
      </div>`;
    return;
  }
  view.innerHTML = `
    <h1>Уроки таджвида</h1>
    <p class="muted">Краткий курс основных правил чтения Корана (риваят Хафс от Асыма, тарик Шатыбия). К каждому уроку — аяты для самопроверки голосом.</p>
    <a class="lesson-card abc-link" href="#/abc"><span class="n">🔤</span><div><b>Сначала — Азбука</b><div class="muted small">Если вы только начинаете: буквы, огласовки, сукун и шадда с проверкой каждого слога голосом.</div></div></a>
    <div class="lessons">${LESSONS.map((l, i) => `
      <a class="lesson-card" href="#/learn/${l.id}"><span class="n">${i + 1}</span><div><b>${esc(l.title)}</b><div class="muted small">${esc(l.short)}</div></div></a>`).join('')}
    </div>
    <div class="panel"><h3>Цвета таджвида в тексте</h3>${LEGEND.map(([c, t]) => `<div><span class="${c} sw">■</span> ${esc(t)}</div>`).join('')}</div>`;
}

// ------------------------------------------------------------------ about

function pageAbout() {
  view.innerHTML = `
  <h1>Настройки и о приложении</h1>
  <div class="panel">
    <h3>Настройки</h3>
    <label>Вычисления
      <select id="s-device">
        <option value="auto">Авто (WebGPU, если доступен)</option>
        <option value="wasm">Только процессор (WASM)</option>
      </select>
    </label>
    <label>Модель распознавания речи
      <select id="s-asr">
        <option value="quran">Коранический арабский — Whisper base (Tarteel), ≈76 МБ</option>
        <option value="arabic">Общий арабский — Whisper small, ≈250 МБ</option>
      </select>
    </label>
    <label>Чтец для образцов (EveryAyah)
      <select id="s-reciter">
        <option value="Husary_128kbps">Махмуд Халиль аль-Хусари</option>
        <option value="Husary_Muallim_128kbps">аль-Хусари (обучающее чтение)</option>
        <option value="Alafasy_128kbps">Мишари Рашид аль-Афаси</option>
        <option value="Minshawy_Murattal_128kbps">Мухаммад Сиддик аль-Миншави</option>
        <option value="Abdul_Basit_Murattal_192kbps">Абдуль-Басит (мураттал)</option>
      </select>
    </label>
    <button class="btn ghost small" id="s-clear">Удалить скачанные модели</button>
  </div>
  <div class="panel">
    <h3>Как это работает</h3>
    <ol>
      <li><b>Распознавание речи</b> — модель Whisper base, дообученная Tarteel AI на коранических чтениях (<code>tarteel-ai/whisper-base-ar-quran</code>), в формате ONNX, через transformers.js.</li>
      <li><b>Проверка таджвида</b> — фонетическая CTC-модель <i>Muaalem-mini</i> (дистиллят модели Quran Muaalem, <code>obadx/muaalem-model-v3_2</code>, обученной на открытых данных), распознаёт звуки в «коранической фонетической записи», где видны длины маддов, гунна, ихфа, калькаля, сакт и имале.</li>
      <li><b>Эталон</b> — для каждого аята заранее построена фонетическая запись по правилам Хафса (библиотека <code>quran-transcript</code>) с разметкой правил таджвида.</li>
      <li>Распознанные звуки выравниваются с эталоном; расхождения объясняются по-русски с привязкой к правилу.</li>
      <li><b>Азбука</b>: строка слогов выравнивается по эталону, затем для каждого слога сравниваются варианты — тот же слог со всеми 28 буквами и с разными огласовками; побеждает самый правдоподобный для модели.</li>
    </ol>
    <p>Звук обрабатывается только на вашем устройстве и никуда не отправляется.</p>
    <h3>Ограничения</h3>
    <ul>
      <li>Модель может ошибаться (особенно на шумной записи, у детей и при очень быстром чтении): воспринимайте замечания как подсказки.</li>
      <li>Длина маддов оценивается с точностью ≈±1 харакат.</li>
      <li>Сыфат (тафхим, хамс и т. п.) напрямую не оцениваются — только через замену звука.</li>
      <li>Поддерживается риваят Хафс от Асыма.</li>
    </ul>
  </div>
  <div class="panel notice-full">
    <h3>Предупреждение об ИИ</h3>
    <p>${NOTICE_RU}</p>
    <p class="ar" dir="rtl">${NOTICE_AR}</p>
  </div>
  <div class="panel">
    <h3>Источники и лицензии</h3>
    <ul class="small">
      <li>Текст Корана: Tanzil.net (Uthmani), CC BY 3.0 — без изменений.</li>
      <li>Фонетика и правила: <a href="https://github.com/obadx/quran-transcript" target="_blank" rel="noopener">quran-transcript</a> (obadx).</li>
      <li>Модель таджвида: <a href="https://huggingface.co/tifa613/itqan-muaalem-mini-onnx" target="_blank" rel="noopener">itqan-muaalem-mini-onnx</a> ← <a href="https://huggingface.co/sysofwan/hifzguide-muaalem-mini" target="_blank" rel="noopener">hifzguide-muaalem-mini</a> ← <a href="https://huggingface.co/obadx/muaalem-model-v3_2" target="_blank" rel="noopener">Quran Muaalem</a>; AGPL-3.0, данные Tadabur (CC BY-NC 4.0) — только некоммерческое использование.</li>
      <li>Распознавание: <a href="https://huggingface.co/tarteel-ai/whisper-base-ar-quran" target="_blank" rel="noopener">tarteel-ai/whisper-base-ar-quran</a> (Apache-2.0), ONNX: yaltaieh/whisper-base-ar-quran-onnx; <a href="https://huggingface.co/openai/whisper-small" target="_blank" rel="noopener">OpenAI Whisper</a> (MIT).</li>
      <li>Образцы чтения: <a href="https://everyayah.com" target="_blank" rel="noopener">EveryAyah.com</a>; пословное аудио для примеров в азбуке: <a href="https://quran.com" target="_blank" rel="noopener">quran.com</a>.</li>
      <li>Шрифт: Amiri Quran (SIL OFL 1.1).</li>
      <li>Библиотеки: transformers.js, onnxruntime-web (MIT / Apache-2.0).</li>
    </ul>
    <p class="small">Исходный код: <a href="https://github.com/iknur/qrec" target="_blank" rel="noopener">github.com/iknur/qrec</a> (AGPL-3.0). Бесплатно, без рекламы и отслеживания.</p>
  </div>`;
  $('#s-device').value = settings.device;
  $('#s-asr').value = settings.asrModel;
  $('#s-reciter').value = settings.reciter;
  $('#s-device').onchange = (e) => { settings.device = e.target.value; resetWorker(); };
  $('#s-asr').onchange = (e) => { settings.asrModel = e.target.value; };
  $('#s-reciter').onchange = (e) => { settings.reciter = e.target.value; };
  $('#s-clear').onclick = async () => {
    if (!confirm('Удалить скачанные модели? Их придётся загрузить снова.')) return;
    resetWorker();
    for (const k of await caches.keys()) if (k.startsWith('qrec-models') || k.startsWith('transformers')) await caches.delete(k);
    toast('Модели удалены');
  };
}

const NOTICE_RU = 'Этот «учитель Корана» — модель искусственного интеллекта, которая может ошибаться. Он предназначен только для помощи, и на него нельзя полагаться. Он не заменяет знающего учителя с иджазой, потому что Коран передаётся только устно (мушафаха).';
const NOTICE_AR = 'هذا المعلّم القرآني نموذج ذكاء اصطناعي قد يخطئ؛ فهو للإعانة فقط ولا يُعتمد عليه، وليس بديلاً عن معلّمٍ مُتقِنٍ مُجاز؛ لأنّ القرآن لا يُؤخذ إلا بالمشافهة.';

// -------------------------------------------------------- first-run notice

function showNotice() {
  if (settings.noticeAccepted) return;
  const d = document.createElement('div');
  d.className = 'modal';
  d.innerHTML = `<div class="modal-body">
    <h2>Важно</h2>
    <p>${NOTICE_RU}</p>
    <p class="ar" dir="rtl">${NOTICE_AR}</p>
    <button class="btn">Понятно</button></div>`;
  document.body.appendChild(d);
  $('button', d).onclick = () => { settings.noticeAccepted = true; d.remove(); };
}

// ---------------------------------------------------------------------- PWA

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').then(() => {
    // The service worker adds COOP/COEP headers (multi-threaded WASM). On the
    // very first visit the page is not controlled yet: reload once.
    if (!window.crossOriginIsolated && !sessionStorage.getItem('qrec.coiReload') && window.isSecureContext) {
      navigator.serviceWorker.ready.then(() => {
        if (navigator.serviceWorker.controller) return;
        sessionStorage.setItem('qrec.coiReload', '1');
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      });
    }
  }).catch(() => {});
}
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
  const b = $('#install');
  b.hidden = false;
  b.onclick = async () => { b.hidden = true; await installEvt.prompt(); installEvt = null; };
});

route();
showNotice();
