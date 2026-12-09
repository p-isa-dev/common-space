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
  const { w, h } = useViewport();
  const s = Math.min(1, h / DESIGN_H);
  const bw = w / s, bh = h / s;                 // the box the app lays out in, in design px
  const side = Math.max(0, (bw - COLUMN) / 2);  // empty space either side of the column on wide screens
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#f3eee6' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: bw, height: bh, transform: s < 1 ? `scale(${s})` : undefined, transformOrigin: '0 0' }}>
        <CommonSpace />
        {/* just left of the DEMO pill */}
        <FullscreenButton style={{ position: 'absolute', top: 7, right: side + 70 }} label="Full screen" />
      </div>
    </div>
  );
}
