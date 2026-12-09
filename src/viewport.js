// The visible viewport in CSS px, kept current as browser bars show/hide, the device rotates,
// or the page enters/leaves fullscreen.
import { useEffect, useState } from 'react';

const read = () => {
  const vv = window.visualViewport;
  // visualViewport shrinks while pinch-zoomed; innerWidth/Height are the layout viewport.
  return { w: window.innerWidth, h: Math.round(vv && vv.scale === 1 ? vv.height : window.innerHeight) };
};

export function useViewport() {
  const [vp, setVp] = useState(read);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setVp(v => { const n = read(); return n.w === v.w && n.h === v.h ? v : n; })); };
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
