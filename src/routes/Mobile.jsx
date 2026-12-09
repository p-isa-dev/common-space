// "/" — the full-screen mobile app.
// Every screen is laid out for at least 800px of height. On shorter viewports (a phone with its browser
// bars showing is ~660px) the whole app scales down uniformly, so cards, tickets and action buttons never
// overlap and nothing needs scrolling. Taller screens render at 1:1.
import CommonSpace from '../prototype/CommonSpace.js';
import { FullscreenButton } from '../fullscreen.jsx';
import { useViewport } from '../viewport.js';

const DESIGN_H = 800;  // shortest height at which every screen lays out cleanly
const COLUMN = 480;    // the app's max column width (see the root style in template.js)

export default function Mobile() {
  const { w, h: vh, safeTop, safeBottom } = useViewport();
  // Keep the app clear of the status bar and the Home indicator (both 0 in a normal browser tab). The
  // areas behind them are filled with the current screen's colour (csTop / csEdge, see chromeColor.js),
  // so they read as part of the screen rather than as bars. The bottom buttons already sit 30px up, so
  // only the part of the Home indicator area above that is reserved.
  const top = safeTop, bottom = Math.max(0, safeBottom - 12);
  const h = vh - top - bottom;
  const s = Math.min(1, h / DESIGN_H);
  const bw = w / s, bh = h / s;                 // the box the app lays out in, in design px
  const side = Math.max(0, (bw - COLUMN) / 2);  // empty space either side of the column on wide screens
  return (
    <div className="csEdge paper" style={{ position: 'fixed', left: 0, top: 0, width: '100%', height: vh, overflow: 'hidden' }}>
      {top > 0 && <div className="csTop paper" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top + 1 }} />}
      <div style={{ position: 'absolute', left: 0, top, width: bw, height: bh, transform: s < 1 ? `scale(${s})` : undefined, transformOrigin: '0 0' }}>
        <CommonSpace />
        {/* just left of the DEMO pill */}
        <FullscreenButton style={{ position: 'absolute', top: 7, right: side + 70 }} label="Full screen" />
      </div>
    </div>
  );
}
