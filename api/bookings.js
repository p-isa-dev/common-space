// GET  /api/bookings  -> { tables: { T3: { s: 'booked', t: '10:00' } }, now }
// POST /api/bookings  { device, table, s: 'booked' | 'inuse', t }   (table: null releases)
import { handle } from '../server/bookings-store.js';

export default function handler(req, res) {
  return handle(req, res);
}
