// Fullscreen for both screens.
// - Android / desktop Chrome, iPad Safari: the Fullscreen API hides the address bar and toolbars.
// - iPhone Safari has no fullscreen for web pages, so the button explains "Add to Home Screen":
//   the home-screen app opens with no browser chrome (see the web app manifests in /public).
import { useCallback, useEffect, useState } from 'react';

const doc = typeof document !== 'undefined' ? document : null;
const fsElement = () => doc && (doc.fullscreenElement || doc.webkitFullscreenElement);
export const canFullscreen = () => !!doc && !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
export const isInstalled = () => typeof window !== 'undefined' && (
  window.matchMedia('(display-mode: fullscreen)').matches ||
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true);

export async function enterFullscreen({ landscape = false } = {}) {
  const el = doc.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  } catch { return false; }
  if (landscape) { try { await screen.orientation.lock('landscape'); } catch { /* not supported: fine */ } }
  return true;
}
export function exitFullscreen() {
  if (!fsElement()) return;
  (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
}

export function useFullscreen() {
  const [on, setOn] = useState(() => !!fsElement() || isInstalled());
  useEffect(() => {
    const sync = () => setOn(!!fsElement() || isInstalled());
    doc.addEventListener('fullscreenchange', sync);
    doc.addEventListener('webkitfullscreenchange', sync);
    return () => { doc.removeEventListener('fullscreenchange', sync); doc.removeEventListener('webkitfullscreenchange', sync); };
  }, []);
  return on;
}

// Keeps the screen awake (TV display). Re-acquired when the tab becomes visible again.
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock = null, dead = false;
    const get = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch { /* denied */ } };
    const vis = () => { if (!dead && document.visibilityState === 'visible') get(); };
    get(); document.addEventListener('visibilitychange', vis);
    return () => { dead = true; document.removeEventListener('visibilitychange', vis); if (lock) lock.release().catch(() => {}); };
  }, [active]);
}

const Icon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);

// A small button. When fullscreen isn't available (iPhone), it opens a how-to card instead.
export function FullscreenButton({ landscape = false, style, className = 'csFsBtn', label = 'Fullscreen' }) {
  const on = useFullscreen();
  const [help, setHelp] = useState(false);
  const go = useCallback(async e => {
    e.stopPropagation();
    if (canFullscreen() && await enterFullscreen({ landscape })) return;
    setHelp(true);
  }, [landscape]);
  if (on) return null;
  return (
    <>
      <button type="button" className={className} style={style} onClick={go} aria-label={label} title={label}><Icon /></button>
      {help && (
        <div className="csFsHelp" role="dialog" aria-label="Open full screen" onClick={() => setHelp(false)}>
          <div className="csFsCard" onClick={e => e.stopPropagation()}>
            <p className="csFsTitle">Open full screen</p>
            <p>This browser can't hide its toolbars for a web page. Add it to your Home Screen instead and it opens with no address bar:</p>
            <ol>
              <li>Tap <b>Share</b> <span aria-hidden="true">(the square with an arrow)</span></li>
              <li>Choose <b>Add to Home Screen</b></li>
              <li>Open <b>Common Space</b> from your Home Screen</li>
            </ol>
            <button type="button" onClick={() => setHelp(false)}>Got it</button>
          </div>
        </div>
      )}
    </>
  );
}
