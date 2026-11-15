/* Figures: skeletal structures (pre-rendered SVG from assets/mols.js), reactions, Newman projections,
   Fischer projections and cyclohexane chairs. Everything draws in currentColor so it follows the theme. */
'use strict';
(function () {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ── Chemistry text: subscripts, charges, SN1/SN2, pKa, italics ───────────────────────────────
  const ELEMENTS = new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Cr Mn Fe Co Ni Cu Zn Br Ag Sn I Hg Pd Pt Os D X R Et Me Ph Bu Pr Ac Ts Ms Tf Ar'.split(' '));
  function isFormula(tok) {
    if (!/^[A-Z(]/.test(tok) || !/\d/.test(tok)) return false;
    const bare = tok.replace(/[()[\]]/g, '');
    const parts = bare.match(/[A-Z][a-z]?|\d+|[a-z]+/g) || [];
    let syms = 0;
    for (const p of parts) {
      if (/^\d+$/.test(p)) continue;
      if (!ELEMENTS.has(p)) return false;
      syms++;
    }
    if (syms === 1 && /\d{2,}/.test(bare)) return false; // "S21", "F20": exam names, not formulas
    return syms > 0;
  }
  const subDigits = (tok) => esc(tok).replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>');
  function fmt(s) {
    if (s == null) return '';
    let t = String(s);
    const parts = t.split(/(\*[^*\n]+\*)/g);
    return parts.map((p) => {
      if (/^\*[^*]+\*$/.test(p)) return `<i>${fmtPlain(p.slice(1, -1))}</i>`;
      return fmtPlain(p);
    }).join('');
  }
  function fmtPlain(t) {
    // Charges written as ^+, ^-, ^2-, ^2+ ; arrows ->
    const out = [];
    const re = /(\^\d?[+-])|(->)|(\n)|([A-Za-z0-9()[\]]+)|([^A-Za-z0-9()[\]^\n-]+|-|\^)/g;
    let m;
    while ((m = re.exec(t))) {
      if (m[1]) out.push(`<sup>${m[1].slice(1).replace('-', '−')}</sup>`);
      else if (m[2]) out.push('→');
      else if (m[3]) out.push('<br>');
      else if (m[4]) {
        const w = m[4];
        if (/^S[Nn][12]$/.test(w)) out.push(`S<sub>N</sub>${w[2]}`);
        else if (w === 'pKa') out.push('pK<sub>a</sub>');
        else if (isFormula(w)) out.push(subDigits(w));
        else out.push(esc(w));
      } else out.push(esc(m[5]));
    }
    return out.join('');
  }

  // SVG <text> with subscripts for formula labels (Newman, Fischer, chair).
  function svgLabel(x, y, label, anchor = 'middle', size = 15) {
    const s = String(label);
    const bits = [];
    let i = 0;
    const re = /([A-Za-z)\]])(\d+)|(\^\d?[+-])/g;
    let m, last = 0;
    while ((m = re.exec(s))) {
      if (m[3]) {
        bits.push({ t: s.slice(last, m.index), k: 'n' });
        bits.push({ t: m[3].slice(1).replace('-', '−'), k: 'sup' });
      } else {
        bits.push({ t: s.slice(last, m.index) + m[1], k: 'n' });
        bits.push({ t: m[2], k: 'sub' });
      }
      last = re.lastIndex;
    }
    bits.push({ t: s.slice(last), k: 'n' });
    let tsp = '';
    let shift = 0;
    for (const b of bits) {
      if (!b.t) continue;
      const dy = b.k === 'sub' ? 4 - shift : b.k === 'sup' ? -6 - shift : -shift;
      shift += dy;
      tsp += `<tspan dy="${dy}"${b.k !== 'n' ? ` font-size="${Math.round(size * 0.72)}"` : ''}>${esc(b.t)}</tspan>`;
      i++;
    }
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="central" font-size="${size}" font-weight="600" fill="currentColor" stroke="none">${tsp}</text>`;
  }
  const anchorFor = (dx) => (dx > 0.35 ? 'start' : dx < -0.35 ? 'end' : 'middle');

  // ── Skeletal structures ──────────────────────────────────────────────────────────────────────
  const BASE = 1.4; // RDKit draws bonds about 18 px long; 1.4x reads better on screen
  function molSVG(smi, scale = 1) {
    const M = window.MOLS || {};
    const svg = M[smi] || M[String(smi).replace(/ condensed$/, '')];
    if (!svg) return `<span class="mol-missing" title="${esc(smi)}">${esc(smi)}</span>`;
    const w = +(svg.match(/width='([\d.]+)px'/) || [])[1] || 100;
    const h = +(svg.match(/height='([\d.]+)px'/) || [])[1] || 100;
    return svg.replace(/width='[\d.]+px' height='[\d.]+px'/, `width='${Math.round(w * scale * BASE)}' height='${Math.round(h * scale * BASE)}'`);
  }

  // ── Newman projection ────────────────────────────────────────────────────────────────────────
  function newmanSVG(n, scale = 1) {
    const c = 110, R = 40, L = 86;
    const rad = (d) => (d * Math.PI) / 180;
    const front = n.front || [], back = n.back || [];
    const fa = [-90, 30, 150];
    const ba = n.eclipsed ? [-90 + 18, 30 + 18, 150 + 18] : [-30, 90, 210];
    let s = `<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="currentColor" stroke-width="2.2"/>`;
    ba.forEach((a, i) => {
      const dx = Math.cos(rad(a)), dy = Math.sin(rad(a));
      s += `<line x1="${c + dx * R}" y1="${c + dy * R}" x2="${c + dx * L}" y2="${c + dy * L}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
      if (back[i]) s += svgLabel(c + dx * (L + 12), c + dy * (L + 12), back[i], anchorFor(dx));
    });
    fa.forEach((a, i) => {
      const dx = Math.cos(rad(a)), dy = Math.sin(rad(a));
      s += `<line x1="${c}" y1="${c}" x2="${c + dx * L}" y2="${c + dy * L}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
      if (front[i]) s += svgLabel(c + dx * (L + 12), c + dy * (L + 12), front[i], anchorFor(dx));
    });
    s += `<circle cx="${c}" cy="${c}" r="2.6" fill="currentColor"/>`;
    const W = 220;
    return `<svg class="mol fig" xmlns="http://www.w3.org/2000/svg" viewBox="-30 -8 ${W + 60} ${W + 10}" width="${Math.round((W + 60) * 0.8 * scale)}" height="${Math.round((W + 10) * 0.8 * scale)}">${s}</svg>`;
  }

  // ── Fischer projection ───────────────────────────────────────────────────────────────────────
  function fischerSVG(f, scale = 1) {
    const rows = f.rows || (f.left !== undefined ? [[f.left, f.right]] : []);
    const cx = 120, gap = 62, arm = 52, top = 34;
    const y0 = top + 26;
    const yEnd = y0 + gap * (rows.length - 1) + 30;
    let s = `<line x1="${cx}" y1="${top + 12}" x2="${cx}" y2="${yEnd}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
    s += svgLabel(cx, top, f.top || '', 'middle');
    rows.forEach((r, i) => {
      const y = y0 + i * gap + 4;
      s += `<line x1="${cx - arm}" y1="${y}" x2="${cx + arm}" y2="${y}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
      s += svgLabel(cx - arm - 6, y, r[0], 'end');
      s += svgLabel(cx + arm + 6, y, r[1], 'start');
    });
    s += svgLabel(cx, yEnd + 14, f.bottom || '', 'middle');
    const H = yEnd + 30;
    return `<svg class="mol fig" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 ${H}" width="${Math.round(240 * 0.85 * scale)}" height="${Math.round(H * 0.85 * scale)}">${s}</svg>`;
  }

  // ── Cyclohexane chair ────────────────────────────────────────────────────────────────────────
  // 3D chair projected so the right tip (C1) points up and the left tip (C4) points down.
  // C1 right tip, C2 back edge, C3 back-left, C4 left tip, C5 front-left, C6 front-right.
  function chairSVG(ch, scale = 1) {
    // Textbook chair: ring atoms on a tilted hexagon, alternately up (z+) and down (z-).
    // C1 = right tip (up), C2 back-right, C3 back-left (up), C4 left tip (down), C5 front-left (up), C6 front-right.
    const h = 0.27, depth = 0.34, shear = 0.16, S = 80; // shear keeps back carbons off the front ones' verticals
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const th = (k * 60 * Math.PI) / 180, up = k % 2 === 0;
      pts.push({ x: (Math.cos(th) - shear * Math.sin(th)) * S, y: (-(up ? h : -h) - depth * Math.sin(th)) * S, up });
    }
    const cx = 0, cy = pts.reduce((a, p) => a + p.y, 0) / 6;
    const box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    const grow = (x, y) => { box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y); box.x1 = Math.max(box.x1, x); box.y1 = Math.max(box.y1, y); };
    let s = '';
    for (let k = 0; k < 6; k++) {
      const a = pts[k], b = pts[(k + 1) % 6];
      grow(a.x, a.y);
      s += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    for (const key of Object.keys(ch || {})) {
      const m = /^([1-6])([ae])$/.exec(key);
      if (!m) continue;
      const k = +m[1] - 1, p = pts[k];
      let dx, dy, len;
      if (m[2] === 'a') { dx = 0; dy = p.up ? -1 : 1; len = 0.6 * S; }
      else {
        // equatorial: parallel to the ring bonds one removed (C(k+1)-C(k+2)), pointing away from the ring
        const a = pts[(k + 1) % 6], b = pts[(k + 2) % 6];
        dx = b.x - a.x; dy = b.y - a.y;
        if (dx * (p.x - cx) + dy * (p.y - cy) < 0) { dx = -dx; dy = -dy; }
        const n = Math.hypot(dx, dy); dx /= n; dy /= n; len = 0.62 * S;
      }
      const x2 = p.x + dx * len, y2 = p.y + dy * len;
      s += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`;
      const anchor = m[2] === 'a' ? 'middle' : anchorFor(dx);
      const lx = x2 + dx * (m[2] === 'a' ? 0 : 6), ly = y2 + (m[2] === 'a' ? (dy < 0 ? -9 : 17) : dy * 6 + 5);
      s += svgLabel(lx, ly, ch[key], anchor);
      const w = String(ch[key]).replace(/[()]/g, 'x').length * 8.6;
      const lx0 = anchor === 'middle' ? lx - w / 2 : anchor === 'end' ? lx - w : lx;
      grow(x2, y2); grow(lx0, ly - 14); grow(lx0 + w, ly + 5);
    }
    const pad = 8, W = box.x1 - box.x0 + 2 * pad, H = box.y1 - box.y0 + 2 * pad;
    return `<svg class="mol fig" xmlns="http://www.w3.org/2000/svg" viewBox="${(box.x0 - pad).toFixed(1)} ${(box.y0 - pad).toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" width="${Math.round(W * 0.9 * scale)}" height="${Math.round(H * 0.9 * scale)}">${s}</svg>`;
  }

  // ── Any figure ───────────────────────────────────────────────────────────────────────────────
  function figHTML(f, scale = 1) {
    if (f == null) return '';
    if (typeof f === 'string') return f === '?' ? '<span class="fig-q">?</span>' : `<span class="fig-mol">${molSVG(f, scale)}</span>`;
    if (Array.isArray(f)) return f.map((x) => figHTML(x, scale)).join('<span class="fig-plus">+</span>');
    if (f.smiles !== undefined) {
      // condensed: groups written as text, the way the paper draws this structure (tools/render.py)
      const k = (s) => (f.condensed ? `${s} condensed` : s);
      if (Array.isArray(f.smiles)) return `<span class="fig-row">${f.smiles.map((s) => `<span class="fig-mol">${molSVG(k(s), scale)}</span>`).join('')}</span>`;
      return `<span class="fig-mol">${molSVG(k(f.smiles), scale)}</span>`;
    }
    if (f.newman) return `<span class="fig-mol">${newmanSVG(f.newman, scale)}</span>`;
    if (f.fischer) return `<span class="fig-mol">${fischerSVG(f.fischer, scale)}</span>`;
    if (f.chair) return `<span class="fig-mol">${chairSVG(f.chair, scale)}</span>`;
    if (f.text !== undefined) return `<span class="fig-text">${fmt(f.text)}</span>`;
    if (f.row) {
      const labels = f.labels || [];
      return `<span class="fig-row">${f.row.map((x, i) => `<span class="fig-cell">${figHTML(x, scale)}${labels[i] ? `<span class="fig-label">${fmt(labels[i])}</span>` : ''}</span>`).join('')}</span>`;
    }
    if (f.rxn) {
      const r = f.rxn;
      const side = (v) => (Array.isArray(v) ? v : [v]).map((x) => figHTML(x, scale)).join('<span class="fig-plus">+</span>');
      return `<span class="fig-rxn"><span class="fig-side">${side(r.from)}</span><span class="fig-arrow"><span class="fig-over">${fmt(r.over || '')}</span><svg viewBox="0 0 120 14" width="120" height="14" aria-hidden="true"><line x1="2" y1="7" x2="112" y2="7" stroke="currentColor" stroke-width="2.2"/><path d="M104 1 L118 7 L104 13 Z" fill="currentColor"/></svg><span class="fig-under">${fmt(r.under || '')}</span></span><span class="fig-side">${side(r.to)}</span></span>`;
    }
    return '';
  }

  window.FIG = { fmt, esc, figHTML, molSVG, newmanSVG, fischerSVG, chairSVG };
})();
