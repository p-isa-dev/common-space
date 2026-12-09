import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handle } from './server/bookings-store.js';

// Serves /api/bookings in `npm run dev` and `npm run preview`, the way Vercel does once deployed.
function bookingsApi() {
  const mount = server => server.middlewares.use('/api/bookings', (req, res) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e4) req.destroy(); });
    req.on('end', () => {
      try { req.body = raw ? JSON.parse(raw) : null; } catch { req.body = null; }
      handle(req, res);
    });
  });
  return { name: 'bookings-api', configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig({
  plugins: [react(), bookingsApi()],
});
