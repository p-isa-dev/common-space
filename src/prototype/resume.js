// Resume after an unexpected reload.
// iOS Safari silently reloads a tab that runs out of graphics memory, which used to drop people back
// on the loading screen mid-flow. The phone's state is saved (throttled) to sessionStorage and restored
// when the page comes back from a reload within 15 minutes. A fresh visit or a new tab starts clean,
// and "Restart from the loading screen" in Demo mode still restarts.
const KEY = 'cs-resume';
const MAX_AGE = 15 * 60 * 1000;
// Momentary states that shouldn't come back after a reload.
const TRANSIENT = { boot: false, demo: false, bstep: 0, sat: false, dragging: false, rDrag: false, fdrag: false, vdrag: false,
  mapDrag: false, cdrag: false, tearDrag: false, hdrag: false, cpBusy: false, mdrop: false, sheet: '', endAsk: false, toast: '',
  lvStep: 0, bcHold: false, mfDrag: null, mfLift: null, oneAsk: false, callDone: null, earlyAsk: false, cancelAsk: false };

let timer = 0, pending = null;
export function saveSnapshot(state) {
  if (state.boot) { clearTimeout(timer); timer = 0; clearSnapshot(); return; } // back at the loading screen: nothing to resume
  pending = state;
  if (timer) return;
  timer = setTimeout(() => {
    timer = 0;
    try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), state: pending })); } catch { /* full or blocked */ }
  }, 400);
}
export function clearSnapshot() { try { sessionStorage.removeItem(KEY); } catch {} }

export function takeSnapshot() {
  try {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    const reloaded = nav ? nav.type === 'reload' : performance.navigation && performance.navigation.type === 1;
    const raw = sessionStorage.getItem(KEY);
    if (!reloaded || !raw) return null;
    const { at, state } = JSON.parse(raw);
    if (!state || Date.now() - at > MAX_AGE || typeof state.scr !== 'number') return null;
    return { ...state, ...TRANSIENT };
  } catch { return null; }
}
