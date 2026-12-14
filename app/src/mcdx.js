/* Calcul — .mcdx package reader/writer. Needs JSZip, DOMParser, XMLSerializer. */
(function (MC) {
  'use strict';
  const NS = {
    ws: 'http://schemas.mathsoft.com/worksheet50',
    ml: 'http://schemas.mathsoft.com/math50',
    u: 'http://schemas.mathsoft.com/units10',
    p: 'http://schemas.mathsoft.com/provenance10',
    res: 'http://schemas.mathsoft.com/result10',
    xaml: 'http://schemas.microsoft.com/winfx/2006/xaml/presentation',
    pw: 'clr-namespace:Ptc.Wpf;assembly=Ptc.Core',
    rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
  };
  const REL_FLOW = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/flowDocument';
  const WS_NS_DECL = `xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:ve="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:ws="${NS.ws}" xmlns:ml="${NS.ml}" xmlns:u="${NS.u}" xmlns:p="${NS.p}" xmlns="${NS.ws}"`;
  const BOM = '﻿';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const kids = el => Array.from(el.childNodes).filter(n => n.nodeType === 1);
  const kid = (el, name) => kids(el).find(n => n.localName === name);
  const parseXml = s => new DOMParser().parseFromString(s.replace(/^﻿/, ''), 'application/xml');
  const ser = d => new XMLSerializer().serializeToString(d);
  const num = (el, a, d = 0) => { const v = parseFloat(el.getAttribute(a)); return isFinite(v) ? v : d; };
  const randId = () => 'R' + Array.from({ length: 16 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');

  // ------------------------------------------------------------ math XML -> AST
  function idFromXml(el) {
    let base = '', sub = '';
    const walk = (n, inSub) => {
      for (const c of Array.from(n.childNodes)) {
        if (c.nodeType === 3) { if (inSub) sub += c.nodeValue; else base += c.nodeValue; }
        else if (c.nodeType === 1) walk(c, inSub || c.localName === 'Subscript');
      }
    };
    walk(el, false);
    const o = { t: 'id', base: base.trim(), sub: sub.trim(), label: el.getAttribute('labels') || null };
    if (el.getAttribute('algorithm') !== null) o.algorithm = el.getAttribute('algorithm');
    return o;
  }
  function fromXml(el) {
    const n = el.localName;
    const c = kids(el);
    switch (n) {
      case 'real': return { t: 'num', v: el.textContent.trim() };
      case 'id': return idFromXml(el);
      case 'placeholder': return { t: 'ph' };
      case 'str': return { t: 'str', v: el.textContent };
      case 'parens': return { t: 'parens', e: fromXml(c[0]) };
      case 'imag': return { t: 'imag', v: el.textContent.trim() || '1', sym: el.getAttribute('symbol') || 'i' };
      case 'program': return { t: 'program', body: c.map(stmtFromXml) };
      case 'globalDefine': { const d = fromXml({ localName: 'define', childNodes: el.childNodes, getAttribute: () => null }); d.global = true; return d; }
      case 'define': {
        let lhs;
        if (c[0].localName === 'function') {
          const fc = kids(c[0]);
          const bv = kid(c[0], 'boundVars');
          lhs = { t: 'call', fn: idFromXml(fc[0]), args: bv ? kids(bv).map(idFromXml) : [] };
        } else lhs = fromXml(c[0]);
        return { t: 'define', lhs, rhs: fromXml(c[1]) };
      }
      case 'eval': {
        const uo = c.find(x => x.localName === 'unitOverride');
        const e = c.find(x => x.localName !== 'unitOverride');
        const ue = uo && kids(uo)[0];
        return { t: 'eval', e: fromXml(e), unit: ue ? fromXml(ue) : { t: 'ph' } };
      }
      case 'apply': {
        const head = c[0]; let args = c.slice(1);
        args = args.flatMap(x => (x.localName === 'sequence' ? kids(x) : [x]));
        const a = args.map(fromXml);
        if (head.localName === 'id') return { t: 'call', fn: idFromXml(head), args: a };
        if (head.localName === 'function') return { t: 'call', fn: idFromXml(kids(head)[0]), args: a };
        return { t: 'op', op: head.localName, args: a };
      }
      case 'matrix': {
        const rows = parseInt(el.getAttribute('rows')) || 1, cols = parseInt(el.getAttribute('cols')) || 1;
        const cm = c.map(fromXml); const cells = [];
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) cells.push(cm[j * rows + i] || { t: 'ph' });
        return { t: 'matrix', rows, cols, cells };
      }
      case 'sequence': return c.length === 1 ? fromXml(c[0]) : { t: 'raw', name: 'sequence' };
      case 'range': return { t: 'op', op: 'range', args: c.map(fromXml) };
      case 'ComboBoxControl': {
        const names = (kid(el, 'ComboBoxRowNames') ? kids(kid(el, 'ComboBoxRowNames')) : []).map(x => x.textContent);
        const values = (kid(el, 'ComboBoxValues') ? kids(kid(el, 'ComboBoxValues')) : []).map(fromXml);
        const scales = (kid(el, 'ComboBoxScaleFactors') ? kids(kid(el, 'ComboBoxScaleFactors')) : []).map(fromXml);
        return { t: 'combo', prefix: el.getAttribute('ComboBoxPrefix') || '', sel: parseInt(el.getAttribute('SelectedRow')) || 0, names, values, scales };
      }
    }
    return { t: 'raw', name: n };
  }

  function bodyFromXml(el) {
    if (!el) return [];
    const k = kids(el);
    if (k.length === 1 && k[0].localName === 'program') return kids(k[0]).map(stmtFromXml);
    return k.map(stmtFromXml);
  }
  function stmtFromXml(el) {
    const c = kids(el);
    switch (el.localName) {
      case 'localDefine': {
        const lhs = fromXml(c[0]), e = fromXml(c[1]);
        return lhs.t === 'id' ? { t: 'local', lhs, e } : { t: 'ilocal', lhs, e };
      }
      case 'if': return { t: 'if', cond: fromXml(kids(kid(el, 'test') || el)[0]), then: bodyFromXml(kid(el, 'then')), else: kid(el, 'else') ? bodyFromXml(kid(el, 'else')) : kid(el, 'otherwise') ? bodyFromXml(kid(el, 'otherwise')) : null };
      case 'for': return { t: 'for', v: fromXml(c[0]), iter: fromXml(c[1]), body: c[2] && c[2].localName === 'program' ? kids(c[2]).map(stmtFromXml) : c.slice(2).map(stmtFromXml) };
      case 'while': return { t: 'while', cond: fromXml(c[0]), body: c[1] && c[1].localName === 'program' ? kids(c[1]).map(stmtFromXml) : c.slice(1).map(stmtFromXml) };
      case 'return': return { t: 'return', e: fromXml(c[0]) };
      case 'break': return { t: 'break' };
      case 'continue': return { t: 'continue' };
    }
    return { t: 'expr', e: fromXml(el) };
  }
  function stmtXml(st) {
    const body = b => `<ml:program>${b.map(stmtXml).join('')}</ml:program>`;
    switch (st.t) {
      case 'local': return `<ml:localDefine>${idXml(st.lhs, 'def')}${toXml(st.e)}</ml:localDefine>`;
      case 'ilocal': return `<ml:localDefine>${toXml(st.lhs)}${toXml(st.e)}</ml:localDefine>`;
      case 'if': return `<ml:if><ml:test>${toXml(st.cond)}</ml:test><ml:then>${body(st.then)}</ml:then></ml:if>`;
      case 'for': return `<ml:for>${idXml(st.v, 'def')}${toXml(st.iter)}${body(st.body)}</ml:for>`;
      case 'while': return `<ml:while>${toXml(st.cond)}${body(st.body)}</ml:while>`;
      case 'return': return `<ml:return>${toXml(st.e)}</ml:return>`;
      case 'expr': return toXml(st.e);
    }
    return '<ml:placeholder />';
  }
  // only what the sample files show: no else branches, no break/continue
  function stmtNative(st) {
    switch (st.t) {
      case 'local': case 'ilocal': return isNative(st.e) && (st.t === 'local' || isNative(st.lhs));
      case 'if': return !st.else && isNative(st.cond) && st.then.every(stmtNative);
      case 'for': return isNative(st.iter) && st.body.every(stmtNative);
      case 'while': return isNative(st.cond) && st.body.every(stmtNative);
      case 'return': case 'expr': return isNative(st.e);
    }
    return false;
  }

  // ------------------------------------------------------------ AST -> math XML
  function idXml(n, ctx) {
    const lab = n.label ? ` labels="${n.label}"` : '';
    const contextual = ctx === 'ref' && n.label && n.label !== 'UNIT' ? ' label-is-contextual="true"' : '';
    const body = n.sub ? `<Span xmlns="${NS.xaml}" xmlns:pw="${NS.pw}">${esc(n.base)}<pw:Subscript>${esc(n.sub)}</pw:Subscript></Span>` : esc(n.base);
    return `<ml:id${lab}${contextual && n.label !== '*' ? contextual : ''} xml:space="preserve">${body}</ml:id>`;
  }
  function toXml(n) {
    switch (n.t) {
      case 'num': return `<ml:real>${esc(n.v)}</ml:real>`;
      case 'id': return idXml(n, 'ref');
      case 'ph': return '<ml:placeholder />';
      case 'str': return `<ml:str xml:space="preserve">${esc(n.v)}</ml:str>`;
      case 'parens': return `<ml:parens>${toXml(n.e)}</ml:parens>`;
      case 'imag': return `<ml:imag symbol="${n.sym || 'j'}">${esc(n.v || '1')}</ml:imag>`;
      case 'program': return `<ml:program>${n.body.map(stmtXml).join('')}</ml:program>`;
      case 'raw': return '<ml:placeholder />';
      case 'define':
        if (n.lhs.t === 'op' || n.lhs.t === 'matrix') return `<ml:define>${toXml(n.lhs)}${toXml(n.rhs)}</ml:define>`;
        if (n.lhs.t === 'call') return `<ml:define><ml:function>${idXml(n.lhs.fn, 'def')}<ml:boundVars>${n.lhs.args.map(a => idXml(a, 'def')).join('')}</ml:boundVars></ml:function>${toXml(n.rhs)}</ml:define>`;
        return `<ml:define>${idXml(n.lhs, 'def')}${toXml(n.rhs)}</ml:define>`;
      case 'eval': return `<ml:eval>${toXml(n.e)}<ml:unitOverride>${n.unit && n.unit.t !== 'ph' ? unitXml(n.unit) : '<ml:placeholder />'}</ml:unitOverride></ml:eval>`;
      case 'call': {
        const a = n.args.map(toXml).join('');
        const head = SOLVER_FN.has(n.fn.base) && !n.fn.sub ? `<ml:id labels="KEYWORD" ${n.fn.algorithm ? `algorithm="${esc(n.fn.algorithm)}" ` : ''}xml:space="preserve">${esc(n.fn.base)}</ml:id>` : idXml(n.fn, 'ref');
        return `<ml:apply>${head}${n.args.length > 1 ? `<ml:sequence>${a}</ml:sequence>` : a}</ml:apply>`;
      }
      case 'matrix': {
        let s = '';
        for (let j = 0; j < n.cols; j++) for (let i = 0; i < n.rows; i++) s += toXml(n.cells[i * n.cols + j]);
        return `<ml:matrix rows="${n.rows}" cols="${n.cols}">${s}</ml:matrix>`;
      }
      case 'op': {
        if (n.op === 'range') return `<ml:range>${n.args.map(toXml).join('')}</ml:range>`;
        if (n.args.length > 2 && n.op !== 'indexer') { // binary, left-associative
          let acc = { t: 'op', op: n.op, args: n.args.slice(0, 2) };
          for (const x of n.args.slice(2)) acc = { t: 'op', op: n.op, args: [acc, x] };
          return toXml(acc);
        }
        return `<ml:apply><ml:${n.op} />${n.args.map(toXml).join('')}</ml:apply>`;
      }
    }
    return '<ml:placeholder />';
  }
  function unitXml(n) {
    const lab = x => { if (x.t === 'id') x.label = 'UNIT'; else if (x.t === 'op') x.args.forEach(lab); else if (x.t === 'parens') lab(x.e); };
    lab(n);
    return toXml(n).replace(/ label-is-contextual="true"/g, '');
  }

  // ------------------------------------------------------------ text (XAML)
  async function readXamlPackage(bytes) {
    const z = await JSZip.loadAsync(bytes);
    const f = z.file('Xaml/Document.xaml') || Object.values(z.files).find(f => /\.xaml$/i.test(f.name));
    const xml = f ? await f.async('string') : '<Section xmlns="' + NS.xaml + '"/>';
    const d = parseXml(xml);
    const sec = d.documentElement;
    const paras = [], lists = [];
    const attrsOf = (n) => { const o = {}; for (const a of Array.from(n.attributes)) if (!/^xmlns/.test(a.name)) o[a.name] = a.value; return o; };
    const sz0 = parseFloat(sec.getAttribute('FontSize')) || 16;
    // WPF lays blocks out with margins; a block without a Margin has "auto" ones: one line above and below
    const readPara = (p, ctx) => {
      const para = { runs: [], align: p.getAttribute('TextAlignment') || ctx.align || '' };
      const ti = parseFloat(p.getAttribute('TextIndent')); if (ti) para.indent = ti;
      const mAttr = p.getAttribute('Margin');
      if (mAttr != null) { const mg = mAttr.split(',').map(parseFloat); if (mg.length === 1 && isFinite(mg[0])) para.margin = [mg[0], mg[0], mg[0], mg[0]]; else if (mg.length === 4 && mg.every(isFinite)) para.margin = mg; }
      else para.auto = true;
      const size = parseFloat(p.getAttribute('FontSize')) || ctx.size || sz0;
      para.am = Math.round(size * 1.15 * 100) / 100;
      if (ctx.list) { para.list = ctx.list; para.lx = ctx.lx; }
      const sty = (c, st) => {
        const s2 = { ...st };
        if (c.getAttribute('FontWeight') === 'Bold') s2.b = true; else if (c.getAttribute('FontWeight') === 'Normal') delete s2.b;
        if (c.getAttribute('FontStyle') === 'Italic') s2.i = true; else if (c.getAttribute('FontStyle') === 'Normal') delete s2.i;
        if (c.getAttribute('FontSize')) s2.size = parseFloat(c.getAttribute('FontSize'));
        if (c.getAttribute('FontFamily')) s2.ff = c.getAttribute('FontFamily');
        return s2;
      };
      const walk = (n, st) => {
        for (const c of Array.from(n.childNodes)) {
          if (c.nodeType === 3) { if (c.nodeValue) para.runs.push({ text: c.nodeValue, ...st }); continue; }
          if (c.nodeType !== 1) continue;
          if (c.localName === 'LineBreak') { para.runs.push({ text: '\n', ...st }); continue; }
          const s2 = sty(c, st);
          if (c.localName === 'Bold') s2.b = true;
          if (c.localName === 'Italic') s2.i = true;
          if (c.localName === 'Underline' || /Underline/.test(c.getAttribute('TextDecorations') || '')) s2.u = true;
          const fg = c.getAttribute('Foreground'); if (fg && fg !== '#FF000000') s2.color = fg;
          walk(c, s2);
        }
      };
      walk(p, sty(p, ctx.st || {}));
      paras.push(para); return para;
    };
    const four = (v) => { if (v == null) return null; const m = v.split(',').map(parseFloat); if (m.length === 1 && isFinite(m[0])) return [m[0], m[0], m[0], m[0]]; return m.length === 4 && m.every(isFinite) ? m : null; };
    const blocks = (node, ctx) => {
      for (const c of kids(node)) {
        if (c.localName === 'Paragraph') readPara(c, ctx);
        else if (c.localName === 'Section') blocks(c, { ...ctx, size: parseFloat(c.getAttribute('FontSize')) || ctx.size });
        else if (c.localName === 'List') {
          const li = lists.length, L = { attrs: attrsOf(c), items: [] }; lists.push(L);
          const size = parseFloat(c.getAttribute('FontSize')) || ctx.size || sz0, line = size * 1.15;
          const lm = four(c.getAttribute('Margin')) || [0, line, 0, line];
          const pd = four(c.getAttribute('Padding')) || [size * 1.5, 0, 0, 0];
          const first = paras.length;
          for (const it of kids(c)) {
            if (it.localName !== 'ListItem') continue;
            const ii = L.items.length; L.items.push(attrsOf(it));
            const im = four(it.getAttribute('Margin')) || [0, 0, 0, 0];
            blocks(it, { ...ctx, size, list: [li, ii], lx: (ctx.lx || 0) + lm[0] + pd[0] + im[0] });
          }
          if (paras.length > first) { paras[first].lt = Math.max(paras[first].lt || 0, lm[1]); paras[paras.length - 1].lb = Math.max(paras[paras.length - 1].lb || 0, lm[3]); }
        }
      }
    };
    blocks(sec, { size: sz0 });
    const attrs = {};
    for (const a of Array.from(sec.attributes)) if (!/^xmlns/.test(a.name)) attrs[a.name] = a.value;
    return { paras, attrs, lists };
  }
  function xamlColor(c) { return /^#[0-9a-f]{8}$/i.test(c || '') ? c : null; }
  function buildXaml(paras, attrs, lists) {
    const base = attrs && Object.keys(attrs).length ? attrs : { 'xml:space': 'preserve', TextAlignment: 'Left', LineHeight: 'Auto', IsHyphenationEnabled: 'False', 'xml:lang': 'en-us', FlowDirection: 'LeftToRight', FontFamily: 'Tahoma', FontStyle: 'Normal', FontWeight: 'Normal', FontStretch: 'Normal', FontSize: '14.666666666666668', Foreground: '#FF000000' };
    const at = Object.entries(base).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
    const one = p => {
      const runs = p.runs.map(r => {
        const parts = r.text.split('\n');
        const a = ['style="Normal"'];
        if (r.b) a.push('FontWeight="Bold"');
        if (r.i) a.push('FontStyle="Italic"');
        if (r.u) a.push('TextDecorations="Underline"');
        if (r.size) a.push(`FontSize="${r.size}"`);
        if (r.ff) a.push(`FontFamily="${esc(r.ff)}"`);
        if (xamlColor(r.color)) a.push(`Foreground="${r.color}"`);
        return parts.map((t, i) => (i ? '<LineBreak />' : '') + (t ? `<Run ${a.join(' ')}>${esc(t)}</Run>` : '')).join('');
      }).join('');
      return `<Paragraph${p.align ? ` TextAlignment="${esc(p.align)}"` : ''}${p.indent ? ` TextIndent="${p.indent}"` : ''}${p.margin ? ` Margin="${p.margin.join(',')}"` : ''}>${runs || '<Run></Run>'}</Paragraph>`;
    };
    const atS = o => Object.entries(o || {}).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
    let ps = '';
    for (let i = 0; i < paras.length;) {
      const p = paras[i], L = p.list && lists && lists[p.list[0]];
      if (!L) { ps += one(p); i++; continue; }
      const li = p.list[0]; ps += `<List${atS(L.attrs)}>`;
      while (i < paras.length && paras[i].list && paras[i].list[0] === li) {
        const ii = paras[i].list[1]; ps += `<ListItem${atS(L.items[ii])}>`;
        while (i < paras.length && paras[i].list && paras[i].list[0] === li && paras[i].list[1] === ii) ps += one(paras[i++]);
        ps += '</ListItem>';
      }
      ps += '</List>';
    }
    return `<Section xmlns="${NS.xaml}" ${at}>${ps}</Section>`;
  }
  async function buildXamlPackage(paras, attrs, lists) {
    const z = new JSZip();
    const docRel = randId();
    z.file('[Content_Types].xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xaml" ContentType="application/vnd.ms-wpf.xaml+xml" /><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" /></Types>`);
    z.file('_rels/.rels', `${BOM}<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${NS.rel}"><Relationship Type="http://schemas.microsoft.com/wpf/2005/10/xaml/entry" Target="/Xaml/Document.xaml" Id="${docRel}" /></Relationships>`);
    z.file('Xaml/Document.xaml', buildXaml(paras, attrs, lists));
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }
  // WPF FlowDocument symbol offsets (element start/end count as one symbol each), mirroring buildXaml
  function runSyms(r) {
    const parts = r.text.split('\n'); let n = 0;
    parts.forEach((t, i) => { if (i) n += 2; if (t) n += 2 + t.length; });
    return n;
  }
  function paraSyms(p) { const inner = p.runs.reduce((s, r) => s + runSyms(r), 0); return 2 + (inner || 2); }
  function caretOf(paras, pi, ri) {
    let n = 0;
    for (let i = 0; i < pi && i < paras.length; i++) n += paraSyms(paras[i]);
    n += 1;
    const runs = (paras[pi] || { runs: [] }).runs;
    for (let j = 0; j < ri && j < runs.length; j++) n += runSyms(runs[j]);
    return n;
  }
  // caret -> {pi, ci} (paragraph index, character offset within paragraph text)
  function locate(paras, caret) {
    let n = 0;
    for (let i = 0; i < paras.length; i++) {
      const ps = paraSyms(paras[i]);
      if (caret < n + ps || i === paras.length - 1) {
        let k = n + 1, ci = 0;
        for (const r of paras[i].runs) {
          const rs = runSyms(r);
          if (caret <= k) return { pi: i, ci };
          if (caret < k + rs) return { pi: i, ci: ci + Math.max(0, Math.min(r.text.length, caret - k - 1)) };
          k += rs; ci += r.text.length;
        }
        return { pi: i, ci };
      }
      n += ps;
    }
    return { pi: 0, ci: 0 };
  }
  const plainText = paras => paras.map(p => p.runs.map(r => r.text).join('')).join('\n');

  // ------------------------------------------------------------ open
  function relsPathFor(part) { const i = part.lastIndexOf('/'); return part.slice(0, i) + '/_rels/' + part.slice(i + 1) + '.rels'; }
  function resolveTarget(from, target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = from.split('/'); parts.pop();
    for (const s of target.split('/')) { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s); }
    return parts.join('/');
  }
  function readFormat(fmtEl, def) {
    const f = { ...def };
    if (!fmtEl) return f;
    for (const c of kids(fmtEl)) {
      if (c.localName === 'decimal' || c.localName === 'engineering' || c.localName === 'scientific' || c.localName === 'general') {
        if (c.getAttribute('precision')) f.precision = parseInt(c.getAttribute('precision'));
        f.trailingZeros = c.getAttribute('show-trailing-zeros') === 'true';
        f.mode = c.localName;
      }
    }
    return f;
  }

  async function open(data, name = 'Document') {
    const zip = await JSZip.loadAsync(data);
    const rootRels = parseXml(await zip.file('_rels/.rels').async('string'));
    let wsPath = 'mathcad/worksheet.xml';
    for (const r of Array.from(rootRels.getElementsByTagName("Relationship"))) { const t = resolveTarget('', r.getAttribute('Target')); if (/worksheet\.xml$/.test(t)) wsPath = t; }
    const wsFile = zip.file(wsPath);
    if (!wsFile) throw new Error('Fișierul nu conține o foaie de calcul (worksheet.xml).');
    const ws = parseXml(await wsFile.async('string'));
    if (ws.getElementsByTagName('parsererror').length) throw new Error('worksheet.xml nu poate fi citit.');
    const relsPath = relsPathFor(wsPath);
    const relsDoc = zip.file(relsPath) ? parseXml(await zip.file(relsPath).async('string')) : parseXml(`<Relationships xmlns="${NS.rel}"/>`);
    const rels = {};
    for (const r of Array.from(relsDoc.getElementsByTagName('Relationship'))) rels[r.getAttribute('Id')] = resolveTarget(wsPath, r.getAttribute('Target'));

    // defaults from presentation settings
    let fmtDefault = { precision: 3, trailingZeros: false, mode: 'decimal' };
    const presFile = zip.file('mathcad/settings/presentation.xml');
    let presXml = null;
    if (presFile) {
      presXml = parseXml(await presFile.async('string'));
      const res = presXml.getElementsByTagNameNS(NS.ws, 'results')[0];
      if (res) fmtDefault = readFormat(res, fmtDefault);
    }
    let page = null;
    { const pm = presXml && presXml.getElementsByTagName('pageModel')[0];
      if (pm) {
        const PAPER = { Letter: [816, 1056], A4: [793.7, 1122.5], Legal: [816, 1344], A3: [1122.5, 1587.4], A5: [559.4, 793.7], Tabloid: [1056, 1632], Ledger: [1632, 1056], B4: [944.9, 1334.2], B5: [665.2, 944.9], Executive: [696, 960] };
        let [w, h] = PAPER[pm.getAttribute('paper-code')] || PAPER.Letter;
        if (/landscape/i.test(pm.getAttribute('orientation') || '')) [w, h] = [h, w];
        const mg = (pm.getAttribute('margin-type') === 'Custom' && pm.getAttribute('page-margin') || '96,96,96,96').split(',').map(Number);
        page = { paper: PAPER[pm.getAttribute('paper-code')] ? pm.getAttribute('paper-code') : 'Letter', w, h, ml: mg[0] || 96, mt: mg[1] || 96, mr: mg[2] || 96, mb: mg[3] || 96 };
      } }
    let pageBg = presXml && presXml.getElementsByTagName('pageModel')[0]?.getAttribute('page-background-color');
    let origin = 0;
    const calcFile = zip.file('mathcad/settings/calculation.xml');
    if (calcFile) { const c = parseXml(await calcFile.async('string')); const b = c.getElementsByTagName('builtInVariables')[0]; if (b) origin = parseInt(b.getAttribute('array-origin') || '0'); }

    // original results (to keep untouched entries verbatim)
    const origResults = {};
    let resultsPath = 'mathcad/result.xml';
    if (zip.file(resultsPath)) {
      const rd = parseXml(await zip.file(resultsPath).async('string'));
      for (const r of Array.from(rd.documentElement.childNodes)) if (r.nodeType === 1) origResults[r.getAttribute('result-id')] = r;
    }

    const doc = { ext: {}, zip, ws, wsPath, relsDoc, relsPath, rels, regions: [], fmtDefault, origin, origResults, name, pageBg, page, maxRegionId: 0, maxResultRef: 0 };
    const regionsEl = kid(ws.documentElement, 'regions');
    const all = regionsEl ? kids(regionsEl).filter(e => e.localName === 'region') : [];
    for (const el of all) doc.regions.push(await readRegion(doc, el));
    // A text block spans the page and never overlaps what is above it: push it (and everything after it) below
    for (const blk of doc.regions.filter(r => r.kind === 'text' && r.el && kids(r.el)[0] && kids(r.el)[0].getAttribute('is-text-block') === 'true').sort((a, b) => a.top - b.top)) {
      const above = doc.regions.filter(r => r !== blk && r.top < blk.top - 0.5 && r.top + (r.h || 0) > blk.top + 1);
      if (!above.length) continue;
      const d = Math.ceil((Math.max(...above.map(r => r.top + r.h)) - blk.top) / 9.6) * 9.6;
      for (const r of doc.regions) if (r.top >= blk.top - 0.5) r.top += d;
    }
    // regions this app stored in a form Mathcad can read (text / picture) plus their live definition
    const extFile = zip.file(EXT_PATH);
    if (extFile) {
      try {
        const ext = JSON.parse(await extFile.async('string'));
        for (const r of doc.regions) {
          const e = ext.regions && ext.regions[r.id]; if (!e) continue;
          if (e.kind === 'math' && r.kind === 'text' && plainText(r.text.paras).trim() === String(e.src).trim()) {
            try { const ast = MC.parse(e.src); r._fb = r.text; delete r.text; r.kind = 'math'; r.math = { ast, fmt: { ...doc.fmtDefault, ...(e.fmt || {}) }, resultRef: null }; } catch (err) { /* keep as text */ }
          } else if (e.kind === 'plot' && r.kind === 'picture') {
            r._pic = r.picture; delete r.picture; r.kind = 'plot'; r.plot = { spec: e.spec };
          }
        }
      } catch (err) { /* ignore broken extension data */ }
    }
    // track ids (including nested)
    for (const r of Array.from(ws.getElementsByTagNameNS(NS.ws, 'region'))) doc.maxRegionId = Math.max(doc.maxRegionId, parseInt(r.getAttribute('region-id')) || 0);
    for (const m of Array.from(ws.getElementsByTagNameNS(NS.ws, 'math'))) doc.maxResultRef = Math.max(doc.maxResultRef, parseInt(m.getAttribute('resultRef')) || 0);
    return doc;
  }

  function readMath(doc, mathEl) {
    const body = kids(mathEl).find(c => c.localName !== 'resultFormat');
    const fmt = readFormat(kid(mathEl, 'resultFormat'), doc.fmtDefault);
    return { ast: body ? fromXml(body) : { t: 'ph' }, fmt, resultRef: mathEl.getAttribute('resultRef') };
  }

  async function readRegion(doc, el) {
    const r = { id: el.getAttribute('region-id'), el, top: num(el, 'top'), left: num(el, 'left'), w: num(el, 'actualWidth'), h: num(el, 'actualHeight'), width: el.getAttribute('width') ? num(el, 'width') : null, dirty: false };
    const c = kids(el)[0];
    if (!c) { r.kind = 'raw'; r.rawName = 'gol'; return r; }
    if (c.localName === 'math') { r.kind = 'math'; r.math = readMath(doc, c); return r; }
    if (c.localName === 'text') {
      r.kind = 'text';
      const relId = c.getAttribute('item-idref');
      const path = doc.rels[relId];
      r.text = { relId, path, paras: [], attrs: null, inline: [] };
      if (path && doc.zip.file(path)) {
        try { const x = await readXamlPackage(await doc.zip.file(path).async('uint8array')); r.text.paras = x.paras; r.text.attrs = x.attrs; r.text.lists = x.lists; } catch (e) { r.text.paras = [{ runs: [{ text: '' }] }]; }
      }
      const inner = kid(c, 'regions');
      if (inner) for (const ie of kids(inner)) {
        const m = kid(ie, 'math');
        if (m) r.text.inline.push({ el: ie, pos: parseInt(ie.getAttribute('text-caret-position')) || 0, math: readMath(doc, m) });
      }
      return r;
    }
    if (c.localName === 'picture') {
      r.kind = 'picture';
      const img = kids(c)[0];
      const relId = img && img.getAttribute('item-idref');
      const path = relId && doc.rels[relId];
      r.picture = { path, type: img ? img.localName : 'png', dw: img ? num(img, 'display-width', r.w) : r.w, dh: img ? num(img, 'display-height', r.h) : r.h };
      if (path && doc.zip.file(path) && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
        const bytes = await doc.zip.file(path).async('uint8array');
        const mime = /\.jpe?g$/i.test(path) ? 'image/jpeg' : /\.gif$/i.test(path) ? 'image/gif' : 'image/png';
        r.picture.src = URL.createObjectURL(new Blob([bytes], { type: mime }));
      }
      return r;
    }
    if (c.localName === 'Area') {
      r.kind = 'area'; r.area = { collapsed: c.getAttribute('IsCollapsed') === 'true', inner: [] };
      const inner = kid(c, 'regions');
      if (inner) for (const ie of kids(inner)) { const k = kids(ie)[0]; if (k && k.localName === 'math') r.area.inner.push({ top: num(ie, 'top'), left: num(ie, 'left'), w: num(ie, 'actualWidth'), h: num(ie, 'actualHeight'), el: ie, math: readMath(doc, k) }); }
      return r;
    }
    if (c.localName === 'pageBreak') { r.kind = 'pagebreak'; return r; }
    if (c.localName === 'solveblock') {
      r.kind = 'solve'; r.solve = { inner: [] };
      const inner = kid(c, 'regions');
      if (inner) for (const ie of kids(inner)) {
        const k = kids(ie)[0]; if (!k) continue;
        const g = { top: num(ie, 'top'), left: num(ie, 'left'), w: num(ie, 'actualWidth'), h: num(ie, 'actualHeight'), el: ie, cat: ie.getAttribute('solve-block-category') || '' };
        if (k.localName === 'math') r.solve.inner.push({ ...g, math: readMath(doc, k) });
        else if (k.localName === 'text') {
          const path = doc.rels[k.getAttribute('item-idref')]; let paras = [];
          if (path && doc.zip.file(path)) { try { paras = (await readXamlPackage(await doc.zip.file(path).async('uint8array'))).paras; } catch (e) { /* keep empty */ } }
          r.solve.inner.push({ ...g, text: paras });
        }
      }
      return r;
    }
    if (c.localName === 'plot' && kid(c, 'xyPlot')) {
      r.kind = 'xyplot';
      const xy = kid(c, 'xyPlot');
      const axes = kid(xy, 'axes');
      const eqs = ax => { const pe = ax && kid(ax, 'plotEquations'); return pe ? kids(pe).map(e => { const m = kids(e).filter(x => x.localName === 'math').map(x => kids(x)[0] ? fromXml(kids(x)[0]) : { t: 'ph' }); return { e: m[0], u: m[1] && m[1].t !== 'ph' ? m[1] : null }; }) : []; };
      const xa = axes && kid(axes, 'xAxis'), ya = axes && kid(axes, 'yAxis');
      const dom = ax => { const d = ax && kid(ax, 'xyDomain'); if (!d) return {}; const v = n => { const e = kid(d, n); const k = e && kids(e)[0]; return k && k.localName === 'real' ? parseFloat(k.textContent) : null; }; return { lo: v('startValue'), hi: v('endValue'), log: d.getAttribute('scale-type') === 'log' }; };
      const styles = []; const tr = kid(xy, 'traces');
      if (tr) for (const t of kids(tr)) { const s = kid(t, 'traceStyle'); styles.push(s ? { color: (s.getAttribute('color') || '').replace(/^#FF/, '#'), kind: s.textContent.trim(), symbol: s.getAttribute('symbol') } : {}); }
      r.xy = { xs: eqs(xa), ys: eqs(ya), xdom: dom(xa), ydom: dom(ya), styles, w: num(kid(xy, 'graph-size') || el, 'width', r.w), h: num(kid(xy, 'graph-size') || el, 'height', r.h) };
      return r;
    }
    if (c.localName === 'excelComponent' || c.localName === 'chartComponent') {
      r.kind = c.localName === 'excelComponent' ? 'excel' : 'chart';
      r.comp = { inner: [], box: null, el: c };
      const inner = kid(c, 'regions');
      if (inner) for (const ie of kids(inner)) {
        const k = kids(ie)[0]; if (!k) continue;
        const g = { top: num(ie, 'top'), left: num(ie, 'left'), w: num(ie, 'actualWidth'), h: num(ie, 'actualHeight') };
        if (k.localName === 'math') r.comp.inner.push({ ...g, el: ie, math: readMath(doc, k) });
        else if (k.localName === 'excelTable' || k.localName === 'chartOleObject') {
          r.comp.box = g; const path = doc.rels[k.getAttribute('item-idref')];
          if (r.kind === 'excel' && path && doc.zip.file(path) && MC.loadExcel) {
            try { r.comp.book = MC.loadExcel(await doc.zip.file(path).async('uint8array')); } catch (e) { r.comp.bookError = e.message; }
          }
        }
      }
      return r;
    }
    r.kind = 'raw'; r.rawName = c.localName;
    return r;
  }

  // ------------------------------------------------------------ calculate
  function calculate(doc) {
    doc.files = doc.files || new Map();
    const env = { vars: new Map(), origin: doc.origin, depth: 0, files: doc.files, trustScripts: doc.trustScripts };
    const items = [];
    for (const r of doc.regions) {
      if (r.kind === 'math') items.push({ r, m: r.math, top: r.top, left: r.left });
      if (r.kind === 'plot') items.push({ r, plot: true, top: r.top, left: r.left });
      if (r.kind === 'excel' || r.kind === 'chart') items.push({ r, comp: true, top: r.top, left: r.left });
      if (r.kind === 'solve') items.push({ r, solve: true, top: r.top, left: r.left });
      if (r.kind === 'area') r.area.inner.forEach(x => items.push({ r, m: x.math, top: r.top + x.top * 1e-4, left: x.left }));
      if (r.kind === 'xyplot') items.push({ r, xy: true, top: r.top, left: r.left });
      if (r.kind === 'text') r.text.inline.forEach((x, i) => items.push({ r, m: x.math, top: r.top, left: r.left + 0.001 * (i + 1) }));
    }
    items.sort((a, b) => (Math.abs(a.top - b.top) < 0.5 ? a.left - b.left : a.top - b.top));
    // global definitions (≡) are known everywhere in the worksheet
    for (const it of items) if (it.m && it.m.ast.t === 'define' && it.m.ast.global) { it.m.result = MC.runStatement(it.m.ast, env); }
    for (const it of items) {
      if (it.plot) { it.r.plot.data = MC.evalPlot(it.r.plot.spec, env); continue; }
      if (it.comp) { calcComponent(it.r, env); continue; }
      if (it.solve) { calcSolve(it.r, env); continue; }
      if (it.xy) { it.r.xy.data = calcXY(it.r.xy, env); continue; }
      if (it.m.ast.t === 'define' && it.m.ast.global) { it.m.known = new Set(env.vars.keys()); continue; }
      const out = MC.runStatement(it.m.ast, env);
      it.m.result = out;
      it.m.known = new Set(env.vars.keys());
    }
    doc.vars = env.vars;
    return env;
  }

  function writeXY(doc, r) {
    const xy = kid(kid(r.el, 'plot'), 'xyPlot'), axes = kid(xy, 'axes');
    const put = (axEl, list, dom) => {
      if (!axEl) return;
      const pe = kid(axEl, 'plotEquations');
      if (pe) kids(pe).forEach((eq, i) => {
        const slot = list[i]; if (!slot || !slot.e || !isNative(slot.e)) return;
        const m = kids(eq).find(x => x.localName === 'math'); if (!m) return;
        while (m.firstChild) m.removeChild(m.firstChild);
        MC.labelAst(slot.e, new Set(doc.vars ? doc.vars.keys() : []));
        const frag = nsDoc(`<r xmlns:ml="${NS.ml}">${toXml(slot.e)}</r>`);
        for (const c of kids(frag)) m.appendChild(doc.ws.importNode(c, true));
      });
      const d = kid(axEl, 'xyDomain');
      if (d) for (const [nm, v] of [['startValue', dom.lo], ['endValue', dom.hi]]) {
        const e = kid(d, nm); if (!e) continue; while (e.firstChild) e.removeChild(e.firstChild);
        e.appendChild(doc.ws.importNode(nsDoc(`<r xmlns:ml="${NS.ml}">${v == null ? '<ml:placeholder />' : `<ml:real>${v}</ml:real>`}</r>`).firstChild, true));
      }
    };
    put(kid(axes, 'xAxis'), r.xy.xs, r.xy.xdom); put(kid(axes, 'yAxis'), r.xy.ys, r.xy.ydom);
  }
  function calcSolve(r, env) {
    const inner = r.solve.inner.filter(x => x.math).sort((a, b) => (Math.abs(a.top - b.top) < 0.5 ? a.left - b.left : a.top - b.top));
    // guess values stay inside the block; only what the solver line defines comes out
    const sc = { ...env, vars: new Map(env.vars), given: [] };
    const rank = x => (x.cat === 'guess-value' ? 0 : x.cat === 'constraint' ? 1 : x.cat === 'solver' ? 2 : 1);
    for (const x of [...inner].sort((a, b) => rank(a) - rank(b))) {
      const a = x.math.ast;
      if (x.cat === 'constraint' && a.t === 'op') { sc.given.push(a); x.math.result = { constraint: true }; }
      else {
        x.math.result = MC.runStatement(a, sc);
        if (x.cat === 'solver' && x.math.result.defined) [].concat(x.math.result.defined).forEach(k => env.vars.set(k, sc.vars.get(k)));
      }
      x.math.known = new Set(sc.vars.keys());
    }
  }
  function calcXY(xy, env) {
    const out = [];
    const n = Math.max(xy.ys.length, 1);
    for (let i = 0; i < xy.ys.length; i++) {
      const X = xy.xs[i] || xy.xs[0], Y = xy.ys[i];
      const tr = { x: X && X.e ? MC.toText(X.e) : '', y: Y.e ? MC.toText(Y.e) : '', xs: [], ys: [], style: xy.styles[i] || {} };
      try {
        const div = (v, u) => { if (!u) return v; const uq = MC.evaluate(u, { ...env, vars: new Map() }); return MC.isM(v) ? { ...v, data: v.data.map(q => ({ ...q, v: q.v / uq.v })) } : { ...v, v: v.v / uq.v }; };
        let sc = env, xv;
        if (X && X.e && X.e.t === 'id' && !env.vars.has(X.e.sub ? X.e.base + '\u0001' + X.e.sub : X.e.base)) {
          const lo = xy.xdom.lo ?? -10, hi = xy.xdom.hi ?? 10;
          xv = { k: 'm', rows: 401, cols: 1, data: Array.from({ length: 401 }, (_, k) => MC.Q(lo + (hi - lo) * k / 400)), range: true };
          sc = { ...env, vars: new Map(env.vars) }; sc.vars.set(X.e.sub ? X.e.base + '\u0001' + X.e.sub : X.e.base, xv);
        } else xv = X && X.e ? MC.evaluate(X.e, env) : null;
        const yv = div(MC.evaluate(Y.e, sc), Y.u);
        const flat = v => (MC.isM(v) ? v.data : [v]);
        const ys = flat(yv).map(q => q.v);
        const xs = xv ? flat(X.u ? div(xv, X.u) : xv).map(q => q.v) : ys.map((_, k) => k + (env.origin || 0));
        if (xs.length !== ys.length) throw new MC.CalcError(`X are ${xs.length} valori, Y are ${ys.length}`);
        tr.xs = xs; tr.ys = ys;
      } catch (e) { tr.error = e.message; }
      out.push(tr);
    }
    return out.slice(0, n);
  }

  function calcComponent(r, env) {
    const inner = [...r.comp.inner].sort((a, b) => a.top - b.top || a.left - b.left);
    if (r.kind === 'excel') {
      const had = env.vars.has('excel'), prev = env.vars.get('excel');
      if (r.comp.book) env.vars.set('excel', r.comp.book.value);
      for (const x of inner) { x.math.result = MC.runStatement(x.math.ast, env); x.math.known = new Set(env.vars.keys()); }
      if (had) env.vars.set('excel', prev); else env.vars.delete('excel');
      if (!r.comp.book) for (const x of inner) if (!x.math.result.error) x.math.result.error = r.comp.bookError || 'Tabelul Excel nu a putut fi citit';
      return;
    }
    // chart: X := … / X[k] := … and Y[k] := … define the curves
    const sc = { ...env, vars: new Map(env.vars) };
    const Xs = {}, Ys = [];
    for (const x of inner) {
      const a = x.math.ast; x.math.known = new Set(sc.vars.keys());
      try {
        if (a.t !== 'define') continue;
        const v = MC.evaluate(a.rhs.t === 'eval' ? a.rhs.e : a.rhs, sc);
        const nm = a.lhs.t === 'id' ? a.lhs.base : a.lhs.t === 'op' && a.lhs.op === 'indexer' && a.lhs.args[0].t === 'id' ? a.lhs.args[0].base : '';
        const k = a.lhs.t === 'op' ? MC.toText(a.lhs.args[1]) : '*';
        if (nm === 'X') Xs[k] = v; else if (nm === 'Y') Ys.push({ k, y: MC.toText(a.rhs), v });
        x.math.result = {};
      } catch (e) { x.math.result = { error: e.message }; }
    }
    const flatv = v => (MC.isM(v) ? v.data.map(q => q.v) : MC.isQ(v) ? [v.v] : []);
    r.comp.data = Ys.map(o => {
      const X = Xs[o.k] || Xs['*'] || Object.values(Xs)[0]; const ys = flatv(o.v); const xs = X ? flatv(X) : ys.map((_, i) => i);
      return xs.length === ys.length ? { y: o.y, xs, ys } : { y: o.y, xs: [], ys: [], error: 'X și Y au lungimi diferite' };
    });
  }

  // ------------------------------------------------------------ save
  function nsDoc(xml) { return parseXml(xml).documentElement; }
  function setGeom(el, r) {
    el.setAttribute('top', String(r.top)); el.setAttribute('left', String(r.left));
    if (r.w) el.setAttribute('actualWidth', String(r.w));
    if (r.h) el.setAttribute('actualHeight', String(r.h));
    if (r.width != null) el.setAttribute('width', String(r.width));
  }
  function mathElXml(m, resultRef) {
    MC.labelAst(m.ast, m.known || new Set());
    return `<math xmlns="${NS.ws}" xmlns:ml="${NS.ml}" resultRef="${resultRef}">${toXml(m.ast)}</math>`;
  }
  function replaceMath(doc, regionEl, m) {
    const old = kid(regionEl, 'math');
    const fmt = old && kid(old, 'resultFormat');
    const ref = (old && old.getAttribute('resultRef')) || String(++doc.maxResultRef);
    m.resultRef = ref;
    const neu = doc.ws.importNode(nsDoc(mathElXml(m, ref)), true);
    if (m.fmtChanged) {
      const f = m.fmt;
      neu.appendChild(doc.ws.importNode(nsDoc(`<resultFormat xmlns="${NS.ws}"><${f.mode === 'engineering' ? 'engineering use-e-notation="false"' : 'decimal'} precision="${f.precision}" show-trailing-zeros="${f.trailingZeros ? 'true' : 'false'}" radix="dec" imaginary-value="i" /></resultFormat>`), true));
      m.fmtChanged = false;
    } else if (fmt) neu.appendChild(fmt.cloneNode(true));
    if (old) regionEl.replaceChild(neu, old); else regionEl.appendChild(neu);
  }

  async function save(doc) {
    const ws = doc.ws;
    const ext = {};
    let regionsEl = kid(ws.documentElement, 'regions');
    if (!regionsEl) { regionsEl = ws.createElementNS(NS.ws, 'regions'); ws.documentElement.appendChild(regionsEl); }
    const keep = new Set(doc.regions.map(r => r.el).filter(Boolean));
    // removed regions: drop element and their text parts
    for (const el of kids(regionsEl)) if (!keep.has(el)) {
      const t = kid(el, 'text'); const relId = t && t.getAttribute('item-idref');
      if (relId) { const path = doc.rels[relId]; if (path) doc.zip.remove(path); dropRel(doc, relId); }
      const pic = kid(el, 'picture'); const pid = pic && kids(pic)[0] && kids(pic)[0].getAttribute('item-idref');
      if (pid) { const path = doc.rels[pid]; if (path) doc.zip.remove(path); dropRel(doc, pid); }
      regionsEl.removeChild(el);
    }
    for (const r of doc.regions) {
      if (!r.el) {
        r.id = String(++doc.maxRegionId);
        r.el = ws.createElementNS(NS.ws, 'region');
        r.el.setAttribute('region-id', r.id);
        regionsEl.appendChild(r.el);
        r.dirty = true;
      }
      setGeom(r.el, r);
      if (r.kind === 'math' && r.math.comboChanged && r.math.ast.t === 'define' && r.math.ast.rhs.t === 'combo') {
        const cb = r.el.getElementsByTagNameNS(NS.ml, 'ComboBoxControl')[0]; if (cb) cb.setAttribute('SelectedRow', String(r.math.ast.rhs.sel));
        r.math.comboChanged = false;
      }
      if (r.kind === 'math' && r.dirty && r.math.ast.t === 'define' && r.math.ast.rhs.t === 'combo') r.dirty = false;
      if (r.kind === 'math' && r.dirty) {
        if (isNative(r.math.ast)) {
          if (r._fb) { dropFallback(doc, r); }
          replaceMath(doc, r.el, r.math);
        }
      }
      if (r.kind === 'math' && !isNative(r.math.ast) && (r.dirty || r._fb)) ext[r.id] = { kind: 'math', src: MC.toText(r.math.ast), fmt: { precision: r.math.fmt.precision, mode: r.math.fmt.mode } };
      if (r.kind === 'plot') { await writePlot(doc, r); ext[r.id] = { kind: 'plot', spec: r.plot.spec }; }
      if (r.kind === 'math' && r.dirty && !isNative(r.math.ast)) await writeFallback(doc, r);
      if (r.kind === 'text' && r.dirty) await writeText(doc, r);
      if (r.kind === 'xyplot' && r.dirty) writeXY(doc, r);
      if (r.kind === 'solve' && r.dirty) {
        for (const x of r.solve.inner) if (x.math && x.dirty && isNative(x.math.ast)) { replaceMath(doc, x.el, x.math); x.dirty = false; }
        for (const x of r.solve.removed || []) if (x.el && x.el.parentNode) x.el.parentNode.removeChild(x.el);
        r.solve.removed = [];
      }
      if (r.kind === 'picture' && r.picture.bytes && !kid(r.el, 'picture')) writePicture(doc, r);
      if (r.kind === 'picture') { const im = kid(r.el, 'picture') && kids(kid(r.el, 'picture'))[0]; if (im) { im.setAttribute('display-width', String(r.w)); im.setAttribute('display-height', String(r.h)); } r.el.setAttribute('width', String(r.w)); r.el.setAttribute('height', String(r.h)); }
      r.dirty = false;
    }
    // order regions in document order (top, left) like a worksheet expects
    const ordered = [...doc.regions].sort((a, b) => a.top - b.top || a.left - b.left);
    for (const r of ordered) regionsEl.appendChild(r.el);

    doc.zip.file(doc.wsPath, BOM + '<?xml version="1.0" encoding="utf-8"?>' + ser(ws).replace(/^<\?xml[^>]*\?>/, ''));
    doc.zip.file(doc.relsPath, BOM + '<?xml version="1.0" encoding="utf-8"?>' + ser(doc.relsDoc).replace(/^<\?xml[^>]*\?>/, ''));
    doc.zip.file('mathcad/result.xml', buildResults(doc));
    if (doc.page && doc.pageDirty) {
      const pf = doc.zip.file('mathcad/settings/presentation.xml');
      if (pf) {
        const px = parseXml(await pf.async('string')), pm = px.getElementsByTagName('pageModel')[0];
        if (pm) {
          const pg = doc.page, r1 = v => String(Math.round(v * 10) / 10);
          pm.setAttribute('paper-code', pg.paper || 'A4'); pm.setAttribute('orientation', pg.w > pg.h ? 'Landscape' : 'Portrait');
          pm.setAttribute('margin-type', 'Custom'); pm.setAttribute('page-margin', [pg.ml, pg.mt, pg.mr, pg.mb].map(r1).join(','));
          doc.zip.file('mathcad/settings/presentation.xml', BOM + '<?xml version="1.0" encoding="utf-8"?>' + ser(px).replace(/^<\?xml[^>]*\?>/, ''));
        }
      }
    }
    if (Object.keys(ext).length) {
      doc.zip.file(EXT_PATH, JSON.stringify({ app: 'Calcul', version: 1, regions: ext }, null, 1));
      const ct = doc.zip.file('[Content_Types].xml');
      if (ct) { let x = await ct.async('string'); if (!/Extension="json"/i.test(x)) { x = x.replace('<Default ', '<Default Extension="json" ContentType="application/json" /><Default '); doc.zip.file('[Content_Types].xml', x); } }
    } else if (doc.zip.file(EXT_PATH)) doc.zip.remove(EXT_PATH);
    // keep [Content_Types].xml first in the archive
    const out = new JSZip();
    const names = Object.keys(doc.zip.files).filter(n => !doc.zip.files[n].dir);
    names.sort((a, b) => (a === '[Content_Types].xml' ? -1 : b === '[Content_Types].xml' ? 1 : 0));
    for (const n of names) out.file(n, await doc.zip.file(n).async('uint8array'), { createFolders: false });
    return out.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.mathsoft.mathcadprime' });
  }
  const EXT_PATH = 'calcul/extensions.json';
  // functions only this app knows: kept as text in the worksheet so other programs don't misread them
  const SOLVER_FN = new Set(['Find', 'Maximize', 'Minimize', 'Minerr']);
  const OWN_FUNCS = new Set(['deriv', 'integral', 'diff', 'simplify', 'rkadapt', 'slider', 'checkbox', 'textbox', 'js', 'python', 'include', 'expand', 'factor', 'solve', 'integrate', 'limit']);
  const NATIVE_OPS = new Set(['plus', 'minus', 'mult', 'div', 'pow', 'neg', 'nthRoot', 'degree_op', 'scale', 'greaterOrEqual', 'indexer', 'equal', 'matcol', 'matrow', 'lessOrEqual', 'lessThan', 'greaterThan', 'notEqual', 'absval', 'percent', 'vectorize']);
  // only constructs seen in real .mcdx files are written as Mathcad math; the rest as readable text
  function isNative(n) {
    if (!n) return true;
    switch (n.t) {
      case 'num': case 'id': case 'ph': case 'str': case 'imag': return true;
      case 'parens': return isNative(n.e);
      case 'program': return n.body.every(stmtNative);
      case 'parens': return isNative(n.e);
      case 'op': return (NATIVE_OPS.has(n.op) || (n.op === 'range' && n.args.length === 2)) && n.args.every(isNative);
      case 'call': return n.args.length >= 1 && !OWN_FUNCS.has(n.fn.base) && n.args.every(isNative);
      case 'define': return (n.lhs.t === 'id' || (n.lhs.t === 'matrix' && n.lhs.cells.every(c => c.t === 'id')) || (n.lhs.t === 'call' && n.lhs.args.every(a => a.t === 'id')) || (n.lhs.t === 'op' && n.lhs.op === 'indexer' && n.lhs.args.every(isNative))) && isNative(n.rhs);
      case 'eval': return isNative(n.e) && isNative(n.unit);
    }
    return false;
  }
  function dropFallback(doc, r) {
    const t = kid(r.el, 'text'); if (t) r.el.removeChild(t);
    if (r._fb && r._fb.relId) { const path = doc.rels[r._fb.relId]; if (path) doc.zip.remove(path); dropRel(doc, r._fb.relId); }
    r._fb = null; r.el.removeAttribute('width');
  }
  async function writeFallback(doc, r) {
    const m = kid(r.el, 'math'); if (m) r.el.removeChild(m);
    r.math.resultRef = null;
    const src = MC.toText(r.math.ast);
    r._fb = r._fb || { relId: null, path: null, attrs: null, inline: [] };
    r._fb.paras = src.split('\n').map(line => ({ runs: [{ text: line }] }));
    r._fb.attrs = null;
    const proxy = { el: r.el, text: r._fb, w: Math.max(r.w || 0, 120), width: Math.max(r.w || 0, 120) };
    await writeText(doc, proxy);
  }
  async function writePlot(doc, r) {
    if (!MC.plotRenderer) return;
    let bytes; try { bytes = await MC.plotRenderer(r); } catch (e) { return; }
    if (!bytes) return;
    const old = kid(r.el, 'picture');
    if (old) { r.el.removeChild(old); const im = kids(old)[0]; const rid = im && im.getAttribute('item-idref'); if (rid) { const path = doc.rels[rid]; if (path) doc.zip.remove(path); dropRel(doc, rid); } }
    writePicture(doc, { el: r.el, w: r.w, h: r.h, picture: { bytes } });
    r.el.setAttribute('width', String(r.w)); r.el.setAttribute('height', String(r.h));
  }
  function writePicture(doc, r) {
    let n = 0; while (doc.zip.file(`mathcad/media/Image${n}.png`)) n++;
    const path = `mathcad/media/Image${n}.png`, relId = randId();
    doc.zip.file(path, r.picture.bytes);
    const rel = doc.relsDoc.createElementNS(NS.rel, 'Relationship');
    rel.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'); rel.setAttribute('Target', '/' + path); rel.setAttribute('Id', relId);
    doc.relsDoc.documentElement.appendChild(rel); doc.rels[relId] = path;
    r.el.appendChild(doc.ws.importNode(nsDoc(`<picture xmlns="${NS.ws}"><png item-idref="${relId}" display-width="${r.w}" display-height="${r.h}" /></picture>`), true));
    r.picture.path = path; delete r.picture.bytes;
  }
  function dropRel(doc, relId) {
    for (const r of Array.from(doc.relsDoc.getElementsByTagName('Relationship'))) if (r.getAttribute('Id') === relId) r.parentNode.removeChild(r);
    delete doc.rels[relId];
  }
  async function writeText(doc, r) {
    const t = r.text;
    let textEl = kid(r.el, 'text');
    if (!t.relId || !t.path) {
      let n = 0; while (doc.zip.file(`mathcad/xaml/FlowDocument${n}.XamlPackage`)) n++;
      t.path = `mathcad/xaml/FlowDocument${n}.XamlPackage`;
      t.relId = randId();
      const rel = doc.relsDoc.createElementNS(NS.rel, 'Relationship');
      rel.setAttribute('Type', REL_FLOW); rel.setAttribute('Target', '/' + t.path); rel.setAttribute('Id', t.relId);
      doc.relsDoc.documentElement.appendChild(rel);
      doc.rels[t.relId] = t.path;
    }
    if (!textEl) {
      textEl = doc.ws.importNode(nsDoc(`<text xmlns="${NS.ws}" item-idref="${t.relId}"><FlowDocument FontFamily="Tahoma" FontStyle="Normal" FontWeight="Normal" FontSize="14.666666666666668" Foreground="#FF000000" Background="#00FFFFFF" TextAlignment="Left" xml:lang="en-us" Typography.Variants="Normal" xmlns="${NS.xaml}" /></text>`), true);
      r.el.appendChild(textEl);
    }
    if (r.width == null) r.width = r.w, r.el.setAttribute('width', String(r.w));
    doc.zip.file(t.path, await buildXamlPackage(t.paras, t.attrs, t.lists));
    // inline math caret positions
    for (const x of t.inline) if (x.el) x.el.setAttribute('text-caret-position', String(x.pos));
  }
  function buildResults(doc) {
    const byId = {};
    for (const [id, el] of Object.entries(doc.origResults)) byId[id] = ser(el).replace(/ xmlns(:\w+)?="[^"]*"/g, '');
    const parts = { push: x => { byId[x.match(/result-id="(\d+)"/)[1]] = x; } };
    const real = (q, f) => (MC.dimZero(q.d) || f !== 1) && isFinite(q.v) ? `<ml:real>${q.v / f}</ml:real>` : null;
    const add = m => {
      if (!m || !m.resultRef) return;
      const id = m.resultRef;
      const v = m.result && m.result.value;
      if (!m.touched && doc.origResults[id]) return;
      const f = m.result && m.result.unit ? m.result.unit.q.v : 1;
      let body = null;
      if (v && MC.isQ(v)) body = real(v, f);
      else if (v && MC.isM(v) && v.data.every(q => real(q, f))) { let s = ''; for (let j = 0; j < v.cols; j++) for (let i = 0; i < v.rows; i++) s += real(v.data[i * v.cols + j], f); body = `<ml:matrix rows="${v.rows}" cols="${v.cols}">${s}</ml:matrix>`; }
      parts.push(body ? `<resultData result-id="${id}" calculation-status="Synchronized"><ml:result>${body}</ml:result></resultData>` : `<resultData result-id="${id}" calculation-status="Synchronized" />`);
    };
    for (const r of doc.regions) {
      if (r.kind === 'math') add(r.math);
      if (r.kind === 'text') r.text.inline.forEach(x => add(x.math));
    }
    const ids = Object.keys(byId).sort((a, b) => a - b);
    return `${BOM}<?xml version="1.0" encoding="utf-8"?><resultsList xmlns:ml="${NS.ml}" xmlns:u="${NS.u}" xmlns="${NS.res}">${ids.map(i => byId[i]).join('')}</resultsList>`;
  }

  // ------------------------------------------------------------ new document
  async function blank(name = 'Document nou') {
    const z = new JSZip();
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    z.file('[Content_Types].xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/vnd.openxmlformats-officedocument.mathprocessingml.mathcad.main+xml" /><Default Extension="XamlPackage" ContentType="application/zip" /><Default Extension="png" ContentType="image/png" /><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" /><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml" /><Override PartName="/docProps/app.xml" ContentType="application/mathcad.extended-properties+xml" /><Override PartName="/mathcad/settings/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.mathprocessingml.mathcad.settings.presentation+xml" /><Override PartName="/mathcad/settings/calculation.xml" ContentType="application/vnd.openxmlformats-officedocument.mathprocessingml.mathcad.settings.calculation+xml" /><Override PartName="/mathcad/result.xml" ContentType="application/vnd.openxmlformats-officedocument.mathprocessingml.mathcad.result+xml" /><Override PartName="/mathcad/integration.xml" ContentType="application/vnd.openxmlformats-officedocument.mathprocessingml.mathcad.integration+xml" /></Types>`);
    z.file('_rels/.rels', `${BOM}<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${NS.rel}"><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="/mathcad/worksheet.xml" Id="${randId()}" /><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="/mathcad/header.xml" Id="${randId()}" /><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="/mathcad/footer.xml" Id="${randId()}" /><Relationship Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="/docProps/core.xml" Id="${randId()}" /></Relationships>`);
    z.file('docProps/core.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(name)}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
    z.file('docProps/app.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><properties xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns="http://schemas.mathsoft.com/extended-properties"><appVersion>12.0.1.0</appVersion><serializationVersion architecture="x64" Culture="en-US" UiCulture="en-US">12.0.0.0</serializationVersion><engineVersion>12.0.1.3</engineVersion><schemaPropertiesList><schemaProperties name="App" version="1.3.4" /><schemaProperties name="Calculation" version="1.11.0" /><schemaProperties name="Integration" version="1.3.1" /><schemaProperties name="Math" version="5.10.9" /><schemaProperties name="Presentation" version="1.14.0" /><schemaProperties name="Provenance" version="1.3.1" /><schemaProperties name="Result" version="1.8.1" /><schemaProperties name="SimpleTypes" version="1.3.2" /><schemaProperties name="Units" version="12.3.1" /><schemaProperties name="Worksheet" version="5.11.2" /></schemaPropertiesList></properties>`);
    z.file('mathcad/worksheet.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><worksheet msg-id="NoMessage" ${WS_NS_DECL}><regions /></worksheet>`);
    z.file('mathcad/_rels/worksheet.xml.rels', `${BOM}<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${NS.rel}"></Relationships>`);
    z.file('mathcad/header.xml', `<header ${WS_NS_DECL}><regions /></header>`);
    z.file('mathcad/footer.xml', `<footer ${WS_NS_DECL}><regions /></footer>`);
    z.file('mathcad/integration.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><integration xmlns="http://schemas.mathsoft.com/integration10" />`);
    z.file('mathcad/result.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><resultsList xmlns:ml="${NS.ml}" xmlns:u="${NS.u}" xmlns="${NS.res}" />`);
    z.file('mathcad/settings/calculation.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><calculation cache-worksheet="true" xmlns="http://schemas.ptc.com/mathcad/settings/calculation10"><builtInVariables array-origin="0" convergence-tolerance="0.001" constraint-tolerance="0.001" prn-col-width="8" prn-precision="4" random-seed="1" /><calculationBehavior automatic-recalculation="true" strings-use-origin="false" matrix-strict-singularity-check="false" exact-boolean="false" units-in-symbolics="false" constants-in-symbolics="false" symbolic-engine="axiom" bin-oct-hex-mode="false" /><units><customUnitSystem base-unit-system="si"><baseUnits /><derivedUnits /></customUnitSystem><currentUnitSystem name="si" /></units></calculation>`);
    z.file('mathcad/settings/presentation.xml', `${BOM}<?xml version="1.0" encoding="utf-8"?><presentation xmlns:ws="${NS.ws}" xmlns="http://schemas.ptc.com/mathcad/settings/presentation10"><pageModel paper-code="A4" grid-size="Standard" orientation="Portrait" margin-type="Standard" starting-page-number="1" total-pages-offset="0" show-hf-grid="true" page-background-color="#FFFFFFFF" spell-check-enabled="false" /><mathRendering><ws:results><decimal precision="3" show-trailing-zeros="false" radix="dec" imaginary-value="i" xmlns="${NS.ws}" /><matrix size="12,12" offset="0,0" show-indices="false" expand-nested-arrays="false" xmlns="${NS.ws}" /><ws:unit simplify-units="true" /></ws:results></mathRendering></presentation>`);
    const bytes = await z.generateAsync({ type: 'uint8array' });
    return open(bytes, name);
  }

  function newMathRegion(doc, top, left, ast) {
    return { id: null, el: null, kind: 'math', top, left, w: 60, h: 24, width: null, dirty: true, math: { ast, fmt: { ...doc.fmtDefault }, resultRef: null, touched: true } };
  }
  function newTextRegion(doc, top, left, text = '') {
    return { id: null, el: null, kind: 'text', top, left, w: 240, h: 22, width: 240, dirty: true, text: { relId: null, path: null, paras: [{ runs: [{ text }] }], attrs: null, inline: [] } };
  }

  function newPlotRegion(doc, top, left, spec) {
    return { id: null, el: null, kind: 'plot', top, left, w: 420, h: 280, width: 420, dirty: true, plot: { spec } };
  }
  function newPictureRegion(doc, top, left, bytes, w, h, src) {
    return { id: null, el: null, kind: 'picture', top, left, w, h, width: w, dirty: true, picture: { bytes, src, dw: w, dh: h } };
  }
  Object.assign(MC, { newPlotRegion, isNative, newPictureRegion, caretOf, locate, open, save, blank, calculate, fromXml, toXml, newMathRegion, newTextRegion, plainText, readXamlPackage, buildXaml });
})(globalThis.MC = globalThis.MC || {});

// ---------------------------------------------------------- Excel (embedded OLE → xlsx)
(function () {
  const MC = globalThis.MC;
  MC.loadExcel = function (bytes) {
    const X = globalThis.XLSX; if (!X) throw new Error('Cititorul Excel nu s-a încărcat');
    let data = bytes;
    try { const cfb = X.CFB.read(bytes, { type: 'buffer' }); const e = X.CFB.find(cfb, 'Package'); if (e) data = e.content; } catch (e) { /* plain xlsx */ }
    const wb = X.read(data, { type: 'array' });
    const first = wb.SheetNames[0];
    const get = (ref, loose) => {
      let sh = first, rg = ref; const m = ref && /^(.*)!(.*)$/.exec(ref); if (m) { sh = m[1].replace(/^'|'$/g, ''); rg = m[2]; } else if (ref && wb.Sheets[ref]) { sh = ref; rg = null; }
      const ws = wb.Sheets[sh]; if (!ws) throw new MC.CalcError('Foaia „' + sh + '” nu există');
      if (!rg) rg = ws['!ref'] || 'A1';
      const r = X.utils.decode_range(rg.includes(':') ? rg : rg + ':' + rg);
      const rows = r.e.r - r.s.r + 1, cols = r.e.c - r.s.c + 1, d = [];
      for (let i = r.s.r; i <= r.e.r; i++) for (let j = r.s.c; j <= r.e.c; j++) {
        const c = ws[X.utils.encode_cell({ r: i, c: j })];
        if (loose) { d.push(!c || c.v === '' || c.v == null ? MC.Q(NaN) : typeof c.v === 'number' ? MC.Q(c.v) : typeof c.v === 'boolean' ? MC.Q(c.v ? 1 : 0) : { k: 's', v: String(c.v) }); continue; }
        if (!c || typeof c.v !== 'number') throw new MC.CalcError('Celula ' + X.utils.encode_cell({ r: i, c: j }) + ' nu conține un număr');
        d.push(MC.Q(c.v));
      }
      return rows === 1 && cols === 1 ? d[0] : { k: 'm', rows, cols, data: d };
    };
    const set = (ref, v) => {
      let sh = first, rg = ref; const m = /^(.*)!(.*)$/.exec(ref); if (m) { sh = m[1].replace(/^'|'$/g, ''); rg = m[2]; }
      const ws = wb.Sheets[sh]; if (!ws) throw new MC.CalcError('Foaia „' + sh + '” nu există');
      const s0 = X.utils.decode_cell(rg.split(':')[0]);
      const mm = MC.isM(v) ? v : { rows: 1, cols: 1, data: [v] };
      for (let i = 0; i < mm.rows; i++) for (let j = 0; j < mm.cols; j++) {
        const q = mm.data[i * mm.cols + j]; const a = X.utils.encode_cell({ r: s0.r + i, c: s0.c + j });
        ws[a] = q && q.k === 's' ? { t: 's', v: q.v } : { t: 'n', v: q.v };
      }
      const rr = X.utils.decode_range(ws['!ref'] || 'A1:A1'); rr.e.r = Math.max(rr.e.r, s0.r + mm.rows - 1); rr.e.c = Math.max(rr.e.c, s0.c + mm.cols - 1); ws['!ref'] = X.utils.encode_range(rr);
      book.sheets = sheetsOf(); book.rev = (book.rev || 0) + 1;
    };
    const sheetsOf = () => wb.SheetNames.map(n => ({ name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }) }));
    const book = { value: { k: 'x', get, set }, sheets: sheetsOf() };
    return book;
  };
})();
