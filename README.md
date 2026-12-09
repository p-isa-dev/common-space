# Common Space

A Vite + React build of the Common Space prototype.

| Route | Screen |
|---|---|
| `/`   | Full-screen mobile app (boot screen, discovery map, booking, coaster, café, receipt, demo mode) |
| `/tv` | Floor 1 display, designed at 1180×820 (iPad landscape) and scaled to fit any screen |

## Live sync between phone and TV

Here's how a booking made on a phone reaches the TV:

- The phone (`/`) reports its booking to `POST /api/bookings` whenever it changes: booked, checked in, or released. It also resends it every 5 s as a heartbeat.
- The TV (`/tv`) polls `GET /api/bookings` every 1.5 s and lays those bookings over the floor plan. Booked tables turn yellow and checked-in tables turn red. The counts at the top update too.

Where the code lives:

- `api/bookings.js` is the Vercel function. `server/bookings-store.js` holds the store and checks the input.
- `src/prototype/sync.js` and `CommonSpace.js` hold the client side.
- `vite.config.js` mounts the same endpoint for `npm run dev` and `npm run preview`.

The store is kept in memory. That's fine for a demo: the phone's heartbeat refills it within 5 s of a cold start. If you need bookings to survive longer than that, swap the `Map` in `bookings-store.js` for Redis (Upstash) from the Vercel Marketplace.

## Fullscreen

**Phone:** a small ⛶ button sits next to DEMO. Android Chrome supports fullscreen directly. iPhone Safari doesn't support fullscreen for web pages, so the button shows how to add the app to the Home Screen. Opened from there, it runs with no address bar or toolbar.

**TV (`/tv`):** tap anywhere, or use the ⛶ button in the corner, to go fullscreen. On Android it also locks to landscape. The button and the cursor hide after a few seconds of no input, and the screen is kept awake. On an iPad, Add to Home Screen from `/tv` installs a separate "CS TV" app that opens straight into the floor display.

**Sizing:**

- The TV view fills any screen edge to edge, with no black bars. The 1180×820 design always fits, and the paper background extends into any extra space.
- The phone app scales down as one piece when the screen is shorter than 800px, such as a phone with its browser bars showing. That way cards and action buttons never overlap and nothing needs scrolling.

## Performance on phones and iPads

Touch devices get a **lite** rendering mode. It keeps the same geometry, colours and outlines, with these differences:

- It drops the riso offset shadow on the 3D faces (about 640 layers) and every `blur()` filter. Blurred shapes become soft gradients instead.
- Drag updates are batched to one per frame.
- The cat animations pause while a 3D view is moving or easing, and everything pauses while the tab is in the background.

To compare, add `?quality=full` or `?quality=lite` to the URL. The choice is remembered on that device.

**If iOS Safari reloads the tab:** iOS Safari reloads a tab when it runs out of memory. If that happens mid-flow, the app resumes on the same screen (for up to 15 minutes) instead of the loading screen. A new tab, or "Restart from the loading screen" in Demo mode, still starts clean.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173  and  http://localhost:5173/tv
npm run build      # outputs dist/
npm run preview    # serve the production build
```

## Update the live site

You first deployed with Vercel Drop, as the project `common-space-vite`. Each new Drop creates a new project and a new URL, so to update the same URL use the CLI. You need Node.js from nodejs.org.

```bash
cd common-space
npx vercel login                                   # once
npx vercel link --yes --project common-space-vite  # once per folder
npx vercel --prod                                  # every time you want to publish changes
```

## Deploy to Vercel

You can deploy in either of these ways:

- **From GitHub:** push this folder to a GitHub repo, then go to vercel.com/new and import it. Vercel detects Vite on its own: the build command is `npm run build` and the output folder is `dist`.
- **From the terminal:** a Vercel project named `common-space` already exists. To deploy to it, run these in this folder:
  ```bash
  npx vercel link --yes --project common-space
  npx vercel --prod
  ```

`vercel.json` sends every path to `index.html`, apart from `/api/…` and `/assets/…`. That's why opening or refreshing `/tv` directly works.

## How it's put together

- `src/router.jsx`: a small History-API router with `usePath`, `navigate` and `Link`.
- `src/routes/Mobile.jsx`, `src/routes/TV.jsx`: the two routes. The TV route renders the same app with `tvMode`.
- `src/prototype/`: the prototype itself.
  - `logic.js` holds the state, handlers and 3D scene.
  - `template.js` holds the markup.
  - `styles.css` holds the styles.
- `src/dc/runtime.jsx`: a small runtime that renders the prototype's markup in React. It handles `{{ bindings }}`, `<sc-if>` and `<sc-for>`.
- `public/assets/`: the logo and the café illustrations and photos.

To change copy or layout, edit `template.js`. To change behaviour, edit `logic.js`. The files keep the same structure as the design canvas, so changes you make there can be copied across.
