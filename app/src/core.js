/* Calcul — core: units, AST, linear syntax, LaTeX, evaluator. Works in browser and node. */
(function (MC) {
  'use strict';

  // ---------------------------------------------------------------- units
  // dims: [m, kg, s, A, K, mol, cd]
  const Z = [0, 0, 0, 0, 0, 0, 0];
  const D = (m = 0, kg = 0, s = 0, A = 0, K = 0, mol = 0, cd = 0) => [m, kg, s, A, K, mol, cd];
  const BASE = ['m', 'kg', 's', 'A', 'K', 'mol', 'cd'];
  const PI = Math.PI;
  const UNITS = {};
  function U(names, f, d) { for (const n of names.split(' ')) UNITS[n] = { f, d }; }
  U('m', 1, D(1)); U('mm', 1e-3, D(1)); U('cm', 1e-2, D(1)); U('dm', 0.1, D(1)); U('km', 1e3, D(1)); U('μm um', 1e-6, D(1)); U('nm', 1e-9, D(1));
  U('in', 0.0254, D(1)); U('ft', 0.3048, D(1)); U('yd', 0.9144, D(1)); U('mi', 1609.344, D(1));
  U('kg', 1, D(0, 1)); U('g', 1e-3, D(0, 1)); U('mg', 1e-6, D(0, 1)); U('tonne', 1000, D(0, 1)); U('lb', 0.45359237, D(0, 1));
  U('s sec', 1, D(0, 0, 1)); U('ms', 1e-3, D(0, 0, 1)); U('min', 60, D(0, 0, 1)); U('hr', 3600, D(0, 0, 1)); U('day', 86400, D(0, 0, 1)); U('yr', 31557600, D(0, 0, 1));
  U('A', 1, D(0, 0, 0, 1)); U('mA', 1e-3, D(0, 0, 0, 1)); U('kA', 1e3, D(0, 0, 0, 1));
  U('K', 1, D(0, 0, 0, 0, 1)); U('mol', 1, D(0, 0, 0, 0, 0, 1)); U('cd', 1, D(0, 0, 0, 0, 0, 0, 1));
  U('Hz', 1, D(0, 0, -1)); U('kHz', 1e3, D(0, 0, -1)); U('MHz', 1e6, D(0, 0, -1));
  U('rpm', 2 * PI / 60, D(0, 0, -1)); U('rps', 2 * PI, D(0, 0, -1));
  U('rad', 1, Z); U('deg', PI / 180, Z); U('°', PI / 180, Z); U('rev', 2 * PI, Z); U('%', 0.01, Z);
  U('N', 1, D(1, 1, -2)); U('kN', 1e3, D(1, 1, -2)); U('MN', 1e6, D(1, 1, -2)); U('daN', 10, D(1, 1, -2)); U('kgf', 9.80665, D(1, 1, -2)); U('lbf', 4.4482216152605, D(1, 1, -2));
  U('Pa', 1, D(-1, 1, -2)); U('kPa', 1e3, D(-1, 1, -2)); U('MPa', 1e6, D(-1, 1, -2)); U('GPa', 1e9, D(-1, 1, -2)); U('bar', 1e5, D(-1, 1, -2)); U('atm', 101325, D(-1, 1, -2)); U('psi', 6894.757293168, D(-1, 1, -2));
  U('J', 1, D(2, 1, -2)); U('kJ', 1e3, D(2, 1, -2)); U('MJ', 1e6, D(2, 1, -2)); U('Wh', 3600, D(2, 1, -2)); U('kWh', 3.6e6, D(2, 1, -2)); U('cal', 4.184, D(2, 1, -2));
  U('W', 1, D(2, 1, -3)); U('kW', 1e3, D(2, 1, -3)); U('MW', 1e6, D(2, 1, -3)); U('hp', 745.69987158227, D(2, 1, -3)); U('CP', 735.49875, D(2, 1, -3));
  U('V', 1, D(2, 1, -3, -1)); U('kV', 1e3, D(2, 1, -3, -1)); U('mV', 1e-3, D(2, 1, -3, -1));
  U('Ω ohm', 1, D(2, 1, -3, -2)); U('kΩ', 1e3, D(2, 1, -3, -2)); U('C', 1, D(0, 0, 1, 1)); U('F', 1, D(-2, -1, 4, 2)); U('H', 1, D(2, 1, -2, -2)); U('T', 1, D(0, 1, -2, -1));
  U('L', 1e-3, D(3)); U('mL', 1e-6, D(3)); U('ha', 1e4, D(2));
  U('gm', 1e-3, D(0, 1)); U('gal', 3.785411784e-3, D(3)); U('gph', 3.785411784e-3 / 3600, D(3, 0, -1)); U('gpm', 3.785411784e-3 / 60, D(3, 0, -1));
  U('lpm', 1e-3 / 60, D(3, 0, -1)); U('cfm', 0.028316846592 / 60, D(3, 0, -1)); U('oz', 0.028349523125, D(0, 1)); U('ozf', 0.27801385095, D(1, 1, -2)); U('kip', 4448.2216152605, D(1, 1, -2));
  U('P', 0.1, D(-1, 1, -1)); U('cP', 1e-3, D(-1, 1, -1)); U('St', 1e-4, D(2, 0, -1)); U('cSt', 1e-6, D(2, 0, -1)); U('BTU', 1055.05585262, D(2, 1, -2)); U('S', 1, D(-2, -1, 3, 2)); U('Wb', 1, D(2, 1, -2, -1));
  const PREFIX = { p: 1e-12, n: 1e-9, 'μ': 1e-6, u: 1e-6, m: 1e-3, c: 1e-2, k: 1e3, M: 1e6, G: 1e9 };
  function unitNamed(n) {
    if (UNITS[n]) return UNITS[n];
    const p = PREFIX[n[0]], b = UNITS[n.slice(1)];
    if (p && b && ['F', 'H', 'Ω', 'V', 'A', 'W', 'Hz', 'Pa', 'N', 'J', 's', 'C', 'S', 'T', 'Wb', 'L', 'mol'].includes(n.slice(1))) return (UNITS[n] = { f: p * b.f, d: b.d });
    return null;
  }

  // preferred display for SI results
  const PREF = [['N·m', D(2, 1, -2)], ['N', D(1, 1, -2)], ['Pa', D(-1, 1, -2)], ['W', D(2, 1, -3)], ['V', D(2, 1, -3, -1)], ['Ω', D(2, 1, -3, -2)]];

  const dimEq = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9);
  const dimZero = a => a.every(x => Math.abs(x) < 1e-9);
  const dimAdd = (a, b) => a.map((x, i) => x + b[i]);
  const dimSub = (a, b) => a.map((x, i) => x - b[i]);
  const dimMul = (a, k) => a.map(x => x * k);

  // --------------------------------------------------------------- values
  class CalcError extends Error { constructor(msg, node) { super(msg); this.node = node; } }
  const Q = (v, d = Z) => ({ k: 'q', v, d });
  const C = (re, im, d = Z) => (im ? { k: 'q', v: re, d, im } : Q(re, d));
  const negQ = x => C(-x.v, -(x.im || 0), x.d);
  const isQ = x => x && x.k === 'q';
  const isM = x => x && x.k === 'm';
  const isF = x => x && x.k === 'f';
  const M = (rows, cols, data) => ({ k: 'm', rows, cols, data }); // data row-major array of Q

  // ------------------------------------------------------------ identifiers
  const idKey = (base, sub) => sub ? base + '\u0001' + sub : base;
  const idText = (base, sub) => sub ? base + '.' + sub : base;

  // ------------------------------------------------------------ built-ins
  const CONSTS = { 'π': Q(PI), 'e': Q(Math.E), 'g': Q(9.80665, D(1, 0, -2)), '∞': Q(1e307) };
  const num = (x, name) => {
    if (!isQ(x)) throw new CalcError(`${name}: argumentul trebuie să fie scalar`);
    return x;
  };
  const dimless = (x, name) => {
    num(x, name);
    if (x.im) throw new CalcError(`${name}: nu acceptă numere complexe`);
    if (!dimZero(x.d)) throw new CalcError(`${name}: argumentul trebuie să fie fără unitate`);
    return x.v;
  };
  const mapM = (m, f) => { const r = M(m.rows, m.cols, m.data.map(f)); if (m.range) r.range = true; return r; };
  const F1 = fn => (args, name) => {
    if (args.length !== 1) throw new CalcError(`${name} primește un argument`);
    if (isM(args[0])) return mapM(args[0], x => Q(fn(dimless(x, name))));
    return Q(fn(dimless(args[0], name)));
  };
  const FUNCS = {
    sin: F1(Math.sin), cos: F1(Math.cos), tan: F1(Math.tan), cot: F1(x => 1 / Math.tan(x)),
    asin: F1(Math.asin), acos: F1(Math.acos), atan: F1(Math.atan), acot: F1(x => Math.atan(1 / x)),
    sinh: F1(Math.sinh), cosh: F1(Math.cosh), tanh: F1(Math.tanh),
    exp: F1(Math.exp), ln: F1(Math.log),
    log: (a, n) => {
      if (a.length === 2) return Q(Math.log(dimless(a[0], n)) / Math.log(dimless(a[1], n)));
      return Q(Math.log10(dimless(a[0], n)));
    },
    atan2: (a, n) => { const [x, y] = a; num(x, n); num(y, n); return Q(Math.atan2(y.v, x.v)); },
    sqrt: (a, n) => powQ(num(a[0], n), 0.5),
    abs: (a, n) => { if (isM(a[0])) return Q(Math.hypot(...a[0].data.map(q => Math.hypot(q.v, q.im || 0))), a[0].data[0].d); const x = num(a[0], n); return Q(Math.hypot(x.v, x.im || 0), x.d); },
    Re: (a, n) => { const f = x => Q(x.v, x.d); return isM(a[0]) ? mapM(a[0], f) : f(num(a[0], n)); },
    Im: (a, n) => { const f = x => Q(x.im || 0, x.d); return isM(a[0]) ? mapM(a[0], f) : f(num(a[0], n)); },
    arg: (a, n) => { const x = num(a[0], n); return Q(Math.atan2(x.im || 0, x.v)); },
    conj: (a, n) => { const f = x => C(x.v, -(x.im || 0), x.d); return isM(a[0]) ? mapM(a[0], f) : f(num(a[0], n)); },
    rnd: (a, n) => { const x = num(a[0], n); return Q(rand() * x.v, x.d); },
    runif: (a, n) => { const k = dimless(a[0], n), lo = num(a[1], n), hi = num(a[2], n); return M(k, 1, range(k).map(() => Q(lo.v + rand() * (hi.v - lo.v), lo.d))); },
    Seed: (a, n) => { seed = (dimless(a[0], n) >>> 0) || 1; return Q(seed); },
    time: () => Q(Math.floor(Date.now() / 1000)),
    csort: (a, n) => { const m = toM(a[0]), j = dimless(a[1], n) - ORG; const idx = range(m.rows).sort((p, q) => m.data[p * m.cols + j].v - m.data[q * m.cols + j].v); return M(m.rows, m.cols, idx.flatMap(i => m.data.slice(i * m.cols, (i + 1) * m.cols))); },
    rsort: (a, n) => { const m = toM(a[0]), i0 = dimless(a[1], n) - ORG; const idx = range(m.cols).sort((p, q) => m.data[i0 * m.cols + p].v - m.data[i0 * m.cols + q].v); return M(m.rows, m.cols, range(m.rows).flatMap(i => idx.map(j => m.data[i * m.cols + j]))); },
    matrix: (a, n) => { const r = dimless(a[0], n), c = dimless(a[1], n); return M(r, c, range(r * c).map(() => Q(0))); },
    floor: (a, n) => Q(Math.floor(dimless(a[0], n))), ceil: (a, n) => Q(Math.ceil(dimless(a[0], n))),
    trunc: (a, n) => Q(Math.trunc(dimless(a[0], n))),
    round: (a, n) => { const k = a.length > 1 ? dimless(a[1], n) : 0; const p = 10 ** k; return Q(Math.round(dimless(a[0], n) * p) / p); },
    mod: (a, n) => { const x = num(a[0], n), y = num(a[1], n); return Q(x.v - y.v * Math.floor(x.v / y.v), x.d); },
    max: (a, n) => extreme(a, n, 1), min: (a, n) => extreme(a, n, -1),
    if: (a, n) => { if (a.length !== 3) throw new CalcError('if(condiție, da, nu)'); return num(a[0], n).v ? a[1] : a[2]; },
    rows: a => Q(isM(a[0]) ? a[0].rows : 1), cols: a => Q(isM(a[0]) ? a[0].cols : 1),
    length: a => Q(isM(a[0]) ? a[0].rows * a[0].cols : 1),
    transpose: a => { const m = toM(a[0]); return M(m.cols, m.rows, range(m.cols * m.rows).map(i => m.data[(i % m.rows) * m.cols + Math.floor(i / m.rows)])); },
    identity: (a, n) => { const k = dimless(a[0], n); return M(k, k, range(k * k).map(i => Q(Math.floor(i / k) === i % k ? 1 : 0))); },
    det: (a, n) => det(toM(a[0]), n),
    sum: a => flat(a).reduce((s, x) => addQ(s, x)),
    mean: a => { const f = flat(a); return Q(f.reduce((s, x) => addQ(s, x)).v / f.length, f[0].d); },
    median: a => { const f = flat(a).slice().sort((x, y) => x.v - y.v); const n = f.length; return n % 2 ? f[(n - 1) / 2] : Q((f[n / 2 - 1].v + f[n / 2].v) / 2, f[0].d); },
    var: a => variance(a, 0), Var: a => variance(a, 1),
    stdev: a => { const v = variance(a, 0); return Q(Math.sqrt(v.v), v.d.map(x => x / 2)); },
    Stdev: a => { const v = variance(a, 1); return Q(Math.sqrt(v.v), v.d.map(x => x / 2)); },
    corr: (a, n) => { const [x, y] = pair(a, n); const mx = avg(x), my = avg(y); let sxy = 0, sxx = 0, syy = 0; x.forEach((xi, i) => { sxy += (xi - mx) * (y[i] - my); sxx += (xi - mx) ** 2; syy += (y[i] - my) ** 2; }); return Q(sxy / Math.sqrt(sxx * syy)); },
    slope: (a, n) => { const [x, y, dx, dy] = pair(a, n); return Q(linreg(x, y)[1], dimSub(dy, dx)); },
    intercept: (a, n) => { const [x, y, , dy] = pair(a, n); return Q(linreg(x, y)[0], dy); },
    line: (a, n) => { const [x, y, dx, dy] = pair(a, n); const [b0, b1] = linreg(x, y); return M(2, 1, [Q(b0, dy), Q(b1, dimSub(dy, dx))]); },
    regress: (a, n) => { const [x, y] = pair(a, n); const k = dimless(a[2], n); return M(k + 1, 1, polyfit(x, y, k).map(c => Q(c))); },
    polyfit: (a, n) => FUNCS.regress(a, n),
    linterp: (a, n) => {
      const [x, y, , dy] = pair(a, n);
      const at = v => { const t = num(v, n).v; let i = 0; while (i < x.length - 2 && t > x[i + 1]) i++; const f = (t - x[i]) / (x[i + 1] - x[i]); return Q(y[i] + f * (y[i + 1] - y[i]), dy); };
      return isM(a[2]) ? mapM(a[2], at) : at(a[2]);
    },
    sort: a => { const m = toM(a[0]); const d = m.data.slice().sort((x, y) => x.v - y.v); return M(m.rows, m.cols, d); },
    reverse: a => { const m = toM(a[0]); return M(m.rows, m.cols, m.data.slice().reverse()); },
    last: a => Q(toM(a[0]).rows * toM(a[0]).cols - 1),
    augment: a => { const ms = a.map(toM); const rows = ms[0].rows; if (ms.some(m => m.rows !== rows)) throw new CalcError('augment: același număr de rânduri'); const cols = ms.reduce((s, m) => s + m.cols, 0); const d = []; for (let i = 0; i < rows; i++) for (const m of ms) for (let j = 0; j < m.cols; j++) d.push(m.data[i * m.cols + j]); return M(rows, cols, d); },
    stack: a => { const ms = a.map(toM); const cols = ms[0].cols; if (ms.some(m => m.cols !== cols)) throw new CalcError('stack: același număr de coloane'); return M(ms.reduce((s, m) => s + m.rows, 0), cols, ms.flatMap(m => m.data)); },
    submatrix: (a, n) => { const m = toM(a[0]); const [ir, jr, ic, jc] = a.slice(1).map(x => dimless(x, n) - ORG); if (ir < 0 || ic < 0 || jr >= m.rows || jc >= m.cols || jr < ir || jc < ic) throw new CalcError(`submatrix: domeniul cere rândurile ${ir + ORG}…${jr + ORG}, dar matricea are ${m.rows} rânduri și ${m.cols} coloane`); const d = []; for (let i = ir; i <= jr; i++) for (let j = ic; j <= jc; j++) d.push(m.data[i * m.cols + j]); return M(jr - ir + 1, jc - ic + 1, d); },
    lsolve: (a, n) => { const A = toM(a[0]), b = toM(a[1]); return matop('*', inverse(A), b); },
    norm: a => { const f = flat(a); return Q(Math.hypot(...f.map(x => x.v)), f[0].d); },
    polyroots: (a, n) => {
      const c = flat(a).map(x => x.v); while (c.length > 1 && c[c.length - 1] === 0) c.pop();
      const roots = polyroots(c);
      const cplx = roots.filter(r => Math.abs(r[1]) > 1e-9 * Math.max(1, Math.abs(r[0])));
      if (cplx.length) throw new CalcError('Are rădăcini complexe: ' + cplx.map(r => `${+r[0].toPrecision(5)} ${r[1] < 0 ? '−' : '+'} ${+Math.abs(r[1]).toPrecision(5)}i`).join(', '));
      return M(roots.length, 1, roots.map(r => Q(r[0])).sort((x, y) => x.v - y.v));
    },
    linspace: (a, n) => { const x0 = num(a[0], n), x1 = num(a[1], n), k = dimless(a[2], n); return M(k, 1, range(k).map(i => Q(x0.v + (x1.v - x0.v) * i / (k - 1), x0.d))); },
  };
  const avg = x => x.reduce((s, v) => s + v, 0) / x.length;
  function variance(a, ddof) { const f = flat(a); const x = f.map(q => q.v); const m = avg(x); return Q(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - ddof), dimMul(f[0].d, 2)); }
  function pair(a, n) { const x = flat([a[0]]), y = flat([a[1]]); if (x.length !== y.length) throw new CalcError(`${n}: vectorii au lungimi diferite`); return [x.map(q => q.v), y.map(q => q.v), x[0].d, y[0].d]; }
  function linreg(x, y) { const mx = avg(x), my = avg(y); let sxy = 0, sxx = 0; x.forEach((xi, i) => { sxy += (xi - mx) * (y[i] - my); sxx += (xi - mx) ** 2; }); const b1 = sxy / sxx; return [my - b1 * mx, b1]; }
  function polyfit(x, y, k) {
    const n = k + 1, A = range(n * n).map(() => 0), b = range(n).map(() => 0);
    x.forEach((xi, t) => { for (let i = 0; i < n; i++) { b[i] += y[t] * xi ** i; for (let j = 0; j < n; j++) A[i * n + j] += xi ** (i + j); } });
    return solveLinear(A, b, n);
  }
  function solveLinear(A, b, n) {
    A = A.slice(); b = b.slice();
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r * n + c]) > Math.abs(A[p * n + c])) p = r;
      if (Math.abs(A[p * n + c]) < 1e-300) throw new CalcError('Sistem singular');
      for (let k = 0; k < n; k++) [A[c * n + k], A[p * n + k]] = [A[p * n + k], A[c * n + k]];[b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = A[r * n + c] / A[c * n + c]; for (let k = 0; k < n; k++) A[r * n + k] -= f * A[c * n + k]; b[r] -= f * b[c]; }
    }
    return range(n).map(i => b[i] / A[i * n + i]);
  }
  function polyroots(c) { // Durand-Kerner, c ascending
    const n = c.length - 1; if (n < 1) return [];
    const lead = c[n]; const a = c.map(v => v / lead);
    let z = range(n).map(k => { const ang = 2 * PI * k / n + 0.4; return [0.9 * Math.cos(ang), 0.9 * Math.sin(ang)]; });
    const mul = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
    const div = (x, y) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
    const R = Math.max(1, ...a.slice(0, n).map(Math.abs)) ; z = z.map(v => [v[0] * R, v[1] * R]);
    for (let it = 0; it < 500; it++) {
      let delta = 0;
      z = z.map((zi, i) => {
        let pv = [1, 0]; for (let k = n - 1; k >= 0; k--) pv = [pv[0] * 1, pv[1] * 1], pv = [mul(pv, zi)[0] + a[k], mul(pv, zi)[1]];
        let den = [1, 0]; z.forEach((zj, j) => { if (j !== i) den = mul(den, [zi[0] - zj[0], zi[1] - zj[1]]); });
        const step = div(pv, den); delta = Math.max(delta, Math.hypot(...step));
        return [zi[0] - step[0], zi[1] - step[1]];
      });
      if (delta < 1e-14 * R) break;
    }
    return z;
  }
  const range = n => Array.from({ length: n }, (_, i) => i);
  const flat = a => a.flatMap(x => isM(x) ? x.data : [x]);
  const toM = x => isM(x) ? x : M(1, 1, [x]);
  function extreme(a, n, s) {
    const f = flat(a); let best = f[0];
    for (const x of f) { if (!dimEq(x.d, best.d)) throw new CalcError(`${n}: unități diferite`); if (s * (x.v - best.v) > 0) best = x; }
    return best;
  }
  function det(m) {
    if (m.rows !== m.cols) throw new CalcError('det: matricea trebuie să fie pătratică');
    const n = m.rows, a = m.data.map(q => q.v); let d = 1;
    const dd = m.data.length ? dimMul(m.data[0].d, n) : Z;
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r * n + c]) > Math.abs(a[p * n + c])) p = r;
      if (!a[p * n + c]) return Q(0, dd);
      if (p !== c) { for (let k = 0; k < n; k++) [a[c * n + k], a[p * n + k]] = [a[p * n + k], a[c * n + k]]; d = -d; }
      d *= a[c * n + c];
      for (let r = c + 1; r < n; r++) { const f = a[r * n + c] / a[c * n + c]; for (let k = c; k < n; k++) a[r * n + k] -= f * a[c * n + k]; }
    }
    return Q(d, dd);
  }

  // -------------------------------------------------------------- arithmetic
  let seed = 1; const rand = () => { seed = (seed * 1103515245 + 12345) >>> 0; return ((seed >>> 8) & 0xffffff) / 0x1000000; };
  let ORG = 0;
  function addQ(a, b, sign = 1) {
    if (!dimEq(a.d, b.d)) throw new CalcError('Unitățile nu se potrivesc la adunare/scădere');
    return C(a.v + sign * b.v, (a.im || 0) + sign * (b.im || 0), a.d);
  }
  function powQ(a, p) {
    const d = dimMul(a.d, p);
    if (d.some(x => Math.abs(x - Math.round(x * 6) / 6) > 1e-9)) throw new CalcError('Putere invalidă pentru unitate');
    const dd = d.map(x => Math.round(x * 6) / 6);
    if (a.im || (a.v < 0 && !Number.isInteger(p))) {
      if (a.im && Number.isInteger(p) && p >= 0 && p <= 64) { let r = Q(1); for (let i = 0; i < p; i++) r = C(r.v * a.v - (r.im || 0) * (a.im || 0), r.v * (a.im || 0) + (r.im || 0) * a.v); return C(r.v, r.im || 0, dd); }
      const r = Math.pow(Math.hypot(a.v, a.im || 0), p), th = Math.atan2(a.im || 0, a.v) * p;
      const re = r * Math.cos(th), im = r * Math.sin(th);
      return C(re, Math.abs(im) < 1e-15 * Math.abs(re) ? 0 : im, dd);
    }
    return Q(Math.pow(a.v, p), dd);
  }
  function binop(op, a, b) {
    if (isF(a) || isF(b)) throw new CalcError('O funcție nu poate fi folosită ca valoare');
    if (isM(a) || isM(b)) return matop(op, a, b);
    switch (op) {
      case '+': return addQ(a, b);
      case '-': return addQ(a, b, -1);
      case '*': if (a.im || b.im) return C(a.v * b.v - (a.im || 0) * (b.im || 0), a.v * (b.im || 0) + (a.im || 0) * b.v, dimAdd(a.d, b.d)); return Q(a.v * b.v, dimAdd(a.d, b.d));
      case '/': {
        if (a.im || b.im) { const den = b.v * b.v + (b.im || 0) ** 2; if (!den) throw new CalcError('Împărțire la zero'); return C((a.v * b.v + (a.im || 0) * (b.im || 0)) / den, ((a.im || 0) * b.v - a.v * (b.im || 0)) / den, dimSub(a.d, b.d)); }
        if (b.v === 0) throw new CalcError('Împărțire la zero'); return Q(a.v / b.v, dimSub(a.d, b.d));
      }
      case '^': if (!dimZero(b.d)) throw new CalcError('Exponentul trebuie să fie fără unitate'); return powQ(a, b.v);
    }
    // comparisons
    if (!dimEq(a.d, b.d)) throw new CalcError('Unitățile nu se potrivesc la comparație');
    const r = { '<': a.v < b.v, '>': a.v > b.v, '<=': a.v <= b.v + 1e-12 * Math.abs(b.v), '>=': a.v >= b.v - 1e-12 * Math.abs(b.v), '==': Math.abs(a.v - b.v) <= 1e-12 * Math.max(Math.abs(a.v), Math.abs(b.v)), '!=': a.v !== b.v }[op];
    return Q(r ? 1 : 0);
  }
  function matop(op, a, b) {
    const elem = (isM(a) && a.range) || (isM(b) && b.range) || ['<', '>', '<=', '>=', '==', '!='].includes(op) || ((op === '+' || op === '-') && (isQ(a) || isQ(b))) || (op === '/' && isQ(a));
    if (elem) {
      if (isM(a) && isM(b)) {
        if (a.data.length !== b.data.length) throw new CalcError('Vectorii au lungimi diferite');
        const r = M(a.rows, a.cols, a.data.map((x, i) => binop(op, x, b.data[i]))); r.range = a.range || b.range; return r;
      }
      return isM(a) ? mapM(a, x => binop(op, x, b)) : mapM(b, x => binop(op, a, x));
    }
    if (op === '*' && isM(a) && isM(b)) {
      if (a.cols !== b.rows) throw new CalcError('Dimensiuni incompatibile la înmulțirea matricelor');
      const out = [];
      for (let i = 0; i < a.rows; i++) for (let j = 0; j < b.cols; j++) {
        let s = null;
        for (let k = 0; k < a.cols; k++) { const p = binop('*', a.data[i * a.cols + k], b.data[k * b.cols + j]); s = s ? addQ(s, p) : p; }
        out.push(s);
      }
      return M(a.rows, b.cols, out);
    }
    if (op === '^' && isM(a)) {
      const p = dimless(b, 'putere');
      if (p === -1) return inverse(a);
      if (Number.isInteger(p) && p >= 1) { let r = a; for (let i = 1; i < p; i++) r = matop('*', r, a); return r; }
      throw new CalcError('Putere de matrice nesuportată');
    }
    if ((op === '+' || op === '-') && isM(a) && isM(b)) {
      if (a.rows !== b.rows || a.cols !== b.cols) throw new CalcError('Matricele au dimensiuni diferite');
      return M(a.rows, a.cols, a.data.map((x, i) => binop(op, x, b.data[i])));
    }
    if ((op === '*' || op === '/') && isM(a) && isQ(b)) return M(a.rows, a.cols, a.data.map(x => binop(op, x, b)));
    if (op === '*' && isQ(a) && isM(b)) return M(b.rows, b.cols, b.data.map(x => binop(op, a, x)));
    throw new CalcError('Operație nesuportată pentru matrice');
  }
  function inverse(m) {
    if (m.rows !== m.cols) throw new CalcError('Inversa cere matrice pătratică');
    const n = m.rows, a = m.data.map(q => q.v), inv = range(n * n).map(i => (Math.floor(i / n) === i % n ? 1 : 0));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r * n + c]) > Math.abs(a[p * n + c])) p = r;
      if (Math.abs(a[p * n + c]) < 1e-300) throw new CalcError('Matrice singulară');
      for (let k = 0; k < n; k++) { [a[c * n + k], a[p * n + k]] = [a[p * n + k], a[c * n + k]];[inv[c * n + k], inv[p * n + k]] = [inv[p * n + k], inv[c * n + k]]; }
      const f = a[c * n + c]; for (let k = 0; k < n; k++) { a[c * n + k] /= f; inv[c * n + k] /= f; }
      for (let r = 0; r < n; r++) if (r !== c) { const g = a[r * n + c]; for (let k = 0; k < n; k++) { a[r * n + k] -= g * a[c * n + k]; inv[r * n + k] -= g * inv[c * n + k]; } }
    }
    const d0 = m.data[0].d.map(x => -x);
    return M(n, n, inv.map(v => Q(v, d0)));
  }

  // ------------------------------------------------------------- evaluation
  const OPMAP = { plus: '+', minus: '-', mult: '*', scale: '*', div: '/', pow: '^', lessThan: '<', greaterThan: '>', lessOrEqual: '<=', greaterOrEqual: '>=', equal: '==', notEqual: '!=' };

  function lookup(env, n) {
    const key = idKey(n.base, n.sub);
    if (n.label === 'UNIT' && !n.sub) { const u = unitNamed(n.base); if (u) return Q(u.f, u.d); }
    if (env.vars.has(key)) return env.vars.get(key);
    if (!n.sub && CONSTS[n.base] && n.label !== 'UNIT') return CONSTS[n.base];
    if (!n.sub && unitNamed(n.base)) { const u = unitNamed(n.base); return Q(u.f, u.d); }
    if (!n.sub && FUNCS[n.base]) throw new CalcError(`${n.base} este o funcție`);
    throw new CalcError(`${idText(n.base, n.sub)} nu este definit`, n);
  }
  function evaluate(node, env) {
    switch (node.t) {
      case 'num': return Q(parseFloat(node.v));
      case 'val': return node.v;
      case 'program': return runProgram(node.body, env);
      case 'given': throw new CalcError('given începe un bloc de rezolvare');
      case 'id': return lookup(env, node);
      case 'imag': return C(0, parseFloat(node.v || '1'));
      case 'parens': return evaluate(node.e, env);
      case 'ph': throw new CalcError('Expresie incompletă', node);
      case 'raw': throw new CalcError(`Element nesuportat încă: ${node.name}`, node);
      case 'str': return { k: 's', v: node.v };
      case 'combo': {
        if (!node.values.length) throw new CalcError('Listă goală'); const i = Math.max(0, Math.min(node.values.length - 1, node.sel));
        const v = evaluate(node.values[i], env); const sf = (node.scales || []).filter(x => x.t !== 'ph');
        const s = sf.length === 1 ? sf[0] : sf.length > i ? sf[i] : null;
        return s ? binop('*', v, evaluate(s, env)) : v;
      }
      case 'matrix': return M(node.rows, node.cols, node.cells.map(c => { const v = evaluate(c, env); if (!isQ(v) && !isM(v) && !(v && v.k === 's')) throw new CalcError('Element de matrice invalid'); return v; }));
      case 'op': {
        const a = node.args;
        switch (node.op) {
          case 'neg': { const v = evaluate(a[0], env); return isM(v) ? M(v.rows, v.cols, v.data.map(negQ)) : negQ(num(v, '-')); }
          case 'percent': { const v = evaluate(a[0], env); return binop('*', v, Q(0.01)); }
          case 'matrow': { const m = toM(evaluate(a[0], env)); const i = dimless(evaluate(a[1], env), 'rând') - (env.origin || 0); if (i < 0 || i >= m.rows) throw new CalcError('Rând în afara matricei'); return M(1, m.cols, m.data.slice(i * m.cols, (i + 1) * m.cols)); }
          case 'vectorize': return vectorize(a[0], env);
          case 'degree_op': { const v = num(evaluate(a[0], env), '°'); return Q(v.v * PI / 180, v.d); }
          case 'nthRoot': {
            const n = a[0].t === 'ph' ? 2 : dimless(evaluate(a[0], env), '√');
            const x = num(evaluate(a[1], env), '√');
            if (x.v < 0 && n % 2 === 1) { const r = powQ(Q(-x.v, x.d), 1 / n); return Q(-r.v, r.d); }
            return powQ(x, 1 / n);
          }
          case 'absval': return FUNCS.abs([evaluate(a[0], env)], '|x|');
          case 'transpose': return FUNCS.transpose([evaluate(a[0], env)]);
          case 'range': return makeRange(a.map(x => num(evaluate(x, env), '..')));
          case 'matcol': { const m = toM(evaluate(a[0], env)); const j = dimless(evaluate(a[1], env), 'coloană') - (env.origin || 0); if (j < 0 || j >= m.cols) throw new CalcError('Coloană în afara matricei'); return M(m.rows, 1, range(m.rows).map(i => m.data[i * m.cols + j])); }
          case 'indexer': {
            const m = evaluate(a[0], env);
            if (m && m.k === 'x') { const ix = evaluate(a[1], env); if (!ix || ix.k !== 's') throw new CalcError('Folosește un domeniu Excel, de exemplu excel["B3:B18"]'); return m.get(ix.v); }
            if (!isM(m)) throw new CalcError('Indexare pe o valoare care nu e matrice');
            const org = env.origin || 0;
            const iv = a.slice(1).map(x => evaluate(x, env));
            if (iv.some(isM)) { // vector of indices
              const k = iv.findIndex(isM);
              return mapM(iv[k], q => evaluate({ t: 'op', op: 'indexer', args: [{ t: 'val', v: m }, ...iv.map((x, j) => ({ t: 'val', v: j === k ? q : x }))] }, env));
            }
            const ix = iv.map(x => dimless(x, 'indice') - org);
            let i = ix[0], j = ix.length > 1 ? ix[1] : 0;
            if (ix.length === 1 && m.rows === 1) { j = i; i = 0; }
            if (i < 0 || j < 0 || i >= m.rows || j >= m.cols) throw new CalcError('Indice în afara matricei');
            return m.data[i * m.cols + j];
          }
          case 'minus': if (a.length === 1) return evaluate({ t: 'op', op: 'neg', args: a }, env);
        }
        const o = OPMAP[node.op];
        if (!o) throw new CalcError(`Operator nesuportat: ${node.op}`, node);
        let v = evaluate(a[0], env);
        for (let i = 1; i < a.length; i++) v = binop(o, v, evaluate(a[i], env));
        return v;
      }
      case 'call': {
        const f = node.fn; const key = idKey(f.base, f.sub);
        if (!f.sub && SPECIAL[f.base] && !env.vars.has(key)) return SPECIAL[f.base](node.args, env, f.base);
        const args = node.args.map(x => evaluate(x, env));
        const user = env.vars.get(key);
        if (isF(user)) {
          if (user.params.length !== args.length) throw new CalcError(`${idText(f.base, f.sub)} primește ${user.params.length} argumente`);
          const vars = new Map(user.scope); vars.set(key, user); user.params.forEach((p, i) => vars.set(idKey(p.base, p.sub), args[i]));
          if (++env.depth > 200) throw new CalcError('Recursie prea adâncă');
          try { return evaluate(user.body, { ...env, vars, given: user.given || env.given }); } finally { env.depth--; }
        }
        if (!f.sub && FUNCS[f.base]) return FUNCS[f.base](args, f.base);
        if (user && args.length === 1) return binop('*', user, args[0]); // implicit multiplication a(b)
        throw new CalcError(`Funcția ${idText(f.base, f.sub)} nu este definită`, f);
      }
    }
    throw new CalcError('Nod necunoscut');
  }

  // ------------------------------------------------------------ ranges
  function makeRange(q) {
    const a = q[0], c = q[q.length - 1];
    if (!dimEq(a.d, c.d)) throw new CalcError('Capetele intervalului au unități diferite');
    let step = q.length === 3 ? q[1].v - a.v : (c.v >= a.v ? 1 : -1) * (dimZero(a.d) ? 1 : Math.abs(c.v - a.v) / 100 || 1);
    if (q.length === 3 && !dimEq(q[1].d, a.d)) throw new CalcError('Pasul intervalului are altă unitate');
    if (!step || (c.v - a.v) / step < -1e-12) throw new CalcError('Pas de interval invalid');
    const n = Math.floor((c.v - a.v) / step + 1e-9) + 1;
    if (n > 1e6) throw new CalcError('Interval prea mare (peste 1.000.000 de valori)');
    const r = M(n, 1, range(n).map(i => Q(a.v + i * step, a.d))); r.range = true; return r;
  }
  function assignIndexed(lhs, body, env) {
    const id = lhs.args[0], key = idKey(id.base, id.sub);
    const idxNodes = lhs.args.slice(1);
    const org = env.origin || 0;
    // which index variables are ranges -> iterate
    const loops = [];
    const visit = n => { if (!n) return; if (n.t === 'id') { const v = env.vars.get(idKey(n.base, n.sub)); if (isM(v) && v.range && !loops.some(l => l.key === idKey(n.base, n.sub))) loops.push({ key: idKey(n.base, n.sub), v }); } if (n.args) n.args.forEach(visit); if (n.e) visit(n.e); };
    idxNodes.forEach(visit);
    let cur = env.vars.get(key);
    let m = isM(cur) ? M(cur.rows, cur.cols, cur.data.slice()) : null;
    const set = (i, j, val) => {
      if (!isQ(val) && !isM(val) && !(val && val.k === 's')) throw new CalcError('Element de matrice invalid');
      const z = isQ(val) ? Q(0, val.d) : Q(0);
      if (!m) m = M(1, 1, [z]);
      if (i >= m.rows || j >= m.cols) {
        const R = Math.max(m.rows, i + 1), C = Math.max(m.cols, j + 1), d = [];
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) d.push(r < m.rows && c < m.cols ? m.data[r * m.cols + c] : z);
        m = M(R, C, d);
      }
      m.data[i * m.cols + j] = val;
    };
    const saved = loops.map(l => l.v);
    const run = (k) => {
      if (k < loops.length) { for (const q of loops[k].v.data) { env.vars.set(loops[k].key, q); run(k + 1); } return; }
      const ix = idxNodes.map(x => dimless(evaluate(x, env), 'indice') - org);
      if (ix.some(i => i < 0 || !Number.isInteger(i))) throw new CalcError('Indice invalid');
      const val = evaluate(body, env);
      set(ix[0], ix.length > 1 ? ix[1] : 0, val);
    };
    try { run(0); } finally { loops.forEach((l, i) => env.vars.set(l.key, saved[i])); }
    env.vars.set(key, m);
    return m;
  }

  // ------------------------------------------------------------ statistics & design of experiments
  const Sx = v => ({ k: 's', v });
  function lgamma(x) {
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(PI / Math.abs(Math.sin(PI * x))) - lgamma(1 - x);
    x -= 1; let a = c[0]; const t = x + g + 0.5; for (let i = 1; i < 9; i++) a += c[i] / (x + i);
    return 0.5 * Math.log(2 * PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function betacf(a, b, x) {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-16) break;
    }
    return h;
  }
  function ibeta(x, a, b) { // regularized incomplete beta
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function igamma(a, x) { // regularized lower incomplete gamma
    if (x <= 0) return 0;
    if (x < a + 1) { let s = 1 / a, t = s; for (let n = 1; n < 500; n++) { t *= x / (a + n); s += t; if (Math.abs(t) < Math.abs(s) * 1e-16) break; } return s * Math.exp(-x + a * Math.log(x) - lgamma(a)); }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break; }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  const erf = x => (x >= 0 ? 1 : -1) * igamma(0.5, x * x);
  const cdf = {
    norm: (x, mu = 0, s = 1) => 0.5 * (1 + erf((x - mu) / (s * Math.SQRT2))),
    t: (x, n) => { const p = 0.5 * ibeta(n / (n + x * x), n / 2, 0.5); return x >= 0 ? 1 - p : p; },
    F: (x, a, b) => (x <= 0 ? 0 : ibeta(a * x / (a * x + b), a / 2, b / 2)),
    chisq: (x, n) => igamma(n / 2, x / 2),
  };
  function invert(f, p, lo, hi) {
    if (!(p > 0 && p < 1)) throw new CalcError('Probabilitatea trebuie să fie între 0 și 1');
    while (f(lo) > p) lo = lo < 0 ? lo * 2 : lo - 1; while (f(hi) < p) hi = hi > 0 ? hi * 2 : hi + 1;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) < p) lo = m; else hi = m; if (hi - lo < 1e-14 * Math.max(1, Math.abs(m))) break; }
    return (lo + hi) / 2;
  }
  const D1 = (a, n, k) => a.slice(0, k).map(x => dimless(x, n));
  Object.assign(FUNCS, {
    pnorm: (a, n) => { const [x, m, s] = D1(a, n, 3); return Q(cdf.norm(x, m, s)); },
    qnorm: (a, n) => { const [p, m, s] = D1(a, n, 3); return Q(invert(x => cdf.norm(x, m, s), p, m - 10 * s, m + 10 * s)); },
    dnorm: (a, n) => { const [x, m, s] = D1(a, n, 3); return Q(Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * PI))); },
    pt: (a, n) => { const [x, d] = D1(a, n, 2); return Q(cdf.t(x, d)); },
    qt: (a, n) => { const [p, d] = D1(a, n, 2); return Q(invert(x => cdf.t(x, d), p, -10, 10)); },
    pF: (a, n) => { const [x, d1, d2] = D1(a, n, 3); return Q(cdf.F(x, d1, d2)); },
    qF: (a, n) => { const [p, d1, d2] = D1(a, n, 3); return Q(invert(x => cdf.F(x, d1, d2), p, 0, 10)); },
    pchisq: (a, n) => { const [x, d] = D1(a, n, 2); return Q(cdf.chisq(x, d)); },
    qchisq: (a, n) => { const [p, d] = D1(a, n, 2); return Q(invert(x => cdf.chisq(x, d), p, 0, 10)); },
    gamma: (a, n) => { const x = dimless(a[0], n); return Q(x > 0 ? Math.exp(lgamma(x)) : PI / (Math.sin(PI * x) * Math.exp(lgamma(1 - x)))); },
    match: (a, n) => { const z = num(a[0], n), m = toM(a[1]); const out = []; m.data.forEach((q, i) => { if (isQ(q) && Math.abs(q.v - z.v) <= 1e-12 * Math.max(1, Math.abs(z.v))) out.push(Q(Math.floor(i / m.cols) + ORG)); }); if (!out.length) throw new CalcError('match: valoarea nu apare în vector'); return M(out.length, 1, out); },
    fullfact: (a, n) => {
      const k = dimless(a[0], n), L = a.length > 1 ? dimless(a[1], n) : 2;
      if (L !== 2) throw new CalcError('fullfact: deocamdată doar 2 niveluri (−1, +1)');
      if (!(k >= 1 && k <= 12)) throw new CalcError('fullfact: între 1 și 12 factori');
      return designMatrix(k, []);
    },
    fractfact: (a, n) => {
      const k = dimless(a[0], n), p = dimless(a[1], n);
      if (p !== 1) throw new CalcError('fractfact: deocamdată doar fracția 1/2 (al doilea argument 1)');
      const b = k - 1; return designMatrix(b, [LET.slice(0, b)]);
    },
    quickscreen: (a, n) => {
      const d = design(a[0], a[1], a[2], n);
      const rows = [[Sx('Factor'), Sx('(-) Avg'), Sx('(+) Avg'), Sx('(+) - (-)')]];
      d.terms.forEach((t, j) => { const lo = avg(d.means.filter((_, r) => d.cols[j][r] < 0)), hi = avg(d.means.filter((_, r) => d.cols[j][r] > 0)); rows.push([Sx(t), Q(lo), Q(hi), Q(hi - lo)]); });
      return M(rows.length, 4, rows.flat());
    },
    pareto: (a, n) => {
      const m = toM(a[0]); const vc = m.cols - 1;
      const rows = range(m.rows).map(i => m.data[i * m.cols + vc]).map((q, i) => ({ q, i })).sort((x, y) => Math.abs(y.q.v) - Math.abs(x.q.v));
      return M(rows.length, 2, rows.flatMap((o, k) => [Q(k + ORG), o.q]));
    },
    effectsgraph: (a, n) => {
      const m = toM(a[0]); const xs = [], ys = [];
      for (let i = 1; i < m.rows; i++) { const b = (i - 1) * 3; xs.push(Q(b), Q(b + 1), Q(NaN)); ys.push(m.data[i * m.cols + 1], m.data[i * m.cols + 2], Q(NaN)); }
      return M(2, 1, [M(xs.length, 1, xs), M(ys.length, 1, ys)]);
    },
    anova: (a, n) => {
      const d = design(a[0], a[1], a[2], n);
      const all = d.obs.flat(), N = all.length, g = avg(all);
      const sst = all.reduce((s, y) => s + (y - g) ** 2, 0);
      const ss = d.cols.map(c => { const hi = [], lo = []; d.obs.forEach((o, r) => (c[r] > 0 ? hi : lo).push(...o)); const df = avg(hi) - avg(lo); return N / 4 * df * df; });
      const sse = sst - ss.reduce((s, x) => s + x, 0), dfe = N - 1 - ss.length, mse = sse / dfe;
      const rows = [[Sx('Source'), Sx('SSE'), Sx('DF'), Sx('MSE'), Sx('F'), Sx('P')]];
      d.terms.forEach((t, j) => { const F = ss[j] / mse; rows.push([Sx(t), Q(ss[j]), Q(1), Q(ss[j]), Q(F), Q(1 - cdf.F(F, 1, dfe))]); });
      rows.push([Sx('Error'), Q(sse), Q(dfe), Q(mse), Q(NaN), Q(NaN)], [Sx('Total'), Q(sst), Q(N - 1), Q(NaN), Q(NaN), Q(NaN)]);
      return M(rows.length, 6, rows.flat());
    },
    polyfitc: (a, n) => {
      const d = design(a[0], a[1], a[2], n);
      const nr = d.means.length, p = d.terms.length + 1;
      const Xm = d.means.map((_, r) => [1, ...d.cols.map(c => c[r])]);
      const XtX = range(p * p).map(i => Xm.reduce((s, row) => s + row[Math.floor(i / p)] * row[i % p], 0));
      const inv = invertPlain(XtX, p);
      const Xty = range(p).map(j => Xm.reduce((s, row, r) => s + row[j] * d.means[r], 0));
      const b = range(p).map(i => range(p).reduce((s, j) => s + inv[i * p + j] * Xty[j], 0));
      const res = d.means.map((y, r) => y - Xm[r].reduce((s, x, j) => s + x * b[j], 0));
      const df = nr - p; if (df < 1) throw new CalcError('polyfitc: prea mulți termeni pentru numărul de rulări');
      const mse = res.reduce((s, x) => s + x * x, 0) / df, tq = invert(x => cdf.t(x, df), 0.975, 0, 10);
      const vif = j => { if (!j) return NaN; const c = Xm.map(r => r[j]), others = Xm.map(r => r.filter((_, k) => k !== j)); const q = p - 1; const A = range(q * q).map(i => others.reduce((s, o) => s + o[Math.floor(i / q)] * o[i % q], 0)); const ai = invertPlain(A, q); const rhs = range(q).map(k => others.reduce((s, o, r) => s + o[k] * c[r], 0)); const bb = range(q).map(i => range(q).reduce((s, k) => s + ai[i * q + k] * rhs[k], 0)); const mc = avg(c); const ssr = c.reduce((s, y, r) => s + (y - others[r].reduce((t, x, k) => t + x * bb[k], 0)) ** 2, 0), sst = c.reduce((s, y) => s + (y - mc) ** 2, 0); return sst ? 1 / (ssr / sst) : NaN; };
      const rows = [[Sx('Term'), Sx('Coefficient'), Sx('Std Error'), Sx('95% CI Low'), Sx('95% CI High'), Sx('VIF'), Sx('T'), Sx('P')]];
      ['Intercept', ...d.terms].forEach((t, j) => { const se = Math.sqrt(mse * inv[j * p + j]), T = b[j] / se; rows.push([Sx(t), Q(b[j]), Q(se), Q(b[j] - tq * se), Q(b[j] + tq * se), Q(vif(j)), Q(T), Q(1 - cdf.t(Math.abs(T), df))]); });
      return M(rows.length, 8, rows.flat());
    },
  });
  const LET = 'ABCDEFGHJKLMNOPQRSTUVWXYZ';
  function designMatrix(b, gens) {
    const runs = 2 ** b, names = LET.slice(0, b).split('');
    const hdr = [Sx('Run'), Sx('Block'), ...names.map(Sx), ...gens.map((g, i) => Sx(LET[b + i] + '=' + g))];
    const rows = [hdr];
    for (let r = 0; r < runs; r++) {
      const lv = names.map((_, j) => ((r >> j) & 1 ? 1 : -1));
      const gv = gens.map(g => g.split('').reduce((s, ch) => s * lv[LET.indexOf(ch)], 1));
      rows.push([Q(r + 1), Q(1), ...lv.map(x => Q(x)), ...gv.map(x => Q(x))]);
    }
    return M(rows.length, hdr.length, rows.flat());
  }
  function design(Xv, Yv, gv, n) {
    const X = toM(Xv), Y = toM(Yv);
    if (!gv || gv.k !== 's') throw new CalcError(`${n}: al treilea argument este lista de termeni, de exemplu "A,B,AB"`);
    const fac = {};
    for (let j = 0; j < X.cols; j++) { const h = X.data[j]; if (h && h.k === 's') { const key = h.v.split('=')[0].trim(); if (/^[A-Z]$/.test(key)) fac[key] = range(X.rows - 1).map(r => X.data[(r + 1) * X.cols + j].v); } }
    const runs = X.rows - 1; if (Y.rows !== runs) throw new CalcError(`${n}: Y are ${Y.rows} rânduri, planul are ${runs} rulări`);
    const terms = gv.v.split(/[,\s]+/).filter(Boolean);
    const cols = terms.map(t => range(runs).map(r => t.split('').reduce((s, ch) => { if (!fac[ch]) throw new CalcError(`${n}: factorul ${ch} nu există în plan`); return s * fac[ch][r]; }, 1)));
    const obs = range(runs).map(r => Y.data.slice(r * Y.cols, (r + 1) * Y.cols).map(q => q.v));
    return { terms, cols, obs, means: obs.map(avg) };
  }
  function invertPlain(A, n) {
    const m = A.slice(), I = range(n * n).map(i => (Math.floor(i / n) === i % n ? 1 : 0));
    for (let c = 0; c < n; c++) {
      let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(m[r * n + c]) > Math.abs(m[piv * n + c])) piv = r;
      if (Math.abs(m[piv * n + c]) < 1e-14) throw new CalcError('Sistem singular (termeni care se suprapun)');
      for (let k = 0; k < n; k++) { [m[c * n + k], m[piv * n + k]] = [m[piv * n + k], m[c * n + k]]; [I[c * n + k], I[piv * n + k]] = [I[piv * n + k], I[c * n + k]]; }
      const d = m[c * n + c]; for (let k = 0; k < n; k++) { m[c * n + k] /= d; I[c * n + k] /= d; }
      for (let r = 0; r < n; r++) if (r !== c) { const f = m[r * n + c]; if (f) for (let k = 0; k < n; k++) { m[r * n + k] -= f * m[c * n + k]; I[r * n + k] -= f * I[c * n + k]; } }
    }
    return I;
  }

  const VEC_OPS = new Set(['plus', 'minus', 'mult', 'scale', 'div', 'pow', 'neg', 'absval', 'nthRoot', 'lessThan', 'greaterThan', 'lessOrEqual', 'greaterOrEqual', 'equal', 'notEqual']);
  // ------------------------------------------------------------ symbolic (basic): derivatives and simplification
  const N_ = v => ({ t: 'num', v: String(+v.toPrecision(15)) });
  const isNum = n => n && n.t === 'num';
  const nv = n => parseFloat(n.v);
  const op = (o, ...a) => ({ t: 'op', op: o, args: a });
  const fn = (name, ...a) => ({ t: 'call', fn: { t: 'id', base: name, sub: '', label: 'FUNCTION' }, args: a });
  const sameId = (a, b) => a.t === 'id' && b.t === 'id' && a.base === b.base && (a.sub || '') === (b.sub || '');
  const depends = (n, x) => { if (!n || typeof n !== 'object') return false; if (n.t === 'id') return sameId(n, x); return ['args', 'cells'].some(k => n[k] && n[k].some(c => depends(c, x))) || ['e'].some(k => n[k] && depends(n[k], x)); };
  function dAst(n, x) {
    if (!depends(n, x)) return N_(0);
    switch (n.t) {
      case 'id': return N_(1);
      case 'parens': return dAst(n.e, x);
      case 'op': {
        const a = n.args;
        switch (n.op) {
          case 'plus': return op('plus', ...a.map(u => dAst(u, x)));
          case 'minus': return a.length === 1 ? op('neg', dAst(a[0], x)) : op('minus', dAst(a[0], x), dAst(a[1], x));
          case 'neg': return op('neg', dAst(a[0], x));
          case 'mult': case 'scale': return op('plus', ...a.map((u, i) => op('mult', ...a.map((v, j) => (i === j ? dAst(v, x) : v)))));
          case 'div': return op('div', op('minus', op('mult', dAst(a[0], x), a[1]), op('mult', a[0], dAst(a[1], x))), op('pow', a[1], N_(2)));
          case 'pow': if (!depends(a[1], x)) return op('mult', a[1], op('pow', a[0], op('minus', a[1], N_(1))), dAst(a[0], x));
            return op('mult', n, op('plus', op('mult', dAst(a[1], x), fn('ln', a[0])), op('div', op('mult', a[1], dAst(a[0], x)), a[0])));
          case 'nthRoot': { const k = a[0].t === 'ph' ? N_(2) : a[0]; return dAst(op('pow', a[1], op('div', N_(1), k)), x); }
        }
        break;
      }
      case 'call': {
        if (n.args.length !== 1) break;
        const u = n.args[0], du = dAst(u, x), f = n.fn.base;
        const outer = { sin: () => fn('cos', u), cos: () => op('neg', fn('sin', u)), tan: () => op('div', N_(1), op('pow', fn('cos', u), N_(2))), exp: () => fn('exp', u), ln: () => op('div', N_(1), u), log: () => op('div', N_(1), op('mult', u, fn('ln', N_(10)))), sqrt: () => op('div', N_(1), op('mult', N_(2), fn('sqrt', u))), sinh: () => fn('cosh', u), cosh: () => fn('sinh', u), atan: () => op('div', N_(1), op('plus', N_(1), op('pow', u, N_(2)))), asin: () => op('div', N_(1), fn('sqrt', op('minus', N_(1), op('pow', u, N_(2))))), acos: () => op('neg', op('div', N_(1), fn('sqrt', op('minus', N_(1), op('pow', u, N_(2)))))) }[f];
        if (outer) return op('mult', outer(), du);
      }
    }
    throw new CalcError('Derivata simbolică nu știe încă această expresie');
  }
  function simp(n) {
    if (!n || n.t !== 'op' && n.t !== 'call' && n.t !== 'parens') return n;
    if (n.t === 'parens') return simp(n.e);
    if (n.t === 'call') { const a = n.args.map(simp); if (a.every(isNum) && FUNCS[n.fn.base] && !n.fn.sub) { try { const v = FUNCS[n.fn.base](a.map(q => Q(nv(q))), n.fn.base); if (isQ(v) && !v.im && isFinite(v.v) && Number.isInteger(+v.v.toPrecision(12))) return N_(v.v); } catch (e) { /* keep */ } } return { ...n, args: a }; }
    let a = n.args.map(simp);
    switch (n.op) {
      case 'plus': {
        a = a.flatMap(u => (u.t === 'op' && u.op === 'plus' ? u.args : [u])).filter(u => !(isNum(u) && nv(u) === 0));
        const c = a.filter(isNum).reduce((s, u) => s + nv(u), 0), rest = a.filter(u => !isNum(u));
        const all = c ? [...rest, N_(c)] : rest; return all.length === 0 ? N_(0) : all.length === 1 ? all[0] : op('plus', ...all);
      }
      case 'minus': if (a.length === 1) return simp(op('neg', a[0]));
        if (isNum(a[1]) && nv(a[1]) === 0) return a[0]; if (isNum(a[0]) && nv(a[0]) === 0) return simp(op('neg', a[1]));
        if (isNum(a[0]) && isNum(a[1])) return N_(nv(a[0]) - nv(a[1])); if (JSON.stringify(a[0]) === JSON.stringify(a[1])) return N_(0); return op('minus', ...a);
      case 'neg': if (isNum(a[0])) return N_(-nv(a[0])); if (a[0].t === 'op' && a[0].op === 'neg') return a[0].args[0]; return op('neg', a[0]);
      case 'mult': case 'scale': {
        a = a.flatMap(u => (u.t === 'op' && (u.op === 'mult' || u.op === 'scale') ? u.args : [u]));
        let neg = false; a = a.map(u => { if (u.t === 'op' && u.op === 'neg') { neg = !neg; return u.args[0]; } return u; });
        if (a.some(u => isNum(u) && nv(u) === 0)) return N_(0);
        const c = a.filter(isNum).reduce((s, u) => s * nv(u), 1) * (neg ? -1 : 1), rest = a.filter(u => !isNum(u));
        if (!rest.length) return N_(c);
        const body = rest.length === 1 ? rest[0] : op('mult', ...rest);
        return c === 1 ? body : c === -1 ? op('neg', body) : op('mult', N_(c), ...rest);
      }
      case 'div': if (isNum(a[0]) && nv(a[0]) === 0) return N_(0); if (isNum(a[1]) && nv(a[1]) === 1) return a[0];
        if (isNum(a[0]) && isNum(a[1]) && Number.isInteger(nv(a[0]) / nv(a[1]))) return N_(nv(a[0]) / nv(a[1]));
        if (JSON.stringify(a[0]) === JSON.stringify(a[1])) return N_(1); return op('div', ...a);
      case 'pow': if (isNum(a[1]) && nv(a[1]) === 1) return a[0]; if (isNum(a[1]) && nv(a[1]) === 0) return N_(1);
        if (isNum(a[0]) && isNum(a[1])) return N_(Math.pow(nv(a[0]), nv(a[1])));
        if (a[0].t === 'op' && a[0].op === 'pow' && isNum(a[0].args[1]) && isNum(a[1])) return op('pow', a[0].args[0], N_(nv(a[0].args[1]) * nv(a[1])));
        return op('pow', ...a);
    }
    return { ...n, args: a };
  }
  const simplify = n => { let s = n, k = 0; for (; k < 12; k++) { const t = simp(s); if (JSON.stringify(t) === JSON.stringify(s)) break; s = t; } return s; };
  // ---- computer algebra (expand, factor, solve, integrate, limit) through nerdamer, loaded on first use
  const CAS_FN = new Set(['expand', 'factor', 'solve', 'integrate', 'limit']);
  const CAS_CACHE = new Map();
  function casStr(n, names) {
    const r = x => casStr(x, names), w = x => '(' + r(x) + ')';
    switch (n.t) {
      case 'num': return n.v;
      case 'parens': return w(n.e);
      case 'imag': return '(' + n.v + '*i)';
      case 'id': {
        if (!n.sub && n.base === 'π') return 'pi';
        if (!n.sub && n.base === 'e') return 'e';
        const k = idKey(n.base, n.sub); if (!names.has(k)) names.set(k, { tok: 'v' + names.size + 'q', id: n }); return names.get(k).tok;
      }
      case 'op': {
        const a = n.args, B = { plus: '+', minus: '-', mult: '*', scale: '*', div: '/', pow: '^' }[n.op];
        if (B) return w(a[0]) + B + w(a[1]);
        if (n.op === 'neg') return '-' + w(a[0]);
        if (n.op === 'absval') return 'abs(' + r(a[0]) + ')';
        if (n.op === 'nthRoot') return a[0].t === 'ph' ? 'sqrt(' + r(a[1]) + ')' : w(a[1]) + '^(1/' + w(a[0]) + ')';
        if (n.op === 'equal') return r(a[0]) + '=' + r(a[1]);
        break;
      }
      case 'call': {
        const f = n.fn.sub ? null : ({ ln: 'log', log: 'log10' })[n.fn.base] || n.fn.base;
        if (f && /^[A-Za-z][A-Za-z0-9]*$/.test(f)) return f + '(' + n.args.map(r).join(',') + ')';
        break;
      }
    }
    throw new CalcError('Simbolic: nu știu să tratez „' + toText(n) + '”');
  }
  function casBack(str, names) {
    let t = String(str);
    for (const { tok, id } of names.values()) t = t.split(tok).join(idText(id.base, id.sub).replace(/\u0001/g, '.'));
    t = t.replace(/\blog10\(/g, '\u0002(').replace(/\blog\(/g, 'ln(').replace(/\u0002\(/g, 'log(').replace(/\bpi\b/g, 'π');
    t = t.replace(/(\d+)\/(\d+)/g, (m, a, b) => (Math.abs(+a / +b) < 1e-12 ? '0' : m)).replace(/(^|[^A-Za-z0-9_.])i(?![A-Za-z0-9_])/g, '$11j').replace(/([+-])0(?![\d.\/^*])/g, '').replace(/\((-?\d+)\/(\d+)\)\*1j/g, (m, p, q) => String(+p / +q) + 'j');
    if (/^\[.*\]$/.test(t)) { const inner = t.slice(1, -1).trim(); if (!inner) throw new CalcError('Nu există soluție'); t = '[' + inner.split(',').join('; ') + ']'; }
    return unwrap(parse(t));
  }
  function casEval(n) {
    const f = n.fn.base, a = n.args, names = new Map();
    let key, run;
    const v = i => { if (!a[i] || a[i].t !== 'id') throw new CalcError(`${f}: argumentul ${i + 1} este variabila`); return casStr(a[i], names); };
    if (f === 'expand' || f === 'factor') { const e = casStr(a[0], names); key = f + '(' + e + ')'; run = N => N(key).toString(); }
    else if (f === 'solve') { const e = casStr(a[0], names), x = v(1); key = 'solve|' + e + '|' + x; run = N => N.solve(e.includes('=') ? e : e + '=0', x).toString(); }
    else if (f === 'integrate') { const e = casStr(a[0], names), x = v(1); if (a.length >= 4) { const lo = casStr(a[2], names), hi = casStr(a[3], names); key = `defint(${e},${lo},${hi},${x})`; } else key = `integrate(${e},${x})`; run = N => N(key).toString(); }
    else if (f === 'limit') { const e = casStr(a[0], names), x = v(1), to = a[2] ? casStr(a[2], names) : '0'; key = `limit(${e},${x},${to})`; run = N => N(key).toString(); }
    if (!CAS_CACHE.has(key)) {
      const N = globalThis.nerdamer;
      if (!N) { if (!MC.loadCas) throw new CalcError('Motorul simbolic nu este disponibil'); MC.loadCas().then(() => MC.onScriptDone && MC.onScriptDone(), () => {}); throw new CalcError('Se încarcă motorul simbolic…'); }
      try { CAS_CACHE.set(key, { v: run(N) }); } catch (e) { CAS_CACHE.set(key, { err: e.message || String(e) }); }
    }
    const res = CAS_CACHE.get(key); if (res.err) throw new CalcError(f + ': ' + res.err);
    if (/integrate\(/.test(res.v) || /limit\(/.test(res.v)) throw new CalcError(f + ': nu am găsit o formă închisă');
    return casBack(res.v, names);
  }
  function symEval(n) {
    if (!n || typeof n !== 'object') return n;
    if (n.t === 'call' && !n.fn.sub && CAS_FN.has(n.fn.base) && n.args.length) return casEval({ ...n, args: n.args.map((x, i) => (i ? x : symEval(x))) });
    if (n.t === 'call' && n.fn.base === 'diff' && !n.fn.sub && n.args.length >= 2) {
      let e = symEval(n.args[0]); const x = n.args[1]; if (x.t !== 'id') throw new CalcError('diff(expresie, variabilă[, ordin])');
      const k = n.args[2] ? parseInt(n.args[2].v) : 1; for (let i = 0; i < k; i++) e = simplify(dAst(e, x)); return e;
    }
    if (n.t === 'call' && n.fn.base === 'simplify' && n.args.length === 1) return simplify(symEval(n.args[0]));
    if (n.args) return { ...n, args: n.args.map(symEval) };
    if (n.t === 'parens') return { ...n, e: symEval(n.e) };
    return n;
  }
  function tidy(n) { // a + -b → a − b, x^(-k) → 1/x^k, (1/y)·b → b/y  (simplify leaves + and · n-ary)
    if (!n || typeof n !== 'object') return n;
    if (n.t === 'parens') return { ...n, e: tidy(n.e) };
    if (n.t === 'matrix' && n.cells) return { ...n, cells: n.cells.map(tidy) };
    if (!n.args) return n;
    const a = n.args.map(tidy);
    const negOf = u => (u.t === 'op' && u.op === 'neg' ? u.args[0] : u.t === 'num' && nv(u) < 0 ? { t: 'num', v: String(-nv(u)) } : null);
    const chain = (op, xs) => xs.reduce((p, q) => ({ t: 'op', op, args: [p, q] }));
    if (n.op === 'plus') {
      const pos = a.filter(u => !negOf(u)), neg = a.filter(u => negOf(u)).map(negOf);
      if (!neg.length) return { ...n, args: a };
      let out = pos.length ? chain('plus', pos) : { t: 'op', op: 'neg', args: [neg.shift()] };
      for (const u of neg) out = { t: 'op', op: 'minus', args: [out, u] };
      return out;
    }
    if (n.op === 'pow') { const k = negOf(a[1]); if (k) return { t: 'op', op: 'div', args: [{ t: 'num', v: '1' }, nv(k) === 1 ? a[0] : { t: 'op', op: 'pow', args: [a[0], k] }] }; }
    if (n.op === 'mult') {
      const ni = a.findIndex(u => u.t === 'op' && u.op === 'neg'); if (ni >= 0) return { t: 'op', op: 'neg', args: [tidy({ ...n, args: a.map((u, i) => (i === ni ? u.args[0] : u)) })] };
      const inv = u => (u.t === 'op' && u.op === 'div' && u.args[0].t === 'num' && nv(u.args[0]) === 1 ? u.args[1] : null);
      const dens = a.map(inv).filter(Boolean);
      if (dens.length) { const num = a.filter(u => !inv(u)); return { t: 'op', op: 'div', args: [num.length ? chain('mult', num) : { t: 'num', v: '1' }, chain('mult', dens)] }; }
    }
    if (n.op === 'neg' && a[0].t === 'op' && a[0].op === 'neg') return a[0].args[0];
    return { ...n, args: a };
  }
  function addParens(n) { // put parentheses back where printing needs them
    if (!n || typeof n !== 'object' || !n.args) return n;
    const a = n.args.map(addParens);
    const low = u => u.t === 'op' && (u.op === 'plus' || u.op === 'minus');
    if (n.op === 'mult' || n.op === 'neg') return { ...n, args: a.map(u => (low(u) ? { t: 'parens', e: u } : u)) };
    if (n.op === 'pow') return { ...n, args: a.map((u, i) => (!i && (u.t === 'op' || (u.t === 'num' && nv(u) < 0)) ? { t: 'parens', e: u } : u)) };
    return { ...n, args: a };
  }
  function numDeriv(args, env) {
    if (args.length < 2 || args[1].t !== 'id') throw new CalcError('deriv(expresie, variabilă)');
    const key = idKey(args[1].base, args[1].sub), x0 = num(evaluate(args[1], env), 'deriv');
    const sc = { ...env, vars: new Map(env.vars) }; const h = 1e-5 * Math.max(1, Math.abs(x0.v));
    const f = v => { sc.vars.set(key, Q(v, x0.d)); return num(evaluate(args[0], sc), 'deriv'); };
    const a = f(x0.v + h), b = f(x0.v - h), a2 = f(x0.v + 2 * h), b2 = f(x0.v - 2 * h);
    return Q((8 * (a.v - b.v) - (a2.v - b2.v)) / (12 * h), dimSub(a.d, x0.d));
  }
  function numIntegral(args, env) {
    if (args.length !== 4 || args[1].t !== 'id') throw new CalcError('integral(expresie, variabilă, a, b)');
    const key = idKey(args[1].base, args[1].sub), A = num(evaluate(args[2], env), 'integral'), B = num(evaluate(args[3], env), 'integral');
    if (!dimEq(A.d, B.d)) throw new CalcError('Limitele integralei au unități diferite');
    const sc = { ...env, vars: new Map(env.vars) }; let d = null;
    const f = v => { sc.vars.set(key, Q(v, A.d)); const q = num(evaluate(args[0], sc), 'integral'); d = q.d; return q.v; };
    let calls = 0;
    const simpson = (a, b, fa, fm, fb) => (b - a) / 6 * (fa + 4 * fm + fb);
    const rec = (a, b, fa, fm, fb, whole, eps, depth) => {
      const m = (a + b) / 2, lm = (a + m) / 2, rm = (m + b) / 2, flm = f(lm), frm = f(rm); calls += 2;
      const left = simpson(a, m, fa, flm, fm), right = simpson(m, b, fm, frm, fb);
      if (depth <= 0 || calls > 2e5 || Math.abs(left + right - whole) <= 15 * eps) return left + right + (left + right - whole) / 15;
      return rec(a, m, fa, flm, fm, left, eps / 2, depth - 1) + rec(m, b, fm, frm, fb, right, eps / 2, depth - 1);
    };
    const fa = f(A.v), fb = f(B.v), fm = f((A.v + B.v) / 2);
    const v = rec(A.v, B.v, fa, fm, fb, simpson(A.v, B.v, fa, fm, fb), 1e-10 * Math.max(1, Math.abs(fa) + Math.abs(fb) + Math.abs(fm)), 40);
    if (!isFinite(v)) throw new CalcError('Integrala nu converge');
    return Q(v, dimAdd(d, A.d));
  }
  function vectorize(e, env) {
    if (e.t === 'parens') return vectorize(e.e, env);
    const elem = (e.t === 'op' && VEC_OPS.has(e.op)) || e.t === 'call';
    if (!elem) return evaluate(e, env);
    const args = e.args.map(x => (x.t === 'ph' ? null : vectorize(x, env)));
    const ms = args.filter(isM);
    const rebuild = vals => ({ ...e, args: e.args.map((x, k) => (args[k] === null ? x : { t: 'val', v: vals[k] })) });
    if (!ms.length) return evaluate(rebuild(args), env);
    const n = ms[0].data.length; if (ms.some(m => m.data.length !== n)) throw new CalcError('Vectorii au lungimi diferite');
    const out = range(n).map(i => evaluate(rebuild(args.map(a => (isM(a) ? a.data[i] : a))), env));
    return M(ms[0].rows, ms[0].cols, out);
  }


  // ------------------------------------------------------------ programs
  class Signal { constructor(kind, value) { this.kind = kind; this.value = value; } }
  const truthy = v => { if (!isQ(v)) throw new CalcError('Condiția trebuie să fie un scalar'); return v.v !== 0; };
  function runProgram(body, env) {
    const scope = { ...env, vars: new Map(env.vars) };
    try { const v = execBlock(body, scope); if (v === undefined) throw new CalcError('Programul nu întoarce nicio valoare'); return v; }
    catch (e) { if (e instanceof Signal) { if (e.kind === 'return') return e.value; throw new CalcError(`${e.kind} în afara unei bucle`); } throw e; }
  }
  function execBlock(stmts, sc) {
    let last;
    for (const st of stmts) {
      switch (st.t) {
        case 'local': last = evaluate(st.e, sc); sc.vars.set(idKey(st.lhs.base, st.lhs.sub), last); break;
        case 'ilocal': last = assignIndexed(st.lhs, st.e, sc); break;
        case 'if': if (truthy(evaluate(st.cond, sc))) last = execBlock(st.then, sc); else if (st.else) last = execBlock(st.else, sc); break;
        case 'for': {
          const it = evaluate(st.iter, sc); const items = isM(it) ? it.data : [it];
          const k = idKey(st.v.base, st.v.sub);
          for (const q of items) {
            sc.vars.set(k, q);
            try { last = execBlock(st.body, sc); } catch (e) { if (e instanceof Signal && e.kind === 'break') break; if (e instanceof Signal && e.kind === 'continue') continue; throw e; }
          }
          break;
        }
        case 'while': {
          let guard = 0;
          while (truthy(evaluate(st.cond, sc))) {
            if (++guard > 1e6) throw new CalcError('Bucla while nu se termină');
            try { last = execBlock(st.body, sc); } catch (e) { if (e instanceof Signal && e.kind === 'break') break; if (e instanceof Signal && e.kind === 'continue') continue; throw e; }
          }
          break;
        }
        case 'return': throw new Signal('return', evaluate(st.e, sc));
        case 'break': throw new Signal('break');
        case 'continue': throw new Signal('continue');
        case 'expr': last = evaluate(st.e, sc); break;
      }
    }
    return last;
  }

  // ------------------------------------------------------------ solvers
  function lm(resid, u0, maxIt = 200) { // Levenberg-Marquardt on plain numbers
    let u = u0.slice(), r = resid(u), lam = 1e-3;
    const nrm = v => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    for (let it = 0; it < maxIt && nrm(r) > 1e-12; it++) {
      const n = u.length, m = r.length, J = [];
      for (let j = 0; j < n; j++) { const h = 1e-7 * Math.max(Math.abs(u[j]), 1e-3); const up = u.slice(); up[j] += h; const rp = resid(up); for (let i = 0; i < m; i++) (J[i] = J[i] || [])[j] = (rp[i] - r[i]) / h; }
      const A = [], g = [];
      for (let a = 0; a < n; a++) { g[a] = 0; for (let i = 0; i < m; i++) g[a] += J[i][a] * r[i]; for (let b = 0; b < n; b++) { let s = 0; for (let i = 0; i < m; i++) s += J[i][a] * J[i][b]; A[a * n + b] = s; } }
      let improved = false;
      for (let tries = 0; tries < 12; tries++) {
        const Al = A.slice(); for (let a = 0; a < n; a++) Al[a * n + a] += lam * (A[a * n + a] || 1);
        let du; try { du = solveLinear(Al, g.map(x => -x), n); } catch (e) { lam *= 10; continue; }
        const un = u.map((x, i) => x + du[i]); const rn = resid(un);
        if (rn.every(isFinite) && nrm(rn) < nrm(r)) { u = un; r = rn; lam = Math.max(lam / 5, 1e-12); improved = true; break; }
        lam *= 10;
      }
      if (!improved) break;
    }
    return { u, err: nrm(r) };
  }
  function cmpResidual(c, env, rel) {
    if (c.args[0].t === 'op' && CMP_TEX[c.args[0].op]) {
      const inner = c.args[0];
      return [...cmpResidual(inner, env, rel), ...cmpResidual({ t: 'op', op: c.op, args: [inner.args[1], c.args[1]] }, env, rel)];
    }
    const l = evaluate(c.args[0], env), r = evaluate(c.args[1], env);
    const L = flat([l]), R = flat([r]);
    return L.map((x, i) => {
      const y = R[i] || R[0]; if (!dimEq(x.d, y.d)) throw new CalcError('Unități diferite într-o ecuație');
      const sc = Math.max(Math.abs(x.v), Math.abs(y.v), 1e-300);
      const d = (x.v - y.v) / (rel || sc > 1 ? sc : 1);
      switch (c.op) {
        case 'equal': return d;
        case 'lessThan': case 'lessOrEqual': return Math.max(0, d);
        case 'greaterThan': case 'greaterOrEqual': return Math.max(0, -d);
        default: return 0;
      }
    });
  }
  function solveFor(varNodes, env, residFn) {
    const keys = varNodes.map(v => { if (v.t !== 'id') throw new CalcError('Necunoscutele trebuie să fie nume'); return idKey(v.base, v.sub); });
    const guess = keys.map((k, i) => { const g = env.vars.get(k); if (!g || !isQ(g)) throw new CalcError(`Dă o valoare de pornire pentru ${idText(varNodes[i].base, varNodes[i].sub)}`); return g; });
    const sc = { ...env, vars: new Map(env.vars) };
    const resid = u => { keys.forEach((k, i) => sc.vars.set(k, Q(u[i], guess[i].d))); try { return residFn(sc); } catch (e) { if (e instanceof CalcError) return residFn.size ? Array(residFn.size).fill(1e30) : [1e30]; throw e; } };
    const res = lm(resid, guess.map(g => g.v));
    return { values: res.u.map((v, i) => Q(v, guess[i].d)), err: res.err };
  }
  const SPECIAL = {
    if: (args, env) => { if (args.length !== 3) throw new CalcError('if(condiție, da, nu)'); return truthy(evaluate(args[0], env)) ? evaluate(args[1], env) : evaluate(args[2], env); },
    root: (args, env, name) => {
      if (args.length !== 2 && args.length !== 4) throw new CalcError('root(expresie, x) sau root(expresie, x, a, b)');
      const v = args[1]; if (v.t !== 'id') throw new CalcError('Al doilea argument din root trebuie să fie variabila');
      const key = idKey(v.base, v.sub);
      const sc = { ...env, vars: new Map(env.vars) };
      if (args.length === 4) {
        let a = num(evaluate(args[2], env), name), b = num(evaluate(args[3], env), name);
        const f = x => { sc.vars.set(key, Q(x, a.d)); const r = num(evaluate(args[0], sc), name); return r.v; };
        let fa = f(a.v), fb = f(b.v), lo = a.v, hi = b.v;
        if (fa * fb > 0) throw new CalcError('root: funcția nu schimbă semnul între a și b');
        for (let i = 0; i < 200 && Math.abs(hi - lo) > 1e-15 * Math.max(1, Math.abs(lo)); i++) {
          let m = (lo * fb - hi * fa) / (fb - fa); if (!(m > Math.min(lo, hi) && m < Math.max(lo, hi)) || i % 3 === 2) m = (lo + hi) / 2;
          const fm = f(m); if (fm === 0) { lo = hi = m; break; }
          if (fm * fa < 0) { hi = m; fb = fm; } else { lo = m; fa = fm; }
        }
        return Q((lo + hi) / 2, a.d);
      }
      const out = solveFor([v], env, s => { const r = num(evaluate(args[0], s), name); return [r.v]; });
      if (!(out.err < 1e-6)) throw new CalcError('root nu a găsit o soluție; încearcă altă valoare de pornire');
      return out.values[0];
    },
    READFILE: () => { throw new CalcError('READFILE citește un fișier de pe disc; nu este disponibil încă'); },
    slider: (args, env) => { if (args.length !== 4) throw new CalcError('slider(min, max, pas, valoare)'); const [lo, hi, , v] = args.map(a => evaluate(a, env)); num(v, 'slider'); if (!dimEq(lo.d, v.d) || !dimEq(hi.d, v.d)) throw new CalcError('slider: aceeași unitate peste tot'); return v; },
    checkbox: (args, env) => Q(truthy(evaluate(args[0], env)) ? 1 : 0),
    textbox: (args, env) => { const v = evaluate(args[0], env); if (!v || v.k !== 's') throw new CalcError('textbox("text")'); return v; },
    deriv: (args, env) => numDeriv(args, env),
    integral: (args, env) => numIntegral(args, env),
    diff: () => { throw new CalcError('diff este simbolic: scrie diff(f(x), x) →'); },
    js: (args, env) => runJS(args, env),
    python: (args, env) => runPy(args, env),
    READEXCEL: (args, env) => readExt(args, env, 'READEXCEL'),
    READFILE: (args, env) => readExt(args, env, 'READFILE'),
    READCSV: (args, env) => readExt(args, env, 'READCSV'),
    rkfixed: (args, env) => { const o = odeArgs(args, env, 'rkfixed'); return odeTable(o, (x, y, h) => rk4(o.f, x, y, h)); },
    Rkadapt: (args, env) => { const o = odeArgs(args, env, 'Rkadapt'); return odeTable(o, (x, y, h) => rk45(o.f, x, y, x + h, 1e-9)); },
    rkadapt: (args, env) => { const o = odeArgs(args, env, 'rkadapt'); return odeTable(o, (x, y, h) => rk45(o.f, x, y, x + h, 1e-9)); },
    Find: (args, env) => findImpl(args, env, true),
    find: (args, env) => findImpl(args, env, true),
    Minerr: (args, env) => findImpl(args, env, false),
    minerr: (args, env) => findImpl(args, env, false),
    minimize: (args, env) => optimize(args, env, 1),
    maximize: (args, env) => optimize(args, env, -1),
    Minimize: (args, env) => optimize(args, env, 1),
    Maximize: (args, env) => optimize(args, env, -1),
  };
  function callFn(fv, args, env, name) {
    if (!isF(fv)) throw new CalcError(`${name}: ultimul argument trebuie să fie o funcție D(x, y)`);
    if (fv.params.length !== args.length) throw new CalcError(`${name}: funcția trebuie să primească ${args.length} argumente`);
    const vars = new Map(fv.scope); fv.params.forEach((p, i) => vars.set(idKey(p.base, p.sub), args[i]));
    return evaluate(fv.body, { ...env, vars, given: fv.given || env.given });
  }
  function odeArgs(args, env, name) {
    if (args.length !== 5) throw new CalcError(`${name}(y0, x1, x2, n, D)`);
    const y0 = toM(evaluate(args[0], env)).data.map(q => dimless(q, name));
    const [x1, x2, npts] = args.slice(1, 4).map(a => dimless(evaluate(a, env), name));
    const fv = evaluate(args[4], env);
    const f = (x, y) => { const r = callFn(fv, [Q(x), M(y.length, 1, y.map(v => Q(v)))], env, name); const d = isM(r) ? r.data.map(q => dimless(q, name)) : [dimless(r, name)]; if (d.length !== y.length) throw new CalcError(`${name}: D întoarce ${d.length} valori, y are ${y.length}`); return d; };
    if (!(npts >= 1 && npts <= 1e5)) throw new CalcError(`${name}: numărul de pași trebuie să fie între 1 și 100000`);
    return { y0, x1, x2, n: Math.round(npts), f };
  }
  const rk4 = (f, x, y, h) => { const k1 = f(x, y), k2 = f(x + h / 2, y.map((v, i) => v + h / 2 * k1[i])), k3 = f(x + h / 2, y.map((v, i) => v + h / 2 * k2[i])), k4 = f(x + h, y.map((v, i) => v + h * k3[i])); return y.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); };
  function rk45(f, x, y, x2, tol) { // Dormand-Prince, adaptive
    const a = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
    const c = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1], b4 = [5179 / 57600, 0, 7571 / 16695, 393 / 640, -92097 / 339200, 187 / 2100, 1 / 40];
    let h = (x2 - x) / 10, guard = 0;
    while ((x2 - x) * Math.sign(h) > 1e-14 * Math.max(1, Math.abs(x2))) {
      if (++guard > 200000) throw new CalcError('Ecuația diferențială nu converge (sistem prea rigid)');
      if ((x + h - x2) * Math.sign(h) > 0) h = x2 - x;
      const k = [];
      for (let s = 0; s < 7; s++) k.push(f(x + c[s] * h, y.map((v, i) => v + h * a[s].reduce((t, aj, j) => t + aj * k[j][i], 0))));
      const y5 = y.map((v, i) => v + h * a[6].reduce((t, aj, j) => t + aj * k[j][i], 0));
      const y4 = y.map((v, i) => v + h * b4.reduce((t, bj, j) => t + bj * k[j][i], 0));
      const err = Math.max(...y5.map((v, i) => Math.abs(v - y4[i]) / (tol + tol * Math.max(Math.abs(v), Math.abs(y[i])))));
      if (err <= 1 || Math.abs(h) < 1e-12) { x += h; y = y5; }
      h *= Math.min(5, Math.max(0.2, 0.9 * Math.pow(err || 1e-10, -0.2)));
    }
    return y;
  }
  function odeTable(o, step) {
    const rows = []; let y = o.y0.slice(); const h = (o.x2 - o.x1) / o.n;
    for (let k = 0; k <= o.n; k++) { const x = o.x1 + k * h; rows.push([x, ...y]); if (k < o.n) y = step(x, y, h); }
    return M(rows.length, o.y0.length + 1, rows.flat().map(v => Q(v)));
  }
  function fftc(re, im, inv) {
    const n = re.length; if (n & (n - 1)) throw new CalcError('FFT: numărul de valori trebuie să fie o putere a lui 2');
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = 2 * PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  }
  const cplxVec = (v, n) => { const m = toM(v); return { re: m.data.map(q => num(q, n).v), im: m.data.map(q => q.im || 0) }; };
  Object.assign(FUNCS, {
    cfft: (a, n) => { const { re, im } = cplxVec(a[0], n); fftc(re, im, false); const s = 1 / Math.sqrt(re.length); return M(re.length, 1, re.map((r, i) => C(r * s, im[i] * s))); },
    icfft: (a, n) => { const { re, im } = cplxVec(a[0], n); fftc(re, im, true); const s = 1 / Math.sqrt(re.length); return M(re.length, 1, re.map((r, i) => C(r * s, Math.abs(im[i] * s) < 1e-13 * Math.max(1, Math.abs(r * s)) ? 0 : im[i] * s))); },
    fft: (a, n) => { const { re, im } = cplxVec(a[0], n); if (im.some(x => x)) throw new CalcError('fft primește valori reale; folosește cfft'); fftc(re, im, false); const s = 1 / Math.sqrt(re.length), h = re.length / 2 + 1; return M(h, 1, re.slice(0, h).map((r, i) => C(r * s, im[i] * s))); },
    ifft: (a, n) => { const m = toM(a[0]); const h = m.data.length, N = 2 * (h - 1); const re = [], im = []; for (let i = 0; i < N; i++) { const q = i < h ? m.data[i] : m.data[N - i]; re.push(q.v); im.push(i < h ? (q.im || 0) : -(q.im || 0)); } fftc(re, im, true); const s = 1 / Math.sqrt(N); return M(N, 1, re.map(r => Q(r * s))); },
  });
  // ---------------------------------------------------------- scripts (JS / Python)
  const SCRIPT_CACHE = new Map(), PY = { st: null, pending: new Map() };
  function toHost(v) {
    if (v == null) return null;
    if (v.k === 's') return v.v;
    if (isQ(v)) return v.im ? { re: v.v, im: v.im } : v.v;
    if (isM(v)) {
      const cell = q => (isM(q) ? toHost(q) : q && q.k === 's' ? q.v : q.im ? { re: q.v, im: q.im } : q.v);
      if (v.cols === 1) return v.data.map(cell);
      const out = []; for (let i = 0; i < v.rows; i++) out.push(v.data.slice(i * v.cols, (i + 1) * v.cols).map(cell)); return out;
    }
    if (isF(v)) throw new CalcError('Scripturile primesc valori, nu funcții');
    return null;
  }
  function fromHost(x, name) {
    if (x && typeof x.toJs === 'function') { const y = x.toJs({ create_proxies: false }); x.destroy && x.destroy(); x = y; }
    if (ArrayBuffer.isView(x)) x = Array.from(x);
    if (x instanceof Map) x = Object.fromEntries(x);
    if (typeof x === 'number') { if (!isFinite(x)) throw new CalcError(`${name}: rezultatul nu este un număr finit`); return Q(x); }
    if (typeof x === 'bigint') return Q(Number(x));
    if (typeof x === 'boolean') return Q(x ? 1 : 0);
    if (typeof x === 'string') return { k: 's', v: x };
    if (x && typeof x === 'object' && !Array.isArray(x) && 're' in x) return C(+x.re, +x.im || 0);
    if (Array.isArray(x)) {
      x = x.map(e => (ArrayBuffer.isView(e) ? Array.from(e) : e));
      if (!x.length) throw new CalcError(`${name}: lista rezultată este goală`);
      if (x.every(Array.isArray)) {
        const cols = Math.max(...x.map(r => r.length)), data = [];
        for (const r of x) for (let j = 0; j < cols; j++) data.push(j < r.length ? fromHost(r[j], name) : Q(0));
        return M(x.length, cols, data);
      }
      return M(x.length, 1, x.map(e => fromHost(e, name)));
    }
    if (x == null) throw new CalcError(`${name}: scriptul nu a întors nimic (folosește return în JS sau ultima expresie în Python)`);
    throw new CalcError(`${name}: nu știu să transform rezultatul (${typeof x})`);
  }
  function scriptArgs(args, env, name) {
    if (!args.length) throw new CalcError(`${name}("cod", intrări…)`);
    const c = evaluate(args[0], env); if (!c || c.k !== 's') throw new CalcError(`${name}: primul argument este codul, între ghilimele`);
    if (env.trustScripts === false) throw new CalcError('Scripturile din acest fișier sunt oprite. Apasă „Permite scripturile” sus pe foaie.');
    const names = [], vals = [];
    args.slice(1).forEach((a, i) => { names.push(a.t === 'id' && !a.sub && /^[A-Za-z_][A-Za-z0-9_]*$/.test(a.base) ? a.base : 'in' + (i + 1)); vals.push(toHost(evaluate(a, env))); });
    return { code: c.v, names, vals };
  }
  function runJS(args, env) {
    const { code, names, vals } = scriptArgs(args, env, 'js');
    const ck = 'js\u0001' + code + '\u0001' + names.join(',');
    let fn = SCRIPT_CACHE.get(ck);
    if (!fn) {
      try { fn = new Function(...names, 'in_', '"use strict";return (' + code + '\n);'); }
      catch (e) { try { fn = new Function(...names, 'in_', '"use strict";' + code); } catch (e2) { throw new CalcError('js: ' + e2.message); } }
      SCRIPT_CACHE.set(ck, fn);
    }
    let out; try { out = fn(...vals, vals); } catch (e) { throw new CalcError('js: ' + (e && e.message || e)); }
    return fromHost(out, 'js');
  }
  function runPy(args, env) {
    const { code, names, vals } = scriptArgs(args, env, 'python');
    const key = JSON.stringify([code, names, vals]);
    if (SCRIPT_CACHE.has('py\u0001' + key)) { const r = SCRIPT_CACHE.get('py\u0001' + key); if (r.err) throw new CalcError('python: ' + r.err); return fromHost(r.v, 'python'); }
    if (!MC.loadPython) throw new CalcError('Python rulează doar în aplicație, în browser');
    if (!PY.pending.has(key)) {
      PY.pending.set(key, MC.loadPython().then(async py => {
        try { await py.loadPackagesFromImports(code); } catch (e) { /* run anyway; the import error will show */ }
        const g = py.globals.get('dict')();
        names.forEach((n, i) => g.set(n, py.toPy(vals[i])));
        g.set('inputs', py.toPy(vals));
        let v = py.runPython(code, { globals: g });
        if (v === undefined && g.has('result')) v = g.get('result');
        if (v && typeof v.toJs === 'function') { const y = v.toJs({ dict_converter: Object.fromEntries }); v.destroy(); v = y; }
        g.destroy();
        SCRIPT_CACHE.set('py\u0001' + key, { v });
      }).catch(e => { SCRIPT_CACHE.set('py\u0001' + key, { err: String(e && e.message || e).split('\n').filter(Boolean).slice(-1)[0] }); })
        .finally(() => { PY.pending.delete(key); MC.onScriptDone && MC.onScriptDone(); }));
    }
    throw new CalcError(MC.pythonReady ? 'Python calculează…' : 'Se încarcă Python (prima dată durează câteva secunde)…');
  }
  function readExt(args, env, name) {
    if (!args.length) throw new CalcError(`${name}("fișier.xlsx", "Sheet1!A1:C10")`);
    const p = evaluate(args[0], env); if (!p || p.k !== 's') throw new CalcError(`${name}: primul argument este numele fișierului, între ghilimele`);
    const file = p.v.split(/[\\/]/).pop(), key = file.toLowerCase();
    const f = env.files && env.files.get(key);
    if (!f) throw new CalcError(`Lipsește fișierul „${file}”. Apasă „Alege fișierul” din bara de sus a foii.`);
    if (!f.book) { if (!MC.loadExcel) throw new CalcError('Cititorul Excel nu s-a încărcat'); try { f.book = MC.loadExcel(f.bytes); } catch (e) { throw new CalcError(`${file}: ${e.message}`); } }
    const rg = args[1] ? evaluate(args[1], env) : null;
    if (rg && rg.k !== 's') throw new CalcError(`${name}: domeniul se scrie între ghilimele, de exemplu "Sheet1!A1:C10"`);
    return f.book.value.get(rg ? rg.v : null, true);
  }
  function findImpl(args, env, strict) {
    if (!env.given || !env.given.length) throw new CalcError('Find cere un bloc „given” cu ecuații (==) deasupra');
    const cons = env.given;
    const out = solveFor(args, env, s => cons.flatMap(c => cmpResidual(c, s)));
    if (strict && !(out.err < 1e-6)) throw new CalcError('Nu am găsit o soluție; schimbă valorile de pornire');
    return out.values.length === 1 ? out.values[0] : M(out.values.length, 1, out.values);
  }
  function optimize(args, env, sign) {
    const f = args[0]; if (f.t !== 'id') throw new CalcError('Primul argument este numele funcției');
    const fn = env.vars.get(idKey(f.base, f.sub)); if (!isF(fn)) throw new CalcError(`${idText(f.base, f.sub)} nu este o funcție`);
    const vars = args.slice(1);
    const call = { t: 'call', fn: f, args: vars };
    const cons = env.given || [];
    // Nelder-Mead with penalty for constraints
    const keys = vars.map(v => idKey(v.base, v.sub));
    const g0 = keys.map((k, i) => { const g = env.vars.get(k); if (!g || !isQ(g)) throw new CalcError(`Dă o valoare de pornire pentru ${idText(vars[i].base, vars[i].sub)}`); return g; });
    const sc = { ...env, vars: new Map(env.vars) };
    let W = 1e2;
    const F = u => { keys.forEach((k, i) => sc.vars.set(k, Q(u[i], g0[i].d))); try { const v = num(evaluate(call, sc), 'optimizare').v * sign; const pen = cons.flatMap(c => cmpResidual(c, sc, true)).reduce((s, x) => s + x * x, 0); return v + W * pen * (1 + Math.abs(v)); } catch (e) { return 1e300; } };
    const n = keys.length; let best = g0.map(g => g.v);
    for (let pass = 0; pass < 6; pass++, W *= 100) best = nelder(F, best, n, pass ? 0.02 : 0.1);
    const out = best.map((v, i) => Q(v, g0[i].d));
    return out.length === 1 ? out[0] : M(out.length, 1, out);
  }
  function nelder(F, x0, n, step) {
    let P = [x0.slice()];
    for (let i = 0; i < n; i++) { const p = x0.slice(); p[i] = p[i] ? p[i] * (1 + step) : step; P.push(p); }
    let V = P.map(F);
    for (let it = 0; it < 4000; it++) {
      const ord = range(n + 1).sort((a, b) => V[a] - V[b]); P = ord.map(i => P[i]); V = ord.map(i => V[i]);
      if (Math.abs(V[n] - V[0]) < 1e-13 * (1 + Math.abs(V[0])) && it > 50) break;
      const c = range(n).map(j => P.slice(0, n).reduce((s, p) => s + p[j], 0) / n);
      const xr = c.map((x, j) => x + (x - P[n][j])), fr = F(xr);
      if (fr < V[0]) { const xe = c.map((x, j) => x + 2 * (x - P[n][j])), fe = F(xe); if (fe < fr) { P[n] = xe; V[n] = fe; } else { P[n] = xr; V[n] = fr; } }
      else if (fr < V[n - 1]) { P[n] = xr; V[n] = fr; }
      else { const xc = c.map((x, j) => x + 0.5 * (P[n][j] - x)), fc = F(xc); if (fc < V[n]) { P[n] = xc; V[n] = fc; } else { for (let i = 1; i <= n; i++) { P[i] = P[i].map((x, j) => P[0][j] + 0.5 * (x - P[0][j])); V[i] = F(P[i]); } } }
    }
    return P[0];
  }

  // ------------------------------------------------------------ plots
  function evalPlot(spec, env) {
    if (spec.type === 'contour' || spec.type === 'surface') return [evalGrid(spec, env)];
    if (spec.type === 'polar') return evalPolar(spec, env);
    const traces = [];
    for (const t of spec.traces || []) {
      const tr = { x: t.x, y: t.y, xs: [], ys: [] };
      try {
        const xa = parse(t.x || 'x'), ya = parse(t.y);
        if (!ya) throw new CalcError('Lipsește expresia pe Y');
        let sc = env;
        let xv;
        if (xa && xa.t === 'id' && !env.vars.has(idKey(xa.base, xa.sub))) {
          const lo = spec.xmin !== '' && spec.xmin != null ? parseFloat(spec.xmin) : -10, hi = spec.xmax !== '' && spec.xmax != null ? parseFloat(spec.xmax) : 10;
          xv = M(401, 1, range(401).map(i => Q(lo + (hi - lo) * i / 400))); xv.range = true;
          sc = { ...env, vars: new Map(env.vars) }; sc.vars.set(idKey(xa.base, xa.sub), xv);
        } else xv = evaluate(xa, env);
        const yv = evaluate(ya, sc);
        const X = flat([xv]), Y = flat([yv]);
        if (Y.length === 1 && X.length > 1) throw new CalcError('Y nu depinde de X');
        if (X.length !== Y.length) throw new CalcError(`X are ${X.length} valori, Y are ${Y.length}`);
        tr.xs = X.map(q => q.v); tr.ys = Y.map(q => q.v); tr.xd = X[0].d; tr.yd = Y[0].d;
      } catch (e) { tr.error = e.message; }
      traces.push(tr);
    }
    return traces;
  }

  const numOr = (s, d) => (s === '' || s == null || isNaN(parseFloat(s)) ? d : parseFloat(s));
  function evalPolar(spec, env) {
    return (spec.traces || []).map(t => {
      const tr = { x: t.x || 'θ', y: t.y, xs: [], ys: [] };
      try {
        const ta = parse(t.x || 'θ'), ra = parse(t.y); if (!ra) throw new CalcError('Scrie raza r(θ)');
        let sc = env, th;
        if (ta.t === 'id' && !env.vars.has(idKey(ta.base, ta.sub))) {
          const lo = numOr(spec.xmin, 0), hi = numOr(spec.xmax, 2 * PI);
          th = M(721, 1, range(721).map(i => Q(lo + (hi - lo) * i / 720))); th.range = true;
          sc = { ...env, vars: new Map(env.vars) }; sc.vars.set(idKey(ta.base, ta.sub), th);
        } else th = evaluate(ta, env);
        const T = flat([th]), R = flat([evaluate(ra, sc)]);
        const RR = R.length === 1 ? T.map(() => R[0]) : R;
        if (RR.length !== T.length) throw new CalcError(`θ are ${T.length} valori, r are ${RR.length}`);
        tr.xs = T.map((q, i) => RR[i].v * Math.cos(q.v)); tr.ys = T.map((q, i) => RR[i].v * Math.sin(q.v)); tr.rmax = Math.max(...RR.map(q => Math.abs(q.v)).filter(isFinite));
      } catch (e) { tr.error = e.message; }
      return tr;
    });
  }
  function evalGrid(spec, env) {
    const t = (spec.traces || [])[0] || {}; const out = { y: t.y, grid: null };
    try {
      const za = parse(t.y || ''); if (!za) throw new CalcError('Scrie z(x, y), de exemplu sin(x)*cos(y)');
      const N = spec.type === 'surface' ? 31 : 51;
      const x0 = numOr(spec.xmin, -5), x1 = numOr(spec.xmax, 5), y0 = numOr(spec.ymin, -5), y1 = numOr(spec.ymax, 5);
      const sc = { ...env, vars: new Map(env.vars) }; const xs = range(N).map(i => x0 + (x1 - x0) * i / (N - 1)), ys = range(N).map(i => y0 + (y1 - y0) * i / (N - 1));
      const z = ys.map(yv => xs.map(xv => { sc.vars.set('x', Q(xv)); sc.vars.set('y', Q(yv)); try { const v = evaluate(za, sc); return isQ(v) ? v.v : NaN; } catch (e) { if (xv === x0 && yv === y0) throw e; return NaN; } }));
      out.grid = { xs, ys, z };
    } catch (e) { out.error = e.message; }
    return out;
  }

  // Evaluate a top-level statement; returns {value, error, defined}
  // include("alt.mcdx"): runs another worksheet and brings all of its definitions into this one
  function includeSheet(st, env, out) {
    const p = st.args[0] && evaluate(st.args[0], env);
    if (!p || p.k !== 's') throw new CalcError('include("materiale.mcdx")');
    const file = p.v.split(/[\\/]/).pop(), key = file.toLowerCase();
    const f = env.files && env.files.get(key);
    if (!f) throw new CalcError(`Lipsește fișierul „${file}”. Apasă „Alege fișierul” din bara de sus a foii.`);
    if (!f.inc) {
      if (!f.incP) f.incP = MC.open(f.bytes, file).then(d => {
        d.files = env.files; d.trustScripts = env.trustScripts; MC.calculate(d);
        let errs = 0; for (const r of d.regions) if (r.math && r.math.result && r.math.result.error) errs++;
        f.inc = { vars: d.vars || new Map(), errs };
      }).catch(e => { f.inc = { err: e.message || String(e) }; }).finally(() => { MC.onScriptDone && MC.onScriptDone(); });
      throw new CalcError(`Se încarcă ${file}…`);
    }
    if (f.inc.err) throw new CalcError(`${file}: ${f.inc.err}`);
    for (const [k, v] of f.inc.vars) env.vars.set(k, v);
    out.included = { file, n: f.inc.vars.size, errs: f.inc.errs }; return out;
  }
  function runStatement(st, env) {
    const out = {}; ORG = env.origin || 0;
    try {
      if (st.t === 'call' && st.fn.base === 'include' && !st.fn.sub) return includeSheet(st, env, out);
      if (st.t === 'given') { env.given = []; out.given = true; return out; }
      if (env.given && st.t === 'op' && CMP_TEX[st.op]) { env.given.push(st); out.constraint = true; return out; }
      if (st.t === 'define' && st.lhs.t === 'op' && st.lhs.op === 'indexer') {
        const body = st.rhs.t === 'eval' ? st.rhs.e : st.rhs;
        const tgt = st.lhs.args[0].t === 'id' && env.vars.get(idKey(st.lhs.args[0].base, st.lhs.args[0].sub));
        if (tgt && tgt.k === 'x') { const ix = evaluate(st.lhs.args[1], env); if (!ix || ix.k !== 's') throw new CalcError('Scrie într-o celulă Excel, de exemplu excel["A1"] := …'); tgt.set(ix.v, evaluate(body, env)); out.defined = 'excel'; return out; }
        const v = assignIndexed(st.lhs, body, env);
        out.defined = idKey(st.lhs.args[0].base, st.lhs.args[0].sub);
        if (st.rhs.t === 'eval') { out.value = v; out.unit = unitOf(st.rhs.unit, env); }
        return out;
      }
      if (st.t === 'define' && st.lhs.t === 'matrix') {
        const v = evaluate(st.rhs.t === 'eval' ? st.rhs.e : st.rhs, env);
        const cells = st.lhs.cells; const vals = isM(v) ? v.data : [v];
        if (vals.length !== cells.length) throw new CalcError(`Partea dreaptă are ${vals.length} valori, stânga ${cells.length}`);
        cells.forEach((c, i) => { if (c.t !== 'id') throw new CalcError('În stânga trebuie doar nume'); env.vars.set(idKey(c.base, c.sub), vals[i]); });
        out.defined = cells.map(c => idKey(c.base, c.sub));
        if (st.rhs.t === 'eval') { out.value = v; out.unit = unitOf(st.rhs.unit, env); }
        return out;
      }
      if (st.t === 'define') {
        if (st.lhs.t === 'call') {
          const fn = { k: 'f', params: st.lhs.args, body: st.rhs.t === 'eval' ? st.rhs.e : st.rhs, scope: new Map(env.vars), given: env.given ? env.given.slice() : null };
          env.vars.set(idKey(st.lhs.fn.base, st.lhs.fn.sub), fn);
          out.defined = idKey(st.lhs.fn.base, st.lhs.fn.sub);
          return out;
        }
        const body = st.rhs.t === 'eval' ? st.rhs.e : st.rhs;
        const v = evaluate(body, env);
        env.vars.set(idKey(st.lhs.base, st.lhs.sub), v);
        out.defined = idKey(st.lhs.base, st.lhs.sub);
        if (st.rhs.t === 'eval') { out.value = v; out.unit = unitOf(st.rhs.unit, env); }
        return out;
      }
      if (st.t === 'eval') { out.value = evaluate(st.e, env); out.unit = unitOf(st.unit, env); return out; }
      if (st.t === 'symeval') { out.sym = addParens(tidy(tidy(simplify(symEval(st.e))))); return out; }
      return out; // plain expression: display only
    } catch (e) {
      if (e instanceof CalcError) { out.error = e.message; return out; }
      out.error = 'Eroare internă: ' + e.message; return out;
    }
  }
  function unitOf(u, env) {
    if (!u || u.t === 'ph') return null;
    const v = evaluate(u, { ...env, vars: new Map() }); // units resolve without user variables
    if (!isQ(v)) throw new CalcError('Unitate invalidă');
    return { q: v, node: u };
  }

  // ------------------------------------------------------------- formatting
  function fmtNum(x, opt = {}) {
    const prec = opt.precision ?? 3;
    if (!isFinite(x)) return isNaN(x) ? 'NaN' : (x > 0 ? '∞' : '-∞');
    if (x === 0) return { m: '0' };
    const ax = Math.abs(x);
    const eng = opt.mode === 'engineering';
    if (eng || ax >= 1e6 || ax < 1e-3) {
      let e = Math.floor(Math.log10(ax)); if (eng) e = Math.floor(e / 3) * 3;
      if (!eng && ax < 1e6 && ax >= 1e-3) e = 0;
      let m = x / 10 ** e;
      let s = trim(m.toFixed(prec), opt);
      if (Math.abs(parseFloat(s)) >= (eng ? 1000 : 10) && !eng) { e += 1; s = trim((x / 10 ** e).toFixed(prec), opt); }
      return e ? { m: s, e } : { m: s };
    }
    let p = prec;
    // keep at least 3 significant digits for small values
    while (p < 12 && ax < 1 && Math.abs(parseFloat(x.toFixed(p))) * 10 ** (p) < 100) p++;
    return { m: trim(x.toFixed(p), opt) };
  }
  function trim(s, opt) { return opt.trailingZeros ? s : (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s); }
  function siUnit(d) {
    if (dimZero(d)) return null;
    for (const [n, pd] of PREF) if (dimEq(pd, d)) return n;
    const pos = [], neg = [];
    d.forEach((x, i) => { if (Math.abs(x) < 1e-9) return; const p = Math.abs(x); const s = BASE[i] + (Math.abs(p - 1) < 1e-9 ? '' : '^' + +p.toFixed(3)); (x > 0 ? pos : neg).push(s); });
    return { pos, neg };
  }

  // ------------------------------------------------------------- LaTeX
  const GREEK_TEX = {}; // KaTeX handles unicode greek directly
  const texEsc = s => s.replace(/[\\{}$&#^_%~]/g, c => '\\' + ({ '\\': 'backslash', '~': 'textasciitilde', '^': 'textasciicircum' }[c] ? ({ '\\': 'backslash{}', '~': 'textasciitilde{}', '^': 'textasciicircum{}' }[c]) : c));
  function idTex(n, kind) {
    let b = n.base;
    const isUnit = kind === 'unit';
    let core;
    if (/^[A-Za-z]$/.test(b) || /^[Ͱ-Ͽ]$/.test(b)) core = b;
    else if (/^[A-Za-zͰ-Ͽ]'+$/.test(b)) core = b;
    else core = `\\mathit{${texEsc(b)}}`;
    if (isUnit) core = `\\htmlClass{kU}{\\mathrm{${texEsc(b)}}}`;
    if (kind === 'fn') core = `\\operatorname{${texEsc(b)}}`;
    return n.sub ? `${core}_{\\mathrm{${texEsc(n.sub)}}}` : core;
  }
  const PREC = { define: 0, cmp: 1, plus: 2, minus: 2, mult: 3, scale: 3, div: 3, neg: 4, pow: 5, post: 6, atom: 7 };
  const CMP_TEX = { lessThan: '<', greaterThan: '>', lessOrEqual: '\\le', greaterOrEqual: '\\ge', equal: '\\boldsymbol{=}', notEqual: '\\ne' };
  function toTex(n, ctx = {}) {
    switch (n.t) {
      case 'num': return n.v.replace(/e([+-]?\d+)$/i, (m, e) => `\\cdot 10^{${+e}}`);
      case 'id': {
        const known = ctx.known && ctx.known.has(idKey(n.base, n.sub));
        const kind = n.label === 'UNIT' || (!known && !n.sub && UNITS[n.base] && (ctx.units || n.label !== 'VARIABLE' || ctx.known)) ? 'unit' : null;
        return idTex(n, kind);
      }
      case 'ph': return '\\boxed{\\phantom{0}}';
      case 'given': return '\\textbf{given}';
      case 'symeval': return `${toTex(n.e, ctx)}\\rightarrow`;
      case 'imag': return (n.v && n.v !== '1' ? n.v : '') + '\\mathrm{j}';
      case 'combo': return `\\boxed{\\text{${texEsc((n.prefix ? n.prefix + ': ' : '') + (n.names[n.sel] ?? ''))}}\\;\\blacktriangledown}`;
      case 'program': return progTex(n.body, ctx);
      case 'raw': return `\\color{#c00}{\\text{[${texEsc(n.name)}]}}`;
      case 'str': return `\\text{“${texEsc(n.v)}”}`;
      case 'parens': return `\\left(${toTex(n.e, ctx)}\\right)`;
      case 'matrix': {
        const rows = [];
        for (let i = 0; i < n.rows; i++) rows.push(n.cells.slice(i * n.cols, (i + 1) * n.cols).map(c => toTex(c, ctx)).join(' & '));
        return `\\begin{bmatrix}${rows.join('\\\\')}\\end{bmatrix}`;
      }
      case 'call':
        if (!n.fn.sub && n.fn.base === 'integrate' && n.args.length >= 2) { const T = x => toTex(x, ctx); return (n.args.length >= 4 ? `\\int_{${T(n.args[2])}}^{${T(n.args[3])}}` : '\\int') + `${T(n.args[0])}\\,\\mathrm{d}${T(n.args[1])}`; }
        if (!n.fn.sub && n.fn.base === 'limit' && n.args.length >= 2) { const T = x => toTex(x, ctx); return `\\lim_{${T(n.args[1])}\\to ${n.args[2] ? T(n.args[2]) : '0'}}${T(n.args[0])}`; }
        return `${idTex(n.fn, ((FUNCS[n.fn.base] || CAS_FN.has(n.fn.base)) && !n.fn.sub) ? 'fn' : null)}\\left(${n.args.map(a => toTex(a, ctx)).join(',\\,')}\\right)`;
      case 'op': {
        const a = n.args;
        const w = (x, p) => (prec(x) < p ? `\\left(${toTex(x, ctx)}\\right)` : toTex(x, ctx));
        switch (n.op) {
          case 'plus': return a.map((x, i) => w(x, i ? 2.5 : 2)).join('+');
          case 'minus': if (a.length === 1) return '-' + w(a[0], 4); return a.map((x, i) => w(x, i ? 2.5 : 2)).join('-');
          case 'mult': return a.map(x => w(x, 3)).join('\\cdot ');
          case 'scale': return a.map(x => w(x, 3)).join('\\,');
          case 'div': return `\\dfrac{${toTex(a[0], ctx)}}{${toTex(a[1], ctx)}}`;
          case 'pow': return `{${w(a[0], 6)}}^{${toTex(a[1], ctx)}}`;
          case 'neg': return '-' + w(a[0], 4);
          case 'nthRoot': return a[0].t === 'ph' ? `\\sqrt{${toTex(a[1], ctx)}}` : `\\sqrt[${toTex(a[0], ctx)}]{${toTex(a[1], ctx)}}`;
          case 'degree_op': return `${w(a[0], 6)}^{\\circ}`;
          case 'absval': return `\\left|${toTex(a[0], ctx)}\\right|`;
          case 'percent': return `${w(a[0], 6)}\\,\\%`;
          case 'matrow': return `{${w(a[0], 6)}}^{\\langle\\!\\langle ${toTex(a[1], ctx)}\\rangle\\!\\rangle}`;
          case 'vectorize': return `\\overrightarrow{${toTex(a[0], ctx)}}`;
          case 'transpose': return `{${w(a[0], 6)}}^{\\mathsf{T}}`;
          case 'indexer': return `{${w(a[0], 6)}}_{${a.slice(1).map(x => toTex(x, ctx)).join(',')}}`;
          case 'matcol': return `{${w(a[0], 6)}}^{\\langle ${toTex(a[1], ctx)}\\rangle}`;
          case 'range': return a.length === 3 ? `${toTex(a[0], ctx)},${toTex(a[1], ctx)}\\,..\\,${toTex(a[2], ctx)}` : `${toTex(a[0], ctx)}\\,..\\,${toTex(a[1], ctx)}`;
        }
        if (CMP_TEX[n.op]) return a.map(x => w(x, 2)).join(CMP_TEX[n.op]);
        return `\\text{${texEsc(n.op)}}(${a.map(x => toTex(x, ctx)).join(',')})`;
      }
      case 'define': {
        const l = n.lhs.t === 'call' ? `${idTex(n.lhs.fn)}\\left(${n.lhs.args.map(x => idTex(x)).join(',')}\\right)` : (n.lhs.t === 'op' || n.lhs.t === 'matrix') ? toTex(n.lhs, ctx) : idTex(n.lhs);
        const c2 = n.lhs.t === 'call' ? { ...ctx, known: new Set([...(ctx.known || []), ...n.lhs.args.map(x => idKey(x.base, x.sub))]) } : ctx;
        return `${l}\\coloneqq ${toTex(n.rhs, c2)}`;
      }
      case 'eval': return `${toTex(n.e, ctx)}=`;
    }
    return '?';
  }
  function progTex(body, ctx) {
    const lines = [];
    const locals = new Set(ctx.known || []);
    const collect = st => st.forEach(x => { if (x.t === 'local') locals.add(idKey(x.lhs.base, x.lhs.sub)); if (x.t === 'for') locals.add(idKey(x.v.base, x.v.sub)); ['then', 'else', 'body'].forEach(k => x[k] && collect(x[k])); });
    collect(body); ctx = { ...ctx, known: locals };
    const kw = s => `\\textbf{${s}}\\;`;
    const walk = (stmts, d) => {
      const ind = '\\quad '.repeat(d);
      for (const st of stmts) {
        switch (st.t) {
          case 'local': lines.push(ind + `${idTex(st.lhs)}\\leftarrow ${toTex(st.e, ctx)}`); break;
          case 'ilocal': lines.push(ind + `${toTex(st.lhs, ctx)}\\leftarrow ${toTex(st.e, ctx)}`); break;
          case 'if': lines.push(ind + kw('if') + toTex(st.cond, ctx)); walk(st.then, d + 1); if (st.else) { lines.push(ind + kw('else')); walk(st.else, d + 1); } break;
          case 'for': lines.push(ind + kw('for') + `${idTex(st.v)}\\in ${toTex(st.iter, ctx)}`); walk(st.body, d + 1); break;
          case 'while': lines.push(ind + kw('while') + toTex(st.cond, ctx)); walk(st.body, d + 1); break;
          case 'return': lines.push(ind + kw('return') + toTex(st.e, ctx)); break;
          case 'break': lines.push(ind + '\\textbf{break}'); break;
          case 'continue': lines.push(ind + '\\textbf{continue}'); break;
          case 'expr': lines.push(ind + toTex(st.e, ctx)); break;
        }
      }
    };
    walk(body, 0);
    return `\\left|\\begin{array}{l}${lines.join('\\\\')}\\end{array}\\right.`;
  }
  function prec(n) {
    if (n.t !== 'op') return n.t === 'define' ? 0 : 7;
    if (n.op === 'minus' && n.args.length === 1) return PREC.neg;
    if (CMP_TEX[n.op]) return 1;
    if (n.op === 'div') return 6.5; // fractions are self-delimiting in 2D
    if (n.op === 'degree_op' || n.op === 'transpose' || n.op === 'indexer' || n.op === 'nthRoot' || n.op === 'absval') return 6;
    return PREC[n.op] ?? 7;
  }
  function unitTex(node) { return toTex(node, { units: true, known: new Set() }); }
  function siTex(d) {
    const u = siUnit(d); if (!u) return '';
    if (typeof u === 'string') return `\\htmlClass{kU}{\\mathrm{${u.replace('·', '\\cdot ')}}}`;
    const f = s => s.replace(/\^(.+)$/, '^{$1}').replace(/^([a-zA-Z]+)/, '\\htmlClass{kU}{\\mathrm{$1}}');
    const p = u.pos.map(f).join('\\cdot ') || '1';
    return u.neg.length ? `\\dfrac{${p}}{${u.neg.map(f).join('\\cdot ')}}` : p;
  }
  function numTex(f) { return f.e !== undefined ? `${f.m}\\cdot 10^{${f.e}}` : f.m; }
  function valueTex(v, unit, fmt) {
    if (isF(v)) return '\\text{' + (MC.L ? MC.L('funcție') : 'funcție') + '}';
    if (v && v.k === 's') return `\\text{“${texEsc(v.v)}”}`;
    if (v && v.k === 'x') return '\\text{tabel Excel}';
    const cTex = (q, f) => { if (isM(q)) return valueTex(q, null, fmt); if (q && q.k === 's') return `\\text{${texEsc(q.v)}}`; const re = numTex(fmtNum(q.v / f, fmt)); if (!q.im) return re; const im = numTex(fmtNum(Math.abs(q.im) / f, fmt)); return `${q.v ? re : ''}${q.im < 0 ? '-' : q.v ? '+' : ''}${im}\\,\\mathrm{j}`; };
    if (isM(v)) {
      const rows = [];
      const R = v.rows > 10 ? 8 : v.rows, Cc = v.cols > 10 ? 8 : v.cols;
      for (let i = 0; i < R; i++) rows.push(v.data.slice(i * v.cols, i * v.cols + Cc).map(q => cTex(q, unit ? unit.q.v : 1)).concat(Cc < v.cols ? ['\\cdots'] : []).join(' & '));
      if (R < v.rows) rows.push(Array(Cc).fill('\\vdots').concat(Cc < v.cols ? [''] : []).join(' & '));
      const ut = unit ? unitTex(unit.node) : siTex(v.data[0]?.d || Z);
      return `\\begin{bmatrix}${rows.join('\\\\')}\\end{bmatrix}${ut ? '\\,' + ut : ''}`;
    }
    if (unit) {
      if (!dimEq(unit.q.d, v.d)) throw new CalcError('Unitatea afișată nu are aceeași dimensiune');
      return `${cTex(v, unit.q.v)}\\,${unitTex(unit.node)}`;
    }
    const ut = siTex(v.d);
    return cTex(v, 1) + (ut ? '\\,' + ut : '');
  }
  function valueText(v, fmt) {
    if (isF(v)) return MC.L ? MC.L('funcție') : 'funcție';
    if (v && v.k === 's') return '"' + v.v + '"';
    if (v && v.k === 'x') return 'tabel Excel';
    if (isM(v)) return v.range ? `${v.rows} valori` : `matrice ${v.rows}×${v.cols}`;
    if (v.im) { const g = x => { const f = fmtNum(x, fmt); return f.e !== undefined ? `${f.m}·10^${f.e}` : f.m; }; return `${g(v.v)} ${v.im < 0 ? '−' : '+'} ${g(Math.abs(v.im))}j`; }
    const f = fmtNum(v.v, fmt); const u = siUnit(v.d);
    const us = !u ? '' : typeof u === 'string' ? ' ' + u : ' ' + (u.pos.join('·') || '1') + (u.neg.length ? '/' + u.neg.join('·') : '');
    return (f.e !== undefined ? `${f.m}·10^${f.e}` : f.m) + us;
  }

  // ------------------------------------------------------- linear syntax
  // Text form used in the editor. Subscript: x.sub ; define :=, show result with trailing '=' [unit]
  const TOK = /[ \t\r]*(?:(\d+(?:\.(?!\.)\d*)?(?:[eE][+-]?\d+)?|\.\d+)|([A-Za-zÀ-ɏͰ-Ͽ∂∞%][A-Za-z0-9À-ɏͰ-Ͽ'_]*(?:\.[A-Za-z0-9Ͱ-Ͽ'_]+(?:\.\d+)*(?:,[A-Za-zͰ-Ͽ][A-Za-z0-9Ͱ-Ͽ'_]*)*)?)|(:=|==|!=|<=|>=|->|→|≔|≠|≤|≥|\.\.|[-+*/^()=\[\],;<>·×√°|'"{}\n←∈]))/y;
  function tokenize(src) {
    const out = []; TOK.lastIndex = 0; let i = 0;
    src = src.replace(/\\([a-zA-Z]+)/g, (m, n) => GREEK[n] || m);
    while (i < src.length) {
      if (/^[ \t\r]*$/.test(src.slice(i))) break;
      { const ws = /^[ \t\r]*"/.exec(src.slice(i)); if (ws) { const st = i + ws[0].length; let en = st, v = ''; for (;;) { if (en >= src.length) throw new CalcError('Lipsește ghilimeaua de închidere'); const ch = src[en]; if (ch === '"') break; if (ch === '\\' && (src[en + 1] === '"' || src[en + 1] === '\\')) { v += src[en + 1]; en += 2; continue; } v += ch; en++; } out.push({ k: 'str', v }); i = en + 1; continue; } }
      TOK.lastIndex = i; const m = TOK.exec(src);
      if (!m) throw new CalcError(`Caracter neașteptat: „${src.slice(i).trim()[0]}”`);
      i = TOK.lastIndex;
      if (m[1] !== undefined && /^[ij](?![A-Za-z0-9À-ɏͰ-Ͽ_.])/.test(src.slice(i))) { out.push({ k: 'imag', v: m[1] }); i++; continue; }
      if (m[1] !== undefined) out.push({ k: 'num', v: m[1] });
      else if (m[2] !== undefined) out.push({ k: 'id', v: m[2] });
      else out.push({ k: 'op', v: ({ '≔': ':=', '←': ':=', '≠': '!=', '≤': '<=', '≥': '>=', '×': '*', '·': '*' })[m[3]] || m[3] });
    }
    return out;
  }
  const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', sqrt: '√', deg: '°', inf: '∞' };
  function mkId(s, label) {
    const dot = s.indexOf('.');
    return dot > 0 ? { t: 'id', base: s.slice(0, dot), sub: s.slice(dot + 1), label } : { t: 'id', base: s, sub: '', label };
  }
  const unwrap = n => (n && n.t === 'parens' ? unwrap(n.e) : n);
  const CMP_OPS = { '<': 'lessThan', '>': 'greaterThan', '<=': 'lessOrEqual', '>=': 'greaterOrEqual', '==': 'equal', '!=': 'notEqual' };
  function parse(src) {
    let toks = tokenize(src); let p = 0;
    { // keep newlines only as statement separators inside { } blocks
      let br = 0, other = 0; const out = [];
      for (const t of toks) {
        if (t.k === 'op') {
          if (t.v === '{') br++; else if (t.v === '}') br--;
          else if (t.v === '(' || t.v === '[') other++; else if (t.v === ')' || t.v === ']') other--;
          if (t.v === '\n' && (br <= 0 || other > 0)) continue;
        }
        out.push(t);
      }
      toks = out;
    }
    const isKw = (w) => toks[p] && toks[p].k === 'id' && toks[p].v === w;
    const skipSep = () => { while (peek('\n') || peek(';')) p++; };
    function rangeExpr(allowComma) {
      const a = expr();
      if (allowComma && peek(',')) {
        const save = p; p++;
        const b = expr();
        if (peek('..')) { p++; const c = expr(); return { t: 'op', op: 'range', args: [a, b, c] }; }
        p = save; return a;
      }
      if (peek('..')) { p++; const c = expr(); return { t: 'op', op: 'range', args: [a, c] }; }
      return a;
    }
    function block() {
      eat('{'); const body = [];
      for (;;) { skipSep(); if (peek('}')) { p++; break; } if (p >= toks.length) throw new CalcError('Lipsește „}”'); body.push(stmt()); }
      return body;
    }
    function stmt() {
      if (isKw('if')) {
        p++; const cond = expr(); const then = block(); let els = null;
        let q = p; while (toks[q] && toks[q].k === 'op' && toks[q].v === '\n') q++;
        if (toks[q] && toks[q].k === 'id' && toks[q].v === 'else') {
          p = q + 1;
          if (isKw('if')) els = [stmt()]; else els = block();
        }
        return { t: 'if', cond, then, else: els };
      }
      if (isKw('for')) {
        p++; const v = toks[p++]; if (!v || v.k !== 'id') throw new CalcError('for: lipsește variabila');
        if (isKw('in') || peek('∈')) p++; else throw new CalcError('for k in 1..n { … }');
        const iter = rangeExpr(true); return { t: 'for', v: mkId(v.v), iter, body: block() };
      }
      if (isKw('while')) { p++; const cond = expr(); return { t: 'while', cond, body: block() }; }
      if (isKw('return')) { p++; return { t: 'return', e: unwrap(rangeExpr(false)) }; }
      if (isKw('break')) { p++; return { t: 'break' }; }
      if (isKw('continue')) { p++; return { t: 'continue' }; }
      if (toks[p] && toks[p].k === 'id' && toks[p + 1] && toks[p + 1].v === ':=') { const lhs = mkId(toks[p].v); p += 2; return { t: 'local', lhs, e: unwrap(rangeExpr(true)) }; }
      const save = p;
      if (toks[p] && toks[p].k === 'id' && toks[p + 1] && toks[p + 1].v === '[') {
        const lhs = postfix(); if (peek(':=')) { p++; return { t: 'ilocal', lhs, e: unwrap(expr()) }; }
        p = save;
      }
      return { t: 'expr', e: unwrap(expr()) };
    }
    const peek = (v) => toks[p] && (v === undefined ? toks[p] : (toks[p].k === 'op' && toks[p].v === v));
    const eat = (v) => { if (!peek(v)) throw new CalcError(v ? `Lipsește „${v}”` : 'Expresie incompletă'); return toks[p++]; };
    const atEnd = () => p >= toks.length;

    function expr() { return cmp(); }
    function cmp() {
      let a = add();
      while (toks[p] && toks[p].k === 'op' && CMP_OPS[toks[p].v]) { const o = CMP_OPS[toks[p++].v]; a = { t: 'op', op: o, args: [a, add()] }; }
      return a;
    }
    function add() {
      let a = mul();
      while (peek('+') || peek('-')) {
        const o = toks[p++].v === '+' ? 'plus' : 'minus';
        a = { t: 'op', op: o, args: [a, mul()] };
      }
      return a;
    }
    function mul() {
      let a = unary();
      for (;;) {
        if (peek('*')) { p++; a = { t: 'op', op: 'mult', args: [a, unary()] }; continue; }
        if (peek('/')) { p++; a = { t: 'op', op: 'div', args: [unwrap(a), unwrap(unary())] }; continue; }
        break;
      }
      return a;
    }
    function unary() {
      if (peek('-')) { p++; return { t: 'op', op: 'neg', args: [unary()] }; }
      if (peek('+')) { p++; return unary(); }
      if (peek('√')) { p++; return { t: 'op', op: 'nthRoot', args: [{ t: 'ph' }, unwrap(unary())] }; }
      const b = pow();
      // implicit multiplication after a number literal: 2x, 2(a+b), 2√x, 20 mm
      if (b.t === 'num' && toks[p] && (toks[p].k === 'id' || peek('(') || peek('√'))) return { t: 'op', op: 'scale', args: [b, unary()] };
      return b;
    }
    function pow() {
      const b = postfix();
      if (peek('^')) { p++; const e = unary(); return { t: 'op', op: 'pow', args: [b, unwrap(e)] }; }
      return b;
    }
    function postfix() {
      let a = primary();
      for (;;) {
        if (peek('°')) { p++; a = { t: 'op', op: 'degree_op', args: [a] }; continue; }
        if (peek("'")) { p++; a = { t: 'op', op: 'transpose', args: [a] }; continue; }
        if (peek('[') && a.t === 'id') { p++; const ix = [unwrap(expr())]; while (peek(',')) { p++; ix.push(unwrap(expr())); } eat(']'); a = { t: 'op', op: 'indexer', args: [a, ...ix] }; continue; }
        break;
      }
      return a;
    }
    function args() {
      eat('('); const out = [];
      if (!peek(')')) { out.push(unwrap(expr())); while (peek(',')) { p++; out.push(unwrap(expr())); } }
      eat(')'); return out;
    }
    function primary() {
      const t = toks[p];
      if (!t) throw new CalcError('Expresie incompletă');
      if (t.k === 'imag') { p++; return t.v === '1' ? { t: 'imag', v: '1' } : { t: 'op', op: 'mult', args: [{ t: 'num', v: t.v }, { t: 'imag', v: '1' }] }; }
      if (t.k === 'num') { p++; return { t: 'num', v: t.v.startsWith('.') ? '0' + t.v : t.v }; }
      if (t.k === 'id') {
        p++;
        const id = mkId(t.v);
        if (peek('(')) {
          const a = args();
          if (id.base === 'sqrt' && !id.sub && a.length === 1) return { t: 'op', op: 'nthRoot', args: [{ t: 'ph' }, a[0]] };
          if ((id.base === 'nroot' || id.base === 'nthroot') && !id.sub && a.length === 2) return { t: 'op', op: 'nthRoot', args: [a[0], a[1]] };
          if (id.base === 'col' && !id.sub && a.length === 2) return { t: 'op', op: 'matcol', args: [a[0], a[1]] };
          if (id.base === 'row' && !id.sub && a.length === 2) return { t: 'op', op: 'matrow', args: [a[0], a[1]] };
          if (id.base === 'vec' && !id.sub && a.length === 1) return { t: 'op', op: 'vectorize', args: [a[0]] };
          if (id.base === 'percent' && !id.sub && a.length === 1) return { t: 'op', op: 'percent', args: [a[0]] };
          return { t: 'call', fn: id, args: a };
        }
        return id;
      }
      if (t.v === '(') { p++; const e = expr(); eat(')'); return e.t === 'op' && e.op === 'div' ? e : { t: 'parens', e }; }
      if (t.v === '{') return { t: 'program', body: block() };
      if (t.v === '|') { p++; const e = expr(); eat('|'); return { t: 'op', op: 'absval', args: [unwrap(e)] }; }
      if (t.v === '[') {
        p++; const rows = [[]];
        for (;;) {
          rows[rows.length - 1].push(unwrap(expr()));
          if (peek(',')) { p++; continue; }
          if (peek(';')) { p++; rows.push([]); continue; }
          eat(']'); break;
        }
        const cols = rows[0].length;
        if (rows.some(r => r.length !== cols)) throw new CalcError('Rândurile matricei au lungimi diferite');
        return { t: 'matrix', rows: rows.length, cols, cells: rows.flat() };
      }
      if (t.k === 'str') { p++; return { t: 'str', v: t.v }; }
      throw new CalcError(`Neașteptat: „${t.v}”`);
    }

    if (!toks.length) return null;
    if (toks.length === 1 && toks[0].k === 'id' && /^(given|Given)$/.test(toks[0].v)) return { t: 'given' };
    // statement
    let st;
    let depth = 0, defAt = -1;
    for (let i = 0; i < toks.length; i++) { const t = toks[i]; if (t.k !== 'op') continue; if ('([{'.includes(t.v)) depth++; else if (')]}'.includes(t.v)) depth--; else if (t.v === ':=' && depth === 0) { defAt = i; break; } }
    if (defAt > 0) {
      let lhs;
      if (defAt === 1 && toks[0].k === 'id') lhs = mkId(toks[0].v, 'VARIABLE');
      else if (toks[0].k === 'id' && toks[1].v === '[' && toks[defAt - 1].v === ']') { p = 0; lhs = postfix(); if (p !== defAt || lhs.t !== 'op') throw new CalcError('Definiție indexată invalidă'); }
      else if (toks[0].k === 'id' && toks[1].v === '(' && toks[defAt - 1].v === ')') {
        p = 1; const a = args(); if (p !== defAt) throw new CalcError('Definiție de funcție invalidă');
        if (a.some(x => x.t !== 'id')) throw new CalcError('Parametrii trebuie să fie nume');
        lhs = { t: 'call', fn: mkId(toks[0].v, 'FUNCTION'), args: a };
      } else if (toks[0].v === '[' && toks[defAt - 1].v === ']') {
        p = 0; lhs = postfix(); if (p !== defAt || lhs.t !== 'matrix' || lhs.cells.some(c => c.t !== 'id')) throw new CalcError('În stânga: un vector de nume, de exemplu [a; b] := Find(a, b)');
      } else throw new CalcError('În stânga lui := trebuie un nume');
      p = defAt + 1;
      const e = unwrap(rangeExpr(true));
      if (peek('=')) { p++; const u = atEnd() ? { t: 'ph' } : unwrap(expr()); st = { t: 'define', lhs, rhs: { t: 'eval', e, unit: u } }; }
      else st = { t: 'define', lhs, rhs: e };
    } else {
      const e = unwrap(rangeExpr(false));
      if (peek('=')) { p++; const u = atEnd() ? { t: 'ph' } : unwrap(expr()); st = { t: 'eval', e, unit: u }; }
      else if (peek('->') || peek('→')) { p++; st = { t: 'symeval', e }; }
      else st = e;
    }
    if (!atEnd()) throw new CalcError(`Neașteptat: „${toks[p].v}”`);
    return st;
  }

  // AST -> linear text
  function toText(n) {
    const w = (x, pr) => (tprec(x) < pr ? `(${toText(x)})` : toText(x));
    switch (n.t) {
      case 'num': return n.v;
      case 'id': return idText(n.base, n.sub);
      case 'ph': return '';
      case 'given': return 'given';
      case 'symeval': return `${toText(n.e)} →`;
      case 'imag': return (n.v && n.v !== '1' ? n.v : '1') + 'j';
      case 'combo': return `«listă: ${n.prefix || ''}»`;
      case 'program': return progText(n.body, 0);
      case 'raw': return `?${n.name}?`;
      case 'str': return '"' + n.v.replace(/\\(?=["\\]|$)/g, '\\\\').replace(/"/g, '\\"') + '"';
      case 'parens': return `(${toText(n.e)})`;
      case 'matrix': { const r = []; for (let i = 0; i < n.rows; i++) r.push(n.cells.slice(i * n.cols, (i + 1) * n.cols).map(toText).join(', ')); return `[${r.join('; ')}]`; }
      case 'call': return `${idText(n.fn.base, n.fn.sub)}(${n.args.map(toText).join(', ')})`;
      case 'define': {
        const l = n.lhs.t === 'call' ? `${idText(n.lhs.fn.base, n.lhs.fn.sub)}(${n.lhs.args.map(toText).join(', ')})` : toText(n.lhs);
        return `${l} := ${toText(n.rhs)}`;
      }
      case 'eval': return `${toText(n.e)} =${n.unit && n.unit.t !== 'ph' ? ' ' + toText(n.unit) : ''}`;
      case 'op': {
        const a = n.args;
        switch (n.op) {
          case 'plus': return a.map((x, i) => w(x, i ? 2.5 : 2)).join(' + ');
          case 'minus': if (a.length === 1) return '-' + w(a[0], 4); return a.map((x, i) => w(x, i ? 2.5 : 2)).join(' - ');
          case 'mult': return a.map((x, i) => (x.t === 'op' && x.op === 'div' ? `(${toText(x)})` : w(x, i ? 3.5 : 3))).join('*');
          case 'scale': return a[0].t === 'num' && (a[1].t === 'id' || a[1].t === 'parens') ? `${toText(a[0])}${a[1].t === 'parens' ? '' : ' '}${w(a[1], 3.5)}` : a.map((x, i) => w(x, i ? 3.5 : 3)).join('*');
          case 'div': return `${w(a[0], 3.5)}/${w(a[1], 3.5)}`;
          case 'pow': return `${w(a[0], 6)}^${w(a[1], 6)}`;
          case 'neg': return '-' + w(a[0], 4);
          case 'nthRoot': return a[0].t === 'ph' ? `√(${toText(a[1])})` : `nroot(${toText(a[0])}, ${toText(a[1])})`;
          case 'matcol': return `col(${toText(a[0])}, ${toText(a[1])})`;
          case 'range': return a.length === 3 ? `${toText(a[0])}, ${toText(a[1])}..${toText(a[2])}` : `${toText(a[0])}..${toText(a[1])}`;
          case 'degree_op': return `${w(a[0], 6)}°`;
          case 'absval': return `|${toText(a[0])}|`;
          case 'percent': return `percent(${toText(a[0])})`;
          case 'matrow': return `row(${toText(a[0])}, ${toText(a[1])})`;
          case 'vectorize': return `vec(${toText(a[0])})`;
          case 'transpose': return `${w(a[0], 6)}'`;
          case 'indexer': return `${w(a[0], 6)}[${a.slice(1).map(toText).join(', ')}]`;
        }
        const c = Object.entries(CMP_OPS).find(([, v]) => v === n.op);
        if (c) return a.map(x => w(x, 2)).join(` ${c[0]} `);
        return `${n.op}(${a.map(toText).join(', ')})`;
      }
    }
    return '';
  }
  function progText(body, d) {
    const ind = '  '.repeat(d + 1), out = [];
    for (const st of body) {
      switch (st.t) {
        case 'local': out.push(`${ind}${toText(st.lhs)} := ${toText(st.e)}`); break;
        case 'ilocal': out.push(`${ind}${toText(st.lhs)} := ${toText(st.e)}`); break;
        case 'if': {
          let s = `${ind}if ${toText(st.cond)} ${progText(st.then, d + 1)}`;
          if (st.else) s += st.else.length === 1 && st.else[0].t === 'if' ? ' else ' + progText(st.else, d).trim().replace(/^\{\s*|\s*\}$/g, '') : ` else ${progText(st.else, d + 1)}`;
          out.push(s); break;
        }
        case 'for': out.push(`${ind}for ${toText(st.v)} in ${toText(st.iter)} ${progText(st.body, d + 1)}`); break;
        case 'while': out.push(`${ind}while ${toText(st.cond)} ${progText(st.body, d + 1)}`); break;
        case 'return': out.push(`${ind}return ${toText(st.e)}`); break;
        case 'break': case 'continue': out.push(ind + st.t); break;
        case 'expr': out.push(ind + toText(st.e)); break;
      }
    }
    return `{\n${out.join('\n')}\n${'  '.repeat(d)}}`;
  }
  function tprec(n) {
    if (n.t !== 'op') return 7;
    if (n.op === 'range') return 0;
    if (n.op === 'minus' && n.args.length === 1) return 4;
    if (CMP_OPS[Object.keys(CMP_OPS).find(k => CMP_OPS[k] === n.op)]) return 1;
    return { plus: 2, minus: 2, mult: 3, scale: 4, div: 3, neg: 4, pow: 5 }[n.op] ?? 6;
  }

  // label assignment for XML writing (VARIABLE / FUNCTION / UNIT / CONSTANT)
  function labelAst(n, known) {
    const visit = (x, ctx) => {
      if (!x) return;
      if (x.t === 'id') {
        const k = idKey(x.base, x.sub);
        if (ctx === 'unit') x.label = 'UNIT';
        else if (known.has(k)) x.label = 'VARIABLE';
        else if (!x.sub && CONSTS[x.base]) x.label = 'CONSTANT';
        else if (!x.sub && UNITS[x.base]) x.label = 'UNIT';
        else x.label = 'VARIABLE';
        return;
      }
      if (x.t === 'call') { x.fn.label = !x.fn.sub && FUNCS[x.fn.base] && !known.has(idKey(x.fn.base, x.fn.sub)) ? 'FUNCTION' : 'VARIABLE'; x.args.forEach(a => visit(a)); return; }
      if (x.t === 'define') {
        if (x.lhs.t === 'op') { x.lhs.args.forEach((a, i) => { if (a.t === 'id') a.label = i ? '*' : 'VARIABLE'; else visit(a); }); visit(x.rhs); return; }
        if (x.lhs.t === 'call') { x.lhs.fn.label = 'VARIABLE'; const inner = new Set(known); x.lhs.args.forEach(a => { a.label = 'VARIABLE'; inner.add(idKey(a.base, a.sub)); }); labelAst(x.rhs, inner); return; }
        x.lhs.label = 'VARIABLE'; visit(x.rhs); return;
      }
      if (x.t === 'eval') { visit(x.e); visit(x.unit, 'unit'); return; }
      if (x.t === 'parens') return visit(x.e, ctx);
      if (x.t === 'op') return x.args.forEach(a => visit(a, ctx));
      if (x.t === 'matrix') return x.cells.forEach(a => visit(a));
    };
    visit(n);
    return n;
  }

  Object.assign(MC, {
    UNITS, CONSTS, FUNCS, GREEK, CalcError, Q, isQ, isM, isF, idKey, idText,
    evaluate, runStatement, parse, evalPlot, toText, toTex, valueTex, valueText, unitTex, fmtNum, labelAst, unwrap, dimZero,
  });
})(typeof globalThis !== 'undefined' ? (globalThis.MC = globalThis.MC || {}) : {});
