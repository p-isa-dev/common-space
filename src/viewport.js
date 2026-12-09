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
  let top = ins.top, bottom = ins.bottom;
  // Home Screen app on iPhone with a see-through status bar: the page is drawn on the whole screen, but
  // iOS reports a viewport one status bar shorter than the screen, and some versions report no safe-area
  // insets at all. Use the real screen height, and when the insets are missing, take the status bar height
  // from the gap and assume the standard Home indicator.
  const portrait = window.innerHeight >= window.innerWidth;
  if (standalone() && portrait && window.screen) {
    const screenH = Math.max(screen.width, screen.height);
    const gap = screenH - h;
    if (gap > 0 && gap <= 80) {
      if (top) {
        // Insets reported: the page is drawn on the whole screen; use its full height.
        h = screenH;
        if (!bottom && top >= 40) bottom = 34;
      } else if (gap >= 20) {
        // No insets reported (seen on recent iOS): the page is one status bar short of the screen and the
        // status bar sits over its top; the strip below the page is outside it, so it is never drawn on.
        // Keep the app inside the page: clear of the status bar at the top, nothing reserved at the bottom.
        top = gap;
      }
    }
  }
  return { w: window.innerWidth, h, safeTop: top, safeBottom: bottom,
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
