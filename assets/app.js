/* CHM 215 Final Prep: the app. Modes, scoring and look follow the Polymath general-knowledge game
   (Today session, Learn by chapter, Blitz, Mistakes Gym, Chapter Boss, games, XP/levels/streaks),
   with organic-chemistry questions from data/*.js. Progress lives in localStorage. */
'use strict';
(function () {
  const { fmt, esc, figHTML } = window.FIG;
  const BANK = window.CHM_BANK;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const icon = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.ICONS || {})[n] || ''}</svg>`;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sample = (a, n) => shuffle(a).slice(0, n);
  const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;
  const app = () => $('#app');

  // ── Chapters ───────────────────────────────────────────────────────────────────────────────
  const CH_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 14];
  const CH_INFO = {
    1: { title: 'Representative Carbon Compounds I', short: 'Bonding & formulas', icon: 'atom' },
    2: { title: 'Representative Carbon Compounds II', short: 'Polarity, IMFs & groups', icon: 'shapes' },
    3: { title: 'Acids and Bases', short: 'Acids & bases', icon: 'test-tube' },
    4: { title: 'Chemistry of Alkanes', short: 'Naming & conformations', icon: 'flask-conical' },
    5: { title: 'Stereochemistry', short: 'Chiral molecules', icon: 'rotate-ccw' },
    6: { title: 'Chemistry of Alkyl Halides', short: 'SN1 & SN2', icon: 'shuffle' },
    7: { title: 'Synthesis of Alkenes & Alkynes', short: 'Eliminations & H2', icon: 'layers' },
    8: { title: 'Reactions of Alkenes & Alkynes', short: 'Additions & cleavage', icon: 'sparkles' },
    14: { title: 'Aromatic Chemistry', short: 'Aromaticity & Diels–Alder', icon: 'hexagon' },
  };
  const chTitle = (n) => (BANK.chapters[n] && BANK.chapters[n].title) || CH_INFO[n].title;
  const chTopics = (n) => (BANK.chapters[n] && BANK.chapters[n].topics) || [];

  // ── Saved state ────────────────────────────────────────────────────────────────────────────
  const KEY = 'chm215-final-v1';
  const fresh = () => ({ v: 1, xp: 0, streak: { n: 0, best: 0, last: null, freeze: 0 }, items: {}, mistakes: [], gymFixed: 0, bosses: {}, games: {}, blitz: { best: 0, combo: 0 }, exams: [], ach: [], answered: 0, right: 0, settings: { theme: 'dark', sound: true, onlyOrig: false } });
  let S = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return Object.assign(fresh(), s, { settings: Object.assign(fresh().settings, s.settings) }); } catch (e) { /* private mode */ } return fresh(); })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: progress lasts this visit */ } };
  const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayNum = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / 864e5);

  // ── Question pool (the "only slides & past papers" switch) ─────────────────────────────────
  const isOrig = (q) => q.orig === 'exam' || q.orig === 'slide';
  const ALL = BANK.questions.filter((q) => CH_INFO[q.ch]);
  const BY_ID = new Map(ALL.map((q) => [q.id, q]));
  const pool = () => (S.settings.onlyOrig ? ALL.filter(isOrig) : ALL);
  const chPool = (n) => pool().filter((q) => q.ch === n);
  const extras = (k) => (BANK.extra[k] || []).filter((r) => !S.settings.onlyOrig || r.orig === 'exam' || r.orig === 'slide' || k === 'scales');

  // ── XP, levels, streaks (same rules as the general-knowledge game) ─────────────────────────
  const XP = { review: 10, typed: 3, learn: 4, retest: 2, wrongReview: 1, gym: 4, boss: 3, bossPass: 50, exam: 3, blitzCap: 20 };
  const xpToReach = (l) => 50 * (l - 1) * l;
  function levelFor(xp) {
    let l = 1;
    while (xpToReach(l + 1) <= xp) l++;
    return { level: l, into: xp - xpToReach(l), span: xpToReach(l + 1) - xpToReach(l) };
  }
  function streakNow() {
    const st = S.streak;
    if (!st.last || st.n <= 0) return { n: 0, done: false };
    const missed = dayNum(today()) - dayNum(st.last) - 1;
    if (missed < 0) return { n: st.n, done: true };
    if (missed <= st.freeze) return { n: st.n, done: false };
    return { n: 0, done: false };
  }
  function touchStreak() {
    const st = S.streak, t = today();
    if (st.last === t) return;
    let n = 1;
    if (st.last && st.n > 0) {
      const missed = dayNum(t) - dayNum(st.last) - 1;
      if (missed === 0) n = st.n + 1;
      else if (missed > 0 && missed <= st.freeze) { n = st.n + 1; st.freeze -= missed; toast('snowflake', `A streak freeze covered ${plural(missed, 'missed day')}.`); }
    }
    if (n > 1 && n % 7 === 0 && st.freeze < 2) { st.freeze++; toast('snowflake', 'You earned a streak freeze.'); }
    st.n = n; st.best = Math.max(st.best, n); st.last = t;
  }
  function addXP(n) {
    if (!n) return;
    const before = levelFor(S.xp).level;
    S.xp += n;
    const after = levelFor(S.xp).level;
    if (after > before) { toast('star', `Level ${after}!`, true); sound('level'); }
  }

  // ── Spaced repetition (Leitner boxes; intervals in days) ───────────────────────────────────
  const DAYS = [0, 1, 2, 4, 7, 14];
  const itemOf = (id) => S.items[id];
  function schedule(q, ok) {
    const now = Date.now();
    const it = S.items[q.id] || { b: -1, due: 0, n: 0, r: 0, w: 0 };
    const isNew = it.b < 0;
    if (ok) { it.b = isNew ? 2 : Math.min(5, it.b + 1); it.due = now + DAYS[it.b] * 864e5; it.r++; }
    else { it.b = 0; it.due = now + 10 * 60e3; it.w++; }
    it.n++; it.t = now;
    S.items[q.id] = it;
    return isNew;
  }
  const mastered = (q) => (S.items[q.id] ? S.items[q.id].b >= 3 : false);
  const seen = (q) => !!S.items[q.id];
  const isDue = (q) => S.items[q.id] && S.items[q.id].due <= Date.now();

  /** Records an answer. purpose: learn | retest | gym | boss | exam | blitz | game. Returns XP earned. */
  function record(q, ok, purpose, typed) {
    touchStreak();
    S.answered++; if (ok) S.right++;
    let xp = 0;
    if (purpose !== 'blitz' && purpose !== 'game') {
      const wasSeen = seen(q);
      schedule(q, ok);
      if (purpose === 'gym') xp = ok ? XP.gym : 0;
      else if (purpose === 'boss') xp = ok ? XP.boss : 0;
      else if (purpose === 'exam') xp = ok ? XP.exam : 0;
      else if (purpose === 'retest') xp = ok ? XP.retest : 0;
      else xp = ok ? (wasSeen ? XP.review + (typed ? XP.typed : 0) : XP.learn) : (wasSeen ? XP.wrongReview : 0);
      if (!ok && !S.mistakes.includes(q.id)) S.mistakes.push(q.id);
      if (ok && purpose === 'gym' && S.mistakes.includes(q.id)) { S.mistakes = S.mistakes.filter((x) => x !== q.id); S.gymFixed++; }
      if (S.mistakes.length > 400) S.mistakes = S.mistakes.slice(-400);
    }
    addXP(xp);
    checkAchievements();
    save();
    return xp;
  }

  // ── Achievements ───────────────────────────────────────────────────────────────────────────
  const chaptersRight = () => new Set(Object.keys(S.items).filter((id) => S.items[id].r > 0 && BY_ID.get(id)).map((id) => BY_ID.get(id).ch)).size;
  const masteredCount = () => Object.values(S.items).filter((i) => i.b >= 3).length;
  const bestExam = () => S.exams.reduce((m, e) => Math.max(m, e.score / e.max), 0);
  const ACH = [
    { id: 'first', title: 'First steps', desc: 'Get your first answer right.', icon: 'sparkles', m: () => [Math.min(1, S.right), 1] },
    { id: 'streak3', title: 'Warming up', desc: 'Keep a 3-day streak.', icon: 'flame', m: () => [Math.min(3, S.streak.best), 3] },
    { id: 'streak7', title: 'Week one', desc: 'Keep a 7-day streak.', icon: 'calendar', m: () => [Math.min(7, S.streak.best), 7] },
    { id: 'level5', title: 'Level 5', desc: 'Reach level 5.', icon: 'star', m: () => [Math.min(5, levelFor(S.xp).level), 5] },
    { id: 'level10', title: 'Level 10', desc: 'Reach level 10.', icon: 'sparkles', m: () => [Math.min(10, levelFor(S.xp).level), 10] },
    { id: 'allch', title: 'Full syllabus', desc: 'Get answers right in all 9 chapters.', icon: 'book-open', m: () => [chaptersRight(), 9] },
    { id: 'm50', title: 'Long memory', desc: 'Master 50 questions (box 3+).', icon: 'brain', m: () => [Math.min(50, masteredCount()), 50] },
    { id: 'm200', title: 'Walking textbook', desc: 'Master 200 questions.', icon: 'scroll-text', m: () => [Math.min(200, masteredCount()), 200] },
    { id: 'gym10', title: 'Comeback', desc: 'Put right 10 mistakes in the Mistakes Gym.', icon: 'dumbbell', m: () => [Math.min(10, S.gymFixed), 10] },
    { id: 'combo10', title: 'On fire', desc: 'Hit a 10-answer combo in Blitz.', icon: 'zap', m: () => [Math.min(10, S.blitz.combo), 10] },
    { id: 'blitz300', title: 'Lightning', desc: 'Score 300 points in one Blitz.', icon: 'zap', m: () => [Math.min(300, S.blitz.best), 300] },
    { id: 'boss1', title: 'Boss slayer', desc: 'Pass a Chapter Boss.', icon: 'crown', m: () => [Math.min(1, Object.values(S.bosses).filter((b) => b.passed).length), 1] },
    { id: 'bossall', title: 'Badge collector', desc: 'Pass all 9 Chapter Bosses.', icon: 'medal', m: () => [Object.values(S.bosses).filter((b) => b.passed).length, 9] },
    { id: 'exam70', title: 'Exam ready', desc: 'Score 70% on a mock final.', icon: 'graduation-cap', m: () => [Math.min(70, Math.round(bestExam() * 100)), 70] },
    { id: 'exam90', title: 'Top of the class', desc: 'Score 90% on a mock final.', icon: 'trophy', m: () => [Math.min(90, Math.round(bestExam() * 100)), 90] },
    { id: 'run9', title: 'Pathfinder', desc: 'Get all 9 stars in a Synthesis Run.', icon: 'route', m: () => [Math.min(9, (S.games.run || {}).best || 0), 9] },
    { id: 'sweep', title: 'Clean sweep', desc: 'Win all 10 rounds of a Face-off.', icon: 'swords', m: () => [Math.min(10, (S.games.faceoff || {}).best || 0), 10] },
    { id: 'stack10', title: 'Stacked', desc: 'Place 10 cards right in one Stack.', icon: 'layers', m: () => [Math.min(10, (S.games.stack || {}).best || 0), 10] },
  ];
  function checkAchievements() {
    for (const a of ACH) {
      if (S.ach.includes(a.id)) continue;
      const [c, t] = a.m();
      if (c >= t) { S.ach.push(a.id); toast(a.icon, `Achievement: ${a.title}`, true); }
    }
  }

  // ── Sound (tiny WebAudio blips) ────────────────────────────────────────────────────────────
  let actx = null;
  function sound(kind) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = { ok: [[660, 0], [880, 0.07]], no: [[200, 0], [150, 0.09]], done: [[523, 0], [659, 0.09], [784, 0.18], [1047, 0.27]], level: [[523, 0], [784, 0.1], [1047, 0.2]], tick: [[440, 0]] }[kind] || [];
      for (const [f, t] of notes) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = kind === 'no' ? 'triangle' : 'sine';
        o.frequency.value = f;
        const t0 = actx.currentTime + t;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        o.connect(g).connect(actx.destination);
        o.start(t0); o.stop(t0 + 0.18);
      }
    } catch (e) { /* no audio */ }
  }

  // ── Small UI pieces ────────────────────────────────────────────────────────────────────────
  function toast(ic, text, big) {
    let box = $('#toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.style.cssText = 'position:fixed;left:50%;bottom:calc(5.5rem + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;display:grid;gap:.5rem;pointer-events:none;width:min(92vw,24rem)'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'card anim-in';
    el.style.cssText = 'padding:.7rem 1rem;display:flex;align-items:center;gap:.6rem;font-weight:700;font-size:14px';
    el.innerHTML = `<span class="${big ? 'gold' : 'catc'}">${icon(ic)}</span><span>${esc(text)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, big ? 3200 : 2400);
  }
  let ringId = 0;
  function ring(value, size, stroke, inner, tone = 'brand') {
    const id = `rg${++ringId}`, r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, value));
    const stops = { brand: ['var(--brand)', 'var(--brand-2)'], gold: ['var(--gold)', 'var(--flame)'], cat: ['var(--cat)', 'color-mix(in oklab, var(--cat) 60%, var(--brand-2))'], good: ['var(--good)', 'var(--c2)'] }[tone];
    return `<span class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" style="stop-color:${stops[0]}"/><stop offset="100%" style="stop-color:${stops[1]}"/></linearGradient></defs><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:var(--surface-3)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" style="transition:stroke-dashoffset .9s cubic-bezier(.3,.9,.3,1)"/></svg><span class="in">${inner || ''}</span></span>`;
  }
  const bar = (v, tone = 'cat', size = '') => `<div class="track ${size}"><div class="fill fill-${tone} ${size ? 'fill-shine' : ''}" style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%;${v > 0 && size ? 'min-width:.9rem' : ''}"></div></div>`;
  function confetti() {
    const cols = ['var(--brand)', 'var(--brand-2)', 'var(--gold)', 'var(--good)', 'var(--c2)', 'var(--c1)', 'var(--flame)'];
    let s = '<div class="confetti" aria-hidden="true">';
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (i % 3) * 0.35, d = 130 + ((i * 37) % 90);
      s += `<i style="background:${cols[i % cols.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 40}px;--r:${(i * 47) % 360}deg;animation-delay:${(i % 6) * 0.02}s"></i>`;
    }
    return s + '</div>';
  }
  const chChip = (n) => `<span class="chip cat ch-${n}">Ch ${n}</span>`;
  const srcChip = (q) => {
    if (q.orig === 'exam') return `<span class="chip goldc" title="${esc(q.from || '')}">${icon('file-text')} ${esc(q.from || 'Past paper')}</span>`;
    if (q.orig === 'slide') return `<span class="chip goodc" title="${esc(q.from || '')}">${icon('book-open')} ${esc(q.from || 'Slides')}</span>`;
    return q.from ? `<span class="chip muted" title="Written in the style of this past-paper question">${icon('sparkles')} Like ${esc(q.from)}</span>` : '';
  };
  const levelDots = (l) => `<span class="chip muted" title="Difficulty ${l} of 3">${'●'.repeat(l)}<span style="opacity:.3">${'●'.repeat(3 - l)}</span></span>`;

  // ── Keyboard: one handler for whatever is on screen ────────────────────────────────────────
  let keyHandler = null;
  document.addEventListener('keydown', (e) => {
    if (!keyHandler || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if ((tag === 'input' || tag === 'textarea') && e.key !== 'Enter') return;
    keyHandler(e);
  });

  // ── Answer checking ────────────────────────────────────────────────────────────────────────
  const norm = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[\s\-‐-―−,()[\]{}'’`.;:_]/g, '');
  const numOf = (s) => { const m = String(s).replace(/,/g, '').match(/[-+]?\d*\.?\d+(?:e[-+]?\d+)?/i); return m ? parseFloat(m[0]) : NaN; };
  function checkTyped(q, val) {
    const v = String(val || '').trim();
    if (!v) return false;
    if (q.kind === 'number') {
      const x = numOf(v), tol = q.tol || 0;
      return q.answer.some((a) => Math.abs(numOf(a) - x) <= tol + 1e-9);
    }
    const n = norm(v);
    return q.answer.some((a) => norm(a) === n);
  }

  // ── The question view ──────────────────────────────────────────────────────────────────────
  // renderQuestion(host, q, opts) draws q; when answered it calls opts.onAnswer(ok, given).
  // opts.exam: no feedback. opts.review: given answer to show (read-only, with feedback).
  // opts.quick: Blitz-style (no feedback block, brief highlight).
  function choiceInner(c, scale) {
    if (typeof c === 'string') return `<span class="ctext">${fmt(c)}</span>`;
    return `<span class="fig-mol-wrap">${figHTML(c, scale)}</span>`;
  }
  const isFigChoice = (c) => typeof c !== 'string';

  function renderQuestion(host, q, opts = {}) {
    const meta = opts.noMeta ? '' : `<div class="qmeta">${chChip(q.ch)}<span class="chip muted">${esc(q.topic)}</span>${levelDots(q.level || 2)}${srcChip(q)}</div>`;
    const figScale = opts.quick ? 1.05 : 1.3;
    host.innerHTML = `<div class="ch-${q.ch}">${meta}<div class="qtext">${fmt(q.q)}</div>${q.fig ? `<div class="qfig">${figHTML(q.fig, figScale)}</div>` : ''}<div class="qbody"></div><div class="qfb"></div></div>`;
    const body = $('.qbody', host);
    let done = false;
    const finish = (ok, given) => {
      if (done) return; done = true;
      if (!opts.exam) mark(given, ok);
      if (!opts.exam && !opts.quick && !opts.reviewOnly) showFeedback(ok);
      if (opts.onAnswer) opts.onAnswer(ok, given);
    };
    const T = q.type;
    let mark = () => {};
    let submit = null; // for keyboard Enter
    let keys = null;

    if (T === 'mcq') {
      const order = q.keep ? q.choices.map((_, i) => i) : shuffle(q.choices.map((_, i) => i));
      const figs = q.choices.some(isFigChoice);
      body.innerHTML = `<div class="choices ${figs ? 'figs' : q.choices.length === 4 && q.choices.every((c) => typeof c === 'string' && c.length < 34) ? 'cols2' : ''}">${order.map((i, k) => `<button class="choice ${isFigChoice(q.choices[i]) ? 'fig' : ''}" data-i="${i}"><span class="keycap hint">${k + 1}</span>${choiceInner(q.choices[i], opts.quick ? 0.85 : 1)}</button>`).join('')}</div>`;
      const btns = $$('.choice', body);
      btns.forEach((b) => b.addEventListener('click', () => { if (!done) { const g = +b.dataset.i; if (opts.exam) { btns.forEach((x) => x.classList.toggle('sel', x === b)); } finish(g === q.answer, g); } }));
      keys = (e) => { const k = parseInt(e.key, 10); if (k >= 1 && k <= btns.length) { e.preventDefault(); btns[k - 1].click(); } };
      mark = (g) => btns.forEach((b) => { const i = +b.dataset.i; b.disabled = true; if (i === q.answer) b.classList.add('choice-correct'); else if (i === g) b.classList.add('choice-wrong'); else b.classList.add('choice-dim'); });
      if (opts.exam) mark = () => btns.forEach((b) => (b.disabled = true));
    } else if (T === 'tf') {
      body.innerHTML = `<div class="tfrow"><button class="choice" data-v="1"><span class="keycap hint">T</span><span class="ctext">True</span></button><button class="choice" data-v="0"><span class="keycap hint">F</span><span class="ctext">False</span></button></div>`;
      const btns = $$('.choice', body);
      btns.forEach((b) => b.addEventListener('click', () => { if (!done) { const g = b.dataset.v === '1'; if (opts.exam) b.classList.add('sel'); finish(g === q.answer, g); } }));
      keys = (e) => { const k = e.key.toLowerCase(); if (k === 't' || k === '1') { e.preventDefault(); btns[0].click(); } if (k === 'f' || k === '2') { e.preventDefault(); btns[1].click(); } };
      mark = (g) => btns.forEach((b) => { const v = b.dataset.v === '1'; b.disabled = true; if (v === q.answer) b.classList.add('choice-correct'); else if (v === g) b.classList.add('choice-wrong'); else b.classList.add('choice-dim'); });
      if (opts.exam) mark = () => btns.forEach((b) => (b.disabled = true));
    } else if (T === 'multi') {
      const order = q.keep ? q.choices.map((_, i) => i) : shuffle(q.choices.map((_, i) => i));
      const figs = q.choices.some(isFigChoice);
      body.innerHTML = `<p class="muted small mt2" style="margin-bottom:0">Select all that apply.</p><div class="choices ${figs ? 'figs' : 'cols2'}" style="margin-top:.6rem">${order.map((i, k) => `<button class="choice ${isFigChoice(q.choices[i]) ? 'fig' : ''}" data-i="${i}"><span class="keycap hint">${k + 1}</span>${choiceInner(q.choices[i], 1)}</button>`).join('')}</div><div class="row mt2"><button class="btn btn-primary" data-act="check">Check</button></div>`;
      const btns = $$('.choice', body);
      btns.forEach((b) => b.addEventListener('click', () => { if (!done) b.classList.toggle('sel'); }));
      submit = () => { if (done) return; const g = btns.filter((b) => b.classList.contains('sel')).map((b) => +b.dataset.i).sort((a, b) => a - b); const want = q.answer.slice().sort((a, b) => a - b); $('[data-act=check]', body).remove(); finish(g.length === want.length && g.every((x, i) => x === want[i]), g); };
      $('[data-act=check]', body).addEventListener('click', submit);
      keys = (e) => { const k = parseInt(e.key, 10); if (k >= 1 && k <= btns.length) { e.preventDefault(); btns[k - 1].click(); } };
      mark = (g) => btns.forEach((b) => { const i = +b.dataset.i; b.disabled = true; b.classList.remove('sel'); const want = q.answer.includes(i), got = g.includes(i); if (want) b.classList.add(got ? 'choice-correct' : 'choice-miss'); else if (got) b.classList.add('choice-wrong'); else b.classList.add('choice-dim'); });
    } else if (T === 'order') {
      const order = shuffle(q.choices.map((_, i) => i));
      const picks = [];
      const fig = q.choices.some(isFigChoice);
      const draw = () => {
        $('.ordlist', body).innerHTML = order.map((i) => {
          const r = picks.indexOf(i);
          return `<button class="ordrow ${r >= 0 ? 'picked' : ''}" data-i="${i}"><span class="rank">${r >= 0 ? r + 1 : ''}</span><span class="body ${fig ? '' : 'txt'}">${choiceInner(q.choices[i], 0.85)}</span></button>`;
        }).join('');
        $$('.ordrow', body).forEach((b) => b.addEventListener('click', () => {
          if (done) return;
          const i = +b.dataset.i, at = picks.indexOf(i);
          if (at >= 0) picks.splice(at); else picks.push(i);
          if (picks.length === q.choices.length - 1) picks.push(order.find((x) => !picks.includes(x)));
          draw();
        }));
        const c = $('[data-act=check]', body); if (c) c.disabled = picks.length !== q.choices.length;
      };
      body.innerHTML = `<div class="ends">${icon('arrow-down-up')} Tap in order: 1 = ${fmt(q.ends[0])} … ${q.choices.length} = ${fmt(q.ends[1])}</div><div class="ordlist"></div><div class="row mt2"><button class="btn btn-primary" data-act="check" disabled>Check</button><button class="btn btn-ghost" data-act="clear">Clear</button></div>`;
      draw();
      $('[data-act=clear]', body).addEventListener('click', () => { if (!done) { picks.length = 0; draw(); } });
      submit = () => { if (done || picks.length !== q.choices.length) return; $('[data-act=check]', body).parentElement.remove(); finish(picks.every((x, i) => x === i), picks.slice()); };
      $('[data-act=check]', body).addEventListener('click', submit);
      mark = (g) => { $$('.ordrow', body).forEach((b) => { const i = +b.dataset.i; b.disabled = true; b.classList.add(g.indexOf(i) === i ? 'right' : 'wrong'); }); };
    } else if (T === 'type') {
      const ph = q.kind === 'number' ? 'Type a number' : q.kind === 'name' ? 'Type the name' : 'Type your answer';
      body.innerHTML = `<div class="row mt2" style="flex-wrap:nowrap"><input class="input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="${q.kind === 'number' ? 'decimal' : 'text'}" placeholder="${ph}"><button class="btn btn-primary" data-act="check">Check</button></div>`;
      const inp = $('input', body);
      submit = () => { if (done) return; const v = inp.value; if (!v.trim()) { inp.focus(); return; } inp.disabled = true; $('[data-act=check]', body).remove(); finish(checkTyped(q, v), v); };
      $('[data-act=check]', body).addEventListener('click', submit);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !done) { e.preventDefault(); e.stopPropagation(); submit(); } });
      mark = (g, ok) => { inp.value = g == null ? '' : g; inp.disabled = true; inp.classList.add(ok ? 'ok' : 'no'); };
      if (!opts.review && !opts.reviewOnly) setTimeout(() => inp.focus({ preventScroll: true }), 30);
    } else if (T === 'sort') {
      const items = shuffle(q.items.map((_, i) => i));
      const pickG = new Array(q.items.length).fill(-1);
      body.innerHTML = `<div class="sortitems mt2">${items.map((i) => { const it = q.items[i]; const what = it.text !== undefined ? `<span>${fmt(it.text)}</span>` : figHTML(Object.fromEntries(Object.entries(it).filter(([k]) => k !== 'g')), 0.85); return `<div class="sortitem" data-i="${i}"><div class="what">${what}</div><div class="seg">${q.groups.map((g, gi) => `<button data-g="${gi}">${fmt(g)}</button>`).join('')}</div></div>`; }).join('')}</div><div class="row mt2"><button class="btn btn-primary" data-act="check" disabled>Check</button></div>`;
      $$('.sortitem', body).forEach((el) => {
        const i = +el.dataset.i;
        $$('button', el).forEach((b) => b.addEventListener('click', () => { if (done) return; pickG[i] = +b.dataset.g; $$('button', el).forEach((x) => x.classList.toggle('on', x === b)); $('[data-act=check]', body).disabled = pickG.some((x) => x < 0); }));
      });
      submit = () => { if (done || pickG.some((x) => x < 0)) return; $('[data-act=check]', body).parentElement.remove(); finish(q.items.every((it, i) => it.g === pickG[i]), pickG.slice()); };
      $('[data-act=check]', body).addEventListener('click', submit);
      mark = (g) => $$('.sortitem', body).forEach((el) => { const i = +el.dataset.i; $$('button', el).forEach((b) => { const gi = +b.dataset.g; b.disabled = true; b.classList.remove('on'); if (gi === q.items[i].g) b.classList.add('right'); else if (gi === g[i]) b.classList.add('wrong'); }); });
    } else if (T === 'atoms') {
      // Tap atoms (or bonds) on the drawn structure. Coordinates come from tools/render.py (window.MOLXY).
      const xy = (window.MOLXY || {})[q.smiles];
      const bondsMode = q.target === 'bonds';
      const sel = new Set();
      const max = q.max || 0;
      let keysOk = [];
      if (xy && bondsMode) keysOk = xy.b.map((_, i) => i);
      else if (xy && Array.isArray(q.pick)) keysOk = q.pick.filter((i) => xy.a[i]);
      else if (xy) {
        const want = typeof q.pick === 'string' ? q.pick.split(',').map((x) => x.trim()) : null;
        const sym = atomSymbols(q.smiles);
        keysOk = xy.a.map((p, i) => (p && (!want || want.includes(sym[i])) ? i : -1)).filter((i) => i >= 0);
      }
      let over = '';
      if (xy && bondsMode) {
        for (const i of keysOk) { const [a, b] = xy.b[i], A = xy.a[a], B = xy.a[b]; if (A && B) over += `<line class="pkb" data-k="${i}" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" tabindex="0" role="button" aria-label="Bond ${i + 1}"/>`; }
      } else if (xy) {
        for (const i of keysOk) over += `<circle class="pkdot" cx="${xy.a[i][0]}" cy="${xy.a[i][1]}" r="1.6"/>`;
        for (const i of keysOk) over += `<circle class="pk" data-k="${i}" cx="${xy.a[i][0]}" cy="${xy.a[i][1]}" r="8.2" tabindex="0" role="button" aria-label="Atom ${i + 1}"/>`;
      }
      // small molecules get drawn bigger so the tap circles don't crowd each other
      const w0 = +(((window.MOLS || {})[q.smiles] || '').match(/width='([\d.]+)px'/) || [])[1] || 100;
      const molScale = opts.quick ? 1.4 : Math.min(3.4, Math.max(1.9, 280 / (w0 * 1.4)));
      const svg = window.FIG.molSVG(q.smiles, molScale).replace(/<\/svg>\s*$/, `<g class="pkl">${over}</g></svg>`);
      body.innerHTML = `<div class="pickwrap">${svg}</div><div class="row mt2"><span class="chip" data-role="count">${icon('target')} <span>0 selected</span></span><span class="grow"></span><button class="btn btn-ghost btn-sm" data-act="clear">Clear</button><button class="btn btn-primary" data-act="check">Check</button></div>`;
      const els = $$('.pk,.pkb', body);
      const byKey = new Map(els.map((e) => [+e.dataset.k, e]));
      const count = (n) => { const c = $('[data-role=count] span', body); if (c) c.textContent = `${n} selected`; };
      const sync = () => { byKey.forEach((e, k) => e.classList.toggle('on', sel.has(k))); count(sel.size); };
      const toggle = (k) => {
        if (done) return;
        if (sel.has(k)) sel.delete(k);
        else { if (max === 1) sel.clear(); else if (max && sel.size >= max) return; sel.add(k); }
        sync();
      };
      els.forEach((e) => {
        e.addEventListener('click', (ev) => { ev.stopPropagation(); toggle(+e.dataset.k); });
        e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); toggle(+e.dataset.k); } });
      });
      $('[data-act=clear]', body).addEventListener('click', () => { if (!done) { sel.clear(); sync(); } });
      submit = () => {
        if (done) return;
        if (!sel.size) { const c = $('[data-role=count]', body); c.classList.remove('anim-shake'); void c.offsetWidth; c.classList.add('anim-shake'); return; }
        const g = [...sel].sort((a, b) => a - b);
        finish(gradeAtoms(q, g), g);
      };
      $('[data-act=check]', body).addEventListener('click', submit);
      mark = (g) => {
        const picked = new Set(g || []);
        const want = atomsTarget(q, picked);
        byKey.forEach((e, k) => {
          e.classList.remove('on', 'ok', 'bad', 'miss');
          if (picked.has(k)) e.classList.add(want.has(k) ? 'ok' : 'bad');
          else if (want.has(k)) e.classList.add('miss');
          e.setAttribute('tabindex', '-1');
        });
        count(picked.size);
        $$('[data-act]', body).forEach((b) => b.remove());
      };
      if (opts.exam) mark = () => { byKey.forEach((e) => e.setAttribute('tabindex', '-1')); $$('[data-act]', body).forEach((b) => b.remove()); };
    }

    function answerHTML() {
      if (T === 'mcq') return isFigChoice(q.choices[q.answer]) ? 'Answer: the structure marked in green.' : `Answer: <b>${fmt(q.choices[q.answer])}</b>`;
      if (T === 'tf') return `Answer: <b>${q.answer ? 'True' : 'False'}</b>`;
      if (T === 'multi') return q.choices.some(isFigChoice) ? 'Answer: the choices marked in green.' : `Answer: <b>${q.answer.map((i) => fmt(q.choices[i])).join('; ')}</b>`;
      if (T === 'order') {
        if (q.choices.some(isFigChoice)) return `Right order (1 = ${fmt(q.ends[0])}):<div class="fig-row mt1" style="gap:.5rem 1rem">${q.choices.map((c, i) => `<span class="fig-cell">${choiceInner(c, 0.7)}<span class="fig-label">${i + 1}</span></span>`).join('')}</div>`;
        return `Right order: <b>${q.choices.map(fmt).join(' &gt; ')}</b> <span class="muted">(${fmt(q.ends[0])} first)</span>`;
      }
      if (T === 'type') return `Answer: <b>${fmt(String(q.answer[0]))}</b>${q.answer.length > 1 && q.kind === 'name' ? ` <span class="muted small">(also accepted: ${q.answer.slice(1).map((a) => fmt(String(a))).join(', ')})</span>` : ''}`;
      if (T === 'sort') return 'Right groups are marked in green.';
      if (T === 'atoms') {
        const n = q.grade === 'any' ? q.answer[0].length : q.answer.length, what = q.target === 'bonds' ? 'bond' : 'atom';
        return `Answer: <b>${q.grade === 'each' ? `one ${what} from each of ${n} sets` : plural(n, what)}</b>, circled in green${q.grade === 'each' ? ' (dashed = any one of these)' : ''}.`;
      }
      return '';
    }
    function showFeedback(ok) {
      const fb = $('.qfb', host);
      fb.innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}"><div class="fbhead"><span class="dot">${icon(ok ? 'check' : 'x')}</span>${ok ? pickPraise() : 'Not quite'}</div>${ok && T !== 'type' && T !== 'order' ? '' : `<div class="fbans">${answerHTML()}</div>`}<div class="fbwhy">${fmt(q.why)}</div></div>`;
    }
    if (opts.review !== undefined) {
      done = true;
      mark(opts.review, opts.reviewOk);
      $$('[data-act]', host).forEach((b) => { const row = b.parentElement; b.remove(); if (row && row.classList.contains('row') && !row.children.length) row.remove(); });
      $$('input', host).forEach((i) => (i.disabled = true));
      showFeedback(opts.reviewOk);
    }
    return {
      key(e) {
        if (done) return false;
        if (e.key === 'Enter' && submit) { e.preventDefault(); submit(); return true; }
        if (keys) keys(e);
        return true;
      },
      get done() { return done; },
    };
  }
  /** Shows an answer already given (mock final) without saying whether it is right, and locks the question. */
  function lockView(host, q, g) {
    const T = q.type;
    $$('[data-act]', host).forEach((b) => { const row = b.parentElement; b.remove(); if (row && row.classList.contains('row') && !row.children.length) row.remove(); });
    if (T === 'mcq') $$('.choice', host).forEach((b) => b.classList.toggle('sel', +b.dataset.i === g));
    if (T === 'tf') $$('.choice', host).forEach((b) => b.classList.toggle('sel', (b.dataset.v === '1') === g));
    if (T === 'multi') $$('.choice', host).forEach((b) => b.classList.toggle('sel', g.includes(+b.dataset.i)));
    if (T === 'order') $$('.ordrow', host).forEach((b) => { const r = g.indexOf(+b.dataset.i); b.classList.add('picked'); $('.rank', b).textContent = r + 1; });
    if (T === 'type') { const inp = $('input', host); inp.value = g; }
    if (T === 'sort') $$('.sortitem', host).forEach((el) => $$('button', el).forEach((b) => b.classList.toggle('on', +b.dataset.g === g[+el.dataset.i])));
    if (T === 'atoms') { $$('.pk,.pkb', host).forEach((e) => { e.classList.toggle('on', g.includes(+e.dataset.k)); e.setAttribute('tabindex', '-1'); }); const c = $('[data-role=count] span', host); if (c) c.textContent = `${g.length} selected`; }
    $$('button, input', host).forEach((b) => (b.disabled = true));
    host.style.pointerEvents = 'none';
  }

  // ── Tap-the-atoms grading ──────────────────────────────────────────────────────────────────
  function gradeAtoms(q, g) {
    const pick = new Set(g);
    const same = (arr) => arr.length === pick.size && arr.every((i) => pick.has(i));
    if (q.grade === 'any') return q.answer.some(same);
    if (q.grade === 'each') return pick.size === q.answer.length && q.answer.every((grp) => grp.filter((i) => pick.has(i)).length === 1);
    return same(q.answer);
  }
  /** What to circle as right, given the picks (the closest accepted set for grade any/each). */
  function atomsTarget(q, picked) {
    const hits = (s) => s.filter((i) => picked.has(i)).length;
    if (q.grade === 'any') return new Set(q.answer.reduce((best, s) => (hits(s) > hits(best) ? s : best), q.answer[0]));
    if (q.grade === 'each') return new Set(q.answer.flatMap((grp) => { const h = grp.filter((i) => picked.has(i)); return h.length === 1 ? h : grp; }));
    return new Set(q.answer);
  }
  /** Element symbol of each atom of a SMILES in SMILES order (enough for `pick: "C"` filters). */
  function atomSymbols(smi) {
    const out = [], re = /\[([A-Z][a-z]?|[a-z]{1,2})[^\]]*\]|Br|Cl|[BCNOPSFI]|[bcnops]/g;
    let m;
    while ((m = re.exec(smi))) { const t = m[1] || m[0]; out.push(t[0].toUpperCase() + t.slice(1)); }
    return out;
  }
  const PRAISE = ['Correct!', 'Nice!', 'Spot on!', 'Exactly.', 'Right!', 'Nailed it.'];
  const pickPraise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

  // ── Choosing questions ─────────────────────────────────────────────────────────────────────
  const mastery = (n) => { const p = chPool(n); if (!p.length) return 0; return p.reduce((s, q) => s + Math.min(3, Math.max(0, (itemOf(q.id) || { b: 0 }).b)) / 3, 0) / p.length; };
  function freshOrder(list) {
    // unseen first, easiest first, topics interleaved
    const byTopic = {};
    for (const q of shuffle(list).sort((a, b) => (a.level || 2) - (b.level || 2))) (byTopic[q.topic] = byTopic[q.topic] || []).push(q);
    const lanes = Object.values(byTopic);
    const out = [];
    while (lanes.some((l) => l.length)) for (const l of lanes) if (l.length) out.push(l.shift());
    return out;
  }
  function buildToday(n = 20) {
    const due = pool().filter(isDue).sort((a, b) => S.items[a.id].due - S.items[b.id].due).slice(0, 12);
    const chs = CH_ORDER.filter((c) => chPool(c).length).sort((a, b) => mastery(a) - mastery(b));
    const lanes = chs.map((c) => freshOrder(chPool(c).filter((q) => !seen(q))));
    const fresh = [];
    let li = 0;
    while (fresh.length < n - due.length && lanes.some((l) => l.length)) { const l = lanes[li % lanes.length]; if (l.length) fresh.push(l.shift()); li++; }
    let list = [...due, ...fresh];
    if (list.length < n) list.push(...shuffle(pool().filter((q) => !list.includes(q))).sort((a, b) => (itemOf(a.id) || { b: 0 }).b - (itemOf(b.id) || { b: 0 }).b).slice(0, n - list.length));
    return interleave(list.slice(0, n));
  }
  const interleave = (list) => { const out = []; const rest = list.slice(); while (rest.length) { const i = rest.findIndex((q) => !out.length || q.ch !== out[out.length - 1].ch); out.push(rest.splice(i < 0 ? 0 : i, 1)[0]); } return out; };
  function buildPractice(list, n = 10) {
    const due = list.filter(isDue);
    const fresh = freshOrder(list.filter((q) => !seen(q)));
    const old = shuffle(list.filter((q) => seen(q) && !isDue(q))).sort((a, b) => S.items[a.id].b - S.items[b.id].b);
    return [...due, ...fresh, ...old].slice(0, n);
  }
  function buildBoss(n) {
    const p = chPool(n);
    const by = (l) => shuffle(p.filter((q) => (q.level || 2) === l));
    let list = [...by(1).slice(0, 3), ...by(2).slice(0, 8), ...by(3).slice(0, 4)];
    if (list.length < 15) list.push(...shuffle(p.filter((q) => !list.includes(q))).slice(0, 15 - list.length));
    return shuffle(list).slice(0, 15);
  }
  // Mock final: 20 questions, 2 points each, spread like the past finals.
  const EXAM_SPLIT = { 1: 2, 2: 1, 3: 1, 4: 3, 5: 3, 6: 3, 7: 2, 8: 3, 14: 2 };
  function buildExam() {
    const out = [];
    for (const c of CH_ORDER) {
      const p = chPool(c);
      const pref = shuffle(p.filter((q) => (q.level || 2) >= 2)).sort((a, b) => (isOrig(b) ? 1 : 0) - (isOrig(a) ? 1 : 0));
      const used = new Set();
      for (const q of [...pref, ...shuffle(p)]) {
        if (out.filter((x) => x.ch === c).length >= EXAM_SPLIT[c]) break;
        if (out.includes(q) || used.has(q.topic)) continue;
        used.add(q.topic); out.push(q);
      }
    }
    while (out.length < 20) { const extra = shuffle(pool().filter((q) => !out.includes(q)))[0]; if (!extra) break; out.push(extra); }
    return out.sort((a, b) => CH_ORDER.indexOf(a.ch) - CH_ORDER.indexOf(b.ch)).slice(0, 20);
  }

  // ── Shell ──────────────────────────────────────────────────────────────────────────────────
  const NAV = [
    { href: '#/', label: 'Today', icon: 'house', on: (r) => r === '' },
    { href: '#/chapters', label: 'Chapters', icon: 'book-open', on: (r) => r.startsWith('chapters') || r.startsWith('ch/') },
    { href: '#/exam', label: 'Mock final', icon: 'graduation-cap', on: (r) => r.startsWith('exam') },
    { href: '#/games', label: 'Games', icon: 'gamepad-2', on: (r) => r.startsWith('games') },
    { href: '#/progress', label: 'Progress', icon: 'chart-column', on: (r) => r.startsWith('progress') },
    { href: '#/settings', label: 'Settings', icon: 'settings', on: (r) => r.startsWith('settings') },
  ];
  function shell(route, inner) {
    keyHandler = null;
    const nav = NAV.map((n) => `<a href="${n.href}" class="${n.on(route) ? 'on' : ''}" ${n.on(route) ? 'aria-current="page"' : ''}>${icon(n.icon)}${n.label}</a>`).join('');
    app().innerHTML = `<header class="topbar"><div class="in"><a class="logo" href="#/"><span class="logomark">${icon('flask-conical')}</span>CHM 215</a><nav class="nav" aria-label="Main">${nav}</nav></div></header><main class="page">${inner}</main><footer class="foot">Questions from the CHM 215 slides and past papers (Dr. Imad Abu-Yousef). Progress is saved in this browser.</footer><nav class="tabbar" aria-label="Main"><div class="in">${nav}</div></nav>`;
  }
  function onlyOrigBanner() {
    if (!S.settings.onlyOrig) return '';
    return `<div class="banner mt2">${icon('funnel')}<span class="grow">Only questions taken from the slides and past papers are on (${pool().length} of ${ALL.length}).</span><a class="btn btn-ghost btn-sm" href="#/settings">Change</a></div>`;
  }

  // ── Today ──────────────────────────────────────────────────────────────────────────────────
  function pToday() {
    const L = levelFor(S.xp), st = streakNow();
    const due = pool().filter(isDue).length, fresh = pool().filter((q) => !seen(q)).length;
    const mist = S.mistakes.filter((id) => BY_ID.has(id) && (!S.settings.onlyOrig || isOrig(BY_ID.get(id)))).length;
    const lastExam = S.exams[S.exams.length - 1];
    shell('', `
      <div class="row between anim-in">
        <div><p class="eyebrow">${icon('flask-conical')} CHM 215 · Final exam prep</p><h1 class="h1 mt1">Ready to <span class="text-gradient">practise</span>?</h1></div>
        <div class="row" style="gap:.75rem">
          <span class="chip ${st.n ? 'hot' : 'muted'}" title="Daily streak">${icon('flame', st.n ? 'flicker' : '')} ${st.n} day${st.n === 1 ? '' : 's'}</span>
          ${ring(L.into / L.span, 58, 6, `<b class="display" style="font-size:18px">${L.level}</b><span class="xs faint" style="font-weight:700">LVL</span>`)}
        </div>
      </div>
      ${onlyOrigBanner()}
      <section class="glow-card pad-lg mt3 anim-in cat-brand">
        <p class="eyebrow">${icon('calendar')} Today's session</p>
        <h2 class="h2 mt1">20 questions across the syllabus</h2>
        <p class="muted" style="margin:.4rem 0 0">Reviews that are due come first, then new questions from your weakest chapters. Misses come back a few questions later.</p>
        <div class="row mt2"><span class="chip">${icon('rotate-ccw')} ${due} due</span><span class="chip">${icon('sparkles')} ${fresh} new left</span><span class="chip goldc">${icon('zap')} ${S.xp} XP</span></div>
        <div class="row mt3"><a class="btn btn-primary btn-lg" href="#/play/today">${icon('play')} Start session</a></div>
      </section>
      <div class="grid3 mt2">
        <a class="card pad cat-brand" href="#/exam"><div class="row"><span class="icon-grad sm" style="background-image:linear-gradient(135deg,#8b7bff,#ff63a5)">${icon('graduation-cap')}</span><b class="h3 grow">Mock final</b>${icon('chevron-right', 'faint')}</div><p class="muted small" style="margin:.5rem 0 0">20 questions × 2 points, spread like the real finals.${lastExam ? ` Last: ${lastExam.score}/${lastExam.max}.` : ''}</p></a>
        <a class="card pad" style="--cat:var(--gold)" href="#/blitz"><div class="row"><span class="icon-grad sm" style="background-image:linear-gradient(135deg,#ffc54d,#ff8a3d)">${icon('zap')}</span><b class="h3 grow">Blitz</b>${icon('chevron-right', 'faint')}</div><p class="muted small" style="margin:.5rem 0 0">60 seconds of quick questions. Every 3 in a row raises your multiplier.${S.blitz.best ? ` Best ${S.blitz.best}.` : ''}</p></a>
        <a class="card pad" style="--cat:var(--bad)" href="#/play/gym"><div class="row"><span class="icon-grad sm" style="background-image:linear-gradient(135deg,#ff5c7c,#ff8a3d)">${icon('dumbbell')}</span><b class="h3 grow">Mistakes Gym</b>${icon('chevron-right', 'faint')}</div><p class="muted small" style="margin:.5rem 0 0">${mist ? `${plural(mist, 'mistake')} to put right.` : 'Nothing to fix yet. Misses land here.'}</p></a>
      </div>
      <section class="sect"><div class="secthead"><h2 class="h2">Chapters</h2><a class="btn btn-ghost btn-sm" href="#/chapters">All ${icon('chevron-right')}</a></div>${chapterGrid()}</section>
      <section class="sect"><div class="secthead"><h2 class="h2">Games</h2><a class="btn btn-ghost btn-sm" href="#/games">All ${icon('chevron-right')}</a></div><div class="grid3">${GAMES.map((g) => `<a class="card pad" style="--cat:${g.tone}" href="#/game/${g.id}"><div class="row"><span class="icon-grad sm" style="background-image:linear-gradient(135deg,${g.from},${g.to})">${icon(g.icon)}</span><span class="grow"><b>${g.title}</b><br><span class="muted small">${g.short}</span></span></div></a>`).join('')}</div></section>`);
  }
  function chapterGrid() {
    return `<div class="grid3">${CH_ORDER.map((n) => {
      const p = chPool(n), m = mastery(n), done = p.filter(seen).length;
      const boss = S.bosses[n] && S.bosses[n].passed;
      return `<a class="card pad ch-${n}" href="#/ch/${n}"><div class="row"><span class="icon-tile">${n}</span><span class="grow"><b style="display:block;line-height:1.25">${esc(CH_INFO[n].short)}</b><span class="muted xs">${esc(chTitle(n))}</span></span>${boss ? `<span class="gold" title="Boss beaten">${icon('crown')}</span>` : ''}</div><div class="mt2">${bar(m)}</div><div class="row between xs muted mt1"><span>${done}/${p.length} seen</span><span>${Math.round(m * 100)}% learned</span></div></a>`;
    }).join('')}</div>`;
  }

  // ── Chapters ───────────────────────────────────────────────────────────────────────────────
  function pChapters() {
    shell('chapters', `<div class="pagehead"><span class="icon-solid cat-brand">${icon('book-open')}</span><div><h1 class="h1">Chapters</h1><p>Every chapter on the final. Practise a whole chapter or one topic, read its cheat sheet, and beat its boss.</p></div></div>${onlyOrigBanner()}<div class="mt3">${chapterGrid()}</div>`);
  }
  function pChapter(n) {
    if (!CH_INFO[n]) return pChapters();
    const p = chPool(n), topics = chTopics(n).length ? chTopics(n) : [...new Set(p.map((q) => q.topic))];
    const boss = S.bosses[n] || {};
    const notes = BANK.notes[n] || [];
    shell('ch/', `<div class="ch-${n}">
      <a class="btn btn-ghost btn-sm" href="#/chapters" style="margin-left:-.6rem">${icon('arrow-right', '')} All chapters</a>
      <div class="pagehead mt1"><span class="icon-solid" style="font-family:'Bricolage Grotesque';font-size:1.5rem;font-weight:800">${n}</span><div><p class="eyebrow catc">Chapter ${n}</p><h1 class="h1">${esc(chTitle(n))}</h1><p>${plural(p.length, 'question')} · ${Math.round(mastery(n) * 100)}% learned${boss.passed ? ' · boss beaten' : ''}</p></div></div>
      ${onlyOrigBanner()}
      <div class="row mt3"><a class="btn btn-cat btn-lg" href="#/play/ch/${n}">${icon('play')} Practise chapter</a><a class="btn btn-secondary btn-lg" href="#/boss/${n}">${icon('crown')} Chapter boss${boss.best ? ` · best ${boss.best}/15` : ''}</a></div>
      <section class="sect"><div class="secthead"><h2 class="h2">Topics</h2></div><div class="list">${topics.map((t, i) => {
        const tp = p.filter((q) => q.topic === t); if (!tp.length) return '';
        const tm = tp.reduce((s, q) => s + Math.min(3, Math.max(0, (itemOf(q.id) || { b: 0 }).b)) / 3, 0) / tp.length;
        return `<a class="li" href="#/play/topic/${n}/${i}"><span class="grow"><b>${esc(t)}</b><span class="muted small"> · ${tp.length}</span><div class="mt1">${bar(tm)}</div></span>${icon('play', 'catc')}</a>`;
      }).join('')}</div></section>
      ${notes.length ? `<section class="sect"><div class="secthead"><h2 class="h2">Cheat sheet</h2></div><div class="card pad notes">${notes.map((s) => `<h3>${fmt(s.h)}</h3><ul>${(s.li || []).map((l) => `<li>${fmt(l)}</li>`).join('')}</ul>`).join('')}</div></section>` : ''}
    </div>`);
    const back = $('.btn-ghost .ico'); if (back) back.style.transform = 'rotate(180deg)';
  }

  // ── Session player (Today, chapter, topic, gym, boss) ──────────────────────────────────────
  function runSession(cfg) {
    // cfg: { title, icon, cat, list, purpose, retest, kind, onFinish(result) , again }
    const queue = cfg.list.map((q) => ({ q, purpose: cfg.purpose }));
    if (!queue.length) return emptyState(cfg);
    let i = 0, right = 0, answered = 0, xp = 0;
    const misses = [], retested = new Set();
    const total0 = queue.length;
    keyHandler = null;
    app().innerHTML = `<div class="${cfg.cat || 'cat-brand'}"><header class="playbar"><div class="in"><a class="iconbtn" href="${cfg.leave || '#/'}" aria-label="Leave">${icon('x')}</a><span class="title grow">${icon(cfg.icon, 'catc')}<span>${esc(cfg.title)}</span></span><span class="chip goldc tabular" id="pxp">${icon('zap')} 0</span></div><div style="max-width:44rem;margin:0 auto;padding:0 1rem 10px"><div class="track md"><div class="fill fill-brand" id="pbar" style="width:0"></div></div></div></header><main class="playpage"><div class="card qcard anim-in" id="qcard" style="position:relative"></div><div class="continue" id="cont"></div></main></div>`;
    const next = () => {
      if (i >= queue.length) return finish();
      const { q, purpose } = queue[i];
      $('#pbar').style.width = `${(i / queue.length) * 100}%`;
      const card = $('#qcard');
      card.classList.remove('anim-in'); void card.offsetWidth; card.classList.add('anim-in');
      $('#cont').innerHTML = cfg.skippable === false ? '' : `<button class="btn btn-ghost" id="skip">I don't know ${icon('skip-forward')}</button>`;
      let view;
      const answered1 = (ok) => {
        answered++; if (ok) right++;
        const gained = record(q, ok, purpose, q.type === 'type');
        xp += gained;
        sound(ok ? 'ok' : 'no');
        $('#pxp').innerHTML = `${icon('zap')} ${xp}`;
        if (gained) { const f = document.createElement('span'); f.className = 'xpfloat'; f.textContent = `+${gained} XP`; card.appendChild(f); setTimeout(() => f.remove(), 1200); }
        if (!ok) {
          misses.push(q);
          if (cfg.retest && !retested.has(q.id)) { retested.add(q.id); queue.splice(Math.min(queue.length, i + 4), 0, { q, purpose: 'retest' }); }
        }
        $('#cont').innerHTML = `<button class="btn ${ok ? 'btn-good' : 'btn-primary'} btn-lg" id="go">Continue ${icon('arrow-right')}</button>`;
        $('#go').addEventListener('click', go);
        keyHandler = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
        setTimeout(() => { const g = $('#go'); if (g) g.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
      };
      const go = () => { i++; window.scrollTo({ top: 0 }); next(); };
      view = renderQuestion(card, q, { onAnswer: answered1 });
      keyHandler = (e) => view.key(e);
      const sk = $('#skip');
      if (sk) sk.addEventListener('click', () => { if (!view.done) { view = renderQuestion(card, q, { review: null, reviewOk: false }); answered1(false); } });
    };
    const finish = () => {
      keyHandler = null;
      $('#pbar').style.width = '100%';
      sound('done');
      const pct = answered ? right / answered : 0;
      const res = { right, answered, xp, misses, pct, total: total0 };
      const extraHTML = cfg.onFinish ? cfg.onFinish(res) || '' : '';
      save();
      $('#cont').innerHTML = '';
      $('#qcard').outerHTML = `<div class="glow-card pad-lg center anim-in" style="position:relative">${pct >= 0.8 ? confetti() : ''}<p class="eyebrow">${icon(cfg.icon, 'catc')} ${esc(cfg.title)}</p><p class="display text-gradient tabular" style="font-size:4.5rem;font-weight:800;line-height:1.05;margin:.4rem 0 0">${right}<span class="faint" style="font-size:2.2rem">/${answered}</span></p><p class="muted" style="margin:.2rem 0 0;font-weight:600">answered right</p><div class="row mt2" style="justify-content:center"><span class="chip goldc">${icon('zap')} +${xp} XP</span><span class="chip ${streakNow().n ? 'hot' : 'muted'}">${icon('flame')} ${streakNow().n}-day streak</span></div>${extraHTML}<div class="row mt3" style="justify-content:center">${cfg.again ? `<a class="btn btn-primary btn-lg" href="${cfg.again}" id="again">${icon('rotate-ccw')} Another round</a>` : ''}<a class="btn btn-secondary btn-lg" href="${cfg.leave || '#/'}">Done</a></div></div>${misses.length ? `<section class="card pad mt2"><h2 class="h3">To review</h2><div class="list mt1">${[...new Map(misses.map((q) => [q.id, q])).values()].map((q) => `<div class="li ch-${q.ch}" style="display:block">${chChip(q.ch)} <span class="small muted">${esc(q.topic)}</span><div style="font-weight:600;margin-top:.3rem">${fmt(q.q)}</div><div class="small mt1">${fmt(q.why)}</div></div>`).join('')}</div></section>` : ''}`;
      const ag = $('#again'); if (ag) ag.addEventListener('click', (e) => { e.preventDefault(); route(true); });
    };
    next();
  }
  function emptyState(cfg) {
    shell('', `<div class="glow-card pad-lg center ${cfg.cat || 'cat-brand'}"><span class="icon-grad lg anim-spring" style="background-image:linear-gradient(135deg,var(--brand),var(--brand-2))">${icon(cfg.icon)}</span><h1 class="h2 mt2">${esc(cfg.emptyTitle || 'Nothing here yet')}</h1><p class="muted">${esc(cfg.emptyText || 'Try another mode.')}</p><a class="btn btn-primary mt2" href="#/">Back to Today</a></div>`);
  }
  function pPlay(parts) {
    const [kind, a, b] = parts;
    if (kind === 'today') return runSession({ title: "Today's session", icon: 'calendar', list: buildToday(20), purpose: 'learn', retest: true, again: '#/play/today' });
    if (kind === 'ch') { const n = +a; return runSession({ title: `Ch ${n} · ${CH_INFO[n].short}`, icon: CH_INFO[n].icon, cat: `ch-${n}`, list: buildPractice(chPool(n), 10), purpose: 'learn', retest: true, leave: `#/ch/${n}`, again: `#/play/ch/${n}` }); }
    if (kind === 'topic') { const n = +a, t = (chTopics(n).length ? chTopics(n) : [...new Set(chPool(n).map((q) => q.topic))])[+b]; return runSession({ title: `Ch ${n} · ${t}`, icon: CH_INFO[n].icon, cat: `ch-${n}`, list: buildPractice(chPool(n).filter((q) => q.topic === t), 10), purpose: 'learn', retest: true, leave: `#/ch/${n}`, again: `#/play/topic/${n}/${b}` }); }
    if (kind === 'gym') {
      const list = shuffle(S.mistakes.map((id) => BY_ID.get(id)).filter((q) => q && (!S.settings.onlyOrig || isOrig(q)))).slice(0, 15);
      return runSession({ title: 'Mistakes Gym', icon: 'dumbbell', list, purpose: 'gym', retest: true, again: '#/play/gym', emptyTitle: 'No mistakes to fix', emptyText: 'Questions you miss land here. Get them right in the gym to clear them.', onFinish: () => `<p class="muted small mt2">${plural(S.mistakes.length, 'mistake')} left.</p>` });
    }
    return pToday();
  }
  function pBoss(n) {
    n = +n; if (!CH_INFO[n]) return pChapters();
    const list = buildBoss(n);
    runSession({
      title: `Ch ${n} boss`, icon: 'crown', cat: `ch-${n}`, list, purpose: 'boss', retest: false, skippable: true, leave: `#/ch/${n}`, again: `#/boss/${n}`,
      onFinish: (r) => {
        const pass = r.right / Math.max(1, list.length) >= 0.8;
        const b = S.bosses[n] || { best: 0, passed: false };
        const first = pass && !b.passed;
        b.best = Math.max(b.best, r.right); b.passed = b.passed || pass; S.bosses[n] = b;
        if (first) { addXP(XP.bossPass); r.xp += XP.bossPass; }
        checkAchievements(); save();
        return `<p class="mt2" style="font-weight:700">${pass ? `<span class="good">${icon('crown')} Boss beaten!</span>${first ? ` +${XP.bossPass} XP badge bonus.` : ''}` : `<span class="muted">${Math.ceil(list.length * 0.8)} right wins the badge. Try again!</span>`}</p>`;
      },
    });
  }

  // ── Blitz ──────────────────────────────────────────────────────────────────────────────────
  const comboMult = (c) => Math.min(3, 1 + Math.floor(c / 3) * 0.5);
  function pBlitz() {
    const quick = pool().filter((q) => q.type === 'mcq' || q.type === 'tf');
    const seenQ = quick.filter(seen);
    const src = seenQ.length >= 25 ? seenQ : quick.filter((q) => (q.level || 2) <= 2).concat(seenQ);
    keyHandler = null;
    app().innerHTML = `<div style="--cat:var(--gold)"><header class="playbar"><div class="in"><a class="iconbtn" href="#/" aria-label="Leave">${icon('x')}</a><span class="title grow">${icon('zap', 'catc')}<span>Blitz</span></span></div></header><main class="playpage" id="bz"></main></div>`;
    $('#bz').innerHTML = `<div class="glow-card pad-lg center"><span class="icon-grad lg anim-spring" style="background-image:linear-gradient(135deg,#ffc54d,#ff8a3d)">${icon('zap')}</span><h1 class="display mt2" style="font-size:3rem;font-weight:800">Blitz</h1><p class="muted" style="max-width:28rem;margin:.6rem auto 0">60 seconds of quick questions${seenQ.length >= 25 ? ' on questions you have already met' : ''}. Answer fast: every 3 right in a row raises your multiplier, up to ×3. A miss resets it.</p><div class="row mt2" style="justify-content:center"><span class="chip">${icon('timer')} 60 seconds</span><span class="chip">${icon('flame')} Combo up to ×3</span><span class="chip">${icon('shield')} Doesn't change your reviews</span></div><button class="btn btn-primary btn-lg mt3" id="bzgo">${icon('play')} Start</button></div>`;
    $('#bzgo').addEventListener('click', () => start());
    keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); start(); } };
    function start() {
      const deck = shuffle(src);
      let k = 0, score = 0, combo = 0, best = 0, right = 0, answered = 0;
      const misses = [];
      const end = performance.now() + 60000;
      $('#bz').innerHTML = `<div class="row between" style="margin-bottom:.8rem"><div><b class="display tabular text-gradient" id="bzs" style="font-size:2.4rem;font-weight:800">0</b> <span class="xs faint" style="font-weight:700;text-transform:uppercase;letter-spacing:.08em">points</span></div><span class="chip muted" id="bzc">${icon('zap')} 0 in a row</span><span id="bzr"></span></div><div class="track lg"><div class="fill fill-gold" id="bzt" style="width:100%;transition:none"></div></div><div class="card qcard mt2" id="bzq" style="transition:box-shadow .2s"></div>`;
      let timer = null, locked = false;
      const tick = () => {
        const left = Math.max(0, end - performance.now());
        $('#bzt').style.width = `${(left / 60000) * 100}%`;
        $('#bzr').innerHTML = ring(left / 60000, 46, 5, `<b class="tabular" style="font-size:14px">${Math.ceil(left / 1000)}</b>`, left < 10000 ? 'cat' : 'brand');
        if (left <= 0) { clearInterval(timer); over(); }
      };
      timer = setInterval(tick, 200); tick();
      const show = () => {
        if (end - performance.now() <= 0) return;
        const q = deck[k++ % deck.length];
        locked = false;
        const card = $('#bzq');
        const v = renderQuestion(card, q, {
          quick: true, onAnswer: (ok) => {
            if (locked) return; locked = true;
            answered++;
            if (ok) { right++; score += Math.round(10 * comboMult(combo)); combo++; best = Math.max(best, combo); } else { combo = 0; misses.push(q); }
            sound(ok ? 'ok' : 'no');
            card.classList.add(ok ? 'flashring-ok' : 'flashring-no');
            $('#bzs').textContent = score;
            $('#bzc').className = `chip ${combo >= 3 ? 'hot' : 'muted'}`;
            $('#bzc').innerHTML = `${icon(combo >= 3 ? 'flame' : 'zap', combo >= 3 ? 'flicker' : '')} ${combo >= 3 ? `×${comboMult(combo)} · ` : ''}${combo} in a row`;
            setTimeout(() => { card.classList.remove('flashring-ok', 'flashring-no'); show(); }, ok ? 450 : 1100);
          },
        });
        keyHandler = (e) => v.key(e);
      };
      show();
      function over() {
        keyHandler = null;
        const xp = Math.min(XP.blitzCap, Math.floor(score / 20));
        const newBest = score > S.blitz.best;
        S.blitz.best = Math.max(S.blitz.best, score); S.blitz.combo = Math.max(S.blitz.combo, best);
        touchStreak(); addXP(xp); checkAchievements(); save(); sound('done');
        $('#bz').innerHTML = `<div class="glow-card pad-lg center anim-in" style="position:relative">${newBest && score ? confetti() : ''}<p class="eyebrow">${icon('zap', 'catc')} Blitz</p><p class="display text-gradient tabular" style="font-size:4.5rem;font-weight:800;line-height:1.05;margin:.4rem 0 0">${score}</p><p class="muted" style="margin:.2rem 0 0;font-weight:600">points</p><div class="stats mt2" style="max-width:26rem;margin-left:auto;margin-right:auto"><div class="stat"><b>${right}/${answered}</b><span>right</span></div><div class="stat"><b class="flame">${best}</b><span>best combo</span></div></div><div class="row mt2" style="justify-content:center">${newBest ? `<span class="chip hot">${icon('trophy')} New personal best!</span>` : `<span class="chip muted">${icon('trophy')} Best: ${S.blitz.best}</span>`}<span class="chip goldc">${icon('zap')} +${xp} XP</span></div><div class="row mt3" style="justify-content:center"><button class="btn btn-primary btn-lg" id="bzagain">${icon('rotate-ccw')} Play again</button><a class="btn btn-secondary btn-lg" href="#/">Done</a></div></div>${misses.length ? `<section class="card pad mt2"><h2 class="h3">Missed</h2><div class="list mt1">${misses.map((q) => `<div class="li" style="display:block">${chChip(q.ch)}<div style="font-weight:600;margin-top:.3rem">${fmt(q.q)}</div><div class="small mt1">${fmt(q.why)}</div></div>`).join('')}</div></section>` : ''}`;
        $('#bzagain').addEventListener('click', start);
      }
    }
  }

  // ── Mock final ─────────────────────────────────────────────────────────────────────────────
  function pExam() {
    const hist = S.exams.slice(-5).reverse();
    shell('exam', `<div class="pagehead"><span class="icon-solid cat-brand">${icon('graduation-cap')}</span><div><h1 class="h1">Mock final</h1><p>20 questions worth 2 points each, spread over the chapters the way the S21 and U21 finals were. No feedback until you hand it in; then you see every answer with the reason.</p></div></div>${onlyOrigBanner()}
      <div class="glow-card pad-lg mt3 cat-brand"><div class="row"><span class="chip">${icon('list-checks')} 20 questions</span><span class="chip">${icon('target')} 40 points</span><span class="chip">${icon('clock')} Clock runs, no limit</span></div><p class="muted small mt2">Per chapter: ${CH_ORDER.map((c) => `Ch ${c} ×${EXAM_SPLIT[c]}`).join(' · ')}</p><button class="btn btn-primary btn-lg mt2" id="exgo">${icon('play')} Start the mock final</button></div>
      ${hist.length ? `<section class="sect"><h2 class="h2">Past attempts</h2><div class="list mt2">${hist.map((e) => `<div class="li"><span class="grow"><b>${e.score}/${e.max}</b> <span class="muted small">· ${Math.round((e.score / e.max) * 100)}% · ${esc(e.date)} · ${Math.round(e.secs / 60)} min</span></span>${e.score / e.max >= 0.7 ? `<span class="chip goodc">${icon('check')} Pass</span>` : ''}</div>`).join('')}</div></section>` : ''}`);
    $('#exgo').addEventListener('click', () => runExam(buildExam()));
  }
  function runExam(qs) {
    const given = new Array(qs.length).fill(undefined), oks = new Array(qs.length).fill(false);
    let cur = 0; const t0 = Date.now();
    keyHandler = null;
    app().innerHTML = `<div class="cat-brand"><header class="playbar"><div class="in"><button class="iconbtn" id="exleave" aria-label="Leave">${icon('x')}</button><span class="title grow">${icon('graduation-cap', 'catc')}<span>Mock final</span></span><span class="chip tabular" id="exclock">${icon('clock')} 0:00</span></div></header><main class="playpage"><div class="examnav" id="exnav"></div><div class="card qcard mt2" id="exq"></div><div class="continue" id="excont"></div></main></div>`;
    const clock = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); const el = $('#exclock'); if (!el) return clearInterval(clock); el.innerHTML = `${icon('clock')} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 1000);
    $('#exleave').addEventListener('click', () => { if (confirm('Leave the mock final? This attempt will not be saved.')) { clearInterval(clock); location.hash = '#/exam'; } });
    const nav = () => { $('#exnav').innerHTML = qs.map((q, i) => `<button class="${given[i] !== undefined ? 'done' : ''} ${i === cur ? 'cur' : ''}" data-i="${i}">${i + 1}</button>`).join(''); $$('#exnav button').forEach((b) => b.addEventListener('click', () => { cur = +b.dataset.i; show(); })); };
    const show = () => {
      nav();
      const q = qs[cur];
      const host = $('#exq');
      host.innerHTML = `<p class="eyebrow">Question ${cur + 1} of ${qs.length} · 2 points</p><div id="exqi"></div>`;
      let v;
      if (given[cur] !== undefined) {
        v = renderQuestion($('#exqi', host), q, { exam: true, noMeta: true });
        lockView($('#exqi', host), q, given[cur]);
        v = null;
        host.insertAdjacentHTML('beforeend', '<p class="muted small mt2">Answer locked in.</p>');
      } else {
        v = renderQuestion($('#exqi', host), q, { exam: true, noMeta: true, onAnswer: (ok, g) => { given[cur] = g; oks[cur] = ok; nav(); setTimeout(() => { const nx = given.findIndex((x, i) => x === undefined && i > cur); const any = given.findIndex((x) => x === undefined); if (nx >= 0 || any >= 0) { cur = nx >= 0 ? nx : any; show(); } else show(); }, 350); } });
      }
      keyHandler = (e) => { if (v && v.key(e)) return; if (e.key === 'ArrowRight' && cur < qs.length - 1) { cur++; show(); } if (e.key === 'ArrowLeft' && cur > 0) { cur--; show(); } };
      const left = given.filter((x) => x === undefined).length;
      $('#excont').innerHTML = `<button class="btn btn-ghost" id="exprev" ${cur === 0 ? 'disabled' : ''}>Back</button><button class="btn btn-secondary" id="exnext" ${cur === qs.length - 1 ? 'disabled' : ''}>Skip for now</button><button class="btn btn-primary" id="exend">${left ? `Hand in (${left} blank)` : 'Hand in'}</button>`;
      $('#exprev').addEventListener('click', () => { cur--; show(); });
      $('#exnext').addEventListener('click', () => { cur++; show(); });
      $('#exend').addEventListener('click', () => { if (left && !confirm(`${plural(left, 'question is', 'questions are')} still blank. Hand in anyway?`)) return; clearInterval(clock); grade(); });
    };
    const grade = () => {
      keyHandler = null;
      let score = 0;
      qs.forEach((q, i) => { const ok = given[i] !== undefined && oks[i]; if (ok) score += 2; record(q, ok, 'exam'); });
      const secs = Math.round((Date.now() - t0) / 1000), max = qs.length * 2;
      S.exams.push({ date: today(), score, max, secs }); checkAchievements(); save(); sound('done');
      const byCh = CH_ORDER.map((c) => { const idx = qs.map((q, i) => (q.ch === c ? i : -1)).filter((i) => i >= 0); return { c, n: idx.length, r: idx.filter((i) => given[i] !== undefined && oks[i]).length }; }).filter((x) => x.n);
      app().innerHTML = `<div class="cat-brand"><header class="playbar"><div class="in"><a class="iconbtn" href="#/exam" aria-label="Close">${icon('x')}</a><span class="title grow">${icon('graduation-cap', 'catc')}<span>Mock final · results</span></span></div></header><main class="playpage">
        <div class="glow-card pad-lg center anim-in" style="position:relative">${score / max >= 0.8 ? confetti() : ''}<p class="eyebrow">Your score</p><p class="display text-gradient tabular" style="font-size:4.5rem;font-weight:800;line-height:1.05;margin:.4rem 0 0">${score}<span class="faint" style="font-size:2.2rem">/${max}</span></p><p class="muted" style="margin:.2rem 0 0;font-weight:600">${Math.round((score / max) * 100)}% in ${Math.floor(secs / 60)} min ${secs % 60} s</p>
        <div class="list mt3" style="text-align:left">${byCh.map((x) => `<div class="li ch-${x.c}">${chChip(x.c)}<span class="grow small">${esc(CH_INFO[x.c].short)}</span><b class="tabular">${x.r}/${x.n}</b></div>`).join('')}</div>
        <div class="row mt3" style="justify-content:center"><button class="btn btn-primary btn-lg" id="exagain">${icon('rotate-ccw')} New mock final</button><a class="btn btn-secondary btn-lg" href="#/">Done</a></div></div>
        <h2 class="h2 mt4">Every question</h2><div id="exrev"></div></main></div>`;
      $('#exagain').addEventListener('click', () => runExam(buildExam()));
      const rev = $('#exrev');
      qs.forEach((q, i) => {
        const box = document.createElement('div'); box.className = 'card qcard mt2';
        rev.appendChild(box);
        box.innerHTML = `<p class="eyebrow">Q${i + 1} · ${given[i] === undefined ? '<span class="bad">blank</span>' : oks[i] ? '<span class="good">2/2</span>' : '<span class="bad">0/2</span>'}</p><div></div>`;
        renderQuestion(box.lastElementChild, q, given[i] === undefined ? { review: null, reviewOk: false } : { review: given[i], reviewOk: oks[i] });
      });
    };
    show();
  }

  // ── Games ──────────────────────────────────────────────────────────────────────────────────
  const GAMES = [
    { id: 'run', title: 'Synthesis Run', short: 'Reagent by reagent to the target', pitch: 'Get from the starting material to the target, one reagent at a time, like the "show how this conversion can be carried out" questions. Three routes; no wrong turns for three stars.', icon: 'route', tone: 'var(--c2)', from: '#2dd4bf', to: '#0ea5e9' },
    { id: 'faceoff', title: 'Face-off', short: 'Which one wins? Ten rounds', pitch: 'Two compounds, one question: which boils higher, which is more acidic, which reacts faster? Ten rounds.', icon: 'swords', tone: 'var(--flame)', from: '#ff8a3d', to: '#ff5c7c' },
    { id: 'stack', title: 'Stack', short: 'Build the scale, three lives', pitch: 'Slot each acid into its place on the pKa scale, one card at a time. Three lives.', icon: 'layers', tone: 'var(--gold)', from: '#ffc54d', to: '#ff8a3d' },
    { id: 'sort', title: 'Sort Rush', short: 'Sort them against the clock', pitch: 'Aromatic, antiaromatic or nonaromatic? SN1 or SN2? Sort as many as you can in 60 seconds. Every 3 in a row raises your multiplier.', icon: 'list-checks', tone: 'var(--brand)', from: '#8b7bff', to: '#ff63a5' },
  ];
  const gameMeta = (id) => GAMES.find((g) => g.id === id);
  const REC = { run: (r) => `Best ${r.best}/9 stars`, faceoff: (r) => `Best ${r.best}/10 rounds`, stack: (r) => `Best ${r.best} cards`, sort: (r) => `Best ${r.best} points` };
  function pGames() {
    shell('games', `<div class="pagehead"><span class="icon-grad" style="background-image:linear-gradient(135deg,var(--brand),var(--brand-2));box-shadow:0 4px 0 var(--brand-deep)">${icon('gamepad-2')}</span><div><h1 class="h1">Games</h1><p>Four ways to play with the chemistry. They earn XP and never change your review schedule.</p></div></div>
      <div class="grid2 mt3">${GAMES.map((g) => { const r = S.games[g.id]; return `<a class="card gamecard" style="--cat:${g.tone}" href="#/game/${g.id}"><span class="blob" style="background-image:linear-gradient(135deg,${g.from},${g.to})"></span><div class="row between" style="align-items:flex-start"><span class="icon-grad" style="background-image:linear-gradient(135deg,${g.from},${g.to})">${icon(g.icon)}</span>${icon('chevron-right', 'faint')}</div><h2 class="h2 mt2">${g.title}</h2><p class="muted small grow" style="margin:.3rem 0 0">${g.pitch}</p><div class="row mt2">${r ? `<span class="chip">${icon('trophy', 'gold')} ${REC[g.id](r)}</span><span class="chip muted">Played ${r.plays}×</span>` : `<span class="chip cat">${icon('star')} Not played yet</span>`}</div></a>`; }).join('')}</div>`);
  }
  function gameFrame(g, right = '') {
    keyHandler = null;
    app().innerHTML = `<div style="--cat:${g.tone}"><header class="playbar"><div class="in"><a class="iconbtn" href="#/games" aria-label="Leave game">${icon('x')}</a><span class="title grow">${icon(g.icon, 'catc')}<span>${g.title}</span></span><span id="gright">${right}</span></div></header><main class="playpage" id="gm"></main></div>`;
    return $('#gm');
  }
  function gameIntro(g, rules, onStart, note) {
    const m = $('#gm');
    m.innerHTML = `<div class="glow-card pad-lg center"><span class="icon-grad lg anim-spring" style="background-image:linear-gradient(135deg,${g.from},${g.to})">${icon(g.icon)}</span><h1 class="display mt2" style="font-size:3rem;font-weight:800;line-height:1.05">${g.title}</h1><p class="muted" style="max-width:28rem;margin:.75rem auto 0">${g.pitch}</p><div class="row mt2" style="justify-content:center">${rules.map((r) => `<span class="chip">${icon(r[0], 'catc')} ${esc(r[1])}</span>`).join('')}</div><p class="xs faint mt2">${esc(note || 'Games earn XP and never change your review schedule.')}</p><button class="btn btn-primary btn-lg mt3" id="gstart">${icon('gamepad-2')} Start</button></div>`;
    $('#gstart').addEventListener('click', onStart);
    keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); onStart(); } };
  }
  function gameResult(g, score, max, unit, xp, extra, again) {
    const rec = S.games[g.id] || { best: 0, plays: 0 };
    const newBest = score > rec.best;
    rec.best = Math.max(rec.best, score); rec.plays++; S.games[g.id] = rec;
    touchStreak(); addXP(xp); checkAchievements(); save(); sound('done');
    keyHandler = null;
    $('#gright').innerHTML = '';
    $('#gm').innerHTML = `<div class="glow-card pad-lg center anim-in" style="position:relative">${newBest || (max && score === max) ? confetti() : ''}<p class="eyebrow">${icon(g.icon, 'catc')} ${g.title}</p><p class="display text-gradient tabular" style="font-size:4.5rem;font-weight:800;line-height:1.05;margin:.4rem 0 0">${score}${max ? `<span class="faint" style="font-size:2.2rem">/${max}</span>` : ''}</p><p class="muted" style="margin:.2rem 0 0;font-weight:600">${esc(unit)}</p><div class="row mt2" style="justify-content:center">${newBest ? `<span class="chip hot">${icon('trophy')} New personal best!</span>` : `<span class="chip muted">${icon('trophy')} Best: ${rec.best}</span>`}<span class="chip goldc">${icon('zap')} +${xp} XP</span></div><div class="row mt3" style="justify-content:center"><button class="btn btn-primary btn-lg" id="gagain">${icon('rotate-ccw')} Play again</button><a class="btn btn-secondary btn-lg" href="#/games">All games</a></div></div>${extra || ''}`;
    $('#gagain').addEventListener('click', again);
  }
  function gameEmpty(g, text) { $('#gm').innerHTML = `<div class="glow-card pad-lg center"><span class="icon-grad lg" style="background-image:linear-gradient(135deg,${g.from},${g.to})">${icon(g.icon)}</span><h1 class="h2 mt2">Not enough questions yet</h1><p class="muted">${esc(text)}</p><a class="btn btn-secondary mt2" href="#/games">All games</a></div>`; }

  // Synthesis Run
  function gRun() {
    const g = gameMeta('run');
    gameFrame(g);
    const routes = extras('routes').filter((r) => r.steps && r.steps.length);
    if (routes.length < 1) return gameEmpty(g, S.settings.onlyOrig ? 'No routes come straight from past papers. Turn off "Only slides & past papers" in Settings to play.' : 'No synthesis routes are loaded.');
    gameIntro(g, [['route', 'Three routes'], ['star', 'Three stars each'], ['flask-conical', 'Pick the reagent']], start);
    function start() {
      const picks = sample(routes, Math.min(3, routes.length));
      let ri = 0, si = 0, mistakesHere = 0, stars = 0;
      const results = [];
      const right = () => `<span class="stars">${[0, 1, 2].map((k) => `<span class="${k < 3 - Math.min(3, mistakesHere) ? 'on' : 'off'}">${icon('star')}</span>`).join('')}</span>`;
      const draw = (flash) => {
        const r = picks[ri], step = r.steps[si];
        const cur = si === 0 ? r.start : r.steps[si - 1].product;
        $('#gright').innerHTML = `<span class="chip tabular">Route ${ri + 1}/${picks.length}</span>`;
        const trail = [`<span class="fig-mol">${figHTML(r.start, 0.55)}</span>`].concat(r.steps.slice(0, si).map((s) => `<span class="step"><span class="xs">${fmt(s.choices[s.answer])}</span><span class="arr">→</span></span><span class="fig-mol">${figHTML(s.product, 0.55)}</span>`)).join('');
        $('#gm').innerHTML = `<div class="card pad"><div class="row between"><p class="eyebrow">${icon('route', 'catc')} ${fmt(r.title || 'Route')}</p>${right()}</div><div class="trail mt1">${trail}</div></div>
          <div class="grid2 mt2"><div class="card pad center"><p class="eyebrow">Now you have</p><div class="qfig">${figHTML(cur, 1.15)}</div></div><div class="card pad center target"><p class="eyebrow gold">${icon('target')} Target</p><div class="qfig">${figHTML(r.target, 1.15)}</div></div></div>
          <div class="card qcard mt2"><p class="qtext" style="margin-top:0">Step ${si + 1} of ${r.steps.length}: which reagent?</p><div class="choices cols2">${step.choices.map((c, i) => `<button class="choice" data-i="${i}"><span class="keycap hint">${i + 1}</span><span class="ctext">${fmt(c)}</span></button>`).join('')}</div><div class="qfb">${flash || ''}</div></div>`;
        const btns = $$('.choice', $('#gm'));
        btns.forEach((b) => b.addEventListener('click', () => pick(+b.dataset.i, b)));
        keyHandler = (e) => { const k = parseInt(e.key, 10); if (k >= 1 && k <= btns.length) { e.preventDefault(); btns[k - 1].click(); } };
      };
      const pick = (i, b) => {
        const r = picks[ri], step = r.steps[si];
        if (b.disabled) return;
        if (i !== step.answer) {
          mistakesHere++; sound('no');
          b.classList.add('choice-wrong'); b.disabled = true;
          $('.qfb', $('#gm')).innerHTML = `<div class="feedback no"><div class="fbhead"><span class="dot">${icon('x')}</span>Not that one</div><div class="fbwhy">Try another reagent. That costs a star.</div></div>`;
          const st = $('.stars', $('#gm')); if (st) st.outerHTML = right();
          return;
        }
        sound('ok');
        const why = `<div class="feedback ok"><div class="fbhead"><span class="dot">${icon('check')}</span><span>${fmt(step.choices[step.answer])}</span></div><div class="fbwhy">${fmt(step.why || '')}</div></div>`;
        si++;
        if (si >= r.steps.length) {
          const got = Math.max(0, 3 - mistakesHere); stars += got; results.push({ r, got });
          keyHandler = null;
          $('#gm').innerHTML = `<div class="glow-card pad-lg center anim-in"><p class="eyebrow">${icon('target', 'gold')} Target reached</p><div class="qfig">${figHTML(r.target, 1.1)}</div><div class="row" style="justify-content:center"><span class="stars">${[0, 1, 2].map((k) => `<span class="${k < got ? 'on' : 'off'}">${icon('star')}</span>`).join('')}</span></div>${why}<button class="btn btn-primary btn-lg mt2" id="rnext">${ri + 1 < picks.length ? 'Next route' : 'See result'} ${icon('arrow-right')}</button></div>`;
          const nx = () => { ri++; si = 0; mistakesHere = 0; if (ri >= picks.length) finish(); else draw(); };
          $('#rnext').addEventListener('click', nx);
          keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); nx(); } };
          return;
        }
        draw(why);
      };
      const finish = () => gameResult(g, stars, picks.length * 3, 'stars', stars, `<section class="card pad mt2"><h2 class="h3">Your routes</h2><div class="list mt1">${results.map((x) => `<div class="li"><span class="grow">${fmt(x.r.title || '')}${x.r.from ? ` <span class="muted xs">· ${esc(x.r.from)}</span>` : ''}</span><span class="stars">${[0, 1, 2].map((k) => `<span class="${k < x.got ? 'on' : 'off'}">${icon('star')}</span>`).join('')}</span></div>`).join('')}</div></section>`, start);
      draw();
    }
  }

  // Face-off: pairs from ranking questions
  function gFaceoff() {
    const g = gameMeta('faceoff');
    gameFrame(g);
    const pairs = [];
    for (const q of pool().filter((x) => x.type === 'order')) for (let i = 0; i < q.choices.length; i++) for (let j = i + 1; j < q.choices.length; j++) pairs.push({ q, w: i, l: j });
    if (pairs.length < 10) return gameEmpty(g, 'Face-off is built from the ranking questions; there are not enough of them in the current question set.');
    gameIntro(g, [['swords', 'Ten rounds'], ['target', 'Tap the winner']], start);
    function start() {
      const byQ = {}; for (const p of shuffle(pairs)) (byQ[p.q.id] = byQ[p.q.id] || []).push(p);
      const deck = sample(Object.values(byQ).map((a) => a[0]), 10);
      let k = 0, score = 0;
      const log = [];
      const draw = () => {
        const p = deck[k], left = Math.random() < 0.5;
        const A = left ? p.w : p.l, Bi = left ? p.l : p.w;
        $('#gright').innerHTML = `<span class="chip tabular">${k + 1}/${deck.length}</span> <span class="chip goldc tabular">${icon('trophy')} ${score}</span>`;
        const card = (i, side) => `<button class="duelcard" data-i="${i}"><span class="keycap hint" style="position:absolute;top:.6rem;left:.6rem">${side}</span>${choiceInner(p.q.choices[i], 0.95)}</button>`;
        $('#gm').innerHTML = `<div class="card pad center ch-${p.q.ch}"><p class="eyebrow catc">Round ${k + 1} · Ch ${p.q.ch}</p><p class="muted small" style="margin:.4rem 0 0">${fmt(p.q.q)}</p><h2 class="h2 mt1">Tap the winner: ${fmt(/^[A-Z][a-z]/.test(p.q.ends[0]) ? p.q.ends[0][0].toLowerCase() + p.q.ends[0].slice(1) : p.q.ends[0])}</h2></div><div class="duel mt2">${card(A, 1)}${card(Bi, 2)}</div><div class="qfb"></div>`;
        const btns = $$('.duelcard', $('#gm'));
        const choose = (b) => {
          if (btns[0].disabled) return;
          const won = +b.dataset.i === p.w;
          if (won) score++;
          log.push({ p, won });
          sound(won ? 'ok' : 'no');
          btns.forEach((x) => { x.disabled = true; const w = +x.dataset.i === p.w; x.classList.add(w ? 'win' : 'lose'); if (w) x.insertAdjacentHTML('afterbegin', `<span class="tag chip goodc">${icon('crown')} wins</span>`); });
          $('.qfb', $('#gm')).innerHTML = `<div class="feedback ${won ? 'ok' : 'no'}"><div class="fbhead"><span class="dot">${icon(won ? 'check' : 'x')}</span>${won ? 'You win the round' : 'They take it'}</div><div class="fbwhy">${fmt(p.q.why)}</div></div><div class="continue"><button class="btn btn-primary btn-lg" id="fnext">${k + 1 < deck.length ? 'Next round' : 'See result'} ${icon('arrow-right')}</button></div>`;
          $('#gright').innerHTML = `<span class="chip tabular">${k + 1}/${deck.length}</span> <span class="chip goldc tabular">${icon('trophy')} ${score}</span>`;
          const nx = () => { k++; if (k >= deck.length) gameResult(g, score, deck.length, 'rounds won', score, '', start); else draw(); };
          $('#fnext').addEventListener('click', nx);
          keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); nx(); } };
        };
        btns.forEach((b) => b.addEventListener('click', () => choose(b)));
        keyHandler = (e) => { if (e.key === '1' || e.key === 'ArrowLeft') choose(btns[0]); if (e.key === '2' || e.key === 'ArrowRight') choose(btns[1]); };
      };
      draw();
    }
  }

  // Stack: place cards on a numeric scale (pKa)
  function gStack() {
    const g = gameMeta('stack');
    gameFrame(g);
    const scales = extras('scales').filter((s) => s.items && s.items.length >= 6).sort((a, b) => (b.id === 'pka') - (a.id === 'pka'));
    if (!scales.length) return gameEmpty(g, 'No numeric scales are loaded.');
    let sc = scales[0];
    g.pitch = 'Slot each card into its place on the scale, one at a time. Three lives.';
    gameIntro(g, [['arrow-down-up', 'Smallest value at the top'], ['layers', 'Up to 16 cards'], ['heart', '3 lives']], start);
    if (scales.length > 1) {
      $('#gstart').insertAdjacentHTML('beforebegin', `<div class="mt2"><p class="small muted">Scale:</p><div class="segbig mt1" id="stpick" style="flex-wrap:wrap;justify-content:center">${scales.map((s, i) => `<button class="${i === 0 ? 'on' : ''}" data-i="${i}">${fmt(s.title || s.id)}</button>`).join('')}</div></div>`);
      $$('#stpick button').forEach((b) => b.addEventListener('click', () => { sc = scales[+b.dataset.i]; $$('#stpick button').forEach((x) => x.classList.toggle('on', x === b)); }));
    }
    function start() {
      const deck = sample(sc.items, Math.min(16, sc.items.length));
      const placed = [deck[0]];
      let k = 1, lives = 3, score = 0, flashId = null, flashOk = null, last = null;
      const hearts = () => `<span class="row" style="gap:2px">${[0, 1, 2].map((i) => `<span class="${i < lives ? 'bad' : 'faint'}" style="${i < lives ? '' : 'opacity:.4'}">${icon('heart')}</span>`).join('')}</span>`;
      const fits = (slot, v) => (slot === 0 || placed[slot - 1].v <= v) && (slot === placed.length || v <= placed[slot].v);
      const label = (it) => it.smiles ? `${figHTML(it.smiles, 0.6)} <span>${fmt(it.label || '')}</span>` : fmt(it.label);
      const draw = () => {
        const card = k < deck.length && lives > 0 ? deck[k] : null;
        $('#gright').innerHTML = `<span class="row"><span class="chip tabular">${score}</span>${hearts()}</span>`;
        const unit = sc.unit || '';
        $('#gm').innerHTML = `<div style="position:sticky;top:5rem;z-index:5;padding-bottom:.6rem;background:linear-gradient(var(--bg) 85%, transparent)">${card ? `<div class="glow-card pad anim-in"><p class="eyebrow catc">${esc(sc.title || '')}</p><p class="display mt1" style="font-size:1.8rem;font-weight:800;line-height:1.15">${label(card)}</p><p class="muted small" style="margin:.3rem 0 0">Where does it go? Tap the gap.</p></div>` : `<div class="glow-card pad center"><p class="display" style="font-size:1.6rem;font-weight:800">${lives > 0 ? 'Deck cleared!' : 'Out of lives'}</p></div>`}<p class="small mt1" style="font-weight:600;min-height:1.3rem">${last ? `${last.ok ? `<span class="good">${icon('check')} Right.</span>` : `<span class="bad">${icon('x')} Not quite.</span>`} <span class="muted">${fmt(last.it.label)}: <b class="mono">${last.it.v}</b> ${esc(unit)}</span>` : ''}</p></div>
          <p class="xs faint" style="font-weight:700;text-transform:uppercase;letter-spacing:.08em">${icon('arrow-up')} ${esc(sc.low || 'lower')}</p>
          <div id="stk">${card ? `<button class="slot" data-s="0">${icon('plus')} Here</button>` : ''}${placed.map((it, i) => `<div class="stackrow ${flashId === it ? (flashOk ? 'okf' : 'nof') : ''}"><span class="v">${it.v}</span><span class="grow" style="font-weight:600">${label(it)}</span></div>${card ? `<button class="slot" data-s="${i + 1}">${icon('plus')} Here</button>` : ''}`).join('')}</div>
          <p class="xs faint mt1" style="font-weight:700;text-transform:uppercase;letter-spacing:.08em">${icon('arrow-down')} ${esc(sc.high || 'higher')}</p>`;
        $$('.slot', $('#gm')).forEach((b) => b.addEventListener('click', () => place(+b.dataset.s)));
        if (!card) setTimeout(() => gameResult(g, score, deck.length - 1, 'cards placed right', Math.min(15, score), `<section class="card pad mt2"><h2 class="h3">${esc(sc.title || 'Your scale')}</h2><div class="list mt1">${placed.map((it) => `<div class="stackrow"><span class="v">${it.v}</span><span class="grow">${label(it)}</span></div>`).join('')}</div></section>`, start), 1000);
      };
      const place = (slot) => {
        const it = deck[k];
        const ok = fits(slot, it.v);
        if (ok) { score++; placed.splice(slot, 0, it); } else { lives--; let s = placed.findIndex((p) => p.v > it.v); if (s < 0) s = placed.length; placed.splice(s, 0, it); }
        sound(ok ? 'ok' : 'no');
        flashId = it; flashOk = ok; last = { it, ok }; k++;
        draw();
        setTimeout(() => { flashId = null; }, 900);
      };
      draw();
    }
  }

  // Sort Rush: sort items into groups against the clock
  function gSort() {
    const g = gameMeta('sort');
    gameFrame(g);
    const pools = {};
    for (const q of pool().filter((x) => x.type === 'sort')) {
      const key = q.groups.join(' | ');
      const p = pools[key] = pools[key] || { groups: q.groups, items: new Map() };
      for (const it of q.items) { const id = it.smiles || it.text || JSON.stringify(it); if (!p.items.has(id)) p.items.set(id, { it, why: q.why, ch: q.ch }); }
    }
    const list = Object.values(pools).filter((p) => p.items.size >= 6).sort((a, b) => b.items.size - a.items.size);
    if (!list.length) return gameEmpty(g, 'Sort Rush is built from the sorting questions; there are not enough of them in the current question set.');
    let chosen = list[0];
    const pickHTML = list.length > 1 ? `<div class="mt2"><p class="small muted">Sort into:</p><div class="segbig mt1" id="srpick" style="flex-wrap:wrap">${list.map((p, i) => `<button class="${i === 0 ? 'on' : ''}" data-i="${i}">${p.groups.map(fmt).join(' / ')}</button>`).join('')}</div></div>` : '';
    gameIntro(g, [['timer', '60 seconds'], ['flame', 'Combo up to ×3']], start);
    if (pickHTML) { $('#gstart').insertAdjacentHTML('beforebegin', pickHTML); $$('#srpick button').forEach((b) => b.addEventListener('click', () => { chosen = list[+b.dataset.i]; $$('#srpick button').forEach((x) => x.classList.toggle('on', x === b)); })); }
    function start() {
      const items = shuffle([...chosen.items.values()]);
      let k = 0, score = 0, combo = 0, best = 0, right = 0, answered = 0, locked = false;
      const misses = [];
      const end = performance.now() + 60000;
      $('#gm').innerHTML = `<div class="row between"><div><b class="display tabular text-gradient" id="srs" style="font-size:2.4rem;font-weight:800">0</b> <span class="xs faint" style="font-weight:700;text-transform:uppercase;letter-spacing:.08em">points</span></div><span class="chip muted" id="src">${icon('zap')} 0 in a row</span></div><div class="track lg mt1"><div class="fill fill-brand" id="srt" style="width:100%;transition:none"></div></div><div class="card pad mt2 center" id="sri" style="min-height:12rem;display:flex;align-items:center;justify-content:center;transition:box-shadow .2s"></div><div class="bucketrow">${chosen.groups.map((gname, i) => `<button class="bucket" data-g="${i}"><span class="keycap hint" style="margin-right:.4rem">${i + 1}</span>${fmt(gname)}</button>`).join('')}</div><p class="small mt2" id="srwhy" style="min-height:2.5rem"></p>`;
      const timer = setInterval(() => { const left = Math.max(0, end - performance.now()); const t = $('#srt'); if (!t) return clearInterval(timer); t.style.width = `${(left / 60000) * 100}%`; $('#gright').innerHTML = `<span class="chip tabular">${icon('timer')} ${Math.ceil(left / 1000)}</span>`; if (left <= 0) { clearInterval(timer); over(); } }, 200);
      const show = () => { const x = items[k % items.length]; const it = x.it; $('#sri').innerHTML = it.text !== undefined ? `<span class="fig-text">${fmt(it.text)}</span>` : figHTML(Object.fromEntries(Object.entries(it).filter(([kk]) => kk !== 'g')), 1.1); locked = false; };
      const choose = (gi) => {
        if (locked || end - performance.now() <= 0) return; locked = true;
        const x = items[k % items.length]; const ok = gi === x.it.g;
        answered++;
        if (ok) { right++; score += Math.round(10 * comboMult(combo)); combo++; best = Math.max(best, combo); } else { combo = 0; misses.push(x); }
        sound(ok ? 'ok' : 'no');
        const card = $('#sri'); card.classList.add(ok ? 'flashring-ok' : 'flashring-no');
        $('#srs').textContent = score;
        $('#src').className = `chip ${combo >= 3 ? 'hot' : 'muted'}`; $('#src').innerHTML = `${icon(combo >= 3 ? 'flame' : 'zap')} ${combo >= 3 ? `×${comboMult(combo)} · ` : ''}${combo} in a row`;
        $('#srwhy').innerHTML = ok ? '' : `<span class="bad">${icon('x')} It's ${fmt(chosen.groups[x.it.g])}.</span>`;
        setTimeout(() => { card.classList.remove('flashring-ok', 'flashring-no'); k++; show(); }, ok ? 350 : 1200);
      };
      $$('.bucket', $('#gm')).forEach((b) => b.addEventListener('click', () => choose(+b.dataset.g)));
      keyHandler = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= chosen.groups.length) { e.preventDefault(); choose(n - 1); } };
      show();
      function over() {
        keyHandler = null;
        const extra = misses.length ? `<section class="card pad mt2"><h2 class="h3">Missed</h2><div class="list mt1">${[...new Set(misses)].map((x) => `<div class="li"><span class="grow">${x.it.text !== undefined ? fmt(x.it.text) : figHTML(Object.fromEntries(Object.entries(x.it).filter(([kk]) => kk !== 'g')), 0.6)}</span><span class="chip">${fmt(chosen.groups[x.it.g])}</span></div>`).join('')}</div></section>` : '';
        gameResult(g, score, 0, `points · ${right}/${answered} right · best combo ${best}`, Math.min(15, Math.floor(score / 20)), extra, start);
      }
    }
  }

  // ── Progress ───────────────────────────────────────────────────────────────────────────────
  function pProgress() {
    const L = levelFor(S.xp), st = streakNow();
    const acc = S.answered ? Math.round((S.right / S.answered) * 100) : 0;
    shell('progress', `<div class="pagehead"><span class="icon-solid cat-brand">${icon('chart-column')}</span><div><h1 class="h1">Progress</h1><p>XP comes mostly from getting questions right when they come back for review.</p></div></div>
      <div class="glow-card pad-lg mt3 cat-brand"><div class="row" style="gap:1.25rem">${ring(L.into / L.span, 92, 9, `<b class="display" style="font-size:28px">${L.level}</b><span class="xs faint" style="font-weight:700">LEVEL</span>`)}<div class="grow"><p class="h2">${S.xp} XP</p><p class="muted small" style="margin:.2rem 0 .6rem">${L.span - L.into} XP to level ${L.level + 1}</p>${bar(L.into / L.span, 'brand', 'md')}</div></div>
      <div class="stats mt3"><div class="stat"><b class="flame">${st.n}</b><span>day streak (best ${S.streak.best})</span></div><div class="stat"><b class="ice" style="color:var(--ice)">${S.streak.freeze}</b><span>streak freezes</span></div><div class="stat"><b>${S.answered}</b><span>answers</span></div><div class="stat"><b>${acc}%</b><span>right</span></div><div class="stat"><b>${masteredCount()}</b><span>mastered</span></div></div></div>
      <section class="sect"><h2 class="h2">By chapter</h2><div class="list mt2">${CH_ORDER.map((n) => { const p = chPool(n); const m = mastery(n); const b = S.bosses[n]; return `<a class="li ch-${n}" href="#/ch/${n}"><span class="icon-tile" style="width:2.25rem;height:2.25rem">${n}</span><span class="grow"><b>${esc(CH_INFO[n].short)}</b><span class="muted small"> · ${p.filter(seen).length}/${p.length} seen · ${p.filter(mastered).length} mastered</span><div class="mt1">${bar(m)}</div></span>${b && b.passed ? `<span class="gold" title="Boss beaten">${icon('crown')}</span>` : ''}</a>`; }).join('')}</div></section>
      ${S.exams.length ? `<section class="sect"><h2 class="h2">Mock finals</h2><div class="row mt2">${S.exams.slice(-10).map((e) => `<span class="chip ${e.score / e.max >= 0.7 ? 'goodc' : 'muted'}">${e.score}/${e.max}</span>`).join('')}</div></section>` : ''}
      <section class="sect"><h2 class="h2">Achievements <span class="muted small">${S.ach.length}/${ACH.length}</span></h2><div class="grid3 mt2">${ACH.map((a) => { const [c, t] = a.m(); const got = S.ach.includes(a.id); return `<div class="ach ${got ? '' : 'locked'}" style="--cat:${got ? 'var(--gold)' : 'var(--faint)'}"><span class="icon-tile">${icon(a.icon)}</span><span class="grow"><b class="small">${esc(a.title)}</b><br><span class="xs muted">${esc(a.desc)}</span>${got ? '' : `<div class="mt1">${bar(c / t, 'gold')}</div>`}</span></div>`; }).join('')}</div></section>`);
  }

  // ── Settings ───────────────────────────────────────────────────────────────────────────────
  function pSettings() {
    const nOrig = ALL.filter(isOrig).length, nExam = ALL.filter((q) => q.orig === 'exam').length, nSlide = ALL.filter((q) => q.orig === 'slide').length;
    shell('settings', `<div class="pagehead"><span class="icon-solid cat-brand">${icon('settings')}</span><div><h1 class="h1">Settings</h1></div></div>
      <div class="card pad mt3">
        <div class="setrow"><div class="grow"><b>Only slides &amp; past papers</b><p>Hide the questions written in the exam style and keep only ones taken straight from the slides (${nSlide}) or from past finals, midterms and quizzes (${nExam}). ${nOrig} of ${ALL.length} questions.</p></div><button class="toggle ${S.settings.onlyOrig ? 'on' : ''}" id="tOrig" role="switch" aria-checked="${S.settings.onlyOrig}" aria-label="Only slides and past papers"></button></div>
        <div class="setrow"><div class="grow"><b>Theme</b></div><div class="segbig"><button data-th="dark" class="${S.settings.theme === 'dark' ? 'on' : ''}">${icon('moon')} Dark</button><button data-th="light" class="${S.settings.theme === 'light' ? 'on' : ''}">${icon('sun')} Light</button></div></div>
        <div class="setrow"><div class="grow"><b>Sounds</b><p>Little blips for right and wrong answers.</p></div><button class="toggle ${S.settings.sound ? 'on' : ''}" id="tSound" role="switch" aria-checked="${S.settings.sound}" aria-label="Sounds"></button></div>
        <div class="setrow"><div class="grow"><b>Reset progress</b><p>Clears XP, streak, reviews, mistakes and records in this browser.</p></div><button class="btn btn-bad btn-sm" id="reset">Reset</button></div>
      </div>
      <section class="sect"><h2 class="h2">Where the questions come from</h2><div class="card pad mt2 notes"><p class="muted" style="margin-top:0">Every question has a tag: <span class="chip goldc">${icon('file-text')} past paper</span> taken from a past exam or quiz, <span class="chip goodc">${icon('book-open')} slides</span> taken from the chapter slides, or <span class="chip muted">${icon('sparkles')} Like …</span> written in the style of that past-paper question. Topics only come in if a past paper asks about them; slide material that never appears on a past paper is left out.</p></div></section>`);
    $('#tOrig').addEventListener('click', () => { S.settings.onlyOrig = !S.settings.onlyOrig; save(); pSettings(); });
    $('#tSound').addEventListener('click', () => { S.settings.sound = !S.settings.sound; save(); pSettings(); });
    $$('[data-th]').forEach((b) => b.addEventListener('click', () => { S.settings.theme = b.dataset.th; save(); applyTheme(); pSettings(); }));
    $('#reset').addEventListener('click', () => { if (confirm('Reset all progress in this browser? This cannot be undone.')) { const keep = S.settings; S = fresh(); S.settings = keep; save(); toast('rotate-ccw', 'Progress reset.'); pSettings(); } });
  }
  function applyTheme() { document.documentElement.dataset.theme = S.settings.theme === 'light' ? 'light' : 'dark'; }

  // ── Router ─────────────────────────────────────────────────────────────────────────────────
  function route() {
    const r = (location.hash || '#/').replace(/^#\/?/, '');
    const parts = r.split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (!parts.length) return pToday();
    const [p, ...rest] = parts;
    switch (p) {
      case 'chapters': return pChapters();
      case 'ch': return pChapter(+rest[0]);
      case 'play': return pPlay(rest);
      case 'boss': return pBoss(rest[0]);
      case 'blitz': return pBlitz();
      case 'exam': return pExam();
      case 'games': return pGames();
      case 'game': return ({ run: gRun, faceoff: gFaceoff, stack: gStack, sort: gSort }[rest[0]] || pGames)();
      case 'progress': return pProgress();
      case 'settings': return pSettings();
      default: return pToday();
    }
  }
  applyTheme();
  window.addEventListener('hashchange', route);
  route();
  window.CHM_APP = { S: () => S, renderQuestion, pool, ALL };
})();
