// Shared bookings store used by the Vercel function (api/bookings.js) and the Vite dev server.
// Each phone reports its own booking under a device id; the TV reads the merged table map.
//
// Storage is in memory. On Vercel (Fluid compute) one warm instance serves a small demo, and phones
// re-send their booking every few seconds, so a cold start heals itself within one heartbeat.
const TTL_MS = 4 * 60 * 60 * 1000; // a booking can't outlive the 4 h session cap
const TABLE = /^[A-Z][A-Z0-9]{1,3}$/;
const STATUS = new Set(['booked', 'inuse']);

const g = globalThis;
const devices = g.__csDevices || (g.__csDevices = new Map()); // device -> { table, s, t, at }

function prune(now) {
  for (const [id, b] of devices) if (now - b.at > TTL_MS) devices.delete(id);
}

export function readBookings() {
  const now = Date.now();
  prune(now);
  const tables = {};
  for (const b of devices.values()) {
    const prev = tables[b.table];
    if (!prev || b.at > prev.at) tables[b.table] = { s: b.s, t: b.t, at: b.at };
  }
  return { tables, now };
}

export function writeBooking(body) {
  if (!body || typeof body !== 'object') return { error: 'Send JSON.' };
  const device = String(body.device || '').slice(0, 64);
  if (!/^[\w-]{6,64}$/.test(device)) return { error: 'Missing device id.' };
  if (body.table == null) { devices.delete(device); return readBookings(); }
  const table = String(body.table);
  const s = String(body.s);
  if (!TABLE.test(table) || !STATUS.has(s)) return { error: 'Bad table or status.' };
  const t = String(body.t || '').slice(0, 12);
  if (devices.size > 500 && !devices.has(device)) return { error: 'Too many devices.' };
  devices.set(device, { table, s, t, at: Date.now() });
  return readBookings();
}

// Node-style handler: (req, res) with req.body already parsed (Vercel) or attached by the dev middleware.
export function handle(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'GET') { res.statusCode = 200; return res.end(JSON.stringify(readBookings())); }
  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
    const out = writeBooking(body);
    res.statusCode = out.error ? 400 : 200;
    return res.end(JSON.stringify(out));
  }
  res.statusCode = 405; res.setHeader('Allow', 'GET, POST');
  return res.end(JSON.stringify({ error: 'Use GET or POST.' }));
}
