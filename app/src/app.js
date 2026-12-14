{
'use strict';
const $ = s => document.querySelector(s);
const L = s => (globalThis.I18N ? I18N.L(s) : s);
const PAD = 64, GRID = 9.6;
let PX = 64; // left margin of the page (from the file's page setup)
const snap = v => Math.max(0, Math.round(v / GRID) * GRID);
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const texCache = new Map();
function tex(t, display) {
  const k = t + (display ? '\u0001' : '');
  let h = texCache.get(k);
  if (h === undefined) {
    try { h = katex.renderToString(t, { throwOnError: false, strict: 'ignore', output: 'html', displayMode: false, trust: c => c.command === '\\htmlClass' }); }
    catch (e) { h = `<span style="color:#e0301e">${escH(t)}</span>`; }
    if (texCache.size > 5000) texCache.clear();
    texCache.set(k, h);
  }
  return h;
}

// ---------------------------------------------------------------- state
const S = { doc: null, name: 'Fără titlu', sel: null, editing: null, caret: null, zoom: 1, dirty: false, undo: [], redo: [], tab: 'vars', savePath: null };
globalThis.CalcApp = { get doc() { return S.doc; }, pdf: () => exportPdf(), print: () => printPdf(), pages: () => { setZoom(1); return paginate(pagePxOf()); }, hf: () => headerFooter(S.doc.page), get PX() { return PX; } };
const nodes = new Map(); // region -> element
let uid = 0;
const sheet = $('#sheet'), canvas = $('#canvas'), caretEl = $('#caret');

function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms); }
function setDirty(v) { S.dirty = v; $('#docState').textContent = v ? 'Modificat' : 'Salvat'; if (v) queueDraft(); }

// ---------------------------------------------------------------- undo
const clone = x => (x == null ? x : JSON.parse(JSON.stringify(x)));
function snapRegion(r) {
  return { ...r, math: r.math && { ...r.math, ast: clone(r.math.ast), fmt: { ...r.math.fmt }, result: null }, text: r.text && { ...r.text, paras: clone(r.text.paras), inline: r.text.inline.map(x => ({ ...x, math: { ...x.math, ast: clone(x.math.ast) } })) }, picture: r.picture && { ...r.picture }, plot: r.plot && { spec: clone(r.plot.spec) }, solve: r.solve && { ...r.solve, inner: r.solve.inner.map(x => ({ ...x, math: x.math && { ...x.math, ast: clone(x.math.ast) } })) }, xy: r.xy && { ...r.xy, xs: clone(r.xy.xs), ys: clone(r.xy.ys), xdom: { ...r.xy.xdom }, ydom: { ...r.xy.ydom } } };
}
function pushUndo() { S.undo.push(S.doc.regions.map(snapRegion)); if (S.undo.length > 100) S.undo.shift(); S.redo = []; syncUndo(); }
function restore(from, to) {
  if (!from.length) return;
  to.push(S.doc.regions.map(snapRegion));
  S.doc.regions = from.pop().map(r => { const c = snapRegion(r); c.dirty = true; if (c.math) c.math.touched = true; if (c.solve) c.solve.inner.forEach(x => { if (x.math) { x.dirty = true; x.math.touched = true; } }); return c; });
  S.sel = null; closeEditor(false); renderAll(); setDirty(true); syncUndo();
}
function syncUndo() { $('#bUndo').disabled = !S.undo.length; $('#bRedo').disabled = !S.redo.length; }

// ---------------------------------------------------------------- render
// A shown comparison (σ ≤ σa =) is a check: green when it holds, red when it does not.
const CMP_OPS = new Set(['lessThan', 'greaterThan', 'lessOrEqual', 'greaterOrEqual', 'equal', 'notEqual']);
function checkState(m) {
  if (!m || !m.ast) return 0;
  const a = m.ast, ev = a.t === 'eval' ? a : a.t === 'define' && a.rhs && a.rhs.t === 'eval' ? a.rhs : null; if (!ev) return 0;
  let e = ev.e; while (e && e.t === 'parens') e = e.e;
  if (!e || e.t !== 'op' || !CMP_OPS.has(e.op)) return 0;
  const res = m.result || {}, v = res.value; if (!v || res.error) return 0;
  if (MC.isQ(v)) return v.v ? 1 : -1;
  if (MC.isM(v)) return v.data.every(q => q && q.v) ? 1 : -1;
  return 0;
}
function mathTex(m) {
  const a = m.ast, res = m.result || {};
  const ctx = { known: m.known };
  let valT = '';
  if (res.error) valT = '\\color{#e0301e}{?}';
  else if (res.value) {
    try {
      if (res.unit && res.unit.node.t === 'id' && res.unit.node.base === 'deg' && MC.isQ(res.value)) {
        const f = MC.fmtNum(res.value.v / res.unit.q.v, m.fmt);
        valT = `\\color{#0a5bd6}{${f.e !== undefined ? `${f.m}\\cdot 10^{${f.e}}` : f.m}^{\\circ}}`;
      } else valT = `\\color{#0a5bd6}{${MC.valueTex(res.value, res.unit, m.fmt)}}`;
    } catch (e) { res.error = e.message; valT = '\\color{#e0301e}{?}'; }
  }
  if (a.t === 'define' && a.rhs.t === 'eval') return MC.toTex({ ...a, rhs: a.rhs.e }, ctx) + '=' + valT;
  if (a.t === 'eval') return MC.toTex(a.e, ctx) + '=' + valT;
  if (a.t === 'symeval') return MC.toTex(a.e, ctx) + '\\rightarrow' + (res.error ? '\\color{#e0301e}{?}' : res.sym ? `\\color{#0a5bd6}{${MC.toTex(res.sym, ctx)}}` : '');
  return MC.toTex(a, ctx);
}
// fonts named in files, with look-alikes that ship on a Mac (or Linux, for tests)
function fontStack(f) {
  const n = String(f).replace(/\s+CE$/i, '').replace(/["';]/g, '');
  const alt = { 'Times New Roman': "Times, 'Liberation Serif', serif", Arial: "Helvetica, 'Liberation Sans', sans-serif", Calibri: "Carlito, 'Helvetica Neue', sans-serif", Cambria: 'Caladea, Georgia, serif', Tahoma: "Verdana, 'DejaVu Sans', sans-serif", 'Segoe UI': "-apple-system, 'Helvetica Neue', sans-serif" }[n] || 'sans-serif';
  return `'${n}', ${alt}`;
}
function textBoxStyle(r) {
  const a = (r.text && r.text.attrs && r.text.attrs.FontFamily) ? r.text.attrs : { FontFamily: 'Tahoma', FontSize: '14.666666666666668' }; // Mathcad's default text style
  const st = [`font-family:${fontStack(a.FontFamily)}`];
  if (+a.FontSize) st.push(`font-size:${+a.FontSize}px`);
  st.push(`font-weight:${a.FontWeight === 'Bold' ? 700 : 400}`, `font-style:${a.FontStyle === 'Italic' ? 'italic' : 'normal'}`);
  return st.join(';');
}
// line spacing of a font as WPF uses it (ascent + descent + gap, per unit of size)
function lineFactor(f) {
  const n = String(f || '').replace(/\s+CE$/i, '').toLowerCase();
  return { calibri: 1.2207, cambria: 1.1719, tahoma: 1.2069, verdana: 1.2153, 'segoe ui': 1.3301, georgia: 1.1362, 'courier new': 1.1328 }[n] || 1.149;
}
function textHtml(r) {
  const t = r.text;
  const at = t.inline.map((x, k) => ({ k, ...MC.locate(t.paras, x.pos) }));
  const paras = t.paras.length ? t.paras : [{ runs: [] }];
  return paras.map((p, pi) => {
    let ci = 0, h = '';
    const atoms = at.filter(a => a.pi === pi).sort((a, b) => a.ci - b.ci), atoms0 = atoms.length;
    const atom = a => `<span class="inl" contenteditable="false" data-k="${a.k}">${tex(mathTex(t.inline[a.k].math))}</span>`;
    const runHtml = (run, txt) => {
      if (!txt) return '';
      let s = escH(txt).replace(/\n/g, '<br>');
      const st = [];
      if (run.size) st.push(`font-size:${run.size}px`);
      if (run.ff) st.push(`font-family:${fontStack(run.ff)}`);
      if (run.color && /^#[0-9a-f]{8}$/i.test(run.color)) st.push(`color:#${run.color.slice(3)}`);
      if (run.b) s = `<b>${s}</b>`; if (run.i) s = `<i>${s}</i>`; if (run.u) s = `<u>${s}</u>`;
      return st.length ? `<span data-size="${run.size || ''}" data-ff="${escH(run.ff || '')}" data-color="${escH(run.color || '')}" style="${st.join(';')}">${s}</span>` : s;
    };
    for (const run of p.runs) {
      let txt = run.text, off = 0;
      while (atoms.length && atoms[0].ci <= ci + txt.length) {
        const a = atoms.shift(); const cut = a.ci - ci - off;
        h += runHtml(run, txt.slice(0, cut) ); h += atom(a);
        txt = txt.slice(cut); off += cut;
      }
      h += runHtml(run, txt); ci += run.text.length;
    }
    while (atoms.length) h += atom(atoms.shift());
    const ps = [];
    if (t.attrs && t.attrs.FontFamily && !atoms0) { // a file's text: line height as WPF computes it, from the largest run
      const bs = +t.attrs.FontSize || 14.67, bf = t.attrs.FontFamily;
      const lh = Math.max(...(p.runs.length ? p.runs : [{}]).map(x => (x.size || bs) * lineFactor(x.ff || bf)));
      if (isFinite(lh) && lh > 0) ps.push(`line-height:${Math.round(lh * 100) / 100}px`);
    }
    if (p.align && p.align !== 'Left') ps.push(`text-align:${p.align.toLowerCase()}`);
    if (p.indent) ps.push(`text-indent:${p.indent}px`);
    // margins as WPF lays them out: the file's own, or "auto" (one line above and below), plus a list's
    const m = p.margin || null; // a paragraph without Margin: none (as Mathcad shows it)
    const lt = pi ? p.lt || 0 : 0, lb = pi < paras.length - 1 ? p.lb || 0 : 0; // a list's auto margin does not show at the edge of the text
    if (m || p.lx || lt || lb) { const q = m || [0, 0, 0, 0]; ps.push(`margin:${Math.max(q[1], lt)}px ${q[2]}px ${Math.max(q[3], lb)}px ${q[0] + (p.lx || 0)}px`); }
    const da = [p.indent ? ` data-indent="${p.indent}"` : '', p.margin ? ` data-margin="${p.margin.join(',')}"` : '', p.auto ? ` data-auto="${p.am || 0}"` : '',
      p.list ? ` data-list="${p.list.join(',')}" data-lx="${p.lx || 0}"` : '', p.lt ? ` data-lt="${p.lt}"` : '', p.lb ? ` data-lb="${p.lb}"` : ''].join('');
    return `<p${p.list ? ' class="li"' : ''}${ps.length ? ` style="${ps.join(';')}"` : ''}${da}>${h || '<br>'}</p>`;
  }).join('');
}
function renderRegion(r) {
  if (r._inner) return renderRegion(r._inner.r);
  let el = nodes.get(r);
  if (!el) { el = document.createElement('div'); nodes.set(r, el); el._r = r; sheet.appendChild(el); }
  el.className = 'rg ' + r.kind + (S.sel === r ? ' sel' : '') + (S.editing && S.editing.r === r ? ' editing' : '');
  el.style.left = (PX + r.left) + 'px'; el.style.top = (PAD + r.top - (el._sh || 0)) + 'px';
  let html = '';
  if (r.kind === 'math' && r.math.ast.t === 'define' && r.math.ast.rhs.t === 'combo') {
    const cb = r.math.ast.rhs, key = 'cb' + cb.sel + cb.names.join('|');
    if (el._tex !== key) {
      el._tex = key;
      el.innerHTML = `${tex(MC.toTex(r.math.ast.lhs, { known: r.math.known }) + '\\coloneqq')}<label class="cbx">${cb.prefix ? `<span>${escH(cb.prefix)}</span>` : ''}<select>${cb.names.map((n, i) => `<option value="${i}"${i === cb.sel ? ' selected' : ''}>${escH(n)}</option>`).join('')}</select></label>`;
      const s = el.querySelector('select');
      s.addEventListener('pointerdown', e => e.stopPropagation()); s.addEventListener('mousedown', e => e.stopPropagation());
      s.addEventListener('change', () => { cb.sel = +s.value; r.math.comboChanged = true; recalc(); setDirty(true); });
    }
    el.classList.toggle('err', !!(r.math.result && r.math.result.error)); el.title = (r.math.result && r.math.result.error) || '';
  } else if (r.kind === 'math' && r.math.ast.t === 'call' && r.math.ast.fn.base === 'include' && !r.math.ast.fn.sub) {
    const res = r.math.result || {}, a0 = r.math.ast.args[0], file = a0 && a0.t === 'str' ? a0.v : '?', inc = res.included;
    const sub = res.error ? escH(res.error) : inc ? `${inc.n} ${inc.n === 1 ? 'definiție' : 'definiții'} preluate${inc.errs ? ` · ${inc.errs} cu erori în foaia inclusă` : ''}` : '';
    const key = 'inc' + file + sub;
    if (el._tex !== key) { el._tex = key; el.innerHTML = `<span class="inc"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2H4.5A1.5 1.5 0 003 3.5v9A1.5 1.5 0 004.5 14h7a1.5 1.5 0 001.5-1.5V5.5z"/><path d="M9.5 2v3.5H13M5.5 9h5M8 6.5v5"/></svg><span><b>Include</b> ${escH(file)}<small>${sub}</small></span></span>`; }
    el.classList.toggle('err', !!res.error && !/^Se încarcă/.test(res.error)); el.title = '';
  } else if (isScript(r)) {
    renderScript(r, el);
  } else if (r.kind === 'math' && r.math.ast.t === 'define' && r.math.ast.rhs.t === 'call' && ['slider', 'checkbox', 'textbox'].includes(r.math.ast.rhs.fn.base) && !r.math.ast.rhs.fn.sub) {
    renderControl(r, el);
  } else if (r.kind === 'math') {
    const t = mathTex(r.math);
    const ck = checkState(r.math), key = t + '|' + ck;
    if (el._tex !== key) { el._tex = key; html = '<span class="blm"></span>' + tex(t) + (ck ? `<span class="ck ${ck > 0 ? 'ok' : 'bad'}" title="${ck > 0 ? 'Verificare îndeplinită' : 'Verificare neîndeplinită'}">${ck > 0 ? '✓' : '✗'}</span>` : ''); el.innerHTML = html; }
    el.classList.toggle('chk-bad', ck < 0);
    el._bl = true; queueAlign(el);
    const err = r.math.result && r.math.result.error && (r.math.ast.t === 'eval' || r.math.ast.t === 'define');
    el.classList.toggle('err', !!err);
    el.title = err ? r.math.result.error : '';
  } else if (r.kind === 'text') {
    if (!(S.editing && S.editing.r === r)) {
      el.style.width = (r.width || r.w || 240) + 'px';
      const h = textHtml(r);
      if (el._html !== h) { el._html = h; el.innerHTML = `<div class="tx" style="${textBoxStyle(r)}">${h}</div><span class="grip"></span>`; }
    }
    const err = r.text.inline.some(x => x.math.result && x.math.result.error && x.math.ast.t === 'eval');
    el.classList.toggle('err', err);
  } else if (r.kind === 'plot') {
    if (!r._uid) r._uid = ++uid;
    el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
    const svg = MC.plotSvg(r);
    if (el._svg !== svg) { el._svg = svg; el.innerHTML = svg + '<span class="grip"></span>'; }
    el.classList.toggle('err', (r.plot.data || []).some(d => d.error));
    el.title = ((r.plot.data || []).find(d => d.error) || {}).error || '';
  } else if (r.kind === 'picture') {
    el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
    if (!el._pic) { el._pic = 1; el.innerHTML = r.picture.src ? `<img alt="" src="${r.picture.src}"><span class="grip"></span>` : '<div class="raw">imagine</div>'; }
  } else if (r.kind === 'xyplot' || r.kind === 'chart') {
    el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
    const data = r.kind === 'xyplot' ? (r.xy.data || []) : (r.comp.data || []);
    const pr = { w: r.w, h: r.h, _uid: r._uid || (r._uid = ++uid), plot: { spec: { title: '', xmin: r.xy && r.xy.xdom.lo != null ? String(r.xy.xdom.lo) : '', xmax: r.xy && r.xy.xdom.hi != null ? String(r.xy.xdom.hi) : '', ymin: r.xy && r.xy.ydom.lo != null ? String(r.xy.ydom.lo) : '', ymax: r.xy && r.xy.ydom.hi != null ? String(r.xy.ydom.hi) : '', traces: data.map(d => ({ x: d.x || 'X', y: d.y })) }, data } };
    const svg = MC.plotSvg(pr);
    if (el._svg !== svg) { el._svg = svg; el.innerHTML = svg + `<div class="ro">${r.kind === 'chart' ? 'Diagramă din fișier · doar citire' : 'Grafic · clic pentru a-l modifica'}</div>`; }
    el.classList.toggle('err', data.some(d => d.error)); el.title = (data.find(d => d.error) || {}).error || '';
  } else if (r.kind === 'excel') {
    el.style.width = Math.max(r.w, 200) + 'px'; el.style.height = Math.max(r.h, 80) + 'px';
    const rev = 'x' + (r.comp.book && r.comp.book.rev);
    if (el._x !== rev) {
      el._x = rev; const b = r.comp.book;
      const sh = b && b.sheets[0];
      const rows = sh ? sh.rows.slice(0, 40) : [];
      const nc = Math.min(12, Math.max(0, ...rows.map(x => x.length)));
      const col = j => String.fromCharCode(65 + j);
      const table = sh ? `<div class="xt"><table><tr><th></th>${Array.from({ length: nc }, (_, j) => `<th>${col(j)}</th>`).join('')}</tr>${rows.map((row, i) => `<tr><th>${i + 1}</th>${Array.from({ length: nc }, (_, j) => `<td>${escH(row[j] ?? '')}</td>`).join('')}</tr>`).join('')}</table></div>` : `<div class="raw">${escH(r.comp.bookError || 'Tabelul nu a putut fi citit')}</div>`;
      el.innerHTML = `<div class="ro">Tabel Excel · ${escH(sh ? sh.name : '')} · doar citire</div>${table}<div class="outs"></div>`;
    }
    el.querySelector('.outs').innerHTML = r.comp.inner.map(x => `<div class="o">${tex(mathTex(x.math))}${x.math.result && x.math.result.error ? `<span class="e">${escH(x.math.result.error)}</span>` : ''}</div>`).join('');
  } else if (r.kind === 'solve') {
    el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
    el.innerHTML = '<div class="ro">Bloc de rezolvare · clic pe un calcul ca să-l modifici</div>' + r.solve.inner.map((x, i) => `<div class="si${x.math ? ' m' : ''}${S.editing && S.editing.r._inner && S.editing.r._inner.x === x ? ' editing' : ''}" data-i="${i}" style="left:${x.left}px;top:${x.top}px">${x.math ? tex(mathTex(x.math)) + (x.math.result && x.math.result.error ? `<span class="e">${escH(x.math.result.error)}</span>` : '') : `<div class="st" style="width:${x.w}px">${escH((x.text || []).map(p => p.runs.map(q => q.text).join('')).join('\n'))}</div>`}</div>`).join('');
    const bad = r.solve.inner.find(x => x.math && x.math.result && x.math.result.error);
    el.classList.toggle('err', !!bad); el.title = bad ? bad.math.result.error : '';
  } else if (r.kind === 'area') {
    el.style.width = '560px';
    el.innerHTML = `<div class="ab">${r.area.open ? '▾' : '▸'} Zonă ascunsă · ${r.area.inner.length} calcule</div>` + (r.area.open ? r.area.inner.map(x => `<div class="o">${tex(mathTex(x.math))}</div>`).join('') : '');
    const ab = el.querySelector('.ab'); ab.addEventListener('pointerdown', e => e.stopPropagation()); ab.addEventListener('mousedown', e => e.stopPropagation());
    ab.addEventListener('click', () => { r.area.open = !r.area.open; renderRegion(r); });
  } else if (r.kind === 'pagebreak') {
    el.style.width = '100%'; el.innerHTML = '<div class="pb">Pagină nouă</div>';
  } else {
    if (!el._raw) { el._raw = 1; el.textContent = `Regiune nesuportată încă (${r.rawName}) — se păstrează la salvare`; el.style.width = Math.max(160, r.w) + 'px'; }
  }
  // error bubble
  const old = el.querySelector(':scope > .msg'); if (old) old.remove();
  if (S.sel === r && el.title) { const m = document.createElement('div'); m.className = 'msg'; m.textContent = el.title; el.appendChild(m); }
}
function renderControl(r, el) {
  const call = r.math.ast.rhs, kind = call.fn.base, a = call.args, res = r.math.result || {};
  const lit = n => (n && n.t === 'num' ? parseFloat(n.v) : n && n.t === 'op' && n.op === 'neg' && n.args[0].t === 'num' ? -parseFloat(n.args[0].v) : NaN);
  const key = kind + JSON.stringify(a) + (res.error || '');
  const curVal = () => { const l = r.math.ast.lhs; const v = S.doc.vars && S.doc.vars.get(l.sub ? l.base + '\u0001' + l.sub : l.base); return v && MC.isQ(v) ? `\\color{#0a5bd6}{${MC.valueTex(v, null, r.math.fmt)}}` : ''; };
  const valTex = curVal;
  if (el._tex !== key) {
    el._tex = key;
    const head = tex(MC.toTex(r.math.ast.lhs, { known: r.math.known }) + '\\coloneqq');
    let ctl = '';
    if (kind === 'slider') {
      const scaled = a[3] && a[3].t === 'op' && a[3].op === 'scale' ? a[3] : null;
      const v = scaled ? lit(scaled.args[0]) : lit(a[3]);
      const s = n => { const x = n && n.t === 'op' && n.op === 'scale' ? n.args[0] : n; return lit(x); };
      ctl = `<input type="range" min="${s(a[0])}" max="${s(a[1])}" step="${s(a[2]) || 'any'}" value="${v}"><span class="cv">${tex(valTex())}</span>`;
    } else if (kind === 'checkbox') ctl = `<input type="checkbox"${lit(a[0]) ? ' checked' : ''}>`;
    else ctl = `<input type="text" value="${escH(a[0] && a[0].t === 'str' ? a[0].v : '')}" spellcheck="false">`;
    el.innerHTML = `${head}<span class="ctl">${ctl}</span>`;
    const inp = el.querySelector('input');
    ['pointerdown', 'mousedown', 'keydown', 'click'].forEach(t => inp.addEventListener(t, e => e.stopPropagation()));
    const commit = live => {
      if (kind === 'slider') { const v = +inp.value; const tgt = a[3].t === 'op' && a[3].op === 'scale' ? a[3].args : a; const k = tgt === a ? 3 : 0; tgt[k] = v < 0 ? { t: 'op', op: 'neg', args: [{ t: 'num', v: String(-v) }] } : { t: 'num', v: String(v) }; }
      else if (kind === 'checkbox') a[0] = { t: 'num', v: inp.checked ? '1' : '0' };
      else a[0] = { t: 'str', v: inp.value };
      r.dirty = true; if (!live) { setDirty(true); } MC.calculate(S.doc);
      if (kind === 'slider') { const cv = el.querySelector('.cv'); const res2 = r.math.result || {}; if (cv) cv.innerHTML = tex(curVal()); el._tex = kind + JSON.stringify(a) + (res2.error || ''); }
      for (const x of S.doc.regions) if (x !== r) renderRegion(x); renderSide(); renderStatus();
    };
    inp.addEventListener(kind === 'textbox' ? 'change' : 'input', () => commit(true));
    inp.addEventListener('change', () => setDirty(true));
  }
  el.classList.toggle('err', !!res.error); el.title = res.error || '';
}
// ---------------------------------------------------------------- scripted regions (js / python)
function isScript(r) {
  const a = r.kind === 'math' && r.math && r.math.ast;
  return !!(a && a.t === 'define' && a.rhs.t === 'call' && !a.rhs.fn.sub && ['js', 'python'].includes(a.rhs.fn.base) && a.rhs.args[0] && a.rhs.args[0].t === 'str');
}
function renderScript(r, el) {
  const a = r.math.ast, call = a.rhs, lang = call.fn.base, res = r.math.result || {};
  const ins = call.args.slice(1).map(x => MC.toTex(x, { known: r.math.known })).join(',\\,');
  const headTex = MC.toTex(a.lhs, { known: r.math.known }) + '\\coloneqq\\mathrm{' + (lang === 'js' ? 'JS' : 'Python') + '}' + (ins ? '\\left(' + ins + '\\right)' : '');
  el.classList.add('script');
  if (el._tex !== headTex || !el.querySelector('textarea')) {
    el._tex = headTex;
    el.innerHTML = `<div class="sch"><span class="sh">${tex(headTex)}</span><span class="seg sl" role="group" aria-label="Limbaj"><button data-l="js" aria-pressed="${lang === 'js'}">JS</button><button data-l="python" aria-pressed="${lang === 'python'}">Python</button></span></div><textarea class="code" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Cod"></textarea><div class="sout"></div>`;
    const ta = el.querySelector('textarea');
    ta.value = call.args[0].v;
    const stop = e => e.stopPropagation();
    ['pointerdown', 'mousedown', 'click', 'dblclick'].forEach(t => { ta.addEventListener(t, stop); el.querySelector('.sl').addEventListener(t, stop); });
    let timer = null, undone = false;
    const commit = () => { clearTimeout(timer); timer = null; if (ta.value === call.args[0].v) return; if (!undone) { pushUndo(); undone = true; } call.args[0] = { t: 'str', v: ta.value }; r.dirty = true; setDirty(true); recalc(); };
    ta.addEventListener('focus', () => { undone = false; select_(r); });
    ta.addEventListener('input', () => { fitCode(ta); clearTimeout(timer); timer = setTimeout(commit, 450); });
    ta.addEventListener('blur', () => { if (timer) commit(); });
    ta.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); const p = ta.selectionStart; ta.setRangeText('  ', p, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
      else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { ta.blur(); }
    });
    el.querySelector('.sl').addEventListener('click', e => {
      const b = e.target.closest('button[data-l]'); if (!b || b.dataset.l === call.fn.base) return;
      pushUndo(); call.fn.base = b.dataset.l; r.dirty = true; setDirty(true); el._tex = null; recalc();
    });
    requestAnimationFrame(() => fitCode(ta));
  }
  const ta = el.querySelector('textarea');
  if (document.activeElement !== ta && ta.value !== call.args[0].v) { ta.value = call.args[0].v; fitCode(ta); }
  const out = el.querySelector('.sout');
  let html;
  if (res.error) html = `<span class="${/încarcă|calculează/.test(res.error) ? 'wait' : 'bad'}">${escH(res.error)}</span>`;
  else {
    const l = a.lhs, v = S.doc.vars && S.doc.vars.get(l.sub ? l.base + '\u0001' + l.sub : l.base);
    html = v ? tex(MC.toTex(l, { known: r.math.known }) + '=' + MC.valueTex(v, null, r.math.fmt)) : '';
  }
  if (out._h !== html) { out._h = html; out.innerHTML = html; }
  el.classList.toggle('err', !!res.error && !/încarcă|calculează/.test(res.error)); el.title = '';
}
function fitCode(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(420, ta.scrollHeight + 2) + 'px'; }
function newScript(lang = 'js') {
  closeEditor(true);
  const pos = S.caret || nextFreeSpot();
  let n = 'rez', k = 1; const used = new Set(S.doc.regions.filter(x => x.math && x.math.ast.t === 'define' && x.math.ast.lhs.t === 'id').map(x => x.math.ast.lhs.base));
  while (used.has(n)) n = 'rez' + k++;
  const code = lang === 'js' ? '// JavaScript. Intrările sunt argumentele de după cod;\n// întoarce un număr, un text sau o listă.\nreturn 2 + 2' : '# Python. Intrările sunt argumentele de după cod;\n# ultima expresie (sau variabila result) e rezultatul.\nimport math\nmath.sqrt(16)';
  pushUndo();
  const r = MC.newMathRegion(S.doc, pos.top, pos.left, { t: 'define', lhs: { t: 'id', base: n }, rhs: { t: 'call', fn: { t: 'id', base: lang }, args: [{ t: 'str', v: code }] } });
  r.dirty = true; S.doc.regions.push(r); hideCaret(); setDirty(true); recalc(); select_(r);
  const ta = nodes.get(r) && nodes.get(r).querySelector('textarea'); if (ta) { ta.focus(); ta.select(); }
}
function hasScripts(doc) {
  const re = /"base":"(js|python)"/;
  const has = m => { try { return m && re.test(JSON.stringify(m.ast)); } catch (e) { return false; } };
  return doc.regions.some(r => has(r.math) || [r.solve && r.solve.inner, r.area && r.area.inner, r.comp && r.comp.inner].some(l => l && l.some(x => has(x.math))));
}
let pyP = null;
const PYURL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
MC.loadPython = () => pyP || (pyP = new Promise((res, rej) => {
  toast('Se încarcă Python…');
  const s = document.createElement('script'); s.src = PYURL + 'pyodide.js';
  s.onload = () => globalThis.loadPyodide({ indexURL: PYURL }).then(py => { MC.pythonReady = true; toast('Python e gata'); res(py); }, rej);
  s.onerror = () => rej(new Error('Nu am putut încărca Python. Verifică legătura la internet.'));
  document.head.appendChild(s);
}).catch(e => { pyP = null; throw e; }));
let casP = null;
MC.loadCas = () => casP || (casP = loadScript('https://cdn.jsdelivr.net/npm/nerdamer@1.1.13/all.min.js').catch(e => { casP = null; toast('Nu am putut încărca motorul simbolic. Verifică legătura la internet.', 5000); throw e; }));
let scriptTick = null;
MC.onScriptDone = () => { clearTimeout(scriptTick); scriptTick = setTimeout(() => { if (S.doc) recalc(); }, 30); };
function measure(r) {
  const el = nodes.get(r); if (!el || r.kind === 'picture' || r.kind === 'plot') return;
  const w = el.offsetWidth - 8, h = el.offsetHeight - 4;
  if (w > 0 && h > 0 && (r.dirty || !r.w)) { r.w = +w.toFixed(2); r.h = +h.toFixed(2); }
}
// Calculation regions sit on their baseline, as in the file format: tall content (fractions,
// matrices) grows upward and downward from the row instead of only downward.
let alignBatch = null, B0 = null;
function baseOf(el) { const m = el.querySelector(':scope > .blm'); return m ? m.offsetTop : null; }
function alignEl(el) {
  if (!el._bl || !el.isConnected) return;
  if (B0 == null) { const p = document.createElement('div'); p.className = 'rg math'; p.style.visibility = 'hidden'; p.innerHTML = '<span class="blm"></span>' + tex('x'); sheet.appendChild(p); B0 = baseOf(p); p.remove(); }
  const b = baseOf(el); const sh = b == null ? 0 : Math.max(0, Math.round(b - B0));
  if (sh !== (el._sh || 0)) { el._sh = sh; el.style.top = (PAD + el._r.top - sh) + 'px'; }
}
function queueAlign(el) { if (alignBatch) alignBatch.push(el); else alignEl(el); }
function renderAll() {
  alignBatch = [];
  const live = new Set(S.doc.regions);
  for (const [r, el] of nodes) if (!live.has(r)) { el.remove(); nodes.delete(r); }
  for (const r of S.doc.regions) renderRegion(r);
  { const b = alignBatch; alignBatch = null; b.forEach(alignEl); }
  let maxB = 900;
  for (const r of S.doc.regions) maxB = Math.max(maxB, r.top + (r.h || 30) + 200);
  sheet.style.minHeight = (maxB + PAD) + 'px';
  for (const r of S.doc.regions) measure(r);
  renderSide(); renderStatus(); if (typeof updateFileBar === 'function' && S.doc) updateFileBar();
  renderInsp(); queueGuides();
}
function recalc() { MC.calculate(S.doc); renderAll(); }

// ---------------------------------------------------------------- sidebar
// ---------------------------------------------------------------- page guides (workspace view)
function pagePxOf() {
  const pg = S.doc.page || { w: 880, h: 1122.5, mt: 96, mb: 96 };
  return Math.max(200, pg.h - pg.mt - pg.mb);
}
let guideT = null;
function queueGuides() { clearTimeout(guideT); guideT = setTimeout(drawGuides, 250); }
function drawGuides() {
  sheet.querySelectorAll(':scope > .pguide, :scope > .pgbox').forEach(e => e.remove());
  if (!S.doc || !$('#app').classList.contains('free')) return;
  const pg = S.doc.page || { h: 1122.5, mt: 72, mb: 72 };
  const pages = paginate(pagePxOf());
  if (!pages.length) pages.push([0, pg.h]);
  const n = pages.length, GAP = 5, first = sheet.firstChild;
  pages.forEach(([y0, y1], i) => {
    const top = i ? y0 + GAP : 0;
    const bottom = i < n - 1 ? pages[i + 1][0] - GAP : Math.max(y1 + (pg.mb || 72), top + pg.h * (i ? 0.35 : 1));
    const b = document.createElement('div'); b.className = 'pgbox';
    b.style.top = top + 'px'; b.style.height = (bottom - top) + 'px'; b.style.backgroundPosition = `0 ${-(top % CELL)}px`;
    b.innerHTML = `<span><b>${i + 1}</b>din ${n}</span>`;
    sheet.insertBefore(b, first);
  });
  sheet.style.minHeight = Math.max(parseFloat(sheet.style.minHeight) || 0, sheet.querySelector(':scope > .pgbox:first-child') ? 0 : 0) + 'px';
}
// page formats, in CSS pixels (96 per inch)
const PAPERS = { A4: [793.7, 1122.5], A3: [1122.5, 1587.4], A5: [559.4, 793.7], Letter: [816, 1056], Legal: [816, 1344], Tabloid: [1056, 1632] };
const MM = 96 / 25.4;
// usual margin presets of a word processor, in mm: left, top, right, bottom
const MARGINS = { 'Normal (25,4 mm)': [25.4, 25.4, 25.4, 25.4], 'Îngust (12,7 mm)': [12.7, 12.7, 12.7, 12.7], 'Moderat (19,1 / 25,4 mm)': [19.05, 25.4, 19.05, 25.4], 'Lat (50,8 / 25,4 mm)': [50.8, 25.4, 50.8, 25.4] };
function marginPreset(pg) {
  const m = pg ? [pg.ml, pg.mt, pg.mr, pg.mb] : [96, 96, 96, 96];
  for (const [k, v] of Object.entries(MARGINS)) if (v.every((x, i) => Math.abs(x * MM - m[i]) < 1.5)) return k;
  return '';
}
function edHintGreek() { ed.dataset.gk = L('α  următoarea literă devine grecească'); ed.classList.toggle('greek', !!S.greekNext); }
function setPage(ch) {
  const old = S.doc.page || { paper: 'A4', w: PAPERS.A4[0], h: PAPERS.A4[1], ml: 96, mt: 96, mr: 96, mb: 96 };
  const pg = { ...old, ...ch };
  if (ch.paper || ch.land !== undefined) { const [a, b] = PAPERS[pg.paper] || PAPERS.A4; const land = ch.land !== undefined ? ch.land : old.w > old.h; pg.w = land ? b : a; pg.h = land ? a : b; }
  delete pg.land;
  pushUndo(); S.doc.page = pg; S.doc.pageDirty = true; applyPage(S.doc); setDirty(true); recalc();
}
// ---------------------------------------------------------------- inspector
function idsIn(n, out = new Set()) {
  if (!n || typeof n !== 'object') return out;
  if (Array.isArray(n)) { n.forEach(x => idsIn(x, out)); return out; }
  if (n.t === 'id' && n.base) out.add(MC.idKey(n.base, n.sub || ''));
  for (const k in n) if (k !== 'fn' || n.t !== 'call') { const v = n[k]; if (v && typeof v === 'object') idsIn(v, out); }
  if (n.t === 'call' && n.fn) out.add(MC.idKey(n.fn.base, n.fn.sub || ''));
  return out;
}
function defKey(ast) {
  if (!ast || ast.t !== 'define') return null;
  const l = ast.lhs.t === 'call' ? ast.lhs.fn : ast.lhs; return l && l.base ? MC.idKey(l.base, l.sub || '') : null;
}
function depsOf(r) {
  const regs = S.doc.regions.filter(x => x.kind === 'math' && x.math).sort((a, b) => a.top - b.top || a.left - b.left);
  const a = r.math.ast, mine = defKey(a);
  let body = a; if (a.t === 'define') { body = a.rhs; } else if (a.t === 'eval') body = a.e;
  const local = new Set(a.t === 'define' && a.lhs.t === 'call' ? a.lhs.args.map(x => MC.idKey(x.base, x.sub || '')) : []);
  const used = [...idsIn(body)].filter(k => !local.has(k));
  const idx = regs.indexOf(r), uses = [], by = [];
  for (const k of used) { let src = null; for (let i = idx - 1; i >= 0; i--) if (defKey(regs[i].math.ast) === k) { src = regs[i]; break; } if (src) uses.push({ k, r: src }); }
  if (mine) for (let i = idx + 1; i < regs.length; i++) { const x = regs[i], ax = x.math.ast; if (defKey(ax) === mine) break; let b = ax.t === 'define' ? ax.rhs : ax.t === 'eval' ? ax.e : ax; if (idsIn(b).has(mine)) by.push({ k: defKey(ax) || '', r: x }); }
  return { uses, by };
}
const CONV_UNITS = ['mm', 'cm', 'm', 'km', 'in', 'ft', 'N', 'kN', 'MN', 'lbf', 'kgf', 'Pa', 'kPa', 'MPa', 'GPa', 'bar', 'psi', 'ksi', 'N*m', 'kN*m', 'N*mm', 'lbf*ft', 'W', 'kW', 'MW', 'hp', 'J', 'kJ', 'MJ', 'kW*hr', 'g', 'kg', 't', 'lb', 's', 'min', 'hr', 'Hz', 'rpm', 'rad/s', 'm/s', 'km/hr', 'mph', 'mm^2', 'cm^2', 'm^2', 'mm^3', 'cm^3', 'L', 'm^3', 'mm^4', 'cm^4', 'm^4', 'deg', 'rad', 'kg/m^3', 'N/mm', 'kN/m', 'm/s^2', 'L/min', 'm^3/hr'];
let convCache = null;
function convFor(v) {
  if (!MC.isQ(v) || v.im || !v.d || v.d.every(x => !x)) return [];
  if (!convCache) { convCache = []; const env = { vars: new Map(), origin: 0, depth: 0 }; for (const u of CONV_UNITS) { try { const q = MC.evaluate(MC.parse(u), env); convCache.push({ u, q }); } catch (e) { /* unit not known */ } } }
  const dk = JSON.stringify(v.d);
  return convCache.filter(c => JSON.stringify(c.q.d) === dk).map(c => ({ u: c.u, x: v.v / c.q.v })).filter(c => Math.abs(c.x) >= 1e-3 && Math.abs(c.x) < 1e7 || c.x === 0).slice(0, 8);
}
function fmtConv(x, prec) { const a = Math.abs(x); const p = a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? Math.min(2, prec) : Math.max(2, prec); return x.toLocaleString('en-US', { maximumFractionDigits: p, useGrouping: false }); }
function regionLabel(r) { const k = defKey(r.math.ast); if (k) { const [b, sub] = k.split('\u0001'); return tex(MC.toTex({ t: 'id', base: b, sub: sub || '' }, {})); } return escH(MC.toText(r.math.ast).slice(0, 18)); }
function renderInsp() {
  const box = $('#insp'); if (!box || $('#app').classList.contains('noinsp')) return;
  const r = S.sel;
  if (!r || r.kind !== 'math' || !r.math || !r.math.ast || r.math.ast.t === 'ph') return renderInspDoc(box, r);
  const m = r.math, a = m.ast, res = m.result || {}, ck = checkState(m);
  const isFn = a.t === 'define' && a.lhs.t === 'call';
  const key = defKey(a), v = res.value || (key && S.doc.vars && S.doc.vars.get(key));
  const kind = ck ? 'Verificare' : isFn ? 'Funcție' : a.t === 'eval' ? 'Rezultat' : a.t === 'define' ? (a.rhs.t === 'eval' ? 'Definiție cu rezultat' : 'Definiție') : a.t === 'symeval' ? 'Simbolic' : 'Calcul';
  const name = key ? regionLabel(r) : a.t === 'eval' ? tex(MC.toTex(a.e, { known: m.known })) : '';
  let read = '';
  if (res.error) read = `<div class="why">${escH(res.error)}</div>`;
  else if (isFn) read = `<div class="big">${tex(MC.toTex(a, { known: m.known }))}</div>`;
  else if (a.t === 'symeval' && res.sym) read = `<div class="big">${tex(MC.toTex(res.sym, { known: m.known }))}</div>`;
  else if (v && !MC.isF(v)) { let t; try { t = MC.valueTex(v, res.unit, m.fmt); } catch (e) { t = ''; } read = `<div class="big">${tex(t)}</div>`; }
  else read = '<div class="why" style="color:var(--mute)">Fără valoare încă.</div>';
  if (ck) read += `<div class="verdict">${ck > 0 ? 'Condiția este îndeplinită' : 'Condiția nu este îndeplinită'}</div>`;
  const evalNode = a.t === 'eval' ? a : a.t === 'define' && a.rhs.t === 'eval' ? a.rhs : null;
  const conv = !res.error && v && !isFn ? convFor(v) : [];
  const curU = evalNode && evalNode.unit && evalNode.unit.t !== 'ph' ? MC.toText(evalNode.unit).replace(/\s/g, '') : '';
  const convHtml = conv.length ? `<h3>${evalNode ? 'Afișează în' : 'În alte unități'}</h3><div class="conv">${conv.map(c => `<button data-u="${escH(c.u)}" aria-pressed="${curU === c.u.replace(/\s/g, '')}"${evalNode ? '' : ' disabled'}>${escH(fmtConv(c.x, m.fmt.precision))} ${escH(prettyLit(c.u))}</button>`).join('')}</div>` : '';
  const d = depsOf(r);
  const refs = list => list.length ? list.map(x => `<button data-ri="${S.doc.regions.indexOf(x.r)}">${regionLabel(x.r)}</button>`).join('') : '<span class="none">nimic</span>';
  box.innerHTML = `<div class="ih"><span class="nm">${name}</span><span class="kd">${kind}</span></div>
    <div class="readout${ck < 0 || res.error ? ' bad' : ck > 0 ? ' ok-chk' : ''}">${read}</div>
    ${convHtml}
    <h3>Afișare</h3>
    <div class="row"><span>Zecimale</span><span class="step"><button data-p="-1" aria-label="Mai puține zecimale">−</button><b>${m.fmt.precision}</b><button data-p="1" aria-label="Mai multe zecimale">+</button></span></div>
    <h3>Depinde de</h3><div class="refs">${refs(d.uses)}</div>
    ${key ? `<h3>Folosit în</h3><div class="refs">${refs(d.by)}</div>` : ''}
    <h3>Expresie</h3><div class="src">${escH(MC.toText(a))}</div>
    <div class="act"><button class="pill" id="iEdit">Editează</button><button class="pill" id="iDel">Șterge</button></div>`;
  box.querySelectorAll('[data-ri]').forEach(b => b.onclick = () => { const x = S.doc.regions[+b.dataset.ri]; if (x) scrollToRegion(x); });
  box.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pushUndo(); m.fmt.precision = Math.max(0, Math.min(15, m.fmt.precision + +b.dataset.p)); r.dirty = true; m.touched = true; setDirty(true); el_(r)._tex = null; recalc(); });
  if (evalNode) box.querySelectorAll('.conv [data-u]').forEach(b => b.onclick = () => {
    pushUndo(); const same = b.getAttribute('aria-pressed') === 'true';
    evalNode.unit = same ? { t: 'ph' } : MC.unwrap(MC.parse(b.dataset.u));
    r.dirty = true; m.touched = true; setDirty(true); const e = el_(r); if (e) e._tex = null; recalc();
  });
  $('#iEdit').onclick = () => { const e = el_(r); if (e) openMathEditor(r); };
  $('#iDel').onclick = () => { pushUndo(); S.doc.regions = S.doc.regions.filter(x => x !== r); S.sel = null; setDirty(true); recalc(); };
}
function el_(r) { return nodes.get(r); }
function bindPageControls(box) {
  const sel = box.querySelector('#pgPaper'); if (!sel) return;
  sel.onchange = () => setPage({ paper: sel.value });
  box.querySelectorAll('.pgor [data-l]').forEach(b => b.onclick = () => setPage({ land: b.dataset.l === '1' }));
  const mp = box.querySelector('#pgMar');
  if (mp) mp.onchange = () => { const p = MARGINS[mp.value]; if (p) setPage({ ml: p[0] * MM, mt: p[1] * MM, mr: p[2] * MM, mb: p[3] * MM }); else { box.querySelector('.mgrow').hidden = false; } };
  box.querySelectorAll('[data-m]').forEach(inp => inp.onchange = () => { const v = parseFloat(inp.value.replace(',', '.')); if (!(v >= 0 && v < 100)) { renderInsp(); return; } setPage({ [inp.dataset.m]: v * MM }); });
}
function renderInspDoc(box, r) {
  let calc = 0, text = 0, ok = 0, bad = 0, err = 0;
  for (const x of S.doc.regions) { if (x.kind === 'math') { calc++; const c = checkState(x.math); if (c > 0) ok++; else if (c < 0) bad++; if (x.math.result && x.math.result.error) err++; } else if (x.kind === 'text') text++; }
  const pg = S.doc.page, paper = pg ? `${Math.round(pg.w / 96 * 25.4)} × ${Math.round(pg.h / 96 * 25.4)} mm` : 'A4, ales de aplicație';
  const pages = (() => { try { return paginate(pagePxOf()).length || 1; } catch (e) { return 1; } })();
  box.innerHTML = `<div class="ih"><span class="nm" style="font-size:17px;font-weight:600">${escH(S.name || 'Fără titlu')}</span><span class="kd">Document</span></div>
    <div class="stat"><div><b>${calc}</b><span>calcule</span></div><div><b>${text}</b><span>texte</span></div><div class="${bad ? 'bad' : ''}"><b>${ok + bad ? `${ok}/${ok + bad}` : '–'}</b><span>verificări trec</span></div><div class="${err ? 'bad' : ''}"><b>${err}</b><span>${err === 1 ? 'eroare' : 'erori'}</span></div></div>
    <h3>Pagină</h3>
    <div class="row"><span>Format</span><select id="pgPaper">${Object.keys(PAPERS).map(k => `<option${(pg && pg.paper || 'A4') === k ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
    <div class="row"><span>Orientare</span><span class="seg pgor"><button data-l="0" aria-pressed="${!(pg && pg.w > pg.h)}">Portret</button><button data-l="1" aria-pressed="${!!(pg && pg.w > pg.h)}">Peisaj</button></span></div>
    <div class="row"><span>Margini</span><select id="pgMar">${(() => { const cur = marginPreset(pg); return Object.keys(MARGINS).map(k => `<option value="${k}"${cur === k ? ' selected' : ''}>${k}</option>`).join('') + `<option value="custom"${cur ? '' : ' selected'}>Personalizat…</option>`; })()}</select></div>
    <div class="row mgrow"${marginPreset(pg) ? ' hidden' : ''}><span>Exact (mm)</span><span class="mg">${['ml', 'mt', 'mr', 'mb'].map((k, i) => `<label title="${['Stânga', 'Sus', 'Dreapta', 'Jos'][i]}"><small>${['St', 'Sus', 'Dr', 'Jos'][i]}</small><input data-m="${k}" inputmode="decimal" value="${Math.round((pg ? pg[k] : 96) / MM)}"></label>`).join('')}</span></div>
    <div class="row"><span>Dimensiune</span><span class="v">${paper}</span></div>
    <div class="row"><span>Pagini la tipărire</span><span class="v">${pages}</span></div>
    <div class="row"><span>Primul indice în matrice</span><span class="v">${S.doc.origin || 0}</span></div>
    <p class="tip" id="docTip">${r ? 'Selectează un calcul ca să-i vezi valoarea, unitățile și legăturile.' : 'Selectează un calcul ca să-i vezi valoarea în alte unități, de ce depinde și unde mai e folosit.'}</p>`;
  bindPageControls(box);
}
function prettyLit(t) {
  return t.replace(/\*\(([^()]*)\)/g, ' $1').replace(/(\d)\s*\*\s*(?=[A-Za-zµΩ°])/g, '$1 ').replace(/ deg\b/g, '°').replace(/\*/g, '·').replace(/\s*\/\s*/g, '/').replace(/\^(-?\d+)/g, (m, d) => [...d].map(c => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]).join(''));
}
function renderSide() {
  const q = $('#q').value.trim().toLowerCase();
  const list = $('#list');
  if (S.tab === 'hist') { renderHistory(list); return; }
  if (S.tab === 'vars') {
    const items = [];
    const seen = new Set();
    const regs = [...S.doc.regions].sort((a, b) => a.top - b.top || a.left - b.left);
    S.closed = S.closed || new Set();
    let sect = null, sectItems = 0;
    const flush = () => { if (sect && !sectItems) { const i = items.lastIndexOf(sect.html); if (i >= 0) items.splice(i, 1); } };
    for (const r of regs) {
      if (r.kind === 'text' && !q) {
        const p0 = r.text.paras[0], t0 = p0 ? MC.plainText([p0]).trim() : '';
        if (t0 && t0.length < 70 && p0.runs.some(x => x.b || (x.size && x.size > 15))) {
          flush(); const closed = S.closed.has(t0);
          sect = { name: t0, closed, html: `<button class="sect${closed ? ' closed' : ''}" data-sect="${escH(t0)}"><span class="chev">▾</span>${escH(t0)}</button>` }; sectItems = 0; items.push(sect.html);
        }
      }
      const ms = r.kind === 'math' ? [r.math] : r.kind === 'text' ? r.text.inline.map(x => x.math) : [];
      for (const m of ms) {
        const a = m.ast; if (a.t !== 'define') continue;
        const lhs = a.lhs.t === 'call' ? a.lhs.fn : a.lhs;
        const key = MC.idKey(lhs.base, lhs.sub);
        const name = MC.idText(lhs.base, lhs.sub);
        if (q && !name.toLowerCase().includes(q)) continue;
        const res = m.result || {};
        let val = res.error ? 'eroare' : a.lhs.t === 'call' ? 'funcție' : '';
        const literal = x => x.t === 'num' || (x.t === 'id' && !x.sub && MC.UNITS[x.base] && !(m.known && m.known.has(MC.idKey(x.base, x.sub)) && S.doc.vars && !MC.UNITS[x.base])) || (x.t === 'op' && ['scale', 'mult', 'div', 'pow', 'neg'].includes(x.op) && x.args.every(literal)) || (x.t === 'parens' && literal(x.e));
        if (!val && a.rhs.t !== 'eval' && a.rhs.t !== 'num' && literal(a.rhs)) val = prettyLit(MC.toText(a.rhs));
        if (!val) { const v = S.doc.vars && S.doc.vars.get(key); if (v) val = res.unit && MC.isQ(v) ? (MC.fmtNum(v.v / res.unit.q.v, m.fmt).m + ' ' + MC.toText(res.unit.node)) : MC.valueText(v, m.fmt); }
        val = prettyLit(val);
        sectItems++; if (sect && sect.closed) { seen.add(key); continue; }
        const vv = S.doc.vars && S.doc.vars.get(key);
        const ty = res.error ? '!' : a.lhs.t === 'call' ? 'f' : vv && vv.k === 's' ? 'T' : vv && MC.isM(vv) ? '[ ]' : '#';
        items.push(`<button class="item${res.error ? ' err' : ''}${S.sel === r ? ' on' : ''}" data-r="${S.doc.regions.indexOf(r)}"><span class="ty">${ty}</span><span class="nm">${tex(MC.toTex(lhs.t === 'id' ? lhs : lhs))}${seen.has(key) ? ' <small>(redefinit)</small>' : ''}</span><span class="vl">${escH(val)}</span></button>`);
        seen.add(key);
      }
    }
    flush();
    { let ok = 0, bad = 0, first = -1; S.doc.regions.forEach((r, i) => { const c = r.kind === 'math' ? checkState(r.math) : 0; if (c > 0) ok++; else if (c < 0) { bad++; if (first < 0 || r.top < S.doc.regions[first].top) first = i; } });
      if (ok + bad && !q) items.unshift(`<button class="chksum ${bad ? 'bad' : 'ok'}"${bad ? ` data-r="${first}"` : ''}><span>${bad ? `${bad} ${bad === 1 ? 'verificare nu trece' : 'verificări nu trec'}` : 'Toate verificările trec'}</span><span>${ok} ✓${bad ? ` · ${bad} ✗` : ''}</span></button>`); }
    list.innerHTML = items.length ? items.join('') : `<div class="empty">${q ? 'Nicio variabilă cu acest nume.' : 'Variabilele definite cu := apar aici.'}</div>`;
  } else {
    const items = [];
    const regs = [...S.doc.regions].filter(r => r.kind === 'text').sort((a, b) => a.top - b.top);
    for (const r of regs) {
      const p = r.text.paras[0]; if (!p) continue;
      const txt = MC.plainText([p]).trim(); if (!txt) continue;
      const big = p.runs.some(x => x.b || (x.size && x.size > 15));
      if (q ? !txt.toLowerCase().includes(q) : !big) continue;
      const lvl = p.runs.some(x => x.size && x.size > 17) ? 'h' : 'h2';
      items.push(`<button class="item ${lvl}" data-r="${S.doc.regions.indexOf(r)}"><span class="nm">${escH(txt.length > 70 ? txt.slice(0, 68) + '…' : txt)}</span></button>`);
    }
    list.innerHTML = items.length ? items.join('') : `<div class="empty">${q ? 'Niciun text găsit.' : 'Textele îngroșate sau mari devin titluri aici.'}</div>`;
  }
}
function renderStatus() {
  const ms = []; for (const r of S.doc.regions) { if (r.kind === 'math') ms.push([r, r.math]); if (r.kind === 'text') r.text.inline.forEach(x => ms.push([r, x.math])); }
  const errs = ms.filter(([, m]) => m.result && m.result.error && (m.ast.t === 'eval' || m.ast.t === 'define'));
  $('#stCount').textContent = `${ms.length} calcule · ${S.doc.regions.filter(r => r.kind === 'text').length} texte`;
  const st = $('#stErr');
  st.className = errs.length ? 'bad' : '';
  st.innerHTML = `<span class="dot"></span>${errs.length ? `${errs.length} ${errs.length === 1 ? 'eroare' : 'erori'} <button id="nextErr">Arată</button>` : 'Totul calculat'}`;
  S.errs = errs.map(x => x[0]);
}
function scrollToRegion(r, select = true) {
  const el = nodes.get(r); if (!el) return;
  const top = (PAD + r.top) * S.zoom - canvas.clientHeight / 3;
  canvas.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  if (select) select_(r);
}

// ---------------------------------------------------------------- selection & caret
function select_(r) {
  const prev = S.sel; S.sel = r; hideCaret();
  if (prev && nodes.get(prev)) renderRegion(prev);
  if (r) renderRegion(r);
  renderSide(); renderInsp();
}
// the insertion cross sits on a corner of the sheet's squares (lower-left corner of the square clicked)
const CELL = 19.2;
const cellPt = (x, y) => ({ X: Math.max(Math.ceil(PX / CELL) * CELL, Math.floor((x + 0.01) / CELL) * CELL), Y: Math.max(Math.ceil(PAD / CELL) * CELL, Math.ceil((y - 0.01) / CELL) * CELL) });
function placeCaret(x, y) { const { X, Y } = cellPt(x, y); S.caret = { left: +(X - PX).toFixed(2), top: +(Y - PAD).toFixed(2) }; caretEl.style.left = X + 'px'; caretEl.style.top = Y + 'px'; caretEl.classList.add('on'); canvas.focus({ preventScroll: true }); }
function hideCaret() { S.caret = null; caretEl.classList.remove('on'); }

// ---------------------------------------------------------------- math editor
const ed = $('#ed'), edIn = $('#edIn');
function openMathEditor(r, initial) {
  closeEditor(true);
  S.editing = { r, kind: 'math', orig: MC.toText(r.math.ast), origAst: clone(r.math.ast), isNew: !r.el && r.math.ast.t === 'ph', before: S.doc.regions.map(snapRegion) };
  select_(r);
  edIn.value = initial !== undefined ? initial : S.editing.orig;
  $('#precV').textContent = r.math.fmt.precision;
  positionPanel(ed, r);
  ed.classList.add('on'); $('#edErr').style.display = 'none'; fitEd();
  renderRegion(r);
  edIn.focus(); edIn.setSelectionRange(edIn.value.length, edIn.value.length);
  livePreview();
}
function positionPanel(panel, r) {
  const el = r._inner ? (nodes.get(r._inner.r).querySelector(`.si[data-i="${r._inner.r.solve.inner.indexOf(r._inner.x)}"]`) || nodes.get(r._inner.r)) : nodes.get(r);
  const sr = sheet.getBoundingClientRect(), er = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
  let x = er.left - cr.left + canvas.scrollLeft, y = er.bottom - cr.top + canvas.scrollTop + 10;
  x = Math.min(x, canvas.scrollLeft + canvas.clientWidth - panel.offsetWidth - 16);
  panel.style.left = Math.max(8, x) + 'px'; panel.style.top = y + 'px';
  void sr;
}
function livePreview() {
  const e = S.editing; if (!e || e.kind !== 'math') return;
  const r = e.r;
  try {
    const ast = MC.parse(edIn.value) || { t: 'ph' };
    r.math.ast = ast; $('#edErr').style.display = 'none';
    MC.calculate(S.doc); renderRegion(r);
    const res = r.math.result;
    if (res && res.error && (ast.t === 'eval' || ast.t === 'define')) { $('#edErr').textContent = res.error; $('#edErr').style.display = 'block'; }
  } catch (err) {
    $('#edErr').textContent = err.message; $('#edErr').style.display = 'block';
  }
}
function commitMath() {
  const e = S.editing; const r = e.r;
  let ast;
  try { ast = MC.parse(edIn.value); } catch (err) { $('#edErr').textContent = err.message; $('#edErr').style.display = 'block'; return false; }
  S.editing = null; ed.classList.remove('on');
  if (r._inner) {
    const { r: blk, x } = r._inner;
    if (!ast) { S.undo.push(e.before); S.redo = []; syncUndo(); blk.solve.inner = blk.solve.inner.filter(y => y !== x); (blk.solve.removed = blk.solve.removed || []).push(x); blk.dirty = true; recalc(); setDirty(true); return true; }
    if (edIn.value.trim() === e.orig.trim()) { x.math.ast = e.origAst; recalc(); return true; }
    if (!MC.isNative(ast)) { $('#edErr').textContent = 'În blocul de rezolvare se pot scrie doar expresii pe care le salvez în formatul Mathcad'; $('#edErr').style.display = 'block'; S.editing = e; ed.classList.add('on'); return false; }
    S.undo.push(e.before); S.redo = []; syncUndo();
    const algo = (JSON.stringify(e.origAst).match(/"algorithm":"([^"]*)"/) || [])[1];
    if (algo !== undefined) { const w = n => { if (!n || typeof n !== 'object') return; if (n.t === 'call' && ['Find', 'Maximize', 'Minimize', 'Minerr'].includes(n.fn.base)) n.fn.algorithm = algo; Object.values(n).forEach(v => (Array.isArray(v) ? v.forEach(w) : w(v))); }; w(ast); }
    x.math.ast = ast; x.dirty = true; x.math.touched = true; blk.dirty = true; recalc(); setDirty(true); return true;
  }
  if (!ast) { // empty: delete region
    if (!e.isNew) { S.undo.push(e.before); S.redo = []; syncUndo(); }
    S.doc.regions = S.doc.regions.filter(x => x !== r); S.sel = null; recalc(); if (!e.isNew) setDirty(true); return true;
  }
  if (edIn.value.trim() === e.orig.trim() && !e.fmtChanged) { r.math.ast = e.origAst; recalc(); return true; }
  if (!e.isNew) { S.undo.push(e.before); S.redo = []; syncUndo(); }
  r.math.ast = ast; r.dirty = true; r.math.touched = true;
  recalc(); setDirty(true);
  return true;
}
function openInnerMath(blk, x) {
  const pr = { kind: 'math', math: x.math, top: blk.top + x.top, left: blk.left + x.left, _inner: { r: blk, x } };
  openMathEditor(pr);
}
function cancelMath() {
  const e = S.editing; S.editing = null; ed.classList.remove('on');
  if (e.isNew) { S.doc.regions = S.doc.regions.filter(x => x !== e.r); S.sel = null; S.undo.pop(); syncUndo(); }
  else e.r.math.ast = e.origAst;
  recalc();
}
function closeEditor(commit) {
  const e = S.editing; if (!e) return;
  if (e.kind === 'math') { if (commit) { if (!commitMath()) cancelMath(); } else cancelMath(); }
  if (e.kind === 'text') commitText(commit);
  if (e.kind === 'plot') closePlot();
}
function fitEd() { edIn.style.height = 'auto'; edIn.style.height = Math.min(360, edIn.scrollHeight + 2) + 'px'; }
const openBraces = v => (v.match(/\{/g) || []).length - (v.match(/\}/g) || []).length;
const inSub = (v, p) => /\.[A-Za-z0-9Ͱ-Ͽ'_]*$/.test(v.slice(0, p).split(/[^A-Za-z0-9À-ɏͰ-Ͽ'_.]/).pop() || '');
const LAT = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', GRK = 'αβχδεφγηιϕκλμνοπθρστυϖωξψζΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ';
edIn.addEventListener('input', ev => {
  fitEd();
  { // typing helpers: ':' becomes ':=', '_' starts a subscript, a letter after Ctrl+G becomes Greek
    const p0 = edIn.selectionStart, v0 = edIn.value, d = ev.data;
    if (d === ':' && v0[p0 - 1] === ':' && v0[p0] !== '=' && v0[p0 - 2] !== ':') edIn.setRangeText(':=', p0 - 1, p0, 'end');
    else if (d === '_' && v0[p0 - 1] === '_' && /[A-Za-z0-9À-ɏͰ-Ͽ']/.test(v0[p0 - 2] || '') && !inSub(v0, p0 - 1)) edIn.setRangeText('.', p0 - 1, p0, 'end');
    else if (S.greekNext && d && d.length === 1 && LAT.includes(d) && v0[p0 - 1] === d) edIn.setRangeText(GRK[LAT.indexOf(d)], p0 - 1, p0, 'end');
    if (d) S.greekNext = false;
  }
  const v = edIn.value, p = edIn.selectionStart;
  const nv = v.replace(/\\([a-zA-Z]+)(?=[^a-zA-Z]|$)/g, (m, n) => MC.GREEK[n] || m).replace(/:=|≔/g, ':=');
  if (nv !== v) { edIn.value = nv; const d = nv.length - v.length; edIn.setSelectionRange(p + d, p + d); }
  livePreview();
});
edIn.addEventListener('keydown', ev => {
  // Mathcad-style shortcuts: Ctrl+- starts a subscript, Ctrl+G turns the letter before the cursor Greek
  if (ev.ctrlKey && !ev.altKey && (ev.code === 'Minus' || ev.key === '-' || ev.key === '_')) {
    ev.preventDefault(); ev.stopPropagation();
    const p = edIn.selectionStart, prev = edIn.value[p - 1] || '';
    if (/[A-Za-z0-9À-ɏͰ-Ͽ'_]/.test(prev) && !/\.[A-Za-z0-9Ͱ-Ͽ_]*$/.test(edIn.value.slice(0, p).split(/[^A-Za-z0-9À-ɏͰ-Ͽ'_.]/).pop() || '')) { edIn.setRangeText('.', p, edIn.selectionEnd, 'end'); livePreview(); }
    return;
  }
  if (ev.ctrlKey && !ev.altKey && (ev.code === 'KeyG' || ev.key === 'g' || ev.key === 'G')) {
    ev.preventDefault(); ev.stopPropagation();
    const p = edIn.selectionStart, c = edIn.value[p - 1];
    // nothing (or no letter) before the cursor: the next letter typed becomes Greek
    if (!c || (LAT.indexOf(c) < 0 && GRK.indexOf(c) < 0)) { S.greekNext = !S.greekNext; edHintGreek(); return; }
    const i = LAT.indexOf(c), j = GRK.indexOf(c);
    const out = i >= 0 ? GRK[i] : j >= 0 ? LAT[j] : null;
    if (out) { edIn.setRangeText(out, p - 1, p, 'end'); livePreview(); }
    return;
  }
  if (ev.key === 'Enter' && (ev.shiftKey || (openBraces(edIn.value.slice(0, edIn.selectionStart)) > 0 && !(ev.metaKey || ev.ctrlKey)))) {
    ev.preventDefault();
    const before = edIn.value.slice(0, edIn.selectionStart);
    const ind = '  '.repeat(Math.max(0, openBraces(before)));
    edIn.setRangeText('\n' + ind, edIn.selectionStart, edIn.selectionEnd, 'end'); fitEd(); livePreview(); ev.stopPropagation(); return;
  }
  if (ev.key === 'Tab' && openBraces(edIn.value) > 0) { ev.preventDefault(); edIn.setRangeText('  ', edIn.selectionStart, edIn.selectionEnd, 'end'); ev.stopPropagation(); return; }
  if (ev.key === 'Enter' || ev.key === 'Tab') {
    ev.preventDefault();
    const r = S.editing.r;
    if (commitMath() && S.doc.regions.includes(r)) { select_(null); placeCaret(PX + r.left, PAD + r.top + Math.max(r.h || 24, 24) + 14); }
    else if (!S.editing) canvas.focus();
  } else if (ev.key === 'Escape') { ev.preventDefault(); cancelMath(); select_(null); canvas.focus(); }
  ev.stopPropagation();
});
edIn.addEventListener('blur', () => setTimeout(() => {
  if (S.editing && S.editing.kind === 'math' && !ed.contains(document.activeElement)) { if (!commitMath()) cancelMath(); }
}, 120));
$('#sym').addEventListener('mousedown', ev => ev.preventDefault());
$('#sym').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const ins = (b.dataset.i || b.textContent).replace(/\\n/g, '\n');
  const s = edIn.selectionStart, e = edIn.selectionEnd;
  edIn.setRangeText(ins, s, e, 'end'); edIn.focus(); fitEd(); livePreview();
});
for (const [id, d] of [['#precM', -1], ['#precP', 1]]) {
  $(id).addEventListener('mousedown', ev => ev.preventDefault());
  $(id).addEventListener('click', () => {
    const e = S.editing; if (!e) return;
    const f = e.r.math.fmt; f.precision = Math.max(0, Math.min(15, f.precision + d));
    e.r.math.fmtChanged = true; e.fmtChanged = true; e.r.dirty = true; $('#precV').textContent = f.precision;
    renderRegion(e.r);
  });
}
$('#edOk').addEventListener('mousedown', ev => ev.preventDefault());
$('#edOk').addEventListener('click', () => { if (S.editing) { commitMath(); canvas.focus(); } });
$('#edDel').addEventListener('mousedown', ev => ev.preventDefault());
$('#edDel').addEventListener('click', () => { if (S.editing) { edIn.value = ''; commitMath(); canvas.focus(); } });

// ---------------------------------------------------------------- text editor
const tfmt = $('#tfmt');
function openTextEditor(r, at) {
  closeEditor(true);
  S.editing = { r, kind: 'text', before: snapRegion(r) };
  select_(r);
  const el = nodes.get(r); el.classList.add('editing');
  const tx = el.querySelector('.tx'); tx.contentEditable = 'true'; tx.focus();
  if (at) {
    const range = document.caretRangeFromPoint ? document.caretRangeFromPoint(at.x, at.y) : null;
    if (range && tx.contains(range.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
  } else { const range = document.createRange(); range.selectNodeContents(tx); range.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
  tfmt.classList.add('on');
  const er = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
  tfmt.style.left = (er.left - cr.left + canvas.scrollLeft) + 'px'; tfmt.style.top = (er.top - cr.top + canvas.scrollTop - 40) + 'px';
}
function readTextDom(tx) {
  const paras = []; let cur = null;
  const newPara = (align) => { cur = { runs: [], align: align || '' }; paras.push(cur); };
  const styleOf = (n) => {
    const st = {};
    for (let e = n.parentElement; e && e !== tx; e = e.parentElement) {
      const tn = e.tagName;
      if (tn === 'B' || tn === 'STRONG' || /bold|[6-9]00/.test(e.style.fontWeight)) st.b = true;
      if (tn === 'I' || tn === 'EM' || e.style.fontStyle === 'italic') st.i = true;
      if (tn === 'U' || /underline/.test(e.style.textDecoration)) st.u = true;
      if (e.dataset && e.dataset.size && !st.size) st.size = parseFloat(e.dataset.size);
      if (e.dataset && e.dataset.ff && !st.ff) st.ff = e.dataset.ff;
      if (e.dataset && e.dataset.color && !st.color) st.color = e.dataset.color;
    }
    return st;
  };
  const walk = (n) => {
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === 3) { if (!cur) newPara(); if (c.nodeValue) cur.runs.push({ text: c.nodeValue.replace(/ /g, ' '), ...styleOf(c) }); continue; }
      if (c.nodeType !== 1) continue;
      if (c.classList.contains('inl')) { if (!cur) newPara(); cur.runs.push({ atom: +c.dataset.k }); continue; }
      if (c.classList.contains('grip') || c.classList.contains('msg')) continue;
      if (c.tagName === 'BR') { if (!cur) newPara(); if (c.nextSibling || (c.parentElement && c.parentElement !== tx && c.parentElement.lastChild !== c)) cur.runs.push({ text: '\n', ...styleOf(c) }); continue; }
      if (c.tagName === 'P' || c.tagName === 'DIV') { newPara(c.style.textAlign ? c.style.textAlign[0].toUpperCase() + c.style.textAlign.slice(1) : ''); if (c.dataset.indent) cur.indent = +c.dataset.indent; if (c.dataset.margin) cur.margin = c.dataset.margin.split(',').map(Number); if (c.dataset.auto) { cur.auto = true; cur.am = +c.dataset.auto; } if (c.dataset.list) { cur.list = c.dataset.list.split(',').map(Number); cur.lx = +c.dataset.lx || 0; } if (c.dataset.lt) cur.lt = +c.dataset.lt; if (c.dataset.lb) cur.lb = +c.dataset.lb; walk(c); cur = null; continue; }
      walk(c);
    }
  };
  walk(tx);
  if (!paras.length) newPara();
  // merge runs, place atoms
  const atoms = [];
  const same = (a, b) => !!a.b === !!b.b && !!a.i === !!b.i && !!a.u === !!b.u && (a.size || 0) === (b.size || 0) && (a.ff || '') === (b.ff || '') && (a.color || '') === (b.color || '');
  paras.forEach((p, pi) => {
    const out = [];
    for (const r of p.runs) {
      if (r.atom !== undefined) { atoms.push({ k: r.atom, pi, ri: out.length }); out.push({ text: '' , boundary: true }); continue; }
      const last = out[out.length - 1];
      if (last && !last.boundary && same(last, r)) last.text += r.text; else out.push({ ...r });
    }
    // drop boundary markers while keeping run indexes for atoms
    const idx = []; const clean = [];
    out.forEach((r, i) => { idx[i] = clean.length; if (!r.boundary) clean.push(r); });
    atoms.filter(a => a.pi === pi).forEach(a => { a.ri = idx[a.ri] ?? clean.length; });
    p.runs = clean;
  });
  return { paras, atoms };
}
function commitText(commit) {
  const e = S.editing; if (!e || e.kind !== 'text') return;
  S.editing = null; tfmt.classList.remove('on');
  const r = e.r, el = nodes.get(r), tx = el && el.querySelector('.tx');
  if (tx) tx.contentEditable = 'false';
  if (commit && tx) {
    const { paras, atoms } = readTextDom(tx);
    const txt = MC.plainText(paras).trim();
    if (!txt && !atoms.length) { S.doc.regions = S.doc.regions.filter(x => x !== r); S.sel = null; recalc(); setDirty(true); return; }
    const changed = JSON.stringify(paras) !== JSON.stringify(r.text.paras) || atoms.some(a => MC.caretOf(paras, a.pi, a.ri) !== r.text.inline[a.k].pos);
    if (changed) {
      if (!e.skipUndo) S.undo.push(S.doc.regions.map(x => x === r ? e.before : snapRegion(x)));
      const keep = new Set(atoms.map(a => a.k));
      atoms.forEach(a => { r.text.inline[a.k].pos = MC.caretOf(paras, a.pi, a.ri); });
      r.text.inline = r.text.inline.filter((x, k) => keep.has(k));
      r.text.paras = paras; r.dirty = true; setDirty(true); syncUndo();
    }
  }
  el._html = null;
  recalc();
}
tfmt.addEventListener('mousedown', ev => ev.preventDefault());
tfmt.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const c = b.dataset.c;
  if (c === 'bold' || c === 'italic' || c === 'underline') document.execCommand(c);
  if (c === 'h1' || c === 'h2' || c === 'p') {
    const sel = getSelection(); if (!sel.rangeCount) return;
    const size = { h1: 22, h2: 17.33, p: 0 }[c];
    const r = sel.getRangeAt(0);
    if (r.collapsed) { const tx = nodes.get(S.editing.r).querySelector('.tx'); r.selectNodeContents(tx); }
    const span = document.createElement('span');
    if (size) { span.dataset.size = size; span.style.fontSize = size + 'px'; }
    span.appendChild(r.extractContents());
    span.querySelectorAll('[data-size]').forEach(x => { x.removeAttribute('data-size'); x.style.fontSize = ''; });
    if (c !== 'p') { const bb = document.createElement('b'); bb.appendChild(span); r.insertNode(bb); } else r.insertNode(span);
  }
});
document.addEventListener('paste', ev => {
  if (S.editing && S.editing.kind === 'text') { ev.preventDefault(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain')); }
});

// ---------------------------------------------------------------- pointer on sheet
let drag = null;
sheet.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return;
  const el = ev.target.closest('.rg');
  if (S.editing && el && nodes.get(S.editing.r) === el && S.editing.kind === 'text' && !ev.target.classList.contains('grip')) return; // typing in text
  if (S.editing) closeEditor(true);
  if (!el) {
    const sr = sheet.getBoundingClientRect();
    select_(null); placeCaret((ev.clientX - sr.left) / S.zoom, (ev.clientY - sr.top) / S.zoom);
    ev.preventDefault(); return;
  }
  const r = el._r;
  const grip = ev.target.classList.contains('grip');
  drag = { r, el, x: ev.clientX, y: ev.clientY, top: r.top, left: r.left, w: r.kind === 'text' ? (r.width || r.w) : r.w, h: r.h, moved: false, grip, si: ev.target.closest && ev.target.closest('.si.m') ? +ev.target.closest('.si.m').dataset.i : null };
  el.setPointerCapture(ev.pointerId); ev.preventDefault();
});
sheet.addEventListener('pointermove', ev => {
  if (!drag) return;
  const dx = (ev.clientX - drag.x) / S.zoom, dy = (ev.clientY - drag.y) / S.zoom;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  if (!drag.moved) { drag.moved = true; pushUndo(); sheet.classList.add('dragging'); drag.el.classList.add('lift'); select_(drag.r); }
  const r = drag.r;
  if (drag.grip) {
    if (r.kind === 'text') { r.width = Math.max(60, snap(drag.w + dx)); r.w = r.width; drag.el.style.width = r.width + 'px'; }
    else if (r.kind === 'plot') { r.w = Math.max(200, snap(drag.w + dx)); r.h = Math.max(140, snap(drag.h + dy)); renderRegion(r); }
    else { const k = Math.max(0.05, (drag.w + dx) / drag.w); r.w = +(drag.w * k).toFixed(2); r.h = +(drag.h * k).toFixed(2); drag.el.style.width = r.w + 'px'; drag.el.style.height = r.h + 'px'; }
  } else {
    r.left = snap(drag.left + dx); r.top = snap(drag.top + dy);
    drag.el.style.left = (PX + r.left) + 'px'; drag.el.style.top = (PAD + r.top - (drag.el._sh || 0)) + 'px';
  }
});
sheet.addEventListener('pointerup', ev => {
  if (!drag) return;
  const d = drag; drag = null;
  sheet.classList.remove('dragging'); d.el.classList.remove('lift');
  if (d.moved) { d.r.dirty = true; if (d.r.kind === 'text') d.el._html = null; recalc(); setDirty(true); return; }
  // click
  if (d.r.kind === 'math') openMathEditor(d.r);
  else if (d.r.kind === 'solve' && d.si != null) openInnerMath(d.r, d.r.solve.inner[d.si]);
  else if (d.r.kind === 'xyplot') openPlotEditor(d.r);
  else if (d.r.kind === 'text') openTextEditor(d.r, { x: ev.clientX, y: ev.clientY });
  else if (d.r.kind === 'plot') openPlotEditor(d.r);
  else select_(d.r);
});
sheet.addEventListener('dblclick', ev => { const el = ev.target.closest('.rg.picture'); if (el) select_(el._r); else if (!ev.target.closest('.rg') && S.caret && !S.editing) newMath(''); });
// where the next calculation would start: a faint cross follows the pointer over empty sheet
const ghost = document.createElement('div'); ghost.id = 'ghost'; sheet.appendChild(ghost);
sheet.addEventListener('pointermove', ev => {
  if (drag || S.editing || ev.target.closest('.rg, .pgbox .lbl')) { ghost.classList.remove('on'); return; }
  const sr = sheet.getBoundingClientRect();
  const { X, Y } = cellPt((ev.clientX - sr.left) / S.zoom, (ev.clientY - sr.top) / S.zoom);
  ghost.style.left = X + 'px'; ghost.style.top = Y + 'px'; ghost.classList.add('on');
});
sheet.addEventListener('pointerleave', () => ghost.classList.remove('on'));

// ---------------------------------------------------------------- creating regions
function newMath(initial = '') {
  const pos = S.caret || nextFreeSpot();
  pushUndo();
  const r = MC.newMathRegion(S.doc, pos.top, pos.left, { t: 'ph' });
  S.doc.regions.push(r); hideCaret();
  renderRegion(r);
  openMathEditor(r, initial);
  S.editing.isNew = true;
}
function newText(initial = '') {
  const pos = S.caret || nextFreeSpot();
  pushUndo();
  const r = MC.newTextRegion(S.doc, pos.top, pos.left, initial);
  r.width = 300; r.w = 300;
  S.doc.regions.push(r); hideCaret();
  renderRegion(r);
  openTextEditor(r);
  S.editing.skipUndo = true;
  if (initial) { const s = getSelection(); s.collapseToEnd(); }
}
function nextFreeSpot() {
  // below the region nearest the visible top, or at the end of the worksheet
  const viewTop = canvas.scrollTop / S.zoom - PAD;
  let bottom = 0;
  for (const r of S.doc.regions) if (r.top < viewTop + canvas.clientHeight / S.zoom * 0.6) bottom = Math.max(bottom, r.top + (r.h || 24));
  return { top: snap(Math.max(bottom + 19.2, viewTop + 40)), left: 0 };
}
function newPlot() {
  const pos = S.caret || nextFreeSpot();
  pushUndo();
  const r = MC.newPlotRegion(S.doc, pos.top, pos.left, { traces: [{ x: 'x', y: 'sin(x)' }], xmin: '', xmax: '', ymin: '', ymax: '', title: '' });
  S.doc.regions.push(r); hideCaret(); recalc(); setDirty(true);
  openPlotEditor(r, true);
}
const ped = $('#ped');
function xySpec(r) {
  const n = r.xy.ys.length, f = v => (v == null ? '' : String(v));
  return { type: 'xy', native: true, title: '', traces: Array.from({ length: n }, (_, i) => ({ x: (r.xy.xs[i] || r.xy.xs[0] || {}).e ? MC.toText((r.xy.xs[i] || r.xy.xs[0]).e) : '', y: r.xy.ys[i].e ? MC.toText(r.xy.ys[i].e) : '' })), xmin: f(r.xy.xdom.lo), xmax: f(r.xy.xdom.hi), ymin: f(r.xy.ydom.lo), ymax: f(r.xy.ydom.hi) };
}
function syncXY(r) { // editor fields -> native plot equations
  const sp = r.plot.spec; r.xy.err = '';
  sp.traces.forEach((t, i) => {
    for (const [k, list] of [['y', r.xy.ys], ['x', r.xy.xs]]) {
      const slot = list[i] || (k === 'x' ? list[0] : null); if (!slot) continue;
      try { const a = MC.parse(t[k]); if (!a) throw new Error('Expresie goală'); if (!MC.isNative(a)) throw new Error('Expresia nu se poate salva în graficul Mathcad'); slot.e = a; } catch (e) { r.xy.err = e.message; }
    }
  });
  const num = v => (v === '' || isNaN(parseFloat(v)) ? null : parseFloat(v));
  r.xy.xdom.lo = num(sp.xmin); r.xy.xdom.hi = num(sp.xmax); r.xy.ydom.lo = num(sp.ymin); r.xy.ydom.hi = num(sp.ymax);
}
function openPlotEditor(r, fresh) {
  closeEditor(true);
  if (r.kind === 'xyplot') { r.plot = { spec: xySpec(r) }; ped.classList.add('native'); } else ped.classList.remove('native');
  S.editing = { r, kind: 'plot', before: fresh ? null : S.doc.regions.map(snapRegion), orig: JSON.stringify(r.plot.spec) };
  select_(r); buildPlotForm(r); positionPanel(ped, r); ped.classList.add('on');
  const f = ped.querySelector('input'); if (f) f.focus();
}
const PHINT = { xy: 'X poate fi o variabilă de tip interval sau un nume nou (se alege automat −10…10)', polar: 'r(θ): θ merge implicit de la 0 la 2π; X min/max schimbă intervalul unghiului', contour: 'z(x, y) pe grila X min…max × Y min…max (implicit −5…5)', surface: 'Suprafață z(x, y); rotirea și înclinarea sunt în grade' };
function buildPlotForm(r) {
  const sp = r.plot.spec, ty = sp.type || 'xy';
  ped.querySelectorAll('#pType button').forEach(b => b.classList.toggle('on', b.dataset.t === ty));
  $('#pHint').textContent = PHINT[ty]; ped.classList.toggle('grid', ty === 'contour' || ty === 'surface'); ped.classList.toggle('s3', ty === 'surface');
  if (ty === 'contour' || ty === 'surface') {
    $('#pTraces').innerHTML = `<div class="prow"><label>z(x, y) <input data-k="y" data-i="0" value="${escH((sp.traces[0] || {}).y || '')}" spellcheck="false" placeholder="sin(x)*cos(y)"></label></div>`;
    for (const k of ['title', 'xmin', 'xmax', 'ymin', 'ymax', 'az', 'el']) $('#p_' + k).value = sp[k] || '';
    return;
  }
  const rows = sp.traces.map((t, i) => `<div class="prow"><span class="sw" style="background:${['#0a6cff', '#ff8a00', '#18a058', '#e0301e', '#7a5af5', '#0098b3'][i % 6]}"></span><label>Y <input data-k="y" data-i="${i}" value="${escH(t.y)}" spellcheck="false" placeholder="sin(x)"></label><label>X <input data-k="x" data-i="${i}" value="${escH(t.x)}" spellcheck="false" placeholder="x"></label>${sp.traces.length > 1 ? `<button class="edbtn" data-del="${i}" aria-label="Șterge curba">✕</button>` : ''}</div>`).join('');
  $('#pTraces').innerHTML = rows;
  for (const k of ['title', 'xmin', 'xmax', 'ymin', 'ymax', 'az', 'el']) $('#p_' + k).value = sp[k] || '';
}
ped.addEventListener('input', ev => {
  const e = S.editing; if (!e || e.kind !== 'plot') return;
  const t = ev.target, sp = e.r.plot.spec;
  if (t.dataset.k) sp.traces[+t.dataset.i][t.dataset.k] = t.value;
  else if (t.id && t.id.startsWith('p_')) sp[t.id.slice(2)] = t.value;
  if (e.r.kind === 'xyplot') syncXY(e.r);
  recalc();
});
ped.addEventListener('click', ev => {
  const e = S.editing; if (!e || e.kind !== 'plot') return;
  const b = ev.target.closest('button'); if (!b) return;
  const sp = e.r.plot.spec;
  if (b.dataset.t) { sp.type = b.dataset.t; if (!sp.traces.length) sp.traces.push({ x: '', y: '' }); if (sp.type === 'polar' && (!sp.traces[0].x || sp.traces[0].x === 'x')) sp.traces.forEach(t => { t.x = 'θ'; }); if (sp.type === 'xy') sp.traces.forEach(t => { if (t.x === 'θ') t.x = 'x'; }); buildPlotForm(e.r); recalc(); return; }
  if (b.dataset.del) { sp.traces.splice(+b.dataset.del, 1); buildPlotForm(e.r); recalc(); }
  if (b.id === 'pAdd') { sp.traces.push({ x: sp.traces[0] ? sp.traces[0].x : 'x', y: '' }); buildPlotForm(e.r); ped.querySelectorAll('input[data-k=y]')[sp.traces.length - 1].focus(); }
  if (b.id === 'pOk') { closePlot(); canvas.focus(); }
  if (b.id === 'pDel') { const r = e.r; closePlot(); pushUndo(); S.doc.regions = S.doc.regions.filter(x => x !== r); S.sel = null; recalc(); setDirty(true); canvas.focus(); }
});
ped.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); closePlot(); canvas.focus(); } ev.stopPropagation(); });
function closePlot() {
  const e = S.editing; if (!e || e.kind !== 'plot') return;
  S.editing = null; ped.classList.remove('on');
  if (JSON.stringify(e.r.plot.spec) !== e.orig) { if (e.before) { S.undo.push(e.before); S.redo = []; syncUndo(); } e.r.dirty = true; setDirty(true); if (e.r.kind === 'xyplot' && e.r.xy.err) toast(e.r.xy.err); }
  if (e.r.kind === 'xyplot') delete e.r.plot;
  recalc();
}
async function insertPicture(file) {
  const url = URL.createObjectURL(file);
  const img = new Image(); img.src = url;
  try { await img.decode(); } catch (e) { toast('Imaginea nu poate fi citită.'); return; }
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  const blob = await new Promise(res => c.toBlob(res, 'image/png'));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 640 / w); w = +(w * k).toFixed(2); h = +(h * k).toFixed(2);
  const pos = S.caret || nextFreeSpot();
  pushUndo();
  const r = MC.newPictureRegion(S.doc, pos.top, pos.left, bytes, w, h, URL.createObjectURL(blob));
  S.doc.regions.push(r); hideCaret(); recalc(); select_(r); setDirty(true);
}

// ---------------------------------------------------------------- keyboard
canvas.addEventListener('keydown', ev => {
  if (S.editing) return;
  const mod = ev.metaKey || ev.ctrlKey;
  if (ev.ctrlKey && !ev.altKey && (ev.code === 'KeyG' || ev.key === 'g' || ev.key === 'G') && !S.sel) {
    ev.preventDefault(); if (!S.caret) { const p = nextFreeSpot(); placeCaret(PX + p.left, PAD + p.top); }
    newMath(''); S.greekNext = true; edHintGreek(); return;
  }
  if (mod) return;
  const r = S.sel;
  if (r && (ev.key === 'Backspace' || ev.key === 'Delete')) { ev.preventDefault(); pushUndo(); S.doc.regions = S.doc.regions.filter(x => x !== r); S.sel = null; recalc(); setDirty(true); return; }
  if (r && ev.key === 'Enter') { ev.preventDefault(); if (r.kind === 'math') openMathEditor(r); else if (r.kind === 'text') openTextEditor(r); else if (r.kind === 'plot') openPlotEditor(r); return; }
  if (r && ev.key.startsWith('Arrow')) {
    ev.preventDefault(); pushUndo();
    const st = ev.shiftKey ? GRID * 4 : GRID;
    if (ev.key === 'ArrowUp') r.top = Math.max(0, r.top - st); if (ev.key === 'ArrowDown') r.top += st;
    if (ev.key === 'ArrowLeft') r.left = Math.max(0, r.left - st); if (ev.key === 'ArrowRight') r.left += st;
    r.dirty = true; recalc(); setDirty(true); return;
  }
  if (S.caret && ev.key.startsWith('Arrow')) {
    ev.preventDefault();
    const c = S.caret, st = GRID * 2;
    placeCaret(PX + c.left + (ev.key === 'ArrowRight' ? st : ev.key === 'ArrowLeft' ? -st : 0), PAD + c.top + (ev.key === 'ArrowDown' ? st : ev.key === 'ArrowUp' ? -st : 0));
    return;
  }
  if (ev.key === 'Escape') { select_(null); hideCaret(); return; }
  if (ev.key.length === 1 && !ev.altKey) {
    ev.preventDefault();
    if (!S.caret) { if (r) { placeCaret(PX + r.left, PAD + r.top + (r.h || 24) + 14); select_(null); } else { const p = nextFreeSpot(); placeCaret(PX + p.left, PAD + p.top); } }
    if (ev.key === '"') newText(); else newMath(ev.key);
  }
});
document.addEventListener('keydown', ev => {
  const mod = ev.metaKey || ev.ctrlKey;
  if (!mod) return;
  const k = ev.key.toLowerCase();
  if (k === 's') { ev.preventDefault(); doSave(); }
  else if (k === 'o') { ev.preventDefault(); $('#fileIn').click(); }
  else if (k === 'z' && !(S.editing && S.editing.kind === 'text') && document.activeElement !== edIn) { ev.preventDefault(); ev.shiftKey ? restore(S.redo, S.undo) : restore(S.undo, S.redo); }
  else if (k === 'y' && !S.editing) { ev.preventDefault(); restore(S.redo, S.undo); }
  else if ((k === '=' || k === '+') ) { ev.preventDefault(); setZoom(S.zoom + 0.1); }
  else if (k === '-') { ev.preventDefault(); setZoom(S.zoom - 0.1); }
});

// ---------------------------------------------------------------- toolbar
function setZoom(z) { S.zoom = Math.max(0.5, Math.min(2, Math.round(z * 10) / 10)); $('#zoomer').style.zoom = S.zoom; $('#zoomV').textContent = Math.round(S.zoom * 100) + '%'; }
$('#bSide').onclick = () => $('#app').classList.toggle('noside');
$('#bInsp').onclick = () => { const on = $('#app').classList.toggle('noinsp'); $('#bInsp').setAttribute('aria-pressed', String(!on)); try { localStorage.setItem('calcul.insp', on ? '0' : '1'); } catch (e) { /* */ } renderInsp(); };
function setView(v) {
  $('#app').classList.toggle('free', v === 'free');
  document.querySelectorAll('#vMode button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  try { localStorage.setItem('calcul.view', v); } catch (e) { /* */ }
  queueGuides();
}
document.querySelectorAll('#langSw button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === (globalThis.I18N ? I18N.lang : 'ro'))));
$('#langSw').addEventListener('click', async ev => {
  const b = ev.target.closest('button[data-l]'); if (!b || !globalThis.I18N || b.dataset.l === I18N.lang) return;
  I18N.set(b.dataset.l);
  try { if (S.isDemo && !S.dirty) localStorage.removeItem('calcul.draft'); else await saveDraftNow(); } catch (e) { /* */ }
  location.reload();
});
$('#vMode').addEventListener('click', ev => { const b = ev.target.closest('button[data-v]'); if (b) setView(b.dataset.v); });
try { if (localStorage.getItem('calcul.insp') === '0') { $('#app').classList.add('noinsp'); $('#bInsp').setAttribute('aria-pressed', 'false'); } } catch (e) { /* */ }
setView((() => { try { return localStorage.getItem('calcul.view') || 'free'; } catch (e) { return 'free'; } })());
$('#bMath').onclick = () => { closeEditor(true); newMath(''); };
$('#bText').onclick = () => { closeEditor(true); newText(''); };
$('#bImg').onclick = () => { closeEditor(true); $('#imgIn').click(); };
$('#bPlot').onclick = () => { closeEditor(true); newPlot(); };
$('#bScript').onclick = () => newScript('js');
$('#imgIn').onchange = ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) insertPicture(f); };
$('#bUndo').onclick = () => { closeEditor(true); restore(S.undo, S.redo); };
$('#bRedo').onclick = () => { closeEditor(true); restore(S.redo, S.undo); };
$('#zIn').onclick = () => setZoom(S.zoom + 0.1);
$('#zOut').onclick = () => setZoom(S.zoom - 0.1);
$('#bOpen').onclick = () => $('#fileIn').click();
const TEMPLATES = [
  { id: 'gol', name: 'Document gol', note: 'Foaie albă', make: () => MC.blank('Fără titlu') },
  { id: 'arbore', name: 'Arbore la torsiune', note: 'Diametru necesar, grafic, program', make: () => demo() },
  { id: 'grinda', name: 'Grindă simplu rezemată', note: 'Sarcină uniformă: reacțiuni, moment, săgeată', make: () => tplBeam() },
  { id: 'surub', name: 'Asamblare cu șurub', note: 'Forță de strângere și tensiuni', make: () => tplBolt() },
  { id: 'ode', name: 'Oscilator amortizat', note: 'Ecuație diferențială cu rkfixed', make: () => tplOde() },
];
const tplEl = $('#tpl');
tplEl.innerHTML = TEMPLATES.map(t => `<button data-t="${t.id}"><b>${escH(t.name)}</b><span>${escH(t.note)}</span></button>`).join('');
$('#bNew').onclick = ev => { ev.stopPropagation(); const b = $('#bNew').getBoundingClientRect(); tplEl.style.top = (b.bottom + 6) + 'px'; tplEl.style.left = Math.max(8, b.right - 280) + 'px'; tplEl.classList.toggle('on'); };
document.addEventListener('click', ev => { if (!tplEl.contains(ev.target)) tplEl.classList.remove('on'); });
tplEl.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; tplEl.classList.remove('on');
  const t = TEMPLATES.find(x => x.id === b.dataset.t); closeEditor(true);
  const doc = await t.make(); await loadDoc(doc, t.id === 'gol' ? 'Fără titlu' : t.name);
});
$('#bXls').onclick = () => exportExcel();
async function exportExcel() {
  if (!window.XLSX) { toast('Biblioteca Excel nu s-a încărcat'); return; }
  MC.calculate(S.doc);
  const rows = [['Variabilă', 'Valoare', 'Unitate (SI)']], wb = XLSX.utils.book_new(), used = new Set();
  const unitOf = q => { const t = MC.valueText(MC.Q(1, q.d)); return t.replace(/^1\s?/, ''); };
  const name = k => k.replace('\u0001', '.');
  for (const [k, v] of S.doc.vars || []) {
    if (MC.isQ(v)) rows.push([name(k), v.im ? MC.valueText(v) : v.v, v.im ? '' : unitOf(v)]);
    else if (v && v.k === 's') rows.push([name(k), v.v, '']);
    else if (MC.isM(v)) {
      rows.push([name(k), `foaia „${name(k).slice(0, 28)}”`, '']);
      const aoa = []; for (let i = 0; i < v.rows; i++) aoa.push(v.data.slice(i * v.cols, (i + 1) * v.cols).map(q => (q && q.k === 's' ? q.v : MC.isQ(q) ? (q.im ? MC.valueText(q) : q.v) : '')));
      let sn = name(k).replace(/[\\/?*\[\]:]/g, '_').slice(0, 28); while (used.has(sn)) sn += '_'; used.add(sn);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), sn);
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Variabile');
  wb.SheetNames.unshift(wb.SheetNames.pop());
  const bytes = new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }));
  const fname = (S.name || 'Document').replace(/\.mcdx$/i, '') + '.xlsx';
  if (desktop) { try { const dir = (S.savePath && S.savePath.replace(/[^/]+$/, '')) || ''; if (dir) { await desktop.fs.writeFile(dir + fname, bytes); toast('Exportat ' + dir + fname); return; } } catch (e) { /* fall through */ } }
  if (downloads) { try { await downloads.save({ filename: fname, data: bytes }); toast('Exportat ' + fname); return; } catch (e) { /* fall through */ } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = fname; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Exportat ' + fname);
}
// ---------------------------------------------------------------- PDF export
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nu am putut încărca ' + src.split('/').pop())); document.head.appendChild(s); }); }
async function saveBytes(fname, bytes, mime) {
  if (desktop) { try { const dir = (S.savePath && S.savePath.replace(/[^/]+$/, '')) || ''; if (dir) { await desktop.fs.writeFile(dir + fname, bytes); toast('Exportat ' + dir + fname); return; } } catch (e) { /* fall through */ } }
  if (downloads) { try { await downloads.save({ filename: fname, data: bytes }); toast('Exportat ' + fname); return; } catch (e) { /* fall through */ } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = fname; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Exportat ' + fname);
}
// header.xml / footer.xml of a file from Mathcad: text fields with page numbers. null when the file has none.
async function headerFooter(pg) {
  const z = S.doc && S.doc.zip; if (!z || !z.file('mathcad/footer.xml') && !z.file('mathcad/header.xml')) return null;
  const out = [];
  for (const [part, foot] of [['mathcad/header.xml', false], ['mathcad/footer.xml', true]]) {
    const f = z.file(part); if (!f) continue;
    const d = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
    for (const rg of d.getElementsByTagNameNS('*', 'region')) {
      const fd = rg.getElementsByTagNameNS('*', 'FlowDocument')[0];
      const tpl = rg.getElementsByTagNameNS('*', 'pageNumber')[0];
      let text = tpl ? tpl.getAttribute('template').replace(/_/g, ' ') : (fd ? fd.textContent : '');
      out.push({ foot, text, top: +rg.getAttribute('top') || 0, left: +rg.getAttribute('left') || 0, w: +rg.getAttribute('actualWidth') || 100, size: fd && +fd.getAttribute('FontSize') || 14.67, font: fd ? fd.getAttribute('FontFamily') : '' });
    }
  }
  void pg; return out;
}
function textImg(str, px, color, align, w, font) {
  const c = document.createElement('canvas'), k = 3; c.width = w * k; c.height = px * 1.6 * k;
  const g = c.getContext('2d'); g.scale(k, k); g.font = font ? `${px}px ${fontStack(font)}` : `${px}px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = align;
  g.fillText(str, align === 'right' ? w : align === 'center' ? w / 2 : 0, px * 0.8); return c.toDataURL('image/png');
}
// a page cut that falls through a line of a long text moves up to the gap above that line
function textLinesIn(a, b) {
  if (b - a < 2) return false;
  const sr = sheet.getBoundingClientRect(), z = S.zoom || 1, rng = document.createRange();
  for (const el of sheet.querySelectorAll(':scope > .rg.text')) {
    if (!(el.offsetTop < b && el.offsetTop + el.offsetHeight > a)) continue;
    rng.selectNodeContents(el);
    if ([...rng.getClientRects()].some(r => r.height > 0 && r.height < 48 * z && (r.bottom - sr.top) / z > a + 1 && (r.top - sr.top) / z < b - 1)) return true;
  }
  return false;
}
function lineSafe(end, y) {
  const sr = sheet.getBoundingClientRect(), z = S.zoom || 1, rng = document.createRange();
  for (const el of sheet.querySelectorAll(':scope > .rg.text')) {
    if (!(el.offsetTop < end && el.offsetTop + el.offsetHeight > end)) continue;
    rng.selectNodeContents(el);
    for (let k = 0; k < 3; k++) {
      const hit = [...rng.getClientRects()].filter(r => r.height > 0 && r.height < 48 * z).map(r => [(r.top - sr.top) / z, (r.bottom - sr.top) / z]).filter(([t, b]) => t < end - 1 && b > end + 1);
      if (!hit.length) break;
      const nt = Math.min(...hit.map(h => h[0])) - 1; if (nt <= y + 20) break; end = nt;
    }
  }
  return end;
}
// Pages as Mathcad cuts them: fixed heights (paper minus top and bottom margin) counted from the top of
// the worksheet, so a file prints on the same pages here and there. A page break starts a new page;
// a cut through a line of text moves up to the gap above that line.
function paginate(pagePx) {
  const els = [...sheet.querySelectorAll(':scope > .rg')].map(e => ({ a: e.offsetTop, b: e.offsetTop + e.offsetHeight, pb: e.classList.contains('pagebreak') })).filter(e => e.b > e.a);
  if (!els.length) return [];
  const maxB = Math.max(...els.map(e => e.b));
  const pages = []; let y = PAD, base = PAD; // base: where the current page ends on Mathcad's fixed grid
  while (y < maxB - 2 && pages.length < 2000) {
    base += pagePx; let end = Math.min(base, y + pagePx), next = null;
    const pb = els.filter(e => e.pb && e.a > y + 20 && e.a < end + ((S.doc.page && S.doc.page.mb) || 96) * 0.4).sort((p, q) => p.a - q.a)[0];
    if (pb) {
      // a page break that lies over a long text: cut between lines and lose none of them
      end = lineSafe(pb.a, y); next = lineSafe(pb.b, pb.a - 21);
      if (textLinesIn(end, next)) next = end;
    }
    else {
      // a small region crossing the cut goes whole to the next page; a long text breaks between lines
      // a region that only peeks past the cut stays on this page, reaching a little into the bottom margin
      // (this keeps Mathcad's page grid); a bigger one goes whole to the next page
      const tol = ((S.doc.page && S.doc.page.mb) || 96) * 0.4;
      let over = end;
      for (let k = 0; k < 40; k++) {
        const cut = els.find(e => e.a < end - 1 && e.b > Math.max(end, over) + 1 && e.a > y + 20 && e.b - e.a < pagePx * 0.5); if (!cut) break;
        if (cut.b - end <= tol) over = Math.max(over, cut.b); else { end = cut.a - 2; over = end; }
      }
      if (over > end) end = over;
      end = lineSafe(end, y); // never slice through a line of a long text
    }
    pages.push([y, end]);
    if (next != null) { y = next; base = next; } else y = end;
  }
  return pages;
}
// Draws a horizontal slice of the sheet onto a canvas straight from the live layout: every word
// at the exact box the browser gave it, plus borders, backgrounds, SVG and images.
async function rasterSlice(y0, y1, W, k) {
  const H = y1 - y0, c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(k, k);
  const sr = sheet.getBoundingClientRect(), ox = sr.left, oy = sr.top + y0;
  const vis = r => r.width > 0 && r.height > 0 && r.bottom > oy && r.top < oy + H && r.right > ox && r.left < ox + W;
  const alpha = col => { const m = /rgba?\(([^)]+)\)/.exec(col || ''); if (!m) return 0; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const rng = document.createRange(), later = [];
  const font = cs => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  function underlined(el) { for (let e = el; e && e !== sheet; e = e.parentElement) { const d = getComputedStyle(e).textDecorationLine; if (d && d.includes('underline')) return true; if (e.classList.contains('rg')) break; } return false; }
  function text(node, cs) {
    const t = node.data; if (!t.trim()) return;
    g.font = font(cs); g.fillStyle = cs.color; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const re = /\S+/g; let m;
    while ((m = re.exec(t))) {
      rng.setStart(node, m.index); rng.setEnd(node, m.index + m[0].length);
      // a word at the start of a wrapped line can also report an empty box at the end of the line above: ignore those
      const rs = [...rng.getClientRects()].filter(r => r.width > 0.5);
      if (rs.length === 1) { const r = rs[0]; if (!vis(r)) continue; const d = g.measureText(m[0]).fontBoundingBoxDescent || r.height * 0.22; g.fillText(m[0], r.left - ox, r.bottom - oy - d); }
      else for (let i = 0; i < m[0].length; i++) { rng.setStart(node, m.index + i); rng.setEnd(node, m.index + i + 1); const r = [...rng.getClientRects()].filter(q => q.width > 0.5).pop(); if (!r || !vis(r)) continue; const d = g.measureText(m[0][i]).fontBoundingBoxDescent || r.height * 0.22; g.fillText(m[0][i], r.left - ox, r.bottom - oy - d); }
    }
    if (underlined(node.parentElement)) { rng.selectNodeContents(node); g.fillStyle = cs.color; for (const r of rng.getClientRects()) if (vis(r)) g.fillRect(r.left - ox, r.bottom - oy - Math.max(1, r.height * 0.12), r.width, Math.max(0.8, parseFloat(cs.fontSize) / 16)); }
  }
  function box(el, cs, r) {
    if (alpha(cs.backgroundColor) > 0.01 && !el.classList.contains('rg')) { g.fillStyle = cs.backgroundColor; g.fillRect(r.left - ox, r.top - oy, r.width, r.height); }
    for (const [side, x, y, w, h] of [['Top', r.left, r.top, r.width, 0], ['Bottom', r.left, r.bottom, r.width, 0], ['Left', r.left, r.top, 0, r.height], ['Right', r.right, r.top, 0, r.height]]) {
      const bw = parseFloat(cs['border' + side + 'Width']); if (!bw || cs['border' + side + 'Style'] === 'none' || alpha(cs['border' + side + 'Color']) < 0.05) continue;
      g.fillStyle = cs['border' + side + 'Color'];
      g.fillRect(x - ox - (side === 'Right' ? bw : 0), y - oy - (side === 'Bottom' ? bw : 0), w || bw, h || bw);
    }
  }
  function walk(el) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
    const r = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();
    if (tag === 'svg') { if (vis(r)) later.push({ el, cs, r }); return; }
    if (tag === 'img') { if (vis(r) && el.complete) g.drawImage(el, r.left - ox, r.top - oy, r.width, r.height); return; }
    if (vis(r)) box(el, cs, r);
    if (tag === 'textarea' || tag === 'input' || tag === 'select') {
      if (!vis(r) || (tag === 'input' && /checkbox|range/.test(el.type))) { if (tag === 'input' && el.type === 'checkbox' && vis(r)) { g.strokeStyle = '#333'; g.strokeRect(r.left - ox + 1, r.top - oy + 1, r.width - 2, r.height - 2); if (el.checked) { g.font = `bold ${r.height}px sans-serif`; g.fillStyle = '#0a6cff'; g.fillText('✓', r.left - ox + 1, r.bottom - oy - 2); } } return; }
      const v = tag === 'select' ? (el.options[el.selectedIndex] || {}).text || '' : el.value;
      g.font = font(cs); g.fillStyle = cs.color; g.textBaseline = 'top';
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4, pl = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), pt = parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
      g.save(); g.beginPath(); g.rect(r.left - ox, r.top - oy, r.width, r.height); g.clip();
      v.split('\n').forEach((ln, i) => g.fillText(ln.replace(/\t/g, '  '), r.left - ox + pl, r.top - oy + pt + i * lh + (lh - parseFloat(cs.fontSize)) / 2));
      g.restore(); g.textBaseline = 'alphabetic'; return;
    }
    if (r.bottom < oy - 400 || r.top > oy + H + 400) return; // far away: nothing of it shows
    for (const n of el.childNodes) { if (n.nodeType === 3) text(n, cs); else if (n.nodeType === 1) walk(n); }
  }
  for (const el of sheet.querySelectorAll(':scope > .rg')) { const r = el.getBoundingClientRect(); if (r.bottom > oy && r.top < oy + H) walk(el); }
  for (const { el, cs, r } of later) {
    const cl = el.cloneNode(true); cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('width', r.width); cl.setAttribute('height', r.height);
    if (!cl.getAttribute('fill')) cl.setAttribute('fill', cs.color);
    cl.style.color = cs.color;
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(cl));
    await new Promise(res => { const im = new Image(); im.onload = () => { g.drawImage(im, r.left - ox, r.top - oy, r.width, r.height); res(); }; im.onerror = res; im.src = url; });
  }
  return c;
}
async function exportPdf() {
  closeEditor(true); select_(null); hideCaret();
  toast('Pregătesc PDF-ul…', 20000);
  try {
    if (!globalThis.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  } catch (e) { toast(e.message + '. Verifică legătura la internet.', 5000); return; }
  const z0 = S.zoom; setZoom(1); sheet.classList.add('printing');
  try {
    const pg = S.doc.page || { w: 793.7, h: 1122.5, mt: 96, mb: 96, ml: 64 };
    const W = parseFloat(sheet.style.width) || sheet.offsetWidth;
    const pw = pg.w * 0.75, ph = pg.h * 0.75, ratio = pw / W, pagePx = pagePxOf();
    const top = (pg.mt || 96) * ratio, bot = (pg.mb || 96) * ratio;   // points: the content starts exactly at the top margin
    const hf = await headerFooter(pg);
    const pages = paginate(pagePx);
    if (!pages.length) { toast('Foaia e goală'); return; }
    const pdf = new jspdf.jsPDF({ unit: 'pt', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait', compress: true });
    const name = S.name || 'Document', date = new Date().toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' });
    for (let i = 0; i < pages.length; i++) {
      toast(`Pregătesc PDF-ul… pagina ${i + 1} din ${pages.length}`, 20000);
      const [y0, y1] = pages[i];
      const cv = await rasterSlice(y0, y1, W, 2.2);
      if (i) pdf.addPage([pw, ph], pw > ph ? 'landscape' : 'portrait');
      pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, top, pw, (y1 - y0) * ratio, undefined, 'FAST');
      if (hf) { // the file's own header and footer, where Mathcad puts them
        for (const it of hf) {
          const txt = it.text.replace(/@PageNo/g, String(i + 1)).replace(/@PagesTotal/g, String(pages.length));
          if (!txt.trim()) continue;
          const wpx = Math.max(it.w, txt.length * it.size * 0.62), x = ((pg.ml || 0) + it.left) * ratio, y = (it.foot ? pg.h - (pg.mb || 96) : 0) * ratio + it.top * ratio;
          pdf.addImage(textImg(txt, it.size, '#000000', 'left', wpx, it.font), 'PNG', x, y, wpx * ratio, it.size * 1.6 * ratio);
        }
      } else {
        const hw = pw - 72; void date;
        pdf.addImage(textImg(`${L('Pagina')} ${i + 1} ${L('din')} ${pages.length}`, 9, '#6b7280', 'center', hw), 'PNG', 36, ph - bot / 2 - 6, hw, 9 * 1.6);
      }
    }
    const bytes = new Uint8Array(pdf.output('arraybuffer'));
    await saveBytes(name.replace(/\.mcdx$/i, '') + '.pdf', bytes, 'application/pdf');
    return { pages: pages.length, bytes: bytes.length };
  } catch (e) { console.error(e); toast('Nu am putut face PDF-ul: ' + e.message, 5000); }
  finally { sheet.classList.remove('printing'); setZoom(z0); }
}
// Vector PDF through the browser's own printing: each page is a window onto the sheet, cut where Mathcad
// cuts it, so the text stays text (selectable, sharp) and the pages match the PDF the file would give.
let bookOn = false;
async function printPdf() {
  if (bookOn) return;
  closeEditor(true); select_(null); hideCaret();
  const z0 = S.zoom; setZoom(1); sheet.classList.add('printing');
  const pg = S.doc.page || { w: 793.7, h: 1122.5, ml: 96, mt: 96, mr: 96, mb: 96 };
  const pages = paginate(pagePxOf());
  if (!pages.length) { sheet.classList.remove('printing'); setZoom(z0); toast('Foaia e goală'); return; }
  const hf = await headerFooter(pg);
  const regs = [...sheet.querySelectorAll(':scope > .rg')].filter(e => !e.classList.contains('pagebreak')).map(e => ({ e, a: e.offsetTop, b: e.offsetTop + e.offsetHeight }));
  const book = document.createElement('div'); book.id = 'book';
  const css = document.createElement('style'); css.id = 'bookCss';
  css.textContent = `@page{size:${pg.w}px ${pg.h}px;margin:0}
@media screen{#book{display:none!important}}
@media print{html,body{margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important;height:auto!important;width:auto!important}
body>*:not(#book){display:none!important}
#book .pp{position:relative;width:${pg.w}px;height:${pg.h}px;overflow:hidden;break-after:page;page-break-after:always;background:#fff}
#book .pp:last-child{break-after:auto;page-break-after:auto}
#book .vw{position:absolute;left:0;top:${pg.mt || 96}px;width:${pg.w}px;overflow:hidden;clip-path:inset(3px 0 0 0)}
#book .vw>.inner{position:absolute;left:0;width:${pg.w}px;margin:0!important;transform:none!important;zoom:1!important;background:transparent!important;box-shadow:none!important}
#book .rg{position:absolute}#book .rg.sel,#book .rg:hover{box-shadow:none!important;background:transparent!important}#book .grip,#book .ro{display:none!important}
#book .hf{position:absolute;white-space:nowrap;color:#000}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
  const snap = new Map(); // canvases do not clone their pixels
  sheet.querySelectorAll('canvas').forEach(c => { try { snap.set(c, c.toDataURL()); } catch (e) { /* tainted */ } });
  const cloneOf = (e) => { const c = e.cloneNode(true); const src = [...e.querySelectorAll('canvas')], dst = [...c.querySelectorAll('canvas')];
    dst.forEach((d, i) => { const u = snap.get(src[i]); if (!u) return; const im = new Image(); im.src = u; im.style.cssText = src[i].style.cssText; im.style.width = src[i].offsetWidth + 'px'; im.style.height = src[i].offsetHeight + 'px'; d.replaceWith(im); }); return c; };
  pages.forEach(([y0, y1], i) => {
    const pp = document.createElement('div'); pp.className = 'pp';
    const vw = document.createElement('div'); vw.className = 'vw'; vw.style.height = (y1 - y0) + 'px';
    const inner = document.createElement('div'); inner.className = 'inner ' + sheet.className; inner.id = 'sheet'; inner.style.top = (-y0) + 'px'; inner.style.height = y1 + 'px';
    for (const r of regs) if (r.b > y0 && r.a < y1) inner.appendChild(cloneOf(r.e));
    vw.appendChild(inner); pp.appendChild(vw);
    const items = hf || [{ foot: true, text: `${L('Pagina')} @PageNo ${L('din')} @PagesTotal`, top: (pg.mb || 96) / 2 - 8, left: 0, size: 12, font: 'Helvetica', center: true }];
    for (const it of items) {
      const t = it.text.replace(/@PageNo/g, String(i + 1)).replace(/@PagesTotal/g, String(pages.length)); if (!t.trim()) continue;
      const d = document.createElement('div'); d.className = 'hf'; d.textContent = t;
      if (it.center) { d.style.left = '0'; d.style.width = pg.w + 'px'; d.style.textAlign = 'center'; d.style.color = '#6b7280'; } else d.style.left = ((pg.ml || 0) + it.left) + 'px';
      d.style.top = ((it.foot ? pg.h - (pg.mb || 96) : 0) + it.top) + 'px';
      d.style.font = `${it.size}px ${fontStack(it.font || 'Tahoma')}`;
      pp.appendChild(d);
    }
    book.appendChild(pp);
  });
  document.head.appendChild(css); document.body.appendChild(book); bookOn = true;
  const title = document.title; document.title = (S.name || 'Document').replace(/\.mcdx$/i, '');
  const done = () => { if (!bookOn) return; bookOn = false; book.remove(); css.remove(); document.title = title; sheet.classList.remove('printing'); setZoom(z0); };
  window.addEventListener('afterprint', done, { once: true });
  await new Promise(r => setTimeout(r, 300)); // images of the canvases
  toast(L('Alege „Salvează ca PDF” în fereastra de tipărire.'), 5000);
  try { window.print(); } catch (e) { done(); toast(L('Tipărirea nu merge aici; folosesc PDF-ul ca imagine.'), 4000); return exportPdf(); }
  if (!globalThis.__holdBook) setTimeout(done, 1500); // browsers that print without a dialog event
  return { pages: pages.length };
}
const incIn = document.createElement('input'); incIn.type = 'file'; incIn.accept = '.mcdx'; incIn.hidden = true; document.body.appendChild(incIn);
function includeSheetPick() { closeEditor(true); incIn.value = ''; incIn.click(); }
incIn.addEventListener('change', async () => {
  const f = incIn.files[0]; if (!f) return;
  const bytes = new Uint8Array(await f.arrayBuffer()), key = f.name.toLowerCase();
  S.doc.files = S.doc.files || new Map(); S.doc.files.set(key, { bytes }); idbPut(key, bytes);
  const pos = S.caret || nextFreeSpot();
  pushUndo();
  const r = MC.newMathRegion(S.doc, pos.top, pos.left, { t: 'call', fn: { t: 'id', base: 'include', sub: '' }, args: [{ t: 'str', v: f.name }] });
  r.dirty = true; S.doc.regions.push(r); hideCaret(); setDirty(true); recalc();
  toast(`${f.name} e inclus. Definițiile lui se pot folosi sub această linie.`, 4000);
});
$('#bSave').onclick = () => doSave();
$('#bPdf').onclick = (ev) => ev.shiftKey ? exportPdf() : printPdf();
window.addEventListener('keydown', ev => { if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'p') { ev.preventDefault(); printPdf(); } });
$('#bInc').onclick = () => includeSheetPick();
$('#fileIn').onchange = ev => { const f = ev.target.files[0]; ev.target.value = ''; if (f) openFile(f); };
$('#q').addEventListener('input', renderSide);
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => { S.tab = b.dataset.t; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); renderSide(); };
$('#list').addEventListener('click', ev => { const sc = ev.target.closest('[data-sect]'); if (sc) { S.closed = S.closed || new Set(); const k = sc.dataset.sect; if (S.closed.has(k)) S.closed.delete(k); else S.closed.add(k); renderSide(); return; } const b = ev.target.closest('[data-r]'); if (!b) return; const r = S.doc.regions[+b.dataset.r]; if (r) scrollToRegion(r); });
$('.status').addEventListener('click', ev => {
  if (ev.target.id !== 'nextErr' || !S.errs.length) return;
  const cur = S.errs.indexOf(S.sel); scrollToRegion(S.errs[(cur + 1) % S.errs.length]);
});

// drag & drop files
let dragDepth = 0;
window.addEventListener('dragenter', ev => { if ([...ev.dataTransfer.types].includes('Files')) { dragDepth++; $('#drop').classList.add('on'); } });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#drop').classList.remove('on'); } });
window.addEventListener('dragover', ev => ev.preventDefault());
window.addEventListener('drop', ev => {
  ev.preventDefault(); dragDepth = 0; $('#drop').classList.remove('on');
  const f = ev.dataTransfer.files[0]; if (!f) return;
  if (/^image\//.test(f.type)) insertPicture(f); else openFile(f);
});

// ---------------------------------------------------------------- open / save
async function openFile(f) {
  closeEditor(true);
  try {
    const doc = await MC.open(await f.arrayBuffer(), f.name);
    if (hasScripts(doc)) doc.trustScripts = false;
    const orig = new Uint8Array(await f.arrayBuffer());
    await loadDoc(doc, f.name.replace(/\.mcdx$/i, ''));
    addVersion('open', orig);
    toast(`Deschis: ${f.name}`);
  } catch (e) { console.error(e); toast('Nu am putut deschide fișierul: ' + e.message, 4000); }
}
// ---------------------------------------------------------------- external data files (READEXCEL)
const fileBar = document.createElement('div'); fileBar.id = 'fileBar'; canvas.insertBefore(fileBar, canvas.firstChild);
const extIn = document.createElement('input'); extIn.type = 'file'; extIn.accept = '.xlsx,.xls,.xlsm,.csv,.txt,.mcdx'; extIn.hidden = true; document.body.appendChild(extIn);
const idb = () => new Promise((res, rej) => { const q = indexedDB.open('calcul-files', 2); q.onupgradeneeded = () => { const db = q.result; if (!db.objectStoreNames.contains('files')) db.createObjectStore('files'); if (!db.objectStoreNames.contains('hist')) db.createObjectStore('hist', { keyPath: 'id', autoIncrement: true }); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
async function idbGet(k) { try { const db = await idb(); return await new Promise(res => { const t = db.transaction('files').objectStore('files').get(k); t.onsuccess = () => res(t.result || null); t.onerror = () => res(null); }); } catch (e) { return null; } }
async function idbPut(k, v) { try { const db = await idb(); db.transaction('files', 'readwrite').objectStore('files').put(v, k); } catch (e) { /* private mode */ } }
function missingFiles() {
  const out = new Set(), look = m => { const e = m && m.result && m.result.error; const x = e && /Lipsește fișierul „([^”]+)”/.exec(e); if (x) out.add(x[1]); };
  for (const r of S.doc.regions) {
    if (r.math) look(r.math);
    if (r.text) r.text.inline.forEach(x => look(x.math));
    for (const list of [r.solve && r.solve.inner, r.comp && r.comp.inner, r.area && r.area.inner]) if (list) list.forEach(x => look(x.math));
  }
  return [...out];
}
let pickFor = null;
function updateFileBar() {
  const miss = missingFiles(), blocked = S.doc.trustScripts === false;
  fileBar.classList.toggle('on', miss.length > 0 || blocked);
  if (!miss.length && !blocked) return;
  const key = miss.join('|') + (blocked ? '|#s' : ''); if (fileBar._k === key) return; fileBar._k = key;
  fileBar.innerHTML = (blocked ? `<div class="fbr"><span>Fișierul conține scripturi JavaScript sau Python. Rulează-le doar dacă ai încredere în cine l-a scris.</span><button class="pill primary" data-trust="1">Permite scripturile</button></div>` : '')
    + (miss.length ? `<div class="fbr"><span>Foaia citește date din ${miss.map(n => `<b>${escH(n)}</b>`).join(', ')}.</span>` + miss.map(n => `<button class="pill" data-f="${escH(n)}">Alege ${escH(n)}</button>`).join('') + '</div>' : '');
}
fileBar.addEventListener('click', ev => {
  if (ev.target.closest('button[data-trust]')) { S.doc.trustScripts = true; fileBar._k = null; recalc(); return; }
  const b = ev.target.closest('button[data-f]'); if (!b) return; pickFor = b.dataset.f; extIn.value = ''; extIn.click();
});
extIn.addEventListener('change', async () => {
  const f = extIn.files[0]; if (!f || !pickFor) return;
  const bytes = new Uint8Array(await f.arrayBuffer());
  S.doc.files = S.doc.files || new Map(); S.doc.files.set(pickFor.toLowerCase(), { bytes });
  idbPut(pickFor.toLowerCase(), bytes); toast(`${f.name} e legat de „${pickFor}”`); fileBar._k = null; recalc();
});
async function restoreFiles() {
  let got = false;
  for (const n of missingFiles()) { const b = await idbGet(n.toLowerCase()); if (b) { S.doc.files = S.doc.files || new Map(); S.doc.files.set(n.toLowerCase(), { bytes: b }); got = true; } }
  if (got) recalc();
}
function applyPage(doc) {
  // a new sheet uses what Mathcad gives a new worksheet: A4, 1 inch (96 px) margins all round
  if (!doc.page) doc.page = { paper: 'A4', w: 793.7, h: 1122.5, ml: 96, mt: 96, mr: 96, mb: 96 };
  const pg = doc.page; PX = pg ? pg.ml : 64;
  const w = pg ? Math.round(pg.w) : 880;
  sheet.style.width = w + 'px'; fileBar.style.maxWidth = w + 'px';
  sheet.classList.toggle('filedoc', !!pg);
}
// ---------------------------------------------------------------- version history (kept in this browser)
async function histAll(name) {
  try { const db = await idb(); return await new Promise(res => { const t = db.transaction('hist').objectStore('hist').getAll(); t.onsuccess = () => res((t.result || []).filter(v => v.doc === name).sort((a, b) => b.at - a.at)); t.onerror = () => res([]); }); } catch (e) { return []; }
}
async function addVersion(kind, bytes) {
  const name = S.name || 'Fără titlu'; S.lastVer = Date.now();
  try {
    const db = await idb();
    db.transaction('hist', 'readwrite').objectStore('hist').add({ doc: name, at: Date.now(), kind, bytes: bytes.slice(), n: S.doc.regions.length });
    const all = await histAll(name);
    if (all.length > 40) { const st = db.transaction('hist', 'readwrite').objectStore('hist'); all.slice(40).forEach(v => st.delete(v.id)); }
    if (S.tab === 'hist') renderSide();
  } catch (e) { /* no storage */ }
}
const KIND = { open: 'Deschis', save: 'Salvat', auto: 'Automat', before: 'Înainte de revenire' };
function whenText(t) {
  const d = new Date(t), now = new Date(), hm = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return 'Azi, ' + hm;
  const y = new Date(now); y.setDate(now.getDate() - 1); if (d.toDateString() === y.toDateString()) return 'Ieri, ' + hm;
  return d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' }) + ', ' + hm;
}
function sigOf(doc) {
  const lines = [], defs = new Map();
  const regs = [...doc.regions].sort((a, b) => a.top - b.top || a.left - b.left);
  for (const r of regs) {
    if (r.math) { let t = ''; try { t = MC.toText(r.math.ast); } catch (e) { continue; } lines.push(t); const a = r.math.ast; if (a.t === 'define') { const l = a.lhs.t === 'call' ? a.lhs.fn : a.lhs; if (l.base) { const k = MC.idKey(l.base, l.sub); let i = 0; while (defs.has(k + '#' + i)) i++; defs.set(k + '#' + i, t); } } }
    else if (r.kind === 'text') { const t = MC.plainText(r.text.paras).trim().replace(/\s+/g, ' '); if (t) lines.push('„' + (t.length > 90 ? t.slice(0, 88) + '…' : t) + '”'); }
  }
  return { lines, defs };
}
function diffDocs(old, cur) {
  const a = sigOf(old), b = sigOf(cur), out = [];
  const keysOfLine = new Set();
  for (const [k, t] of b.defs) { const o = a.defs.get(k); if (o != null && o !== t) { out.push({ k: 'mod', from: o, to: t }); keysOfLine.add(o); keysOfLine.add(t); } }
  const cnt = arr => { const m = new Map(); arr.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return m; };
  const ca = cnt(a.lines), cb = cnt(b.lines);
  for (const [t, n] of cb) if (!keysOfLine.has(t) && n > (ca.get(t) || 0)) out.push({ k: 'add', to: t });
  for (const [t, n] of ca) if (!keysOfLine.has(t) && n > (cb.get(t) || 0)) out.push({ k: 'del', from: t });
  const vals = [];
  if (old.vars && cur.vars) for (const [k, v] of cur.vars) { const o = old.vars.get(k); if (!o || MC.isF(v) || MC.isF(o)) continue; let x, y; try { x = MC.valueText(o); y = MC.valueText(v); } catch (e) { continue; } if (x !== y) vals.push({ k, from: x, to: y }); }
  return { out, vals };
}
let histView = null;
async function renderHistory(list) {
  const name = S.name || 'Fără titlu', all = await histAll(name);
  if (S.tab !== 'hist') return;
  if (histView && histView.doc === name) {
    const v = histView, d = v.diff;
    const row = (cls, html) => `<div class="hrow ${cls}">${html}</div>`;
    const body = !d ? '<div class="empty">Compar…</div>'
      : (d.out.length || d.vals.length) ? [
        ...d.out.map(x => x.k === 'mod' ? row('mod', `<span>${escH(x.from)}</span><span>${escH(x.to)}</span>`) : x.k === 'add' ? row('add', escH(x.to)) : row('del', escH(x.from))),
        d.vals.length ? `<div class="hsub">Rezultate schimbate</div>` + d.vals.slice(0, 60).map(x => row('val', `<b>${escH(MC.idText(...x.k.split('\u0001')))}</b> <span>${escH(x.from)}</span> → <span>${escH(x.to)}</span>`)).join('') : ''
      ].join('') : '<div class="empty">Nicio diferență față de foaia de acum.</div>';
    list.innerHTML = `<div class="hhead"><button class="pill" id="hBack">‹ Înapoi</button><span>${escH(KIND[v.kind] || '')} · ${escH(whenText(v.at))}</span></div><div class="hsub">Ce s-a schimbat de atunci până acum</div>${body}<div class="hact"><button class="pill primary" id="hRestore">Revino la această versiune</button></div>`;
    $('#hBack').onclick = () => { histView = null; renderSide(); };
    $('#hRestore').onclick = async () => {
      const keep = { name: S.name, savePath: S.savePath };
      try { addVersion('before', await MC.save(S.doc)); } catch (e) { /* */ }
      const doc = await MC.open(v.bytes, keep.name); await loadDoc(doc, keep.name); S.savePath = keep.savePath; setDirty(true);
      histView = null; renderSide(); toast('Am revenit la versiunea din ' + whenText(v.at) + '. Versiunea de dinainte e și ea în istoric.', 5000);
    };
    return;
  }
  list.innerHTML = all.length ? `<div class="hsub">Versiuni păstrate în acest browser</div>` + all.map((v, i) => `<button class="item hv" data-h="${i}"><span class="nm">${escH(whenText(v.at))}</span><span class="vl">${escH(KIND[v.kind] || v.kind)}</span></button>`).join('')
    : '<div class="empty">Versiunile apar aici când deschizi sau salvezi foaia, și automat la câteva minute cât lucrezi.</div>';
  list.querySelectorAll('[data-h]').forEach(b => b.onclick = async ev => {
    ev.stopPropagation();
    const v = all[+b.dataset.h]; histView = { ...v, doc: name, diff: null }; renderSide();
    try { const old = await MC.open(v.bytes, name); old.files = S.doc.files; old.trustScripts = S.doc.trustScripts; MC.calculate(old); histView.diff = diffDocs(old, S.doc); }
    catch (e) { histView.diff = { out: [{ k: 'del', from: 'Nu am putut citi versiunea: ' + e.message }], vals: [] }; }
    if (histView) renderSide();
  });
}
async function loadDoc(doc, name) {
  S.isDemo = false;
  for (const [, el] of nodes) el.remove(); nodes.clear(); texCache.clear();
  applyPage(doc);
  { const avail = canvas.clientWidth - 40, w = parseFloat(sheet.style.width) || 880; setZoom(Math.max(0.8, Math.min(1, Math.floor(avail / w * 10) / 10))); }
  S.doc = doc; S.name = name; S.sel = null; S.editing = null; S.undo = []; S.redo = []; S.savePath = null;
  $('#docName').textContent = name; document.title = name + ' — Nablo';
  hideCaret(); syncUndo(); recalc(); setDirty(false);
  canvas.scrollTo(0, 0); fileBar._k = null; updateFileBar(); restoreFiles();
}
async function doSave() {
  closeEditor(true);
  for (const r of S.doc.regions) measure(r);
  let bytes;
  try { bytes = await MC.save(S.doc); } catch (e) { console.error(e); toast('Eroare la salvare: ' + e.message, 4000); return; }
  addVersion('save', bytes);
  const fname = (S.name || 'Document') + '.mcdx';
  if (desktop && desktop.fs) return saveDialog(bytes, fname);
  if (downloads) {
    try { await downloads.save({ filename: fname, data: bytes.slice() }); setDirty(false); toast('Salvat ' + fname); return; }
    catch (e) {
      if (e && e.code === 'rejected_extension') {
        try { await downloads.save({ filename: fname + '.zip', data: bytes.slice() }); setDirty(false); toast('Salvat ca ' + fname + '.zip. Șterge „.zip” din nume ca să-l deschizi.', 6000); }
        catch (e2) { if (e2 && e2.code !== 'declined') toast('Salvarea nu a mers aici. Instalează aplicația pe Mac.', 5000); }
        return;
      }
      if (e && e.code === 'declined') return;
      toast('Salvarea nu a mers aici. Instalează aplicația pe Mac.', 5000); return;
    }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' })); a.download = fname;
  document.body.appendChild(a); a.click(); a.remove(); setDirty(false); toast('Salvat ' + fname);
}
function saveDialog(bytes, fname) {
  const sc = $('#saveDlg'); sc.classList.add('on');
  const inp = $('#savePath'); inp.value = S.savePath || '~/Documents/' + fname; inp.focus(); inp.select();
  const done = () => sc.classList.remove('on');
  $('#saveCancel').onclick = done;
  $('#saveOk').onclick = async () => {
    let p = inp.value.trim(); if (!/\.mcdx$/i.test(p)) p += '.mcdx';
    try {
      const dir = p.replace(/\/[^/]*$/, ''); if (dir && dir !== p) await desktop.fs.mkdir(dir, { recursive: true }).catch(() => {});
      await desktop.fs.writeFile(p, bytes); S.savePath = p; S.name = p.split('/').pop().replace(/\.mcdx$/i, ''); $('#docName').textContent = S.name;
      done(); setDirty(false); toast('Salvat în ' + p);
    } catch (e) { toast('Nu am putut scrie fișierul: ' + e.message, 5000); }
  };
  inp.onkeydown = ev => { if (ev.key === 'Enter') $('#saveOk').click(); if (ev.key === 'Escape') done(); ev.stopPropagation(); };
}

// click the title to rename the document (also the file name used when saving)
{
  const dn = $('#docName'); dn.title = L('Clic ca să schimbi numele'); dn.style.cursor = 'text';
  dn.addEventListener('click', () => {
    if (dn.isContentEditable) return;
    const old = S.name || ''; dn.contentEditable = 'true'; dn.focus();
    const rg = document.createRange(); rg.selectNodeContents(dn); const sl = getSelection(); sl.removeAllRanges(); sl.addRange(rg);
    const end = ok => {
      dn.contentEditable = 'false'; dn.removeEventListener('keydown', key); dn.removeEventListener('blur', blur);
      const v = dn.textContent.replace(/\.mcdx$/i, '').replace(/[\/:*?"<>|]+/g, '-').trim();
      if (ok && v && v !== old) { S.name = v; S.savePath = null; document.title = v + ' — Nablo'; setDirty(true); renderInsp(); }
      dn.textContent = S.name; canvas.focus({ preventScroll: true });
    };
    const key = ev => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); end(true); } else if (ev.key === 'Escape') { ev.preventDefault(); end(false); } };
    const blur = () => end(true);
    dn.addEventListener('keydown', key); dn.addEventListener('blur', blur);
  });
}
// draft kept in this browser so a reload doesn't lose work
function putDraft(bytes) {
  let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  localStorage.setItem('calcul.draft', JSON.stringify({ name: S.name, b64: btoa(s), at: Date.now(), clean: !S.dirty, demo: !!S.isDemo }));
}
async function saveDraftNow() { putDraft(await MC.save(S.doc)); }
function queueDraft() {
  clearTimeout(queueDraft.t);
  queueDraft.t = setTimeout(async () => {
    try {
      if (S.editing) return;
      const bytes = await MC.save(S.doc);
      if (Date.now() - (S.lastVer || 0) > 5 * 60e3) addVersion('auto', bytes);
      putDraft(bytes);
    } catch (e) { /* storage unavailable or full */ }
  }, 2500);
}
async function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem('calcul.draft') || 'null'); if (!d) return false;
    const bin = atob(d.b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    await loadDoc(await MC.open(bytes, d.name), d.name); S.isDemo = !!d.demo; setDirty(!d.clean); if (!d.clean) toast('Am redeschis documentul la care lucrai.');
    return true;
  } catch (e) { return false; }
}

// ---------------------------------------------------------------- demo document
async function demo() {
  const doc = await MC.blank(L('Exemplu arbore'));
  const add = (top, left, src) => { const r = MC.newMathRegion(doc, top, left, MC.parse(src)); doc.regions.push(r); return r; };
  const txt = (top, left, runs, width = 520) => { const r = MC.newTextRegion(doc, top, left, ''); r.text.paras = [{ runs: runs.map(x => ({ ...x, text: L(x.text) })) }]; r.width = width; r.w = width; doc.regions.push(r); };
  txt(0, 0, [{ text: 'Arbore de transmisie: predimensionare la torsiune', b: true, size: 22 }], 600);
  txt(48, 0, [{ text: 'Exemplu de lucru. Apasă pe orice calcul ca să-l modifici; rezultatele se recalculează imediat.' }], 600);
  txt(105.6, 0, [{ text: 'Date de intrare', b: true, size: 17.33 }]);
  add(144, 0, 'P := 7.5 kW'); add(144, 192, 'n := 1450 rpm'); add(144, 384, 'τ.adm := 35 MPa');
  txt(201.6, 0, [{ text: 'Moment de torsiune', b: true, size: 17.33 }]);
  add(240, 0, 'T := P/n = N*m');
  txt(297.6, 0, [{ text: 'Diametru necesar', b: true, size: 17.33 }]);
  add(336, 0, 'd.nec := nroot(3, 16 T/(π*τ.adm)) = mm');
  add(403.2, 0, 'd := 30 mm');
  add(403.2, 192, 'τ.t := 16 T/(π*d^3) = MPa');
  add(470.4, 0, 'c.s := τ.adm/τ.t =');
  txt(470.4, 240, [{ text: 'coeficient de siguranță față de τ admisibil' }], 300);
  txt(537.6, 0, [{ text: 'Funcții proprii', b: true, size: 17.33 }]);
  add(576, 0, 'W.p(x) := π*x^3/16');
  add(576, 240, 'W.p(d) = mm^3');
  add(633.6, 0, 'K := [2, 1; 1, 3]'); add(633.6, 192, 'K^-1 =');
  txt(710.4, 0, [{ text: 'Grafic: tensiunea în funcție de diametru', b: true, size: 17.33 }]);
  add(748.8, 0, 'D := 20 mm, 21 mm..40 mm');
  add(748.8, 288, 'τ.D := 16 T/(π*D^3)');
  const pl = MC.newPlotRegion(doc, 796.8, 0, { traces: [{ x: 'D/mm', y: 'τ.D/MPa' }, { x: 'D/mm', y: 'τ.adm/MPa + 0*D/m' }], xmin: '', xmax: '', ymin: '', ymax: '', title: L('τ (MPa) față de D (mm)') });
  pl.w = 480; pl.h = 260; doc.regions.push(pl);
  txt(1094.4, 0, [{ text: 'Program și rezolvare de ecuații', b: true, size: 17.33 }]);
  add(1132.8, 0, 'n.trepte(i) := {\n  s := 0\n  for k in 1..i {\n    s := s + k^2\n  }\n  return s\n}');
  add(1132.8, 288, 'n.trepte(4) =');
  add(1276.8, 0, 'x := 1'); add(1276.8, 120, 'y := 1');
  add(1315.2, 0, 'given'); add(1353.6, 0, 'x^2 + y^2 == 25'); add(1353.6, 192, 'x - y == 1');
  add(1401.6, 0, 'sol := Find(x, y) =');
  return doc;
}

async function tplBeam() {
  const doc = await MC.blank('Grindă simplu rezemată');
  const add = (top, left, src) => { const r = MC.newMathRegion(doc, top, left, MC.parse(src)); doc.regions.push(r); return r; };
  const txt = (top, left, text, o = {}) => { const r = MC.newTextRegion(doc, top, left, ''); r.text.paras = [{ runs: [{ ...o, text: L(text) }] }]; r.width = r.w = o.w || 560; doc.regions.push(r); };
  txt(0, 0, 'Grindă simplu rezemată cu sarcină uniform distribuită', { b: true, size: 22, w: 640 });
  txt(48, 0, 'Modifică datele de intrare; restul se recalculează.');
  txt(96, 0, 'Date de intrare', { b: true, size: 17.33 });
  add(134.4, 0, 'L := 4 m'); add(134.4, 144, 'q := 12 kN/m'); add(134.4, 312, 'E := 210 GPa'); add(182.4, 0, 'I := 2772 cm^4'); add(182.4, 192, 'W := 252 cm^3'); add(182.4, 384, 'σ.adm := 160 MPa');
  txt(240, 0, 'Reacțiuni și moment maxim', { b: true, size: 17.33 });
  add(278.4, 0, 'R := q*L/2 = kN'); add(278.4, 240, 'M.max := q*L^2/8 = kN*m');
  txt(336, 0, 'Verificare', { b: true, size: 17.33 });
  add(374.4, 0, 'σ := M.max/W = MPa'); add(374.4, 240, 'c := σ.adm/σ =');
  add(432, 0, 'f.max := 5*q*L^4/(384*E*I) = mm'); add(432, 288, 'f.adm := L/250 = mm');
  txt(499.2, 0, 'Diagrama de moment', { b: true, size: 17.33 });
  add(537.6, 0, 'x := 0 m, 0.05 m..L'); add(537.6, 240, 'M(x) := q*x/2*(L - x)');
  const pl = MC.newPlotRegion(doc, 585.6, 0, { traces: [{ x: 'x/m', y: 'M(x)/(kN*m)' }], xmin: '', xmax: '', ymin: '', ymax: '', title: L('M (kN·m) în lungul grinzii (m)') });
  pl.w = 480; pl.h = 240; doc.regions.push(pl);
  return doc;
}
async function tplBolt() {
  const doc = await MC.blank('Asamblare cu șurub');
  const add = (top, left, src) => { const r = MC.newMathRegion(doc, top, left, MC.parse(src)); doc.regions.push(r); return r; };
  const txt = (top, left, text, o = {}) => { const r = MC.newTextRegion(doc, top, left, ''); r.text.paras = [{ runs: [{ ...o, text: L(text) }] }]; r.width = r.w = o.w || 560; doc.regions.push(r); };
  txt(0, 0, 'Asamblare cu șurub pretensionat', { b: true, size: 22, w: 640 });
  txt(48, 0, 'Date de intrare', { b: true, size: 17.33 });
  add(86.4, 0, 'd := 12 mm'); add(86.4, 144, 'p := 1.75 mm'); add(86.4, 288, 'R.p02 := 640 MPa');
  add(134.4, 0, 'M.s := 60 N*m'); add(134.4, 192, 'k := slider(0.15, 0.25, 0.01, 0.2)');
  txt(192, 0, 'Secțiunea de calcul', { b: true, size: 17.33 });
  add(230.4, 0, 'd.3 := d - 1.2269*p = mm'); add(230.4, 240, 'A.s := π/4*(d - 0.9382*p)^2 = mm^2');
  txt(288, 0, 'Forța de strângere și tensiunea', { b: true, size: 17.33 });
  add(326.4, 0, 'F.p := M.s/(k*d) = kN'); add(326.4, 240, 'σ := F.p/A.s = MPa');
  add(374.4, 0, 'c := R.p02/σ ='); add(374.4, 192, 'ok := checkbox(1)');
  return doc;
}
async function tplOde() {
  const doc = await MC.blank('Oscilator amortizat');
  const add = (top, left, src) => { const r = MC.newMathRegion(doc, top, left, MC.parse(src)); doc.regions.push(r); return r; };
  const txt = (top, left, text, o = {}) => { const r = MC.newTextRegion(doc, top, left, ''); r.text.paras = [{ runs: [{ ...o, text: L(text) }] }]; r.width = r.w = o.w || 560; doc.regions.push(r); };
  txt(0, 0, 'Oscilator masă–arc cu amortizare', { b: true, size: 22, w: 640 });
  txt(48, 0, 'm·x″ + c·x′ + k·x = 0, rezolvată numeric (Runge–Kutta).');
  add(96, 0, 'm := 2'); add(96, 120, 'c := slider(0, 4, 0.1, 0.6)'); add(96, 420, 'k := 50');
  add(144, 0, 'D(t, y) := [y[1]; -(c*y[1] + k*y[0])/m]');
  add(220.8, 0, 'S := rkfixed([0.1; 0], 0, 10, 400, D)');
  add(278.4, 0, 't := col(S, 0)'); add(278.4, 192, 'x := col(S, 1)');
  const pl = MC.newPlotRegion(doc, 326.4, 0, { traces: [{ x: 't', y: 'x' }], xmin: '', xmax: '', ymin: '', ymax: '', title: L('Deplasarea x(t)') });
  pl.w = 520; pl.h = 240; doc.regions.push(pl);
  return doc;
}

// ---------------------------------------------------------------- desktop / downloads
let desktop = null, downloads = null;
function drawIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2f86ff'); gr.addColorStop(1, '#0a4fc4');
  rr(16, 16, 224, 224, 52); g.fillStyle = gr; g.fill();
  rr(52, 44, 152, 172, 14); g.fillStyle = '#fff'; g.fill();
  g.strokeStyle = 'rgba(10,80,200,.18)'; g.lineWidth = 2;
  for (let y = 84; y < 210; y += 24) { g.beginPath(); g.moveTo(66, y); g.lineTo(190, y); g.stroke(); }
  g.fillStyle = '#0a4fc4'; g.font = 'italic 600 54px Georgia, serif'; g.fillText('x', 70, 128);
  g.font = '600 46px -apple-system, Helvetica, sans-serif'; g.fillText('≔', 108, 126);
  g.fillStyle = '#ff9f0a'; g.font = '700 40px -apple-system, Helvetica, sans-serif'; g.fillText('= 42', 78, 186);
  return c.toDataURL('image/png');
}
(async () => {
  if (!window.claude || !window.claude.use) return;
  try { downloads = await window.claude.use('downloads'); } catch (e) { downloads = null; }
})();
(async () => {
  if (!window.claude || !window.claude.use) return;
  try { desktop = await window.claude.use('desktop'); } catch (e) { desktop = null; }
  if (!desktop) return;
  if (desktop.fs) {
    document.body.classList.add('native'); $('#app').classList.add('native');
    desktop.app.dock.setIcon(drawIcon()).catch(() => {});
    desktop.window.setOptions({ titleBarStyle: 'hiddenInset', dragHeight: 52, width: 1280, height: 860, minWidth: 760, minHeight: 520 }).catch(() => {});
    const trM = a => a.map(x => (x.label ? { ...x, label: L(x.label), submenu: x.submenu ? trM(x.submenu) : undefined } : x));
    desktop.Menu.setApplicationMenu(trM([
      { label: 'Fișier', submenu: [
        { label: 'Document nou', accelerator: 'CmdOrCtrl+N', click: () => $('#bNew').click() },
        { label: 'Deschide…', accelerator: 'CmdOrCtrl+O', click: () => $('#fileIn').click() },
        { label: 'Salvează…', accelerator: 'CmdOrCtrl+S', click: () => doSave() },
      ] },
      { role: 'editMenu' },
      { label: 'Inserează', submenu: [
        { label: 'Calcul', click: () => $('#bMath').click() },
        { label: 'Text', click: () => $('#bText').click() },
        { label: 'Imagine…', click: () => $('#bImg').click() },
        { label: 'Grafic XY', click: () => $('#bPlot').click() },
        { label: 'Script JavaScript', click: () => newScript('js') },
        { label: 'Script Python', click: () => newScript('python') },
        { label: 'Include altă foaie…', click: () => includeSheetPick() },
        { label: 'Exportă PDF', click: () => printPdf() },
        { label: 'Exportă PDF ca imagine', click: () => exportPdf() },
      ] },
      { label: 'Vizualizare', submenu: [
        { label: 'Mărește', accelerator: 'CmdOrCtrl+=', click: () => setZoom(S.zoom + 0.1) },
        { label: 'Micșorează', accelerator: 'CmdOrCtrl+-', click: () => setZoom(S.zoom - 0.1) },
        { label: 'Mărime reală', accelerator: 'CmdOrCtrl+0', click: () => setZoom(1) },
        { type: 'separator' },
        { label: 'Bară laterală', click: () => $('#bSide').click() },
      ] },
    ])).catch(() => {});
  } else if (desktop.install) {
    const st = await desktop.install.state().catch(() => 'unavailable');
    const b = $('#bInstall');
    const offer = s => {
      if (s === 'available' || (s === 'installed' && desktop.install.open)) {
        b.hidden = false; b.textContent = L(s === 'installed' ? 'Deschide aplicația' : 'Instalează pe Mac');
        b.onclick = () => desktop.install[s === 'installed' ? 'open' : 'request']().then(x => { if (x === 'installed') offer('installed'); }).catch(() => {});
      }
    };
    offer(st);
  }
})();

// ---------------------------------------------------------------- boot
(async () => {
  if (globalThis.I18N) I18N.start();
  try {
    if (!(await loadDraft())) { await loadDoc(await demo(), L('Exemplu arbore')); S.isDemo = true; setDirty(false); }
  } catch (e) { console.error(e); toast('Eroare la pornire: ' + e.message, 6000); }
  $('#boot').remove();
  canvas.focus({ preventScroll: true });
})();
window.addEventListener('beforeunload', () => { if (S.dirty) queueDraft(); });
}
