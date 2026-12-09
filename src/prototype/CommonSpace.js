// The Common Space app: the canvas logic bound to its markup, plus cross-device booking sync.
import { makeDC, setLiteStyles } from '../dc/runtime.jsx';
import { LITE } from './quality.js';
import { saveSnapshot, takeSnapshot } from './resume.js';
import { syncChromeColour } from '../chromeColor.js';
import Logic from './logic.js';
import template from './template.js';
import { PhoneReporter, myBooking, overlay, POLL_MS } from './sync.js';
import './styles.css';

// State that means "a 3D view is being dragged" and state that moves a 3D camera.
const DRAG_KEYS = ['dragging', 'rDrag', 'fdrag', 'vdrag', 'mapDrag', 'cdrag'];
const VIEW_KEYS = ['rot', 'zoom', 'px', 'py', 'focus', 'xrot', 'xtilt', 'vrot', 'trot', 'frot', 'fsel', 'scr'];

if (typeof document !== 'undefined') {
  const vis = () => document.documentElement.classList.toggle('cs-hidden', document.hidden);
  document.addEventListener('visibilitychange', vis);
}

setLiteStyles(LITE);

const Base = makeDC(Logic, template, 'CommonSpaceView');

class CommonSpace extends Base {
  componentDidMount() {
    if (super.componentDidMount) super.componentDidMount();
    syncChromeColour(); setTimeout(syncChromeColour, 700);
    if (this.props.tvMode) {
      this._baseStat = this.state.stat;
      const poll = async () => {
        try {
          const r = await fetch('/api/bookings', { cache: 'no-store' });
          if (r.ok) {
            const { tables } = await r.json();
            const sig = JSON.stringify(tables);
            if (sig !== this._liveSig) { this._liveSig = sig; this.setState({ stat: overlay(this._baseStat, tables) }); }
          }
        } catch { /* offline: keep showing the last state */ }
        if (!this._dead) this._poll = setTimeout(poll, POLL_MS);
      };
      poll();
    } else {
      // Sound: iOS keeps Web Audio silent until it is unlocked inside a tap, and the app's two effects
      // (coaster landing, coaster linked) mostly fire from timers. Unlock on every tap (cheap, and it
      // recovers after the app is backgrounded), sharing the context with the logic's sfx() via this._ac.
      // audioSession 'playback' (iOS 17+) lets them play even with the ringer switch on silent.
      this._unlockAudio = () => {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch { /* unsupported */ }
        try {
          if (!this._ac) this._ac = new AC();
          if (this._ac.state !== 'running') this._ac.resume();
          if (!this._audioPrimed) { // a silent buffer, the classic iOS unlock
            const buf = this._ac.createBuffer(1, 1, 22050), src = this._ac.createBufferSource();
            src.buffer = buf; src.connect(this._ac.destination); src.start(0); this._audioPrimed = true;
          }
        } catch { /* audio unavailable */ }
      };
      ['pointerdown', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, this._unlockAudio, { capture: true, passive: true }));
      // If the browser reloaded the page mid-flow (iOS Safari does this when a tab runs low on
      // memory), pick up on the same screen instead of the loading screen.
      const snap = takeSnapshot();
      if (snap) {
        this.setState(snap, () => { try { this.go(snap.scr); } catch { /* screen setup is best-effort */ } });
      }
      this._reporter = new PhoneReporter();
      this._reporter.update(myBooking(this.state));
    }
  }
  componentDidUpdate(prevProps, prevState, snap) {
    if (super.componentDidUpdate) super.componentDidUpdate(prevProps, prevState, snap);
    if (this._reporter) { this._reporter.update(myBooking(this.state)); saveSnapshot(this.state); }
    this.trackMotion(prevState);
    // Café menu: lift the two pages that swap places for the length of the flip animation.
    if ((prevState.mflip || 0) !== (this.state.mflip || 0) && this.state.scr === 4) {
      clearTimeout(this._mfL);
      this.setState({ mfLift: [prevState.mflip || 0, this.state.mflip || 0] });
      this._mfL = setTimeout(() => this.setState({ mfLift: null }), 520);
    }
    // Coaster: no NFC button. While the "tap your phone to the coaster" instruction is up, the
    // prototype pretends the phone detected the coaster after a short moment.
    const wantNfc = this.state.scr === 6 && (this.state.cp || 0) === 1 && !this.state.cpBusy && !this.state.qr;
    if (wantNfc && !this._nfcT) this._nfcT = setTimeout(() => { this._nfcT = null; if (this.state.scr === 6 && (this.state.cp || 0) === 1 && !this.state.cpBusy && !this.state.qr) this.cpDoLink(); }, 3200);
    if (!wantNfc && this._nfcT) { clearTimeout(this._nfcT); this._nfcT = null; }
    syncChromeColour(); // cheap and batched: re-sample after any change on screen
  }
  // Marks <html> as "moving" while any 3D view is dragged or easing (transitions run up to .9 s),
  // so the CSS can pause the cat animations for those frames.
  trackMotion(prev) {
    const s = this.state;
    const dragging = DRAG_KEYS.some(k => s[k]);
    const changed = VIEW_KEYS.some(k => s[k] !== prev[k]);
    if (!dragging && !changed) return;
    document.documentElement.classList.add('cs-moving');
    clearTimeout(this._still);
    if (!dragging) this._still = setTimeout(() => document.documentElement.classList.remove('cs-moving'), 950);
  }
  componentWillUnmount() {
    this._dead = true; clearTimeout(this._poll); clearTimeout(this._still); clearTimeout(this._mfL);
    document.documentElement.classList.remove('cs-moving');
    if (this._reporter) this._reporter.stop();
    if (this._unlockAudio) ['pointerdown', 'touchend', 'keydown'].forEach(ev => document.removeEventListener(ev, this._unlockAudio, { capture: true }));
    if (super.componentWillUnmount) super.componentWillUnmount();
  }
}
CommonSpace.displayName = 'CommonSpace';
export default CommonSpace;
