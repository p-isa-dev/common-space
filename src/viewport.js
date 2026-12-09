// The visible viewport in CSS px, kept current as browser bars show/hide, the device rotates,
// or the page enters/leaves fullscreen.
import { useEffect, useState } from 'react';

// Safe-area insets (notch, Home indicator) as resolved by CSS env().
let probe = null;
function insets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
}

const standalone = () => window.navigator.standalone === true ||
  window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches;

const read = () => {
  const vv = window.visualViewport;
  const ins = insets();
  // visualViewport shrinks while pinch-zoomed; innerWidth/Height are the layout viewport.
  let h = Math.round(vv && vv.scale === 1 ? vv.height : window.innerHeight);
  // A Home Screen app on iPhone with a see-through status bar reports a viewport one status bar shorter
  // than the screen, although the page is drawn on the whole screen. Use the real screen height there,
  // so the background reaches the bottom edge. Only when the page really runs under the status bar
  // (a top safe-area inset): with a solid status bar the reported height is already right.
  if (standalone() && ins.top > 0 && window.screen) {
    const portrait = window.innerHeight >= window.innerWidth;
    const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    if (screenH > h && screenH - h <= 80) h = screenH;
  }
  // Under a see-through status bar on a Face ID iPhone there is always a Home indicator, but some iOS
  // versions report no bottom inset to Home Screen apps; assume the standard 34px then.
  let bottom = ins.bottom;
  if (!bottom && standalone() && ins.top >= 40 && window.innerHeight > window.innerWidth) bottom = 34;
  return { w: window.innerWidth, h, safeTop: ins.top, safeBottom: bottom,
    raw: { innerH: window.innerHeight, vvH: vv ? Math.round(vv.height) : null, screenH: window.screen ? screen.height : null,
      insetTop: ins.top, insetBottom: ins.bottom, standalone: standalone() } };
};

export function useViewport() {
  const [vp, setVp] = useState(read);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setVp(v => { const n = read(); return n.w === v.w && n.h === v.h && n.safeTop === v.safeTop && n.safeBottom === v.safeBottom && JSON.stringify(n.raw) === JSON.stringify(v.raw) ? v : n; })); };
    const evs = [[window, 'resize'], [window, 'orientationchange'], [document, 'fullscreenchange'], [document, 'webkitfullscreenchange']];
    evs.forEach(([t, e]) => t.addEventListener(e, on));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      evs.forEach(([t, e]) => t.removeEventListener(e, on));
      if (window.visualViewport) window.visualViewport.removeEventListener('resize', on);
    };
  }, []);
  return vp;
}
