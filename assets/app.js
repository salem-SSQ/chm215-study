/* CHM 215 Final Prep. Practise each chapter with questions from the slides and past papers, go over your
   mistakes, and sit a mock final. Questions come from data/*.js; progress is kept in localStorage. */
'use strict';
(function () {
  const { fmt, esc, figHTML } = window.FIG;
  const BANK = window.CHM_BANK;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const icon = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.ICONS || {})[n] || ''}</svg>`;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const plural = (n, w, p) => `${n} ${n === 1 ? w : p || w + 's'}`;
  const app = () => $('#app');

  // ── Chapters ───────────────────────────────────────────────────────────────────────────────
  const CH_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 14];
  const CH_INFO = {
    1: { title: 'Bonding, Isomers & Resonance' }, 2: { title: 'Polarity, IMFs & Common Names' }, 3: { title: 'Acids and Bases' },
    4: { title: 'Chemistry of Alkanes' }, 5: { title: 'Stereochemistry' }, 6: { title: 'Alkyl Halides: SN1, SN2 & E2' },
    7: { title: 'Synthesis of Alkenes & Alkynes' }, 8: { title: 'Reactions of Alkenes & Alkynes' }, 14: { title: 'Aromatic Chemistry' },
  };
  const chTitle = (n) => (BANK.chapters[n] && BANK.chapters[n].title) || CH_INFO[n].title;
  const chTopics = (n) => (BANK.chapters[n] && BANK.chapters[n].topics) || [];
  const topicsOf = (n) => (chTopics(n).length ? chTopics(n) : [...new Set(ALL.filter((q) => q.ch === n).map((q) => q.topic))]);

  // ── Saved state ────────────────────────────────────────────────────────────────────────────
  const KEY = 'chm215-final-v1';
  const fresh = () => ({ v: 1, items: {}, mistakes: [], exams: [], settings: { theme: 'dark', onlyOrig: false, round: 'short' } });
  let S = (() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) { const st = s.settings || {}; return { v: 1, items: s.items || {}, mistakes: s.mistakes || [], exams: s.exams || [], settings: { theme: st.theme === 'light' ? 'light' : 'dark', onlyOrig: !!st.onlyOrig, round: st.round === 'all' ? 'all' : 'short' } }; }
    } catch (e) { /* private mode */ }
    return fresh();
  })();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: progress lasts this visit */ } };
  const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // ── Question pool (the "only slides & past papers" switch) ─────────────────────────────────
  const isOrig = (q) => q.orig === 'exam' || q.orig === 'slide';
  const ALL = BANK.questions.filter((q) => CH_INFO[q.ch]);
  const BY_ID = new Map(ALL.map((q) => [q.id, q]));
  const pool = () => (S.settings.onlyOrig ? ALL.filter(isOrig) : ALL);
  const chPool = (n) => pool().filter((q) => q.ch === n);
  const ROUTES = (BANK.extra.routes || []).filter((r) => r.steps && r.steps.length);
  const routesFor = (n) => ROUTES.filter((r) => r.ch === n && (!S.settings.onlyOrig || isOrig(r)));
  const TABLES = Object.fromEntries((BANK.extra.tables || []).map((t) => [t.id, t]));
  // Practice by type: important skills pulled from across the chapters (the questions also stay under their chapter).
  const SKILLS = [
    { id: 'aromatic', title: 'Aromatic or not?', parts: { 14: ['Aromatic, anti or non', "Hückel's rule"] } },
    { id: 'common', title: 'Common names', parts: { 2: ['Common names'], 14: ['Common names'] } },
    { id: 'iupac', title: 'IUPAC names', parts: { 4: ['IUPAC names'] } },
    { id: 'benzene', title: 'Naming benzene compounds', parts: { 14: ['Naming', 'Drawing structures'] } },
    { id: 'ihd', title: 'IHD', parts: { 1: ['IHD'], 7: ['Hydrogenation & IHD'] } },
    { id: 'rs', title: 'R/S and stereocentres', parts: { 5: ['Chirality', 'R/S'] } },
    { id: 'stereo', title: 'Enantiomers, diastereomers & meso', parts: { 5: ['Relationships', 'Meso & counting', 'Optical activity'] } },
    { id: 'chairs', title: 'Chairs & Newman projections', parts: { 4: ['Newman conformations', 'Cyclohexane chairs', 'Cis-trans isomers'] } },
    { id: 'acidbase', title: 'Acid–base reactions', parts: { 3: ['Acid–base reactions', 'Base strength'] } },
    { id: 'subelim', title: 'SN1, SN2 & E2', parts: { 6: ['Nucleophiles & solvents', 'Leaving groups', 'SN2', 'SN1 & carbocations', 'Which mechanism?', 'E2'], 7: ['E2: Zaitsev & Hofmann', 'E2 in rings'] } },
    { id: 'products', title: 'Reactions: predict the product', parts: { 4: ['Alkane synthesis'], 6: ['SN2 applications'], 7: ['Dehydration & rearrangements', 'Alkyne synthesis', 'Synthesis & reagents'], 8: ['HX & hydration', 'Hydroboration', 'Halogens & halohydrins', 'Carbenes', 'Oxidative cleavage', 'Alkynes', 'Synthesis'], 14: ['Diels-Alder'] } },
  ];
  const skillPool = (k) => pool().filter((q) => (k.parts[q.ch] || []).includes(q.topic));
  const mistakeList = () => S.mistakes.map((id) => BY_ID.get(id)).filter((q) => q && (!S.settings.onlyOrig || isOrig(q)));

  // ── What you have answered (kept simple: the site is for the last few days before the final) ──
  const tried = (q) => !!S.items[q.id];
  const lastWrong = (q) => S.mistakes.includes(q.id);
  /** Saves an answer. "My mistakes" holds the questions whose latest answer was wrong. */
  function record(q, ok) {
    const old = S.items[q.id] || {};
    S.items[q.id] = { r: (old.r || 0) + (ok ? 1 : 0), w: (old.w || 0) + (ok ? 0 : 1), t: Date.now() };
    S.mistakes = S.mistakes.filter((x) => x !== q.id);
    if (!ok) S.mistakes.push(q.id);
    if (S.mistakes.length > 400) S.mistakes = S.mistakes.slice(-400);
    save();
  }

  // ── Small UI pieces ────────────────────────────────────────────────────────────────────────
  const bar = (v) => `<div class="track"><div class="fill fill-cat" style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></div></div>`;
  const backLink = (href, text) => `<a class="btn btn-ghost btn-sm" href="${href}" style="margin-left:-.6rem">${icon('arrow-left')} ${esc(text)}</a>`;
  const chChip = (n) => `<span class="chip cat ch-${n}">Ch ${n}</span>`;
  const srcChip = (q) => {
    if (q.orig === 'exam') return `<span class="chip goldc" title="Taken from this past paper">${icon('file-text')} ${esc(q.from || 'Past paper')}</span>`;
    if (q.orig === 'slide') return `<span class="chip goodc" title="Taken from the slides">${icon('book-open')} ${esc(q.from || 'Slides')}</span>`;
    return q.from ? `<span class="chip muted" title="Written in the style of this past-paper question">${icon('sparkles')} Like ${esc(q.from)}</span>` : '';
  };
  const tableHTML = (t) => `<div class="datatable">${t.note ? `<p class="small muted" style="margin:0 0 .5rem">${fmt(t.note)}</p>` : ''}<table><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => (i === 1 ? `<td class="num">${esc(c)}</td>` : `<td>${fmt(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table>${t.from ? `<p class="xs faint" style="margin:.4rem 0 0">From ${esc(t.from)}</p>` : ''}</div>`;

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
  // Small spelling slips count (one wrong letter, two in a long name), but never a different compound: numbers,
  // one-letter labels (E/Z, R/S, o/m/p, N) must match, and the slip may not create a name part the answer
  // doesn't have (methyl -> ethyl, ethane -> ethene, propanol -> propanal are all marked wrong).
  const PARTS = /hydroxy|methoxy|nitrile|aldehyde|ketone|glycol|benzyl|phenyl|amine|amide|ortho|trans|chloro|bromo|iodo|fluoro|nitro|amino|cyclo|tetra|ylene|vinyl|allyl|meta|para|meth|prop|pent|hept|acid|ether|ester|oate|but|hex|oct|non|dec|eth|iso|sec|tert|neo|cis|tri|ane|ene|yne|one|oic|ate|ide|ol|al|yl|di/g;
  const CHAIN = /^(meth|eth|prop|but|pent|hex|hept|oct|non|dec)$/;
  function editDistance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function closeSpelling(typed, answer) {
    const t = norm(typed), a = norm(answer);
    const allow = a.length >= 12 ? 2 : a.length >= 6 ? 1 : 0;
    if (!allow || Math.abs(t.length - a.length) > allow) return false;
    const digits = (x) => x.replace(/\D/g, '');
    if (digits(t) !== digits(a)) return false;
    const shortWords = (x) => String(x).toLowerCase().split(/[^a-z]+/).filter((w) => w && w.length <= 2).sort().join(' ');
    if (shortWords(typed) !== shortWords(answer)) return false;
    const left = a.match(PARTS) || [];
    for (const part of t.match(PARTS) || []) {
      let i = left.indexOf(part);
      // a slip can cut a longer part short ("ethylen" for "ethylene"), but carbon counts must match exactly
      if (i < 0 && !CHAIN.test(part)) i = left.findIndex((x) => !CHAIN.test(x) && x.includes(part));
      if (i < 0) return false;
      left.splice(i, 1);
    }
    return editDistance(t, a) <= allow;
  }
  /** 2 = right, 1 = right apart from a small spelling slip, 0 = wrong. */
  function typedMatch(q, val) {
    const v = String(val || '').trim();
    if (!v) return 0;
    if (q.kind === 'number') {
      const x = numOf(v), tol = q.tol || 0;
      return q.answer.some((a) => Math.abs(numOf(a) - x) <= tol + 1e-9) ? 2 : 0;
    }
    const n = norm(v);
    if (q.answer.some((a) => norm(a) === n)) return 2;
    return q.answer.some((a) => closeSpelling(v, String(a))) ? 1 : 0;
  }
  const checkTyped = (q, val) => typedMatch(q, val) > 0;

  // ── The question view ──────────────────────────────────────────────────────────────────────
  // renderQuestion(host, q, opts) draws q; when answered it calls opts.onAnswer(ok, given).
  // opts.exam: no feedback. opts.review: given answer to show (read-only, with feedback).
  function choiceInner(c, scale) {
    if (typeof c === 'string') return `<span class="ctext">${fmt(c)}</span>`;
    return `<span class="fig-mol-wrap">${figHTML(c, scale)}</span>`;
  }
  const isFigChoice = (c) => typeof c !== 'string';

  function renderQuestion(host, q, opts = {}) {
    const meta = opts.noMeta ? '' : `<div class="qmeta">${chChip(q.ch)}<span class="chip muted">${esc(q.topic)}</span>${srcChip(q)}</div>`;
    const figScale = 1.3;
    // questions that need the pKa table get a button that opens it (the table is given in the exam)
    const tab = q.table && TABLES[q.table];
    const tbl = tab ? `<div class="qtools"><button type="button" class="btn btn-ghost btn-sm tbtn" aria-expanded="false">${icon('table')} ${esc(tab.title)} (given in the exam)</button></div><div class="qtable" hidden>${tableHTML(tab)}</div>` : '';
    host.innerHTML = `<div class="ch-${q.ch}">${meta}<div class="qtext">${fmt(q.q)}</div>${tbl}${q.fig ? `<div class="qfig">${figHTML(q.fig, figScale)}</div>` : ''}<div class="qbody"></div><div class="qfb"></div></div>`;
    const body = $('.qbody', host);
    const tb = $('.tbtn', host);
    if (tb) tb.addEventListener('click', () => { const p = $('.qtable', host); p.hidden = !p.hidden; tb.classList.toggle('on', !p.hidden); tb.setAttribute('aria-expanded', String(!p.hidden)); });
    let done = false;
    const finish = (ok, given) => {
      if (done) return; done = true;
      if (!opts.exam) mark(given, ok);
      if (!opts.exam && !opts.reviewOnly) showFeedback(ok);
      if (opts.onAnswer) opts.onAnswer(ok, given);
    };
    const T = q.type;
    let mark = () => {};
    let submit = null; // for keyboard Enter
    let lastGiven;
    let keys = null;

    if (T === 'mcq') {
      const order = q.keep ? q.choices.map((_, i) => i) : shuffle(q.choices.map((_, i) => i));
      const figs = q.choices.some(isFigChoice);
      body.innerHTML = `<div class="choices ${figs ? 'figs' : q.choices.length === 4 && q.choices.every((c) => typeof c === 'string' && c.length < 34) ? 'cols2' : ''}">${order.map((i, k) => `<button class="choice ${isFigChoice(q.choices[i]) ? 'fig' : ''}" data-i="${i}"><span class="keycap hint">${k + 1}</span>${choiceInner(q.choices[i], 1)}</button>`).join('')}</div>`;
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
      submit = () => { if (done) return; const v = inp.value; if (!v.trim()) { inp.focus(); return; } inp.disabled = true; $('[data-act=check]', body).remove(); lastGiven = v; finish(checkTyped(q, v), v); };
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
      const molScale = Math.min(3.4, Math.max(1.9, 280 / (w0 * 1.4)));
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
      const given = opts.review !== undefined ? opts.review : lastGiven;
      const slip = ok && T === 'type' && typedMatch(q, given) === 1;
      fb.innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}"><div class="fbhead"><span class="dot">${icon(ok ? 'check' : 'x')}</span>${ok ? pickPraise() : 'Not quite'}</div>${ok && T !== 'type' && T !== 'order' ? '' : `<div class="fbans">${answerHTML()}</div>`}${slip ? '<div class="small">Counted as right; just check the spelling.</div>' : ''}<div class="fbwhy">${fmt(q.why)}</div></div>`;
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

  // ── Choosing questions: ones you haven't tried first, plus a few you got wrong ──────────────
  function spread(list) {
    // topics take turns, easier questions first within a topic
    const by = {};
    for (const q of shuffle(list).sort((a, b) => (a.level || 2) - (b.level || 2))) (by[q.topic] = by[q.topic] || []).push(q);
    const lanes = Object.values(by), out = [];
    while (lanes.some((l) => l.length)) for (const l of lanes) if (l.length) out.push(l.shift());
    return out;
  }
  function pickFor(list, n, nWrong) {
    const wrong = shuffle(list.filter(lastWrong)).slice(0, nWrong);
    const rest = list.filter((q) => !wrong.includes(q));
    const fresh = spread(rest.filter((q) => !tried(q)));
    const old = rest.filter(tried).sort((a, b) => (S.items[a.id].t || 0) - (S.items[b.id].t || 0));
    return shuffle([...wrong, ...[...fresh, ...old].slice(0, n - wrong.length)]);
  }
  // "Questions per round" setting: 10 at a time (20 for mixed practice), or every question in the list at once.
  const allMode = () => S.settings.round === 'all';
  const take = (list, n, nWrong) => (allMode() ? shuffle(list) : pickFor(list, n, nWrong));
  const againLabel = (n) => (allMode() ? 'Go again' : `Another ${n}`);
  const roundPicker = () => `<div class="segbig" role="group" aria-label="Questions per round"><button data-round="short" class="${allMode() ? '' : 'on'}" aria-pressed="${!allMode()}">10 at a time</button><button data-round="all" class="${allMode() ? 'on' : ''}" aria-pressed="${allMode()}">All questions</button></div>`;
  const bindRound = (redraw) => $$('[data-round]').forEach((b) => b.addEventListener('click', () => { S.settings.round = b.dataset.round; save(); redraw(); }));
  const interleave = (list) => { const out = []; const rest = list.slice(); while (rest.length) { const i = rest.findIndex((q) => !out.length || q.ch !== out[out.length - 1].ch); out.push(rest.splice(i < 0 ? 0 : i, 1)[0]); } return out; };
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

  // ── Page frame ─────────────────────────────────────────────────────────────────────────────
  function shell(inner) {
    keyHandler = null;
    app().innerHTML = `<header class="topbar"><div class="in"><a class="logo" href="#/"><span class="logomark">${icon('flask-conical')}</span>CHM 215</a><a class="iconbtn" href="#/settings" aria-label="Settings" title="Settings">${icon('settings')}</a></div></header><main class="page">${inner}</main><footer class="foot">Questions from the CHM 215 slides and past papers (Dr. Imad Abu-Yousef). Your answers are saved in this browser only.</footer>`;
  }
  function onlyOrigBanner() {
    if (!S.settings.onlyOrig) return '';
    return `<div class="banner mt2">${icon('funnel')}<span class="grow">Showing only questions taken from the slides and past papers (${pool().length} of ${ALL.length}).</span><a class="btn btn-ghost btn-sm" href="#/settings">Change</a></div>`;
  }
  const progressLine = (list) => { const t = list.filter(tried).length, fix = list.filter(lastWrong).length; return `${t}/${list.length} tried${fix ? ` · <span class="bad">${fix} wrong</span>` : ''}`; };

  // ── Home ───────────────────────────────────────────────────────────────────────────────────
  function pHome() {
    const mist = mistakeList().length;
    const last = S.exams[S.exams.length - 1];
    shell(`<h1 class="h1">CHM 215 final</h1>
      <p class="muted" style="margin:.4rem 0 0">Questions from the slides and past papers for Ch 1–8 and 14. Open a chapter, or mix them all.</p>
      ${onlyOrigBanner()}
      <div class="grid2 mt3">
        <a class="card pad cat-brand" href="#/play/mix"><div class="row"><span class="icon-grad sm" style="background-image:linear-gradient(135deg,#8b7bff,#5b8cff)">${icon('shuffle')}</span><b class="h3 grow">Mixed practice</b>${icon('chevron-right', 'faint')}</div><p class="muted small" style="margin:.5rem 0 0">${allMode() ? `All ${pool().length} questions from every chapter, mixed.` : "20 questions from all chapters. Ones you haven't tried come first."}</p></a>
        <a class="card pad cat-brand" href="#/exam"><div class="row"><span class="icon-grad sm" style="background-image:linear-gradient(135deg,#8b7bff,#ff63a5)">${icon('graduation-cap')}</span><b class="h3 grow">Mock final</b>${icon('chevron-right', 'faint')}</div><p class="muted small" style="margin:.5rem 0 0">20 questions × 2 points, marked at the end like the real final.${last ? ` Last score: ${last.score}/${last.max}.` : ''}</p></a>
      </div>
      <div class="row mt2" style="gap:.6rem;flex-wrap:wrap"><span class="muted small">Questions per round</span>${roundPicker()}</div>
      ${mist ? `<a class="li mt2" style="--cat:var(--bad)" href="#/play/mistakes"><span class="icon-tile">${icon('rotate-ccw')}</span><span class="grow"><b>My mistakes</b><span class="muted small" style="display:block">${plural(mist, 'question')} you got wrong. Get them right to clear them.</span></span>${icon('chevron-right', 'faint')}</a>` : ''}
      <section class="sect"><h2 class="h2">Practice by type</h2><p class="muted small" style="margin:.2rem 0 0">The skills that come up most, pulled from every chapter.</p><div class="grid2 tight mt2">${SKILLS.map((k) => {
        const p = skillPool(k); if (!p.length) return '';
        return `<a class="li" href="#/play/skill/${k.id}"><span class="grow"><b>${esc(k.title)}</b><span class="muted xs" style="display:block">${plural(p.length, 'question')} · ${progressLine(p)}</span></span>${icon('play', 'catc')}</a>`;
      }).join('')}</div></section>
      <section class="sect"><h2 class="h2">Chapters</h2><div class="list mt2">${CH_ORDER.map((n) => {
        const p = chPool(n);
        return `<a class="li ch-${n}" href="#/ch/${n}"><span class="icon-tile chnum">${n}</span><span class="grow"><b>${esc(chTitle(n))}</b><div class="mt1">${bar(p.length ? p.filter(tried).length / p.length : 0)}</div><span class="muted xs">${progressLine(p)}</span></span>${icon('chevron-right', 'faint')}</a>`;
      }).join('')}</div></section>`);
    bindRound(pHome);
  }

  // ── Chapter ────────────────────────────────────────────────────────────────────────────────
  function pChapter(n) {
    if (!CH_INFO[n]) return pHome();
    const p = chPool(n), notes = BANK.notes[n] || [], routes = routesFor(n);
    const tables = Object.values(TABLES).filter((t) => t.ch === n);
    shell(`<div class="ch-${n}">
      ${backLink('#/', 'All chapters')}
      <div class="pagehead mt1"><span class="icon-solid chnum">${n}</span><div><p class="eyebrow catc">Chapter ${n}</p><h1 class="h1">${esc(chTitle(n))}</h1><p>${plural(p.length, 'question')} · ${progressLine(p)}</p></div></div>
      ${onlyOrigBanner()}
      <div class="row mt3" style="gap:.8rem;flex-wrap:wrap"><a class="btn btn-cat btn-lg" href="#/play/ch/${n}">${icon('play')} Practise this chapter</a>${roundPicker()}</div>
      <section class="sect"><h2 class="h2">Topics</h2><p class="muted small" style="margin:.2rem 0 0">Tap a topic to practise just that.</p><div class="list mt2">${topicsOf(n).map((t, i) => {
        const tp = p.filter((q) => q.topic === t); if (!tp.length) return '';
        return `<a class="li" href="#/play/topic/${n}/${i}"><span class="grow"><b>${esc(t)}</b><span class="muted xs" style="display:block">${progressLine(tp)}</span><div class="mt1">${bar(tp.filter(tried).length / tp.length)}</div></span>${icon('play', 'catc')}</a>`;
      }).join('')}</div></section>
      ${routes.length ? `<section class="sect"><h2 class="h2">Synthesis practice</h2><p class="muted small" style="margin:.2rem 0 0">Pick the reagent for each step, like the “show how this conversion can be carried out” questions.</p><div class="list mt2">${routes.map((r) => `<a class="li" href="#/route/${esc(r.id)}"><span class="grow"><b>${fmt(r.title || 'Route')}</b><span class="muted xs" style="display:block">${plural(r.steps.length, 'step')}${r.from ? ` · ${esc(r.from)}` : ''}</span></span>${icon('chevron-right', 'faint')}</a>`).join('')}</div></section>` : ''}
      ${notes.length || tables.length ? `<section class="sect"><h2 class="h2">Cheat sheet</h2><div class="card pad notes">${notes.map((s) => `<h3>${fmt(s.h)}</h3><ul>${(s.li || []).map((l) => `<li>${fmt(l)}</li>`).join('')}</ul>`).join('')}${tables.map((t) => `<h3>${esc(t.title)} (given in the exam)</h3>${tableHTML(t)}`).join('')}</div></section>` : ''}
    </div>`);
    bindRound(() => pChapter(n));
  }

  // ── Practice session ───────────────────────────────────────────────────────────────────────
  function runSession(cfg) {
    // cfg: { title, cat, list, leave, again, emptyTitle, emptyText }
    if (!cfg.list.length) return emptyState(cfg);
    const queue = cfg.list.map((q) => ({ q, retry: false }));
    let i = 0, firstRight = 0;
    const misses = [], retried = new Set();
    keyHandler = null;
    app().innerHTML = `<div class="${cfg.cat || 'cat-brand'}"><header class="playbar"><div class="in"><a class="iconbtn" href="${cfg.leave}" aria-label="Leave">${icon('x')}</a><span class="title grow"><span>${esc(cfg.title)}</span></span><span class="chip tabular" id="pcount"></span></div><div style="max-width:44rem;margin:0 auto;padding:0 1rem 10px"><div class="track md"><div class="fill fill-brand" id="pbar" style="width:0"></div></div></div></header><main class="playpage"><div class="card qcard anim-in" id="qcard"></div><div class="continue" id="cont"></div></main></div>`;
    const next = () => {
      if (i >= queue.length) return finish();
      const { q, retry } = queue[i];
      $('#pbar').style.width = `${(i / queue.length) * 100}%`;
      $('#pcount').textContent = `${i + 1} / ${queue.length}`;
      const card = $('#qcard');
      card.classList.remove('anim-in'); void card.offsetWidth; card.classList.add('anim-in');
      let view;
      const draw = (opts) => { view = renderQuestion(card, q, opts); if (retry) card.insertAdjacentHTML('afterbegin', `<p class="eyebrow bad" style="margin:0 0 .6rem">${icon('rotate-ccw')} Second try: you missed this one earlier</p>`); };
      const go = () => { i++; window.scrollTo({ top: 0 }); next(); };
      const answered = (ok) => {
        record(q, ok);
        if (!retry && ok) firstRight++;
        if (!ok) {
          misses.push(q);
          if (!retried.has(q.id)) { retried.add(q.id); queue.splice(Math.min(queue.length, i + 4), 0, { q, retry: true }); }
        }
        $('#cont').innerHTML = `<button class="btn ${ok ? 'btn-good' : 'btn-primary'} btn-lg" id="go">Continue ${icon('arrow-right')}</button>`;
        $('#go').addEventListener('click', go);
        keyHandler = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
        setTimeout(() => { const g = $('#go'); if (g) g.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
      };
      $('#cont').innerHTML = `<button class="btn btn-ghost" id="skip">I don't know – show answer</button>`;
      draw({ onAnswer: answered });
      keyHandler = (e) => view.key(e);
      $('#skip').addEventListener('click', () => { if (!view.done) { draw({ review: null, reviewOk: false }); answered(false); } });
    };
    const finish = () => {
      keyHandler = null;
      $('#pbar').style.width = '100%';
      $('#pcount').textContent = 'Done';
      $('#cont').innerHTML = '';
      const missed = [...new Map(misses.map((q) => [q.id, q])).values()];
      $('#qcard').outerHTML = `<div class="card pad-lg center anim-in"><p class="eyebrow">${esc(cfg.title)}</p><p class="display tabular" style="font-size:3.5rem;font-weight:800;line-height:1.05;margin:.4rem 0 0">${firstRight}<span class="faint" style="font-size:1.8rem">/${cfg.list.length}</span></p><p class="muted" style="margin:.2rem 0 0;font-weight:600">right first time</p><div class="row mt3" style="justify-content:center"><a class="btn btn-primary btn-lg" href="${location.hash}" id="again">${icon('rotate-ccw')} ${esc(cfg.again)}</a><a class="btn btn-secondary btn-lg" href="${cfg.leave}">Back</a></div></div>
        ${missed.length ? `<section class="card pad mt2"><h2 class="h3">Questions you missed</h2><p class="muted small" style="margin:.2rem 0 0">They stay in “My mistakes” on the home page until you get them right.</p><div class="list mt2">${missed.map((q) => `<div class="li ch-${q.ch}" style="display:block">${chChip(q.ch)} <span class="small muted">${esc(q.topic)}</span><div style="font-weight:600;margin-top:.3rem">${fmt(q.q)}</div><div class="small mt1">${fmt(q.why)}</div></div>`).join('')}</div></section>` : ''}`;
      $('#again').addEventListener('click', (e) => { e.preventDefault(); route(); });
    };
    next();
  }
  function emptyState(cfg) {
    shell(`<div class="card pad-lg center"><h1 class="h2">${esc(cfg.emptyTitle || 'No questions here')}</h1><p class="muted">${esc(cfg.emptyText || (S.settings.onlyOrig ? 'None of these come straight from the slides or past papers. Turn off “Only slides & past papers” in Settings to see the rest.' : 'Try another chapter.'))}</p><a class="btn btn-primary mt2" href="${cfg.leave || '#/'}">Back</a></div>`);
  }
  function pPlay(parts) {
    const [kind, a, b] = parts;
    const n = +a;
    if (kind === 'ch' && CH_INFO[n]) return runSession({ title: `Ch ${n} · ${chTitle(n)}`, cat: `ch-${n}`, list: take(chPool(n), 10, 3), leave: `#/ch/${n}`, again: againLabel(10) });
    if (kind === 'topic' && CH_INFO[n]) {
      const t = topicsOf(n)[+b];
      if (!t) return pChapter(n);
      return runSession({ title: `Ch ${n} · ${t}`, cat: `ch-${n}`, list: take(chPool(n).filter((q) => q.topic === t), 10, 3), leave: `#/ch/${n}`, again: againLabel(10) });
    }
    if (kind === 'skill') {
      const k = SKILLS.find((x) => x.id === a);
      if (!k) return pHome();
      return runSession({ title: k.title, list: take(skillPool(k), 10, 3), leave: '#/', again: againLabel(10) });
    }
    if (kind === 'mistakes') return runSession({ title: 'My mistakes', list: shuffle(mistakeList()).slice(0, allMode() ? undefined : 15), leave: '#/', again: 'Go again', emptyTitle: 'No mistakes left', emptyText: 'Questions you get wrong are saved here until you get them right.' });
    return runSession({ title: 'Mixed practice', list: interleave(take(pool(), 20, 5)), leave: '#/', again: againLabel(20) });
  }

  // ── Synthesis route: one reagent per step ──────────────────────────────────────────────────
  function pRoute(id) {
    const r = ROUTES.find((x) => x.id === id);
    if (!r) return pHome();
    const leave = `#/ch/${r.ch}`;
    const order = r.steps.map((s) => shuffle(s.choices.map((_, i) => i))); // the data lists the right reagent first
    let si = 0, wrongPicks = 0;
    const trail = () => [`<span class="fig-mol">${figHTML(r.start, 0.55)}</span>`].concat(r.steps.slice(0, si).map((s) => `<span class="step"><span class="xs">${fmt(s.choices[s.answer])}</span><span class="arr">→</span></span><span class="fig-mol">${figHTML(s.product, 0.55)}</span>`)).join('');
    const okBox = (s) => `<div class="feedback ok mt2"><div class="fbhead"><span class="dot">${icon('check')}</span><span>${fmt(s.choices[s.answer])}</span></div><div class="fbwhy">${fmt(s.why || '')}</div></div>`;
    shell(`<div class="ch-${r.ch}">${backLink(leave, `Chapter ${r.ch}`)}<h1 class="h2 mt1">${fmt(r.title || 'Synthesis')}</h1><p class="muted small" style="margin:.3rem 0 0">${r.from ? `${esc(r.from)} · ` : ''}${plural(r.steps.length, 'step')}. Pick the reagent for each step.</p><div id="rt"></div></div>`);
    const draw = (flash) => {
      const step = r.steps[si], cur = si === 0 ? r.start : r.steps[si - 1].product;
      $('#rt').innerHTML = `${si ? `<div class="card pad mt2"><p class="eyebrow">So far</p><div class="trail mt1">${trail()}</div></div>` : ''}${flash || ''}
        <div class="grid2 mt2"><div class="card pad center"><p class="eyebrow">Now you have</p><div class="qfig">${figHTML(cur, 1.15)}</div></div><div class="card pad center target"><p class="eyebrow gold">${icon('target')} Target</p><div class="qfig">${figHTML(r.target, 1.15)}</div></div></div>
        <div class="card qcard mt2"><p class="qtext" style="margin-top:0">Step ${si + 1} of ${r.steps.length}: which reagent?</p><div class="choices cols2">${order[si].map((i, k) => `<button class="choice" data-i="${i}"><span class="keycap hint">${k + 1}</span><span class="ctext">${fmt(step.choices[i])}</span></button>`).join('')}</div><div class="qfb"></div></div>`;
      const btns = $$('#rt .choice');
      btns.forEach((b) => b.addEventListener('click', () => pick(+b.dataset.i, b)));
      keyHandler = (e) => { const k = parseInt(e.key, 10); if (k >= 1 && k <= btns.length) { e.preventDefault(); btns[k - 1].click(); } };
    };
    const pick = (i, b) => {
      const step = r.steps[si];
      if (b.disabled) return;
      if (i !== step.answer) {
        wrongPicks++;
        b.classList.add('choice-wrong'); b.disabled = true;
        $('#rt .qfb').innerHTML = `<div class="feedback no"><div class="fbhead"><span class="dot">${icon('x')}</span>Not that one</div><div class="fbwhy">Try another reagent.</div></div>`;
        return;
      }
      si++;
      if (si < r.steps.length) { draw(okBox(step)); window.scrollTo({ top: 0 }); return; }
      keyHandler = null;
      const list = routesFor(r.ch), nextR = list[list.indexOf(r) + 1];
      $('#rt').innerHTML = `<div class="card pad-lg center anim-in mt2"><p class="eyebrow">${icon('target', 'gold')} Target reached</p><div class="qfig">${figHTML(r.target, 1.1)}</div><p class="muted small" style="margin:0">${wrongPicks ? `${plural(wrongPicks, 'wrong pick')} on the way.` : 'No wrong picks.'}</p>${okBox(step)}<div class="card pad mt2" style="text-align:left"><p class="eyebrow">Whole route</p><div class="trail mt1">${trail()}</div></div><div class="row mt3" style="justify-content:center">${nextR ? `<a class="btn btn-primary btn-lg" href="#/route/${esc(nextR.id)}">Next route ${icon('arrow-right')}</a>` : ''}<a class="btn btn-secondary btn-lg" href="${leave}">Back to chapter</a></div></div>`;
      window.scrollTo({ top: 0 });
    };
    draw();
  }

  // ── Mock final ─────────────────────────────────────────────────────────────────────────────
  function pExam() {
    const hist = S.exams.slice(-5).reverse();
    shell(`${backLink('#/', 'Home')}<div class="pagehead mt1"><span class="icon-solid cat-brand">${icon('graduation-cap')}</span><div><h1 class="h1">Mock final</h1><p>20 questions worth 2 points each, spread over the chapters like the past finals. You see the answers after you hand it in.</p></div></div>${onlyOrigBanner()}
      <div class="card pad-lg mt3 cat-brand"><div class="row"><span class="chip">${icon('list-checks')} 20 questions</span><span class="chip">${icon('target')} 40 points</span><span class="chip">${icon('clock')} No time limit</span></div><p class="muted small mt2">Per chapter: ${CH_ORDER.map((c) => `Ch ${c} ×${EXAM_SPLIT[c]}`).join(' · ')}</p><button class="btn btn-primary btn-lg mt2" id="exgo">${icon('play')} Start the mock final</button></div>
      ${hist.length ? `<section class="sect"><h2 class="h2">Past attempts</h2><div class="list mt2">${hist.map((e) => `<div class="li"><span class="grow"><b>${e.score}/${e.max}</b> <span class="muted small">· ${Math.round((e.score / e.max) * 100)}% · ${esc(e.date)} · ${Math.round(e.secs / 60)} min</span></span></div>`).join('')}</div></section>` : ''}`);
    $('#exgo').addEventListener('click', () => runExam(buildExam()));
  }
  function runExam(qs) {
    const given = new Array(qs.length).fill(undefined), oks = new Array(qs.length).fill(false);
    let cur = 0; const t0 = Date.now();
    keyHandler = null;
    app().innerHTML = `<div class="cat-brand"><header class="playbar"><div class="in"><button class="iconbtn" id="exleave" aria-label="Leave">${icon('x')}</button><span class="title grow"><span>Mock final</span></span><span class="chip tabular" id="exclock">${icon('clock')} 0:00</span></div></header><main class="playpage"><div class="examnav" id="exnav"></div><div class="card qcard mt2" id="exq"></div><div class="continue" id="excont"></div></main></div>`;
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
        renderQuestion($('#exqi', host), q, { exam: true, noMeta: true });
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
      qs.forEach((q, i) => { if (given[i] === undefined) return; if (oks[i]) score += 2; record(q, oks[i]); }); // blanks are not saved as mistakes
      const secs = Math.round((Date.now() - t0) / 1000), max = qs.length * 2;
      S.exams.push({ date: today(), score, max, secs }); save();
      const byCh = CH_ORDER.map((c) => { const idx = qs.map((q, i) => (q.ch === c ? i : -1)).filter((i) => i >= 0); return { c, n: idx.length, r: idx.filter((i) => given[i] !== undefined && oks[i]).length }; }).filter((x) => x.n);
      window.scrollTo(0, 0);
      app().innerHTML = `<div class="cat-brand"><header class="playbar"><div class="in"><a class="iconbtn" href="#/" aria-label="Close">${icon('x')}</a><span class="title grow"><span>Mock final · results</span></span></div></header><main class="playpage">
        <div class="card pad-lg center anim-in"><p class="eyebrow">Your score</p><p class="display tabular" style="font-size:3.5rem;font-weight:800;line-height:1.05;margin:.4rem 0 0">${score}<span class="faint" style="font-size:1.8rem">/${max}</span></p><p class="muted" style="margin:.2rem 0 0;font-weight:600">${Math.round((score / max) * 100)}% in ${Math.floor(secs / 60)} min ${secs % 60} s</p>
        <div class="list mt3" style="text-align:left">${byCh.map((x) => `<div class="li ch-${x.c}">${chChip(x.c)}<span class="grow small">${esc(chTitle(x.c))}</span><b class="tabular">${x.r}/${x.n}</b></div>`).join('')}</div>
        <p class="muted small mt2">Wrong answers are added to “My mistakes” on the home page.</p>
        <div class="row mt2" style="justify-content:center"><button class="btn btn-primary btn-lg" id="exagain">${icon('rotate-ccw')} New mock final</button><a class="btn btn-secondary btn-lg" href="#/">Home</a></div></div>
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

  // ── Settings ───────────────────────────────────────────────────────────────────────────────
  function pSettings() {
    const nOrig = ALL.filter(isOrig).length, nExam = ALL.filter((q) => q.orig === 'exam').length, nSlide = ALL.filter((q) => q.orig === 'slide').length;
    shell(`${backLink('#/', 'Home')}<h1 class="h1 mt1">Settings</h1>
      <div class="card pad mt3">
        <div class="setrow"><div class="grow"><b>Only slides &amp; past papers</b><p>Hide the questions written in the exam style and keep only ones taken straight from the slides (${nSlide}) or from past finals, midterms and quizzes (${nExam}). ${nOrig} of ${ALL.length} questions.</p></div><button class="toggle ${S.settings.onlyOrig ? 'on' : ''}" id="tOrig" role="switch" aria-checked="${S.settings.onlyOrig}" aria-label="Only slides and past papers"></button></div>
        <div class="setrow"><div class="grow"><b>Questions per round</b><p>10 at a time, or every question in the chapter, topic or type in one go. The mock final stays at 20.</p></div>${roundPicker()}</div>
        <div class="setrow"><div class="grow"><b>Theme</b></div><div class="segbig"><button data-th="dark" class="${S.settings.theme === 'dark' ? 'on' : ''}">${icon('moon')} Dark</button><button data-th="light" class="${S.settings.theme === 'light' ? 'on' : ''}">${icon('sun')} Light</button></div></div>
        <div class="setrow"><div class="grow"><b>Start over</b><p>Clears what you have answered, your mistakes and your mock-final scores in this browser.</p></div><button class="btn btn-bad btn-sm" id="reset">Reset</button></div>
      </div>
      <section class="sect"><h2 class="h2">Where the questions come from</h2><div class="card pad mt2 notes"><p class="muted" style="margin-top:0">Every question has a tag: <span class="chip goldc">${icon('file-text')} past paper</span> taken from a past exam or quiz, <span class="chip goodc">${icon('book-open')} slides</span> taken from the chapter slides, or <span class="chip muted">${icon('sparkles')} Like …</span> written in the style of that past-paper question. A topic is only included if a past paper asks about it.</p></div></section>`);
    $('#tOrig').addEventListener('click', () => { S.settings.onlyOrig = !S.settings.onlyOrig; save(); pSettings(); });
    bindRound(pSettings);
    $$('[data-th]').forEach((b) => b.addEventListener('click', () => { S.settings.theme = b.dataset.th; save(); applyTheme(); pSettings(); }));
    $('#reset').addEventListener('click', () => { if (confirm('Clear everything you have answered in this browser? This cannot be undone.')) { const keep = S.settings; S = fresh(); S.settings = keep; save(); pSettings(); } });
  }
  function applyTheme() { document.documentElement.dataset.theme = S.settings.theme === 'light' ? 'light' : 'dark'; }

  // ── Router ─────────────────────────────────────────────────────────────────────────────────
  function route() {
    const [p, ...rest] = (location.hash || '#/').replace(/^#\/?/, '').split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (p === 'ch') return pChapter(+rest[0]);
    if (p === 'play') return pPlay(rest);
    if (p === 'route') return pRoute(rest[0]);
    if (p === 'exam') return pExam();
    if (p === 'settings') return pSettings();
    return pHome();
  }
  applyTheme();
  window.addEventListener('hashchange', route);
  route();
  window.CHM_APP = { S: () => S, renderQuestion, pool, ALL };
})();
