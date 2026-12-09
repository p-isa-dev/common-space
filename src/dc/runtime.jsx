// A small React runtime for "Design Component" markup exported from the design canvas.
// It parses the template once (case-preserving, so onClick / viewBox / feTurbulence survive)
// and renders it against the values a logic class returns from renderVals().
//
// Supported syntax:
//   {{ path.to.value }}            text or attribute binding (a dotted lookup, or a literal)
//   attr="{{ fn }}"                whole-value binding passes the raw value (functions, numbers…)
//   attr="a {{ x }} b"             interpolated string
//   <sc-if value="{{ flag }}">     conditional block
//   <sc-for list="{{ items }}" as="item">   repeat; {{ item.x }} and {{ $index }} in scope
import React from 'react';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW_TEXT = new Set(['style', 'script', 'textarea', 'title']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', times: '×', rarr: '→', larr: '←', hellip: '…', ndash: '–', mdash: '—', copy: '©' };

const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e.toLowerCase()] ?? m;
});

// ---------- parsing ----------
export function parseTemplate(src) {
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  let i = 0;
  const top = () => stack[stack.length - 1];
  const pushText = t => { if (!t) return; if (/^\s*$/.test(t) && /\n/.test(t)) return; top().children.push({ text: decode(t) }); };
  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { pushText(src.slice(i)); break; }
    if (lt > i) pushText(src.slice(i, lt));
    if (src.startsWith('<!--', lt)) { const e = src.indexOf('-->', lt + 4); i = e < 0 ? src.length : e + 3; continue; }
    if (src[lt + 1] === '/') {
      const gt = src.indexOf('>', lt);
      const name = src.slice(lt + 2, gt).trim();
      for (let k = stack.length - 1; k > 0; k--) { if (stack[k].tag === name) { stack.length = k; break; } }
      i = gt + 1; continue;
    }
    const m = /^<([A-Za-z][\w:.-]*)/.exec(src.slice(lt, lt + 80));
    if (!m) { pushText('<'); i = lt + 1; continue; }
    const tag = m[1];
    let j = lt + m[0].length;
    const attrs = {};
    let selfClose = false;
    for (;;) {
      while (/\s/.test(src[j])) j++;
      if (src[j] === '>') { j++; break; }
      if (src[j] === '/' && src[j + 1] === '>') { selfClose = true; j += 2; break; }
      const an = /^[^\s=/>]+/.exec(src.slice(j, j + 200));
      if (!an) { j++; continue; }
      const name = an[0]; j += name.length;
      while (/\s/.test(src[j])) j++;
      let val = true;
      if (src[j] === '=') {
        j++; while (/\s/.test(src[j])) j++;
        const q = src[j];
        if (q === '"' || q === "'") { const e = src.indexOf(q, j + 1); val = decode(src.slice(j + 1, e)); j = e + 1; }
        else { const um = /^[^\s>]+/.exec(src.slice(j)); val = decode(um[0]); j += um[0].length; }
      }
      attrs[name] = val;
    }
    const node = { tag, attrs, children: [] };
    top().children.push(node);
    i = j;
    if (RAW_TEXT.has(tag.toLowerCase()) && !selfClose) {
      const end = src.indexOf('</' + tag, i);
      const body = src.slice(i, end < 0 ? src.length : end);
      if (body) node.children.push({ text: tag.toLowerCase() === 'style' ? body : decode(body) });
      const gt = end < 0 ? src.length : src.indexOf('>', end);
      i = gt + 1; continue;
    }
    if (!selfClose && !VOID.has(tag.toLowerCase())) stack.push(node);
  }
  return compile(root);
}

// ---------- binding helpers ----------
const HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
const WHOLE = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/;

function lookup(expr, scope) {
  if (expr === 'true') return true;
  if (expr === 'false') return false;
  if (expr === 'null') return null;
  if (expr === 'undefined' || expr === '') return undefined;
  if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
  if (/^(['"]).*\1$/.test(expr)) return expr.slice(1, -1);
  const parts = expr.split('.');
  let v;
  for (let s = scope; s; s = s.parent) { if (s.vars && Object.prototype.hasOwnProperty.call(s.vars, parts[0])) { v = s.vars[parts[0]]; break; } }
  for (let k = 1; k < parts.length && v != null; k++) v = v[parts[k]];
  return v;
}
const str = v => (v == null || v === false ? '' : String(v));

function binder(raw) {
  if (typeof raw !== 'string' || raw.indexOf('{{') < 0) return () => raw;
  const whole = WHOLE.exec(raw);
  if (whole) { const e = whole[1]; return scope => lookup(e, scope); }
  const pieces = [];
  let last = 0;
  raw.replace(HOLE, (m, e, off) => { pieces.push(raw.slice(last, off)); pieces.push({ e }); last = off + m.length; return m; });
  pieces.push(raw.slice(last));
  return scope => pieces.map(p => (typeof p === 'string' ? p : str(lookup(p.e, scope)))).join('');
}

// ---------- attribute → React prop ----------
const RENAME = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', autocomplete: 'autoComplete', autofocus: 'autoFocus', crossorigin: 'crossOrigin', colspan: 'colSpan', rowspan: 'rowSpan', 'xlink:href': 'xlinkHref', 'xmlns:xlink': 'xmlnsXlink', 'xml:space': 'xmlSpace', srcset: 'srcSet', spellcheck: 'spellCheck', contenteditable: 'contentEditable', enterkeyhint: 'enterKeyHint', inputmode: 'inputMode' };
const camel = s => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
function propName(name) {
  if (RENAME[name]) return RENAME[name];
  if (name.startsWith('sc-camel-')) return camel(name.slice(9));
  if (name.startsWith('aria-') || name.startsWith('data-')) return name;
  if (name.includes('-')) return camel(name);
  return name;
}

function splitDecls(css) {
  const out = [];
  let depth = 0, q = null, cur = '';
  for (const ch of css) {
    if (q) { if (ch === q) q = null; cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ';' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}
const styleCache = new Map();
// Lite rendering (touch devices): blur() filters are among the most expensive things a phone GPU can
// draw, and Safari reloads the tab when they push it out of memory. In lite mode a blur() on a plain
// colour becomes a soft radial gradient, a blur on a radial gradient is dropped (it's already soft),
// and a blur on a conic/linear gradient is kept (it hides hard stops).
let liteStyles = false;
export function setLiteStyles(on) { liteStyles = !!on; styleCache.clear(); }
function lighten(obj) {
  const f = obj.filter && String(obj.filter).trim();
  if (!f || !/^blur\([^)]*\)$/.test(f)) return obj;
  const bg = String(obj.background || obj.backgroundImage || '').trim();
  // Conic and linear gradients often have hard stops (sweeps, wedges) that only the blur softens:
  // without it they show as streaks, so those keep their blur.
  if (/conic-gradient|linear-gradient/i.test(bg)) return obj;
  delete obj.filter;
  if (bg && /^(rgba?|hsla?)\([^)]*\)$|^#[0-9a-f]{3,8}$/i.test(bg)) obj.background = `radial-gradient(closest-side, ${bg} 55%, transparent)`;
  return obj;
}
export function styleObject(css) {
  if (css == null || css === false) return undefined;
  if (typeof css === 'object') return css;
  css = String(css);
  if (styleCache.has(css)) return styleCache.get(css);
  const obj = {};
  for (const d of splitDecls(css)) {
    const c = d.indexOf(':');
    if (c < 0) continue;
    let prop = d.slice(0, c).trim();
    let val = d.slice(c + 1).trim().replace(/\s*!important\s*$/i, '');
    if (!prop) continue;
    if (!prop.startsWith('--')) {
      prop = prop.toLowerCase();
      if (prop.startsWith('-ms-')) prop = 'ms-' + prop.slice(4);
      else if (prop.startsWith('-')) prop = prop.slice(1).replace(/^([a-z])/, (m, x) => x.toUpperCase());
      prop = camel(prop);
    }
    obj[prop] = val;
  }
  if (liteStyles) lighten(obj);
  if (styleCache.size > 5000) styleCache.clear();
  styleCache.set(css, obj);
  return obj;
}

// ---------- pointer-move coalescing ----------
// Touch screens fire pointermove at 120 Hz+, and each move re-renders the whole prototype.
// Moves are queued and delivered once per animation frame (latest position per pointer and handler),
// so a drag costs one render per frame instead of two or three. Down/up/click stay synchronous.
const moveQueue = new Map();
let moveFrame = 0;
function flushMoves() {
  moveFrame = 0;
  const items = [...moveQueue.values()];
  moveQueue.clear();
  for (const { fn, ev } of items) fn(ev);
}
let nextNodeId = 1;
function coalescedMove(fn, id) {
  if (typeof fn !== 'function') return fn;
  return e => {
    const ev = { clientX: e.clientX, clientY: e.clientY, pageX: e.pageX, pageY: e.pageY, pointerId: e.pointerId, pointerType: e.pointerType,
      buttons: e.buttons, pressure: e.pressure, target: e.target, currentTarget: e.currentTarget, timeStamp: e.timeStamp,
      nativeEvent: e.nativeEvent, preventDefault() {}, stopPropagation() {} };
    moveQueue.set(id + ':' + e.pointerId, { fn, ev });
    if (!moveFrame) moveFrame = requestAnimationFrame(flushMoves);
  };
}

// ---------- compile to render functions ----------
function compile(node) {
  if (node.text != null) { const b = binder(node.text); return scope => b(scope); }
  const kids = node.children.map(compile);
  const renderKids = scope => {
    const out = [];
    for (let k = 0; k < kids.length; k++) {
      const r = kids[k](scope);
      if (r == null || r === '') continue;
      out.push(Array.isArray(r) ? React.createElement(React.Fragment, { key: k }, ...r) : (typeof r === 'object' && r && !r.key ? React.cloneElement(r, { key: k }) : r));
    }
    return out;
  };
  const tag = node.tag;
  if (tag === '#root' || tag === 'x-dc') return scope => renderKids(scope);
  if (tag === 'helmet') return () => null;
  if (tag === 'sc-if') {
    const val = binder(node.attrs.value);
    return scope => (val(scope) ? renderKids(scope) : null);
  }
  if (tag === 'sc-for') {
    const list = binder(node.attrs.list);
    const as = node.attrs.as || 'item';
    return scope => {
      const arr = list(scope);
      if (!arr || !arr.length) return null;
      // Items that carry a "key" keep their elements when the list changes; others are matched by position.
      return Array.from(arr, (item, idx) => React.createElement(React.Fragment, { key: item && typeof item === 'object' && item.key != null ? 'k:' + item.key : idx }, ...renderKids({ parent: scope, vars: { [as]: item, $index: idx } })));
    };
  }
  const props = [];
  for (const [name, raw] of Object.entries(node.attrs)) {
    if (name.startsWith('hint-')) continue;
    props.push([propName(name), binder(raw), name === 'style']);
  }
  const isVoid = VOID.has(tag.toLowerCase());
  const nodeId = nextNodeId++; // identifies this element's move handler in the coalescing queue
  return scope => {
    const p = {};
    for (const [n, b, isStyle] of props) {
      const v = b(scope);
      if (isStyle) { const so = styleObject(v); if (so) p.style = so; continue; }
      if (v === undefined) continue;
      p[n] = n === 'onPointerMove' ? coalescedMove(v, nodeId) : v;
    }
    if (tag === 'input' || tag === 'textarea') {
      if ('value' in p && !p.onChange) p.onChange = p.onInput || (() => {});
    }
    if (isVoid) return React.createElement(tag, p);
    if ((tag === 'style') && node.children[0] && node.children[0].text != null) return React.createElement(tag, { ...p, dangerouslySetInnerHTML: { __html: node.children[0].text } });
    return React.createElement(tag, p, ...renderKids(scope));
  };
}

// ---------- the logic base class ----------
// Logic files declare `class Component extends DCLogic { renderVals() { … } }`.
export class DCLogic extends React.Component {}

// Bind a logic class to its template: returns a React component.
export function makeDC(Logic, template, displayName) {
  const view = parseTemplate(template);
  class DC extends Logic {
    render() {
      const vals = this.renderVals ? this.renderVals() : {};
      const kids = view({ vars: vals });
      return React.createElement(React.Fragment, null, ...kids);
    }
  }
  DC.displayName = displayName || Logic.name || 'DC';
  return DC;
}
