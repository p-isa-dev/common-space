// Keeps everything around the app the same colour as the screen being shown: the iPhone status bar area
// (via <meta name="theme-color"> and a strip under the notch), and the page background that shows
// in any gap. The colour is read from whatever is at the top of the current screen, so the orange
// loading screen gets an orange status bar and the paper screens get paper.
const PAPER = '#d4c9bd'; // average colour of the paper texture

let strip = null, meta = null, last = '', lastBottom = '', raf = 0;

function ensure() {
  if (!meta) {
    meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  }
  if (!strip) {
    strip = document.createElement('div');
    strip.setAttribute('aria-hidden', 'true');
    strip.style.cssText = 'position:fixed;left:0;right:0;top:0;height:max(1px,env(safe-area-inset-top));z-index:2147483647;pointer-events:none';
    document.body.appendChild(strip);
  }
}

const opaque = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return !!c && c !== 'transparent'; const p = m[1].split(',').map(Number); return p.length < 4 || p[3] > 0.5; };

function colourAt(x, y) {
  for (let el = document.elementFromPoint(x, y); el && el !== document.documentElement; el = el.parentElement) {
    if (el === strip) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || +cs.opacity < 0.5) continue;
    if (el.classList && el.classList.contains('paper')) return PAPER; // texture over a base colour
    if (opaque(cs.backgroundColor)) return cs.backgroundColor;
  }
  return PAPER;
}

function apply() {
  raf = 0;
  ensure();
  const root = document.documentElement;
  // Top: status bar area and page background.
  const top = strip.getBoundingClientRect().height;
  const c = colourAt(window.innerWidth / 2, top + 2);
  if (c !== last) {
    last = c;
    meta.setAttribute('content', c);
    strip.style.background = c;
    root.style.background = c;
    document.body.style.background = c;
  }
  // Bottom: the strip kept clear for the Home indicator (see routes/Mobile.jsx) takes the colour of the
  // bottom of the screen; paper keeps its texture.
  const col = document.querySelector('#root .scr');
  const bottomY = col ? col.getBoundingClientRect().bottom - 2 : window.innerHeight - 2;
  const b = colourAt(window.innerWidth / 2, bottomY);
  if (b !== lastBottom) {
    lastBottom = b;
    root.style.setProperty('--cs-edge', b);
    root.dataset.edge = b === PAPER ? 'paper' : 'solid';
  }
}

// Call after anything that might change the screen; work is batched to once per frame.
export function syncChromeColour() {
  if (typeof document === 'undefined' || raf) return;
  raf = requestAnimationFrame(apply);
}
