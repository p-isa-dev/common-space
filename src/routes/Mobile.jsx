// "/" — the full-screen mobile app.
// Every screen is laid out for at least 800px of height. On shorter viewports (a phone with its browser
// bars showing is ~660px) the whole app scales down uniformly, so cards, tickets and action buttons never
// overlap and nothing needs scrolling. Taller screens render at 1:1.
import { useEffect, useState } from 'react';
import CommonSpace from '../prototype/CommonSpace.js';
import { FullscreenButton } from '../fullscreen.jsx';
import { useViewport } from '../viewport.js';

const DESIGN_H = 800;  // shortest height at which every screen lays out cleanly
const COLUMN = 480;    // the app's max column width (see the root style in template.js)

// Triple-tapping the DEMO pill shows a small readout of the viewport values (for layout debugging on
// devices); triple-tap again to hide it.
function useTripleTap(selector) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let taps = [];
    const h = e => {
      // by position, since the first tap opens the demo menu whose backdrop then covers the pill
      const el = document.querySelector(selector); if (!el) return;
      const r = el.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      const now = Date.now(); taps = taps.filter(t => now - t < 700); taps.push(now);
      if (taps.length >= 3) { taps = []; setOn(v => !v); }
    };
    document.addEventListener('pointerdown', h, true);
    return () => document.removeEventListener('pointerdown', h, true);
  }, [selector]);
  return on;
}

export default function Mobile() {
  const { w, h: vh, safeTop, safeBottom, raw } = useViewport();
  const diag = useTripleTap('.demoBtn');
  // The background (csEdge) runs past the bottom of the screen whatever height iOS reports, in the
  // colour of the current screen's own background, so no strip can show below the app.
  // Keep the app clear of the status bar and the Home indicator (both 0 in a normal browser tab). The
  // areas behind them are filled with the current screen's colour (csTop / csEdge, see chromeColor.js),
  // so they read as part of the screen rather than as bars. The bottom buttons already sit 30px up, so
  // only the part of the Home indicator area above that is reserved.
  // iOS also blurs a band just below the status bar, so leave 12px more under it.
  const top = safeTop > 0 ? safeTop + 12 : 0, bottom = Math.max(0, safeBottom - 12);
  const h = vh - top - bottom;
  const s = Math.min(1, h / DESIGN_H);
  const bw = w / s, bh = h / s;                 // the box the app lays out in, in design px
  const side = Math.max(0, (bw - COLUMN) / 2);  // empty space either side of the column on wide screens
  return (
    <div className="csEdge paper" style={{ position: 'fixed', left: 0, top: 0, width: '100%', height: `calc(max(100lvh, ${vh}px) + 80px)`, overflow: 'hidden' }}>
      {top > 0 && <div className="csTop paper" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top + 1 }} />}
      <div style={{ position: 'absolute', left: 0, top, width: bw, height: bh, transform: s < 1 ? `scale(${s})` : undefined, transformOrigin: '0 0',
        // café menu stack: ~625px tall, with ~133px of header above and the cart bar below
        '--ms': Math.max(0.6, Math.min(1, (bh - 245) / 625)).toFixed(3) }}>
        <CommonSpace />
        {/* just left of the DEMO pill */}
        <FullscreenButton style={{ position: 'absolute', top: 7, right: side + 70 }} label="Full screen" />
      </div>
      {diag && (
        <pre style={{ position: 'fixed', left: 8, right: 8, top: safeTop + 44, zIndex: 3000, margin: 0, padding: 10, borderRadius: 12,
          background: 'rgba(30,20,14,.85)', color: '#f6f0e8', font: '11px/1.4 ui-monospace,Menlo,monospace', pointerEvents: 'none', whiteSpace: 'pre-wrap' }}>
          {`layout  w ${w}  h ${vh}  top ${top}  bottom ${bottom}  scale ${s.toFixed(3)}\nraw     ${JSON.stringify(raw)}\ndpr     ${window.devicePixelRatio}  ua ${navigator.userAgent.slice(0, 90)}`}
        </pre>
      )}
    </div>
  );
}
