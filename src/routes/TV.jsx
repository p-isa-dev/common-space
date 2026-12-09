// "/tv" — the floor display. Designed at 1180×820 (iPad landscape); it fills any screen edge to edge:
// the content is scaled so the 1180×820 design always fits, and the paper extends into any extra
// width or height, so there are no black bars on 16:9 TVs or tall phones.
import { useEffect, useState } from 'react';
import { useViewport } from '../viewport.js';
import CommonSpace from '../prototype/CommonSpace.js';
import { FullscreenButton, canFullscreen, enterFullscreen, useFullscreen, useWakeLock } from '../fullscreen.jsx';

const W = 1180, H = 820;

// Hides the fullscreen button after a few seconds without input, like a video player.
function useIdle(ms) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), ms); };
    wake();
    const evs = ['pointermove', 'pointerdown', 'keydown'];
    evs.forEach(e => window.addEventListener(e, wake));
    return () => { clearTimeout(t); evs.forEach(e => window.removeEventListener(e, wake)); };
  }, [ms]);
  return idle;
}

export default function TV() {
  const { w, h } = useViewport();
  const full = useFullscreen();
  const idle = useIdle(3500);
  useWakeLock(true);
  const scale = Math.min(w / W, h / H);
  // Tapping anywhere on the display goes fullscreen (the TV view has nothing else to tap).
  const tap = () => { if (!full && canFullscreen()) enterFullscreen({ landscape: true }); };
  return (
    <div className={'paper' + (idle ? ' csFsIdle' : '')} onClick={tap}
      style={{ position: 'fixed', left: 0, top: 0, width: '100%', height: h, overflow: 'hidden', cursor: idle ? 'none' : 'default' }}>
      <div style={{ width: w / scale, height: h / scale, position: 'absolute', left: 0, top: 0, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <CommonSpace tvMode />
      </div>
      <FullscreenButton landscape className="csFsBtn csFsTv" style={{ right: 18, bottom: 18 }} label="Full screen" />
    </div>
  );
}
