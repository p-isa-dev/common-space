// Keeps everything around the app the same colour as the screen being shown: the iPhone status bar area
// (via <meta name="theme-color"> and a strip under the notch), and the page background that shows
// in any gap. The colour is read from whatever is at the top of the current screen, so the orange
// loading screen gets an orange status bar and the paper screens get paper.
const PAPER = '#d4c9bd'; // average colour of the paper texture
const PAPER_BASE = 'rgb(220, 210, 198)'; // the flat colour under the paper texture; some screens use it bare

let strip = null, meta = null, last = '', lastBottom = '', raf = 0;

function ensure() {
  if (!meta) {
    meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  }
  if (!strip) { // measures the status bar height; draws nothing
    strip = document.createElement('div');
    strip.setAttribute('aria-hidden', 'true');
    strip.style.cssText = 'position:fixed;left:0;right:0;top:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
    document.body.appendChild(strip);
  }
}

const opaque = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return !!c && c !== 'transparent'; const p = m[1].split(',').map(Number); return p.length < 4 || p[3] > 0.5; };

// True when nothing up the tree hides or fades the element out.
function shown(el) {
  for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.5) return false;
  }
  return true;
}

// The colour of the screen's own background at a point: only elements as wide as the app column count,
// so buttons, cards and bottom sheets near the edge are ignored.
function colourAt(x, y) {
  let first = document.elementFromPoint(x, y);
  // Skip past anything faded out or hidden (e.g. a sheet or button mid-transition).
  while (first && !shown(first)) first = first.parentElement;
  const col = document.querySelector('#root .scr');
  const minW = (col ? col.getBoundingClientRect().width : window.innerWidth) * 0.98;
  for (let el = first; el && el !== document.documentElement; el = el.parentElement) {
    if (el === strip) continue;
    if (el.getBoundingClientRect().width < minW) continue; // not full-bleed: a button, card or sheet
    const cs = getComputedStyle(el);
    // Drawn shapes (the home map's park, streets) colour the screen through their fill.
    if (el instanceof SVGElement && !(el instanceof SVGSVGElement) && cs.fill && cs.fill !== 'none' && opaque(cs.fill) && (+cs.fillOpacity || 1) > 0.5) return cs.fill;
    if (el.classList && el.classList.contains('paper')) return PAPER; // texture over a base colour
    if (opaque(cs.backgroundColor)) return cs.backgroundColor === PAPER_BASE ? PAPER : cs.backgroundColor;
  }
  return PAPER;
}

function apply() {
  raf = 0;
  ensure();
  const root = document.documentElement;
  // Top: status bar area and page background.
  const top = strip.getBoundingClientRect().height;
  const col0 = document.querySelector('#root .scr');
  const topY = col0 ? Math.max(top, col0.getBoundingClientRect().top) + 2 : top + 2;
  const c = colourAt(window.innerWidth / 2, topY);
  if (c !== last) {
    last = c;
    // theme-color stays paper (index.html): iOS reads it when the app opens, and on the orange loading
    // screen it would keep an orange bar for the whole session.
    root.style.setProperty('--cs-top', c);
    root.dataset.top = c === PAPER ? 'paper' : 'solid';
  }
  // Bottom: the strip kept clear for the Home indicator (see routes/Mobile.jsx) takes the colour of the
  // bottom of the screen; paper keeps its texture.
  const col = document.querySelector('#root .scr');
  // Sample inside what the browser reports as the viewport: iOS may report it one status bar short.
  const bottomY = Math.min(col ? col.getBoundingClientRect().bottom - 2 : Infinity, window.innerHeight - 2);
  const b = colourAt(window.innerWidth / 2, bottomY);
  if (b !== lastBottom) {
    lastBottom = b;
    root.style.setProperty('--cs-edge', b);
    root.dataset.edge = b === PAPER ? 'paper' : 'solid';
    // Anything outside the app (overscroll, rotation) shows the page background.
    root.style.background = b;
    document.body.style.background = b;
  }
}

// Call after anything that might change the screen. Samples on the next frame, and again once
// transitions have settled (the latest call wins), so views that fade in or slide over are caught.
let settle = 0;
export function syncChromeColour() {
  if (typeof document === 'undefined') return;
  if (!raf) raf = requestAnimationFrame(apply);
  clearTimeout(settle);
  settle = setTimeout(() => { if (!raf) raf = requestAnimationFrame(apply); }, 450);
}
