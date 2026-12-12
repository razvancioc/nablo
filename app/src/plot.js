/* Calcul — XY plots: SVG drawing, PNG export and the plot editor panel */
{
const COLORS = ['#0a6cff', '#ff8a00', '#18a058', '#e0301e', '#7a5af5', '#0098b3'];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function niceTicks(lo, hi, n = 6) {
  if (!(hi > lo)) { const d = Math.abs(lo) || 1; lo -= d / 2; hi += d / 2; }
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s >= raw) || 10 * mag;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
  const t = []; for (let v = a; v <= b + step / 2; v += step) t.push(+v.toPrecision(12));
  return { lo: a, hi: b, t };
}
const fmtTick = v => { const a = Math.abs(v); if (a !== 0 && (a >= 1e5 || a < 1e-3)) return v.toExponential(1).replace('e+', 'e'); return String(+v.toPrecision(5)); };
const RAMP = ['#30123b', '#4145ab', '#4675ed', '#39a2fc', '#1bcfd4', '#24eca6', '#61fc6c', '#a4fc3b', '#d1e834', '#f3c63a', '#fe9b2d', '#f36315', '#d93806', '#b11901', '#7a0403'];
const ramp = t => { if (!isFinite(t)) return '#ddd'; t = Math.max(0, Math.min(1, t)); const i = t * (RAMP.length - 1), k = Math.floor(i), f = i - k; if (k >= RAMP.length - 1) return RAMP[RAMP.length - 1]; const a = RAMP[k], b = RAMP[k + 1]; const h = (c, o) => parseInt(c.slice(o, o + 2), 16); return '#' + [1, 3, 5].map(o => Math.round(h(a, o) + (h(b, o) - h(a, o)) * f).toString(16).padStart(2, '0')).join(''); };
function frameMsg(W, H, msg, err, font) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${font}"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#fff" stroke="#d0d0d5"/><text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="12" fill="${err ? '#e0301e' : '#8a8a8e'}">${esc(msg)}</text></svg>`; }
function gridRange(z) { let lo = Infinity, hi = -Infinity; z.forEach(r => r.forEach(v => { if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } })); if (!(hi > lo)) hi = lo + 1; return [lo, hi]; }
function contourSvg(r, opts, font) {
  const W = r.w, H = r.h, spec = r.plot.spec, d = (r.plot.data || [])[0] || {};
  if (!d.grid) return frameMsg(W, H, d.error || 'Scrie z(x, y)', !!d.error, font);
  const { xs, ys, z } = d.grid, [zl, zh] = gridRange(z);
  const m = { l: 50, r: 64, t: spec.title ? 30 : 12, b: 38 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
  const X = v => m.l + (v - xs[0]) / (xs[xs.length - 1] - xs[0]) * pw, Y = v => m.t + ph - (v - ys[0]) / (ys[ys.length - 1] - ys[0]) * ph;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${font}">` + (opts.bg ? `<rect width="${W}" height="${H}" fill="#fff"/>` : '');
  if (spec.title) out += `<text x="${W / 2}" y="18" text-anchor="middle" font-size="13" font-weight="600" fill="#1d1d1f">${esc(spec.title)}</text>`;
  const cw = pw / (xs.length - 1), ch = ph / (ys.length - 1);
  for (let j = 0; j < ys.length; j++) for (let i = 0; i < xs.length; i++) out += `<rect x="${(X(xs[i]) - cw / 2).toFixed(1)}" y="${(Y(ys[j]) - ch / 2).toFixed(1)}" width="${(cw + .6).toFixed(1)}" height="${(ch + .6).toFixed(1)}" fill="${ramp((z[j][i] - zl) / (zh - zl))}" fill-opacity=".8"/>`;
  // iso-lines with marching squares
  const L = 10; let path = '';
  for (let k = 1; k < L; k++) {
    const c = zl + (zh - zl) * k / L;
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
      const v = [z[j][i], z[j][i + 1], z[j + 1][i + 1], z[j + 1][i]]; if (v.some(q => !isFinite(q))) continue;
      const P = [[xs[i], ys[j]], [xs[i + 1], ys[j]], [xs[i + 1], ys[j + 1]], [xs[i], ys[j + 1]]], pts = [];
      for (let e = 0; e < 4; e++) { const a = v[e], b = v[(e + 1) % 4]; if ((a < c) !== (b < c)) { const f = (c - a) / (b - a), p = P[e], q = P[(e + 1) % 4]; pts.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } }
      for (let s = 0; s + 1 < pts.length; s += 2) path += `M${X(pts[s][0]).toFixed(1)} ${Y(pts[s][1]).toFixed(1)}L${X(pts[s + 1][0]).toFixed(1)} ${Y(pts[s + 1][1]).toFixed(1)}`;
    }
  }
  out += `<path d="${path}" fill="none" stroke="#1d1d1f" stroke-opacity=".55" stroke-width=".8"/>`;
  out += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="none" stroke="#c7c7cc"/>`;
  const tx = niceTicks(xs[0], xs[xs.length - 1]), ty = niceTicks(ys[0], ys[ys.length - 1]);
  tx.t.filter(v => v >= xs[0] && v <= xs[xs.length - 1]).forEach(v => { out += `<text x="${X(v)}" y="${m.t + ph + 15}" text-anchor="middle" font-size="10.5" fill="#6e6e73">${fmtTick(v)}</text>`; });
  ty.t.filter(v => v >= ys[0] && v <= ys[ys.length - 1]).forEach(v => { out += `<text x="${m.l - 6}" y="${Y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="#6e6e73">${fmtTick(v)}</text>`; });
  out += `<text x="${m.l + pw / 2}" y="${H - 6}" text-anchor="middle" font-size="11.5" font-style="italic" fill="#3a3a3c">x</text><text x="14" y="${m.t + ph / 2}" font-size="11.5" font-style="italic" fill="#3a3a3c">y</text>`;
  const bx = W - m.r + 14; for (let k = 0; k < 40; k++) out += `<rect x="${bx}" y="${(m.t + ph - (k + 1) * ph / 40).toFixed(1)}" width="12" height="${(ph / 40 + .5).toFixed(1)}" fill="${ramp(k / 39)}"/>`;
  out += `<text x="${bx + 16}" y="${m.t + 9}" font-size="10" fill="#6e6e73">${fmtTick(zh)}</text><text x="${bx + 16}" y="${m.t + ph}" font-size="10" fill="#6e6e73">${fmtTick(zl)}</text>`;
  out += `<text x="${m.l + 6}" y="${m.t + 14}" font-size="11" font-style="italic" fill="#fff" stroke="#000" stroke-opacity=".35" stroke-width="2" paint-order="stroke">z = ${esc(d.y)}</text>`;
  return out + '</svg>';
}
function surfaceSvg(r, opts, font) {
  const W = r.w, H = r.h, spec = r.plot.spec, d = (r.plot.data || [])[0] || {};
  if (!d.grid) return frameMsg(W, H, d.error || 'Scrie z(x, y)', !!d.error, font);
  const { xs, ys, z } = d.grid, [zl, zh] = gridRange(z), n = xs.length;
  const az = (isFinite(parseFloat(spec.az)) ? parseFloat(spec.az) : -55) * Math.PI / 180, el = (isFinite(parseFloat(spec.el)) ? parseFloat(spec.el) : 28) * Math.PI / 180;
  const nx = v => (v - xs[0]) / (xs[n - 1] - xs[0]) * 2 - 1, ny = v => (v - ys[0]) / (ys[n - 1] - ys[0]) * 2 - 1, nz = v => ((v - zl) / (zh - zl) * 2 - 1) * 0.75;
  const proj = (a, b, c) => { const x1 = a * Math.cos(az) - b * Math.sin(az), y1 = a * Math.sin(az) + b * Math.cos(az); return [x1, c * Math.cos(el) - y1 * Math.sin(el), y1 * Math.cos(el) + c * Math.sin(el)]; };
  const sc = Math.min(W, H - (spec.title ? 24 : 0)) * 0.33, cx = W / 2, cy = H / 2 + (spec.title ? 10 : 0);
  const P = (a, b, c) => { const p = proj(a, b, c); return [cx + p[0] * sc, cy - p[1] * sc, p[2]]; };
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${font}">` + (opts.bg ? `<rect width="${W}" height="${H}" fill="#fff"/>` : '');
  if (spec.title) out += `<text x="${W / 2}" y="18" text-anchor="middle" font-size="13" font-weight="600" fill="#1d1d1f">${esc(spec.title)}</text>`;
  // floor box
  const fl = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P(a, b, -0.75));
  out += `<path d="M${fl.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z" fill="#f5f5f7" stroke="#c7c7cc"/>`;
  const quads = [];
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const v = [z[j][i], z[j][i + 1], z[j + 1][i + 1], z[j + 1][i]]; if (v.some(q => !isFinite(q))) continue;
    const pts = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b], k) => P(nx(xs[a]), ny(ys[b]), nz(v[k])));
    quads.push({ pts, depth: pts.reduce((s, p) => s + p[2], 0), t: (v.reduce((s, q) => s + q, 0) / 4 - zl) / (zh - zl) });
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) out += `<path d="M${q.pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z" fill="${ramp(q.t)}" stroke="#000" stroke-opacity=".18" stroke-width=".4"/>`;
  const lab = (a, b, c, s) => { const p = P(a, b, c); return `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" font-size="11" font-style="italic" fill="#3a3a3c" text-anchor="middle">${s}</text>`; };
  out += lab(1.25, -1, -0.75, 'x') + lab(-1, 1.25, -0.75, 'y') + lab(-1.1, -1.1, 0.85, 'z');
  out += `<text x="8" y="${H - 8}" font-size="10" fill="#8a8a8e">z: ${fmtTick(zl)} … ${fmtTick(zh)} · z = ${esc(d.y)}</text>`;
  return out + '</svg>';
}
function plotSvg(r, opts = {}) {
  const fnt = '-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif';
  if (r.plot.spec.type === 'contour') return contourSvg(r, opts, fnt);
  if (r.plot.spec.type === 'surface') return surfaceSvg(r, opts, fnt);
  const W = r.w, H = r.h, spec = r.plot.spec, data = r.plot.data || [];
  const font = '-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif';
  const m = { l: 54, r: 14, t: spec.title ? 30 : 14, b: 40 };
  const ok = data.filter(d => !d.error && d.xs.length);
  const num = v => (v === '' || v == null || isNaN(parseFloat(v)) ? null : parseFloat(v));
  let xs = [], ys = [];
  ok.forEach(d => d.xs.forEach((x, i) => { if (isFinite(x) && isFinite(d.ys[i])) { xs.push(x); ys.push(d.ys[i]); } }));
  if (ok.some(d => d.style && d.style.kind === 'columns') && xs.length) { ys.push(0); const lo = Math.min(...xs), hi = Math.max(...xs); xs.push(lo - 0.6, hi + 0.6); }
  let x0 = num(spec.xmin) ?? Math.min(...xs), x1 = num(spec.xmax) ?? Math.max(...xs);
  let y0 = num(spec.ymin) ?? Math.min(...ys), y1 = num(spec.ymax) ?? Math.max(...ys);
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${font}">`;
  if (opts.bg) out += `<rect width="${W}" height="${H}" fill="#fff"/>`;
  if (spec.title) out += `<text x="${W / 2}" y="18" text-anchor="middle" font-size="13" font-weight="600" fill="#1d1d1f">${esc(spec.title)}</text>`;
  const errs = data.filter(d => d.error);
  if (!xs.length) {
    out += `<rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="none" stroke="#d0d0d5"/>`;
    const msg = errs.length ? errs[0].error : 'Scrie o expresie pe axa Y, de exemplu sin(x)';
    out += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="12" fill="${errs.length ? '#e0301e' : '#8a8a8e'}">${esc(msg)}</text></svg>`;
    return out;
  }
  if (spec.type === 'polar') { const R = Math.max(...ok.map(d => d.rmax || 0)) || 1; x0 = -R; x1 = R; y0 = -R; y1 = R; const pw0 = W - m.l - m.r, ph0 = H - m.t - m.b; const s = Math.min(pw0, ph0) * 0.88; m.l += (pw0 - s) / 2; m.r += (pw0 - s) / 2; m.t += (ph0 - s) / 2; m.b += (ph0 - s) / 2; }
  const tx = niceTicks(x0, x1), ty = niceTicks(y0, y1);
  const pol = spec.type === 'polar';
  if (pol) { const R = Math.max(tx.hi, -tx.lo, ty.hi, -ty.lo); x0 = y0 = -R; x1 = y1 = R; }
  else {
    if (num(spec.xmin) == null) x0 = tx.lo; if (num(spec.xmax) == null) x1 = tx.hi;
    if (num(spec.ymin) == null) y0 = ty.lo; if (num(spec.ymax) == null) y1 = ty.hi;
  }
  if (x1 === x0) x1 = x0 + 1; if (y1 === y0) y1 = y0 + 1;
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const X = v => m.l + (v - x0) / (x1 - x0) * pw, Y = v => m.t + ph - (v - y0) / (y1 - y0) * ph;
  out += `<defs><clipPath id="c${r._uid || 0}"><rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}"/></clipPath></defs>`;
  if (pol) {
    const R = x1, rs = niceTicks(0, R, 4).t.filter(v => v > 0 && v <= R + 1e-12);
    for (const v of rs) out += `<circle cx="${X(0)}" cy="${Y(0)}" r="${(X(v) - X(0)).toFixed(2)}" fill="none" stroke="#e3e3e8"/><text x="${X(0) + 3}" y="${Y(v) - 3}" font-size="10" fill="#8a8a8e">${fmtTick(v)}</text>`;
    for (let a = 0; a < 360; a += 30) { const t = a * Math.PI / 180; out += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(R * Math.cos(t))}" y2="${Y(R * Math.sin(t))}" stroke="#ececf0"/><text x="${X(R * 1.08 * Math.cos(t))}" y="${Y(R * 1.08 * Math.sin(t)) + 3.5}" text-anchor="middle" font-size="10" fill="#6e6e73">${a}°</text>`; }
  }
  for (const v of (pol ? [] : tx.t)) if (v >= x0 - 1e-12 && v <= x1 + 1e-12) out += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${m.t + ph}" stroke="#ececf0"/><text x="${X(v)}" y="${m.t + ph + 15}" text-anchor="middle" font-size="10.5" fill="#6e6e73">${fmtTick(v)}</text>`;
  for (const v of (pol ? [] : ty.t)) if (v >= y0 - 1e-12 && v <= y1 + 1e-12) out += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ececf0"/><text x="${m.l - 6}" y="${Y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="#6e6e73">${fmtTick(v)}</text>`;
  if (y0 < 0 && y1 > 0) out += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(0)}" y2="${Y(0)}" stroke="#9a9aa0"/>`;
  if (x0 < 0 && x1 > 0) out += `<line x1="${X(0)}" x2="${X(0)}" y1="${m.t}" y2="${m.t + ph}" stroke="#9a9aa0"/>`;
  if (!pol) out += `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" fill="none" stroke="#c7c7cc"/>`;
  out += `<g clip-path="url(#c${r._uid || 0})">`;
  data.forEach((d, k) => {
    if (d.error) return;
    const col = COLORS[k % COLORS.length];
    if (d.style && d.style.kind === 'columns') {
      const fx = d.xs.filter(isFinite).sort((a, b) => a - b); let gap = Infinity; for (let i = 1; i < fx.length; i++) gap = Math.min(gap, fx[i] - fx[i - 1]);
      const bw = Math.max(2, (isFinite(gap) ? Math.abs(X(gap) - X(0)) : pw / 10) * 0.7);
      d.xs.forEach((x, i) => { const y = d.ys[i]; if (!isFinite(x) || !isFinite(y)) return; const top = Math.min(Y(y), Y(0)), h = Math.abs(Y(y) - Y(0)); out += `<rect x="${(X(x) - bw / 2).toFixed(2)}" y="${top.toFixed(2)}" width="${bw.toFixed(2)}" height="${h.toFixed(2)}" fill="${col}" fill-opacity=".85" rx="2"/>`; });
      return;
    }
    let path = '', pen = false;
    d.xs.forEach((x, i) => { const y = d.ys[i]; if (!isFinite(x) || !isFinite(y)) { pen = false; return; } path += (pen ? 'L' : 'M') + X(x).toFixed(2) + ' ' + Y(y).toFixed(2); pen = true; });
    out += `<path d="${path}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/>`;
    if (d.xs.length <= 40) d.xs.forEach((x, i) => { if (isFinite(x) && isFinite(d.ys[i])) out += `<circle cx="${X(x)}" cy="${Y(d.ys[i])}" r="2.4" fill="${col}"/>`; });
  });
  out += '</g>';
  const xl = (spec.traces[0] && spec.traces[0].x) || 'x';
  out += `<text x="${m.l + pw / 2}" y="${H - 6}" text-anchor="middle" font-size="11.5" fill="#3a3a3c" font-style="italic">${esc(xl)}</text>`;
  // legend
  const ls = data.map((d, k) => ({ d, k })).filter(o => o.d.y);
  if (ls.length) {
    const lw = Math.min(pw - 8, Math.max(...ls.map(o => (o.d.error ? o.d.error.length * 5.6 + o.d.y.length * 6.2 + 10 : o.d.y.length * 6.4))) + 34);
    const lx = m.l + pw - lw - 6, ly = m.t + 6;
    out += `<rect x="${lx}" y="${ly}" width="${lw}" height="${ls.length * 17 + 6}" rx="6" fill="#fff" fill-opacity=".9" stroke="#e2e2e6"/>`;
    ls.forEach((o, i) => {
      const yy = ly + 14 + i * 17, col = COLORS[o.k % COLORS.length];
      out += `<line x1="${lx + 8}" x2="${lx + 24}" y1="${yy - 4}" y2="${yy - 4}" stroke="${col}" stroke-width="2.2"/><text x="${lx + 30}" y="${yy}" font-size="11" fill="${o.d.error ? '#e0301e' : '#1d1d1f'}" font-style="italic">${esc(o.d.y)}${o.d.error ? ' — ' + esc(o.d.error) : ''}</text>`;
    });
  }
  return out + '</svg>';
}
async function plotPng(r) {
  const svg = plotSvg(r, { bg: true });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = Math.round(r.w * 2); c.height = Math.round(r.h * 2);
    const g = c.getContext('2d'); g.scale(2, 2); g.drawImage(img, 0, 0, r.w, r.h);
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}
MC.plotSvg = plotSvg;
MC.plotRenderer = plotPng;
}
