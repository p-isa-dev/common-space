// Cross-device booking sync.
// Phone (/): reports its own booking to /api/bookings whenever it changes, plus a heartbeat.
// TV (/tv):  polls /api/bookings every 1.5 s and lays the live bookings over the floor plan.
export const POLL_MS = 1500;
const HEARTBEAT_MS = 5000;

function deviceId() {
  const make = () => 'd-' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  try {
    let id = localStorage.getItem('cs-device');
    if (!id) { id = make(); localStorage.setItem('cs-device', id); }
    return id;
  } catch { return make(); }
}

// The phone's own booking, read from the app state.
//   mine-b  → booked (label: start time)
//   mine-in → checked in, in use (label: end time). While the booking sheet is still open (bstep),
//             mine-in is only a provisional pick, so it isn't reported.
export function myBooking(state) {
  const stat = state.stat || {};
  const table = Object.keys(stat).find(k => stat[k] && (stat[k].s === 'mine-b' || (stat[k].s === 'mine-in' && !state.bstep)));
  if (!table) return null;
  const inUse = stat[table].s === 'mine-in';
  return { table, s: inUse ? 'inuse' : 'booked', t: (inUse ? stat[table].end : stat[table].t) || '' };
}

const key = b => (b ? `${b.table}|${b.s}|${b.t}` : 'none');

export class PhoneReporter {
  constructor() { this.device = deviceId(); this.last = null; this.timer = null; }
  update(booking) {
    const k = key(booking);
    if (k === this.last) return;
    this.last = k; this.current = booking;
    this.send();
    clearInterval(this.timer);
    if (booking) this.timer = setInterval(() => this.send(), HEARTBEAT_MS);
  }
  send() {
    const b = this.current;
    const body = JSON.stringify(b ? { device: this.device, ...b } : { device: this.device, table: null });
    fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
  stop() { clearInterval(this.timer); }
}

// Put the live bookings over the TV's default floor state; tables nobody booked keep their default.
export function overlay(base, live) {
  const out = Object.assign({}, base);
  for (const [id, b] of Object.entries(live || {})) if (id in out) out[id] = { s: b.s, t: b.t };
  return out;
}
