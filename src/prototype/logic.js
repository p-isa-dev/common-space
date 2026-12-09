// Behaviour of the Common Space prototype (state, handlers, 3D scene), as authored on the design canvas.
/* eslint-disable */
import { DCLogic } from '../dc/runtime.jsx';
import { LITE } from './quality.js';
// The coaster's side is 40 flat strips in 3D. Hiding each strip's back stops the far side of the ring
// flickering through the near side on iOS.
// Café menu pages: one shadow for every page. A page that is being dragged or flipped keeps the same
// shadow colour, blur and opacity; only its offset grows, so it reads as lifted off the stack.
const MSHADOW = () => 'drop-shadow(7px 9px 0 rgba(40,25,10,.24)) drop-shadow(0 14px 14px rgba(40,25,10,.3))';
const BACKHIDE = '-webkit-backface-visibility:hidden;backface-visibility:hidden;';
const AMRX = { outlet: /Outlet/, monitor: /Monitor/, quiet: /Soundproof|Pod/, window: /Window|\sT[1-4]$/, screen: /Screen/ };
AMRX.window = /Window| T[1-4]$/;
const AMICON = { outlet: 'M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5', monitor: 'M3 4h18v12H3zM8 21h8M12 16v5', quiet: 'M3 9h4l5-4v14l-5-4H3zM16 9l5 6M21 9l-5 6', window: 'M4 3h16v18H4zM12 3v18M4 12h16', screen: 'M2 4h20M4 4v11h16V4M12 15v3M8 21l4-3 4 3' };
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { boot: true, dur: 2, printed: true, tear: 0, torn: false, tearDrag: false, cdx: 0, cdy: 0, cdrag: false, ck: 0, scr: 0, item: 0, size: 1, qty: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0], [0], [0, 0]], ex: { ice: true, milk: true, mint: true, oat: false, lemon: true, leaf: false }, wob: 0, cart: 0, toast: '',
      rot: -38, zoom: 0.54, px: 12, py: -10, sel: 'T3', noSel: true, focus: null, frot: 0, dragging: false, look: null,
      stat: {
        T1: { s: 'booked', t: '11:00' }, T2: { s: 'open' }, T3: { s: 'open' }, T4: { s: 'inuse', t: '12:30' },
        T5: { s: 'open' }, T6: { s: 'inuse', t: '13:15' }, T7: { s: 'open' }, T8: { s: 'booked', t: '11:30' },
        PA: { s: 'open' }, PB: { s: 'inuse', t: '11:45' }, R3: { s: 'booked', t: '14:30' }, SB: { s: 'open' }
      } };
  }
  k(e) {
    const scr = e.currentTarget.closest('.scr');
    const r = scr ? scr.getBoundingClientRect() : null;
    return r && r.width ? 390 / r.width : 1;
  }
  deselect() {
    const st = this.state; if (st.bstep === 2 || st.bstep === 3) return;
    const stat = Object.assign({}, st.stat);
    if (st.bstep === 1 && st.bprev) stat[st.bseat] = st.bprev;
    this.setState({ stat, bstep: 0, bseat: null, bprev: null, focus: null, noSel: true, rot: this.nearRot(-38), zoom: 0.54, px: 12, py: -10 });
  }
  pickSeat(id) {
    if (this._moved) return;
    this._picked = true; setTimeout(() => { this._picked = false; }, 0);
    const bs = this.state.bstep;
    if (bs === 2 || bs === 3) return;
    if (this.state.focus && this.state.focus.id === id && bs === 0) { this.deselect(); return; }
    if (bs === 1 && id !== this.state.bseat) {
      const stat = Object.assign({}, this.state.stat);
      if (this.state.bprev) stat[this.state.bseat] = this.state.bprev;
      this.setState({ stat, bstep: 0, bseat: null, bprev: null });
    }
    if (this.state.stat[id] && this.state.stat[id].s === 'inuse') {
      clearTimeout(this._lk);
      this.setState({ look: id, lookOut: false, sayN: (this.state.sayN || 0) + 1 });
      this._lk = setTimeout(() => { this.setState({ lookOut: true }); this._lk = setTimeout(() => this.setState({ look: null, lookOut: false }), 300); }, 2900);
    }
    this.focusSeat(id, 'close');
  }
  nearRot(r) {
    const cur = this._shownRot == null ? this.state.rot : this._shownRot;
    return r + 360 * Math.round((cur - r) / 360);
  }
  // Indoor route from the entrance to a seat that goes around walls and furniture: A* on a 5-unit grid of
  // the floor plan, obstacles taken from the scene's solid boxes (walls, tables, chairs, pods, shelves,
  // plants, desk, lockers) grown by a person's half-width, then straightened into as few segments as
  // possible. Room doors count as open. Returns null if no route exists (caller falls back).
  navRoute(tgt, start) {
    const key = tgt.join(',') + '|' + start.join(',');
    this._navCache = this._navCache || {};
    if (this._navCache[key] !== undefined) return this._navCache[key];
    const W = 640, D = 470, C = 5, GW = Math.ceil(W / C), GD = Math.ceil(D / C), PAD = 7;
    if (!this._navGrid) {
      const sc = this.scene({ look: null, lookOut: false, sayN: 0, tv: false, rot: -38, tilt: 56, zoom: 1, cx: null, cy: null, drag: true, ease: null, lift: 0, px: 0, py: 0, filter: 'All', amen: [], sel: null, stat: this.state.stat, sat: false, ghost: false, party: 4, fadeOthers: null, occ: null });
      const DOORS = [[589, 164.5, 36, 3], [446.5, 240, 3, 38]];
      const isDoor = o => DOORS.some(d => Math.abs(o.px0 - d[0]) < 1 && Math.abs(o.py0 - d[1]) < 1);
      const g = new Uint8Array(GW * GD);
      sc.objs.forEach(o => {
        // skip anything above head height, flat things, the floor slab, open doors and tiny parts (door knobs)
        if (o.ow == null || o.pz0 > 30 || o.oh - o.pz0 < 2.5 || o.pz0 < -1 || isDoor(o) || o.ow * o.od < 40) return;
        if (o.ow * o.od <= 420 && o.pz0 >= 5) return; // chair seats and backs: chairs get pushed in, people walk past them
        const pad = o.ow * o.od <= 420 ? 3 : PAD; // other small things (plant pots): a tighter margin
        const x0 = Math.max(0, Math.floor((o.px0 - pad) / C)), x1 = Math.min(GW - 1, Math.floor((o.px0 + o.ow + pad) / C));
        const y0 = Math.max(0, Math.floor((o.py0 - pad) / C)), y1 = Math.min(GD - 1, Math.floor((o.py0 + o.od + pad) / C));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * GW + x] = 1;
      });
      this._navGrid = g;
    }
    const g = this._navGrid;
    const cell = p => [Math.max(0, Math.min(GW - 1, Math.floor(p[0] / C))), Math.max(0, Math.min(GD - 1, Math.floor(p[1] / C)))];
    const free = (x, y) => x >= 0 && y >= 0 && x < GW && y < GD && !g[y * GW + x];
    const nearestFree = c => { // breadth-first search outward to the closest walkable cell
      if (free(c[0], c[1])) return c;
      const seen = new Uint8Array(GW * GD), q = [c]; seen[c[1] * GW + c[0]] = 1;
      while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GD || seen[ny * GW + nx]) continue; if (free(nx, ny)) return [nx, ny]; seen[ny * GW + nx] = 1; q.push([nx, ny]); } }
      return null;
    };
    const s0 = nearestFree(cell(start)), g0 = nearestFree(cell(tgt));
    if (!s0 || !g0) return (this._navCache[key] = null);
    // A* with 8 neighbours (no corner cutting)
    const N = GW * GD, gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const hfn = (x, y) => { const dx = Math.abs(x - g0[0]), dy = Math.abs(y - g0[1]); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy); };
    const open = [[hfn(s0[0], s0[1]), s0[1] * GW + s0[0]]]; gs[s0[1] * GW + s0[0]] = 0;
    const goal = g0[1] * GW + g0[0];
    const push = it => { open.push(it); let i = open.length - 1; while (i > 0) { const p2 = (i - 1) >> 1; if (open[p2][0] <= open[i][0]) break; [open[p2], open[i]] = [open[i], open[p2]]; i = p2; } };
    const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
    open.length = 0; push([hfn(s0[0], s0[1]), s0[1] * GW + s0[0]]);
    let found = false;
    while (open.length) {
      const [, cur] = pop(); if (closed[cur]) continue; closed[cur] = 1;
      if (cur === goal) { found = true; break; }
      const cx = cur % GW, cy = (cur / GW) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy;
        if (!free(nx, ny) || (dx && dy && (!free(cx + dx, cy) || !free(cx, cy + dy)))) continue;
        const ni = ny * GW + nx, ng = gs[cur] + (dx && dy ? 1.4142 : 1);
        if (ng < gs[ni]) { gs[ni] = ng; from[ni] = cur; push([ng + hfn(nx, ny), ni]); }
      }
    }
    if (!found) return (this._navCache[key] = null);
    const cells = []; for (let c = goal; c !== -1; c = from[c]) cells.push(c); cells.reverse();
    const pt = c => [(c % GW) * C + C / 2, ((c / GW) | 0) * C + C / 2];
    // straighten: from each kept point, jump to the farthest point still in clear line of sight
    const clear = (a, b2) => { const L = Math.hypot(b2[0] - a[0], b2[1] - a[1]), n = Math.max(1, Math.ceil(L / 2)); for (let i = 0; i <= n; i++) { const x = a[0] + (b2[0] - a[0]) * i / n, y = a[1] + (b2[1] - a[1]) * i / n; const c = cell([x, y]); if (!free(c[0], c[1])) return false; } return true; };
    const pts = cells.map(pt), out = [start.slice()];
    let i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
    out.push(tgt.slice());
    return (this._navCache[key] = out.map(p => [Math.round(p[0]), Math.round(p[1])]));
  }
  focusSeat(id, mode) {
    const s = this.seats().find(q => q.id === id);
    const cur = this._shownRot == null ? this.state.rot : this._shownRot;
    let target = this.nearRot(mode === 'seat' ? s.view.r : s.kind === 'Pods' ? s.view.r + 155 : s.view.r + 28);
    const lim = 90;
    target = cur + Math.max(-lim, Math.min(lim, target - cur));
    this.setState({ sel: id, noSel: false, focus: { id, mode }, frot: target, px: 0, py: mode === 'seat' ? 230 : -60 });
  }
  closeFx() { clearTimeout(this._fxT); this.setState({ fxOpen: false, fsel: 1 }); this._fxT = setTimeout(() => this.setState({ fx: false }), 850); }
  floorsView(st, SE) {
    const op = !!st.fxOpen, K = 0.4, FW = 640 * K, FD = 470 * K, GAP = op ? 120 : 0, SN = st.fxCam || { rot: -38, tilt: 56, zoom: 0.47, cx: 320, cy: 235, px: 0, py: -70 }, OX = 45, OY = -55, rot = st.xrot == null ? -32 : st.xrot, tilt = st.xtilt == null ? 58 : st.xtilt, sel = st.fsel || 1, EZ = st.fdrag ? 'none' : 'transform .8s cubic-bezier(.25,.9,.3,1)';
    const INK = '#a9583f';
    const box = (x, y, w, d, h, top, side, z0) => {
      x *= K; y *= K; w *= K; d *= K; const sd = side || top;
      return { wrap: 'transform: translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + (z0 || 0) + 'px)', f: [
        'width:' + w.toFixed(1) + 'px;height:' + d.toFixed(1) + 'px;background:' + top + ';transform:translateZ(' + h + 'px);border-radius:2px',
        'width:' + w.toFixed(1) + 'px;height:' + h + 'px;background:' + sd + ';transform:translateY(' + d.toFixed(1) + 'px) rotateX(90deg)',
        'width:' + w.toFixed(1) + 'px;height:' + h + 'px;background:' + sd + ';transform:rotateX(90deg)',
        'width:' + h + 'px;height:' + d.toFixed(1) + 'px;background:' + sd + ';transform:rotateY(-90deg)',
        'width:' + h + 'px;height:' + d.toFixed(1) + 'px;background:' + sd + ';transform:translateX(' + w.toFixed(1) + 'px) rotateY(-90deg)'] };
    };
    const OPEN = '#e8e0d5', OPS = '#dcd3c8', TAKEN = '#d9a548', TKS = '#c99a42', USE = '#c8714f', USS = '#b9664a', SHELF = '#e8e0d5', SHS = '#dcd3c8', ROOM = '#fbf8f2', DESK = '#e8e0d5', DSS = '#dcd3c8';
    const ST = { open: [OPEN, OPS], booked: [TAKEN, TKS], inuse: [USE, USS], 'mine-in': ['#2b2725', '#3a3532'], 'mine-b': ['#2b2725', '#3a3532'], 'mine-c': ['#2b2725', '#3a3532'] };
    const f1 = SE.map(q => { const c = ST[st.stat[q.id].s] || ST.open; return box(q.x, q.y, q.w, q.d, q.kind === 'Pods' ? 14 : 7, c[0], c[1]); });
    f1.push(box(400, 392, 150, 40, 9, DESK, DSS), box(560, 330, 60, 120, 12, ROOM, '#e7e0d4'), box(130, 440, 120, 20, 16, SHELF, SHS));
    const f2 = [];
    [[60, 60], [60, 170], [60, 280]].forEach(p => { f2.push(box(p[0], p[1], 220, 50, 7, OPEN, OPS)); });
    [[330, 60, TAKEN, TKS], [330, 170, USE, USS]].forEach(p => f2.push(box(p[0], p[1], 220, 50, 7, p[2], p[3])));
    [40, 120, 200, 280, 360].forEach(x => f2.push(box(x + 10, 410, 60, 22, 18, SHELF, SHS)));
    f2.push(box(470, 270, 120, 110, 12, ROOM, '#e7e0d4'));
    const f3 = [];
    [[30, 30, 180, 140, false], [230, 30, 180, 140, true], [430, 30, 180, 140, false], [30, 300, 260, 160, true]].forEach(r => { f3.push(box(r[0], r[1], r[2], r[3], 16, r[4] ? OPEN : ROOM, r[4] ? OPS : '#e7e0d4')); });
    f3.push(box(360, 330, 240, 46, 8, USE, USS), box(360, 400, 240, 46, 8, OPEN, OPS));
    const META = [
      { n: 1, name: 'Floor 1', title: 'Floor 1 · Coworking', sub: 'Desks, pods and call rooms by the front desk. Coasters are here.', open: SE.filter(q => st.stat[q.id].s === 'open').length, boxes: f1 },
      { n: 2, name: 'Floor 2', title: 'Floor 2 · Quiet reading', sub: 'Long reading tables between the stacks. Silent floor, no calls.', open: 9, boxes: f2 },
      { n: 3, name: 'Floor 3', title: 'Floor 3 · Studios', sub: 'Bookable group rooms and the media lab. Rooms need 3+ people.', open: 2, boxes: f3 } ];
    const bub = n => 'display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 9px; border-radius: 999px; font: 700 11px Inter, sans-serif; white-space: nowrap; ' + (n > 0 ? 'background: #e3ead9; color: #4f6e3a; box-shadow: inset 0 0 0 1.2px rgba(95,127,72,.5)' : 'background: #eadfd6; color: #a9583f; box-shadow: inset 0 0 0 1.2px rgba(169,88,63,.45)');
    const PSP = 4000, tr = tilt * Math.PI / 180;
    const tagY = lift => { const zl = lift - GAP + 6, yp = -zl * Math.sin(tr), zp = zl * Math.cos(tr), fct = PSP / (PSP - zp); return { pct: (5 * fct).toFixed(2), px: ((OY + yp) * fct).toFixed(1) }; };
    const floors = META.map(m => {
      const lift = (m.n - 1) * GAP + (op && m.n === sel ? 26 : 0);
      const dim = m.n !== sel;
      const slab = box(0, 0, 640, 470, 6, '#f4efe7', '#e0d8cd', 0);
      slab.f[0] += ';border-radius:6px;border-width:2px' + (m.n === sel ? ';box-shadow:0 0 0 3px rgba(169,88,63,.35)' : '');
      const alpha = !op ? 0 : dim ? 0.5 : 1;
      const allB = [slab].concat(m.boxes.map(b => { b.wrap = b.wrap.replace(/,0px\)$/, ',6px)'); return b; }));
      allB.forEach(b => { b.f = b.f.map(x => x + ';opacity:' + alpha); });
      return { wrap: 'position:absolute;left:0;top:0;transform-style:preserve-3d;transform:translateZ(' + lift + 'px);transition:transform .8s cubic-bezier(.25,.9,.3,1);cursor:pointer',
        pick: () => { if (!this._fxMoved) this.setState({ fsel: m.n }); },
        boxes: allB,
        tagWrap: 'position:absolute;left:' + (FW + 8) + 'px;top:' + (FD * 0.5) + 'px;transform-style:preserve-3d;transform:translateZ(14px)',
        tag: 'position:absolute;left:14px;z-index:2;top:clamp(96px, calc(45% + ' + tagY(lift).pct + '% + ' + tagY(lift).px + 'px - 17px), calc(100% - 250px));opacity:' + (!op ? 0 : dim ? 0.8 : 1) + ';transition:opacity .5s ease,top ' + (st.fdrag ? '0s' : '.8s cubic-bezier(.25,.9,.3,1)') + ';cursor:pointer;display:flex;align-items:center;gap:6px;white-space:nowrap;padding:4px 6px 4px 11px;border-radius:12px;font-family:Urbanist,sans-serif;border:2px solid #a9583f;box-shadow:0 2.5px 0 #a9583f;' + (m.n === sel ? 'background:#a9583f;color:#e8e0d5' : 'background:#e8e0d5;color:#a9583f') + '',
        name: m.name, open: m.open, bub: bub(m.open) };
    });
    const posts = [[0, 0], [FW, 0], [0, FD], [FW, FD]].map(p => 'opacity:' + (op ? 1 : 0) + ';transition:opacity .5s ease;position:absolute;left:' + p[0] + 'px;top:' + p[1] + 'px;width:0;height:' + (2 * GAP + 30) + 'px;border-left:1.5px dashed rgba(169,88,63,.45);transform-origin:0 0;transform:rotateX(90deg)');
    const cur = META[sel - 1];
    const T = op ? { x: OX, y: OY, s: 1, t: tilt, r: rot, dx: 0, dy: 0 } : { x: SN.px, y: SN.py, s: SN.zoom / K, t: SN.tilt, r: SN.rot, dx: (320 - SN.cx) * K, dy: (235 - SN.cy) * K };
    return { fx: { stage: 'position:absolute;left:50%;top:50%;width:' + FW + 'px;height:' + FD + 'px;margin:' + (-FD / 2) + 'px 0 0 ' + (-FW / 2) + 'px;transform-style:preserve-3d;transform:translate(' + T.x + 'px,' + T.y + 'px) scale(' + T.s.toFixed(4) + ') rotateX(' + T.t + 'deg) rotateZ(' + T.r + 'deg) translateZ(' + (-GAP) + 'px) translate(' + T.dx.toFixed(1) + 'px,' + T.dy.toFixed(1) + 'px);transition:' + EZ, floors, posts },
      cur: { title: cur.title, sub: cur.sub, open: cur.open, bub: bub(cur.open), cta: sel === 1 ? 'Explore Floor 1' : 'Floor ' + sel + ' map coming soon', ctaCls: sel === 1 ? 'cta' : 'cta off' } };
  }
  seats() {
    const D = 'Desks', P = 'Pods', R = 'Call rooms';
    const dr = '4 h max · one desk at a time';
    return [
      { id: 'T1', kind: D, name: 'T1', x: 40, y: 34, w: 84, d: 46, h: 18, chair: [71, 88], amen: 'Window seat · Outlet', rule: dr, view: { r: 0, ex: 82, ey: 116, desc: 'Facing the windows' } },
      { id: 'T2', kind: D, name: 'T2', x: 144, y: 34, w: 84, d: 46, h: 18, chair: [175, 88], amen: 'Outlet · Quiet end', rule: dr, view: { r: 0, ex: 186, ey: 116, desc: 'Facing the windows' } },
      { id: 'T3', kind: D, name: 'T3', x: 248, y: 34, w: 84, d: 46, h: 18, chair: [279, 88], amen: 'Window seat · Desk lamp', rule: dr, view: { r: 0, ex: 290, ey: 116, desc: 'Facing the windows' } },
      { id: 'T4', kind: D, name: 'T4', x: 352, y: 34, w: 84, d: 46, h: 18, chair: [383, 88], amen: 'Outlet · Monitor', rule: dr, view: { r: 0, ex: 394, ey: 116, desc: 'Facing the windows' } },
      { id: 'T5', kind: D, name: 'T5', x: 150, y: 200, w: 96, d: 58, h: 18, chair: [187, 176], amen: 'Shared table · Outlets', rule: dr, view: { r: 180, ex: 198, ey: 166, desc: 'Facing the front desk' } },
      { id: 'T6', kind: D, name: 'T6', x: 262, y: 200, w: 96, d: 58, h: 18, chair: [299, 176], amen: 'Shared table · Outlets', rule: dr, view: { r: 180, ex: 310, ey: 166, desc: 'Facing the front desk' } },
      { id: 'T7', kind: D, name: 'T7', x: 150, y: 270, w: 96, d: 58, h: 18, chair: [187, 336], amen: 'Shared table · Near front desk', rule: dr, view: { r: 0, ex: 198, ey: 366, desc: 'Facing the windows' } },
      { id: 'T8', kind: D, name: 'T8', x: 262, y: 270, w: 96, d: 58, h: 18, chair: [299, 336], amen: 'Shared table · Outlets', rule: dr, view: { r: 0, ex: 310, ey: 366, desc: 'Facing the windows' } },
      { id: 'PA', kind: P, name: 'Pod A', x: 18, y: 170, w: 74, d: 84, h: 44, amen: '1 seat · Best for solo calls', rule: '2 h max · one table or pod at a time', view: { r: -90, ex: 104, ey: 212, desc: 'Looking out from the pod' } },
      { id: 'PB', kind: P, name: 'Pod B', x: 18, y: 272, w: 74, d: 110, h: 44, amen: '2 seats · Divider between seats', rule: '2 h max · one table or pod at a time', view: { r: -90, ex: 104, ey: 327, desc: 'Looking out from the pod' } },
      { id: 'R3', kind: R, name: 'Room 3', x: 490, y: 50, w: 100, d: 70, h: 18, zone: [454, 14, 172, 150], amen: 'Seats 12 · Screen · Whiteboard', rule: 'Groups of 4+ only · 1 h max', view: { r: -90, ex: 476, ey: 85, desc: 'Facing the room screen' } },
      { id: 'SB', kind: R, name: 'Studio B', x: 505, y: 200, w: 70, d: 50, h: 18, zone: [454, 176, 172, 104], amen: 'Soundproof · Screen · Ring light', rule: '$5 / hr · 1 h max', view: { r: -90, ex: 488, ey: 225, desc: 'Facing the room screen' } }
    ];
  }
  tvLine(x) {
    const k = x.s === 'mine-b' || x.s === 'mine-c' ? 'booked' : x.s === 'mine-in' ? 'inuse' : x.s;
    const bg = { open: '#e8e0d5', booked: '#d9a548', inuse: '#c8714f' }[k];
    const fg = k === 'inuse' ? '#e8e0d5' : '#a9583f';
    return { k, bg, fg, t: k === 'open' ? '' : k === 'booked' ? x.t : (x.s === 'mine-in' ? x.end : x.t) };
  }
  scene(v) {
    const W = 640, D = 470, TILT = v.tilt || 56;
    const rot = v.rot, z = v.zoom, k = 1 / Math.min(z, 1.6);
    const EASE = v.drag ? 'none' : (v.ease || 'transform .9s cubic-bezier(.2,.7,.2,1)');
    const cx = v.cx == null ? W / 2 : v.cx, cy = v.cy == null ? D / 2 : v.cy;
    // Label sizes are fixed; zoom compensation is a scale() on each label's anchor, so it animates together
    // with the camera instead of snapping to the target zoom at the start of a move.
    const px = n => n.toFixed(2) + 'px';
    const LSCALE = ' scale(' + k.toFixed(4) + ')';
    const g = (a, c1, c2) => 'linear-gradient(' + a + ',' + c1 + ',' + c2 + ')';
    const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const sh = (h, f) => 'rgb(' + hx(h).map(q => Math.max(0, Math.min(255, Math.round(f > 0 ? q + (255 - q) * f : q * (1 + f))))).join(',') + ')';
    const ink = v.tv ? 1 : 1.7, INK = '#a9583f';
    const PENO = w => 'outline:' + w.toFixed(2) + 'px solid rgba(169,88,63,.9);outline-offset:0;' + (LITE ? '' : 'box-shadow:' + (w * 0.7).toFixed(2) + 'px ' + (-w * 0.5).toFixed(2) + 'px 0 ' + (w * 0.4).toFixed(2) + 'px rgba(169,88,63,.28);');
    const PEN = w => 'border:' + w.toFixed(2) + 'px solid rgba(169,88,63,.9);' + (LITE ? '' : 'box-shadow:' + (w * 0.55).toFixed(2) + 'px ' + (-w * 0.4).toFixed(2) + 'px 0 0 rgba(169,88,63,.3),inset ' + (-w * 0.5).toFixed(2) + 'px ' + (w * 0.45).toFixed(2) + 'px 0 0 rgba(169,88,63,.22);');
    const HATCH = '';
    const GING = '#d9a548';
    const RZ = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'140\' height=\'140\'%3E%3Cfilter id=\'r\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'1.6\' numOctaves=\'2\' seed=\'11\' stitchTiles=\'stitch\'/%3E%3CfeColorMatrix values=\'0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -2.6 1.55\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23r)\'/%3E%3C/svg%3E") 0 0/100px 100px,url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'160\' height=\'160\'%3E%3Cfilter id=\'d\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'1.1\' numOctaves=\'2\' seed=\'23\' stitchTiles=\'stitch\'/%3E%3CfeColorMatrix values=\'0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2.4 -1.45\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23d)\'/%3E%3C/svg%3E") 0 0/130px 130px,';
    const colored = h => { if (!/^#[0-9a-f]{6}$/i.test(h)) return false; const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b2 = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b2) < 200; };
    const mat = (base, o) => Object.assign({ top: base === '#d9a548' ? GING : base, edge: INK, y: sh(base, -0.05), x: HATCH + sh(base, -0.1), bevel: false }, o || {});
    const st = (base, tint, line) => ({ base, tint, line, c1: sh(base, 0.14), c2: base });
    const P = {
      open: st('#e8e0d5', 'rgba(0,0,0,0)', '#a9583f'),
      booked: st('#d9a548', 'rgba(0,0,0,0)', '#a9583f'),
      inuse: st('#c8714f', 'rgba(0,0,0,0)', '#a9583f'),
      mine: st('#2b2725', 'rgba(0,0,0,0)', '#a9583f'),
      dim: st('#9d9892', 'rgba(0,0,0,0)', '#77726c')
    };
    const M = {
      grey: mat('#9d9892'),
      wood: mat('#e8e0d5'),
      legs: mat('#e8e0d5'),
      cream: mat('#e8e0d5'),
      wall: mat('#e8e0d5', { top: '#a9583f' }),
      metal: mat('#f1e9df'),
      pot: mat('#e8e0d5'),
      glass: { glass: true, top: 'rgba(255,255,255,.95)', edge: INK, y: 'linear-gradient(180deg,rgba(150,200,228,.38),rgba(205,232,248,.6))', x: 'linear-gradient(90deg,rgba(140,192,224,.4),rgba(198,228,246,.6))' },
      sage: mat('#f5eee6'),
      teal: mat('#e8e0d5'),
    };
    M.room = mat('#fbf8f2', { glass: true });
    M.slab = mat('#e8e0d5', { top: '#e8e0d5' });
    const b = 'position:absolute;box-sizing:border-box;';
    const faces = (w, d, h, c, r, e) => {
      e = e || {};
      const out = [];
      const rb = h > 2 && r > 1.5 && !c.glass && !/^rgba\(255,\s*255,\s*255/.test(c.y || '');
      if (rb) {
        r = Math.min(r, w / 2, d / 2);
        const side = (c.x || c.y || c.top).replace(/^repeating-linear-gradient\([^)]*\)[^,]*,\s*/, '');
        const n = Math.max(2, Math.round(h / 1.4));
        out.push({ cls: '', style: b + 'left:0;top:0;width:' + w + 'px;height:' + d + 'px;border-radius:' + r + 'px;transform:translateZ(0.2px);background:' + side + ';' + PENO(ink * 0.8) });
        for (let k = 1; k < n; k++) out.push({ cls: '', style: b + 'left:0;top:0;width:' + w + 'px;height:' + d + 'px;border-radius:' + r + 'px;transform:translateZ(' + (h * k / n).toFixed(2) + 'px);background:' + side });
        const th = rot * Math.PI / 180, ux = Math.cos(th), uy = -Math.sin(th);
        const sg = q => (q >= 0 ? 1 : -1);
        [1, -1].forEach(sn => {
          const dx = ux * sn, dy = uy * sn;
          const P = [w / 2 + sg(dx) * (w / 2 - r) + r * dx, d / 2 + sg(dy) * (d / 2 - r) + r * dy];
          const lw = ink * 0.8;
          out.push({ cls: '', style: b + 'left:' + P[0].toFixed(2) + 'px;top:' + P[1].toFixed(2) + 'px;width:' + (lw * 2).toFixed(2) + 'px;height:' + h + 'px;transform-origin:0 0;transform:rotateZ(' + (-rot) + 'deg) translateX(' + (-lw).toFixed(2) + 'px) rotateX(90deg);background:linear-gradient(90deg,' + (sn > 0 ? 'transparent 0 50%,rgba(169,88,63,.9) 50% 100%' : 'rgba(169,88,63,.9) 0 50%,transparent 50% 100%') + ')' });
        });
      } else if (h > 2) {
        const ys = (y0, bg) => ({ cls: '', style: b + 'left:0;top:' + y0 + 'px;width:' + w + 'px;height:' + h + 'px;transform-origin:0 0;transform:rotateX(90deg);' + PEN(ink * 0.8) + 'background:' + bg });
        const xs = (x0, bg) => ({ cls: '', style: b + 'left:' + x0 + 'px;top:0;width:' + h + 'px;height:' + d + 'px;transform-origin:0 0;transform:rotateY(-90deg);' + PEN(ink * 0.8) + 'background:' + bg });
        out.push(ys(0, c.yb || c.y), ys(d, c.yf || c.y), xs(0, c.xl || c.x), xs(w, c.xr || c.x));
      }
      out.push({ cls: e.topCls || '', style: b + 'left:0;top:0;width:' + w + 'px;height:' + d + 'px;transform:translateZ(' + h + 'px);background:' + c.top + ';' + (c.edge ? (rb ? PENO(ink * 0.8) : PEN(ink * 1.05)) : '') + 'border-radius:' + r + 'px;' + (c.bevel ? 'box-shadow:inset 0 1.2px 0 rgba(255,255,255,.38),inset 0 -1.2px 0 rgba(0,0,0,.14);' : '') + (e.topExtra || '') });
      return out;
    };
    const lift = v.tv ? 22 : 16;
    const pillBase = 'position:absolute;left:0;bottom:0;transform:translateX(-50%);white-space:nowrap;display:flex;flex-direction:column;align-items:center;box-sizing:border-box;';
    const objs = []; let curSeat = null; let labelBubbles = []; const pendingBubbles = [];
    const put = (x, y, z0, w, d, list, e) => {
      e = e || {};
      const o = { wrap: b + 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + d + 'px;transform-style:preserve-3d;' + (z0 ? 'transform:translateZ(' + z0 + 'px);' : '') + (e.pick ? 'cursor:pointer;' : ''), faces: list, pick: e.pick || null, hasLabel: false, label: '', hasL2: false, l2: '', l2s: '', anchor: '', pill: '' };
      o.seat = curSeat; o.px0 = x; o.py0 = y; o.pz0 = z0 || 0; o.key = 'o' + x + ',' + y + ',' + (z0 || 0) + ',' + w + ',' + d; objs.push(o);
      return o;
    };
    const box = (x, y, z0, w, d, h, c, r, e) => { const o = put(x, y, z0, w, d, faces(w, d, h, c, r || 0, e), e); o.ow = w; o.od = d; o.oh = (z0 || 0) + h; return o; };
    const flat = (x, y, w, d, style, e) => put(x, y, 0, w, d, [{ cls: (e && e.cls) || '', style: b + 'left:0;top:0;width:' + w + 'px;height:' + d + 'px;transform:translateZ(' + ((e && e.z) || 0.8) + 'px);' + style }], e);
    const shadow = (x, y, w, d, r, a) => flat(x + 10, y + 13, w, d, 'border-radius:' + (LITE ? r + 3 : r) + 'px;background:rgba(120,85,55,' + ((a || 0.16) * (LITE ? 0.6 : 0.9)).toFixed(3) + ');' + (LITE ? '' : 'filter:blur(2.5px)'), { z: 0.5 });
    const label = (o, w, d, h, text, pill, l2, l2s) => {
      { const sq = curSeat ? this.seats().find(q => q.id === curSeat) : null; o.icons = sq && sq.name === text ? Object.keys(AMRX).filter(k => (v.amen || []).includes(k) && AMRX[k].test((sq.amen || '') + ' ' + sq.name)) : [];
      o.hasIcons = o.icons.length > 0; o.iconList = o.icons.map(k => ({ d: AMICON[k], name: k })); }
      o.hasLabel = true; o.label = text; o.hasL2 = !!l2; o.l2 = ''; o.l2s = l2s || '';
      if (l2) { o.iOpen = l2.k === 'open'; o.iBooked = l2.k === 'booked'; o.iUse = l2.k === 'inuse'; o.hasTime = !!l2.t; o.time = l2.t || ''; o.icoWrap = 'width:' + px(12) + ';height:' + px(12) + ';padding:' + px(2.2) + ';box-sizing:border-box;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;color:' + l2.fg + ';box-shadow:inset 0 0 0 ' + px(1.2) + ' #a9583f;background:' + l2.bg; } o.pill = pillBase + pill;
      o.lx = (o.px0 || 0) + w / 2; o.ly = (o.py0 || 0) + d / 2; o.lz = (o.pz0 || 0) + (curSeat && v.only ? Math.max(h + lift, 84) : h + lift);
      o.anchor = 'position:absolute;left:' + (w / 2) + 'px;top:' + (d / 2) + 'px;width:0;height:0;transform-style:preserve-3d;transform:translateZ(' + (h + lift) + 'px) rotateZ(' + (-rot) + 'deg) rotateX(' + (-TILT) + 'deg) translateZ(' + (150 / z).toFixed(1) + 'px)' + LSCALE + ';transition:' + EASE;
    };
    // Non-interactive places (front desk, lockers, entrance): printed signage, not a pill, so they don't
    // read as buttons. Plain uppercase ink lettering with a faint paper halo for legibility.
    const pillFix = 'padding:0;background:none;border:0;box-shadow:none;pointer-events:none;font:800 ' + px(v.tv ? 8.5 : 7.4) + '/1.1 Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8f5640;text-shadow:0 0 ' + px(2) + ' #f1ebe2,0 0 ' + px(2) + ' #f1ebe2,0 0 ' + px(4) + ' #f1ebe2';
    const pillSeat = (p, on) => v.tv
      ? 'padding:' + px(3) + ' ' + px(7) + ';border-radius:' + px(9) + ';background:#e8e0d5;color:#a9583f;border:' + px(2) + ' solid #a9583f;box-shadow:0 ' + px(2.5) + ' 0 #a9583f;font:800 ' + px(11) + '/1.1 Urbanist,sans-serif;gap:' + px(1)
      : 'padding:' + px(2) + ' ' + px(6) + ';border-radius:999px;font:800 ' + px(9) + '/1.15 Urbanist,sans-serif;' + (on ? 'background:#a9583f;color:#e8e0d5;border:' + px(2) + ' solid #a9583f;' : 'background:#e8e0d5;color:#a9583f;border:' + px(2) + ' solid #a9583f;') + 'box-shadow:0 ' + px(2) + ' 0 #a9583f';
    const cush = p => mat(p.base);
    const seatMat = mat('#e8e0d5');
    const chair = (x, y, faceUp, p, pick) => {
      shadow(x, y, 22, 18, 7, 0.12);
      box(x + 9, y + 7, 0, 4, 4, 9, M.metal, 1, { pick });
      box(x, y, 9, 22, 18, 4, seatMat, 7, { pick });
      box(x + 2, faceUp ? y + 14 : y, 13, 18, 4, 14, M.wood, 3, { pick });
    };
    const table = (x, y, w, d, pick, p, dim) => {
      shadow(x, y, w, d, 8, 0.15);
      box(x + 6, y + 6, 0, 6, d - 12, 18, dim ? M.grey : M.legs, 1, { pick });
      box(x + w - 12, y + 6, 0, 6, d - 12, 18, dim ? M.grey : M.legs, 1, { pick });
      return box(x, y, 18, w, d, 4, dim ? M.grey : mat(p.base), 7, { pick });
    };
    const figure = (fx, fy, hat, pick, dx, dy, look, seat) => {
      const PAL = {
        helmet: ['#e8e0d5', '#efe6dc', '#e8e0d5', '#efe6dc', '#a9583f'],
        beanie: ['#e8e0d5', '#efe6dc', '#c8714f', '#a9583f', '#a9583f'],
        cap: ['#e8e0d5', '#efe6dc', '#e8e0d5', '#efe6dc', '#a9583f'],
        headphones: ['#e8e0d5', '#efe6dc', '#c8714f', '#a9583f', '#a9583f'],
        bucket: ['#e8e0d5', '#efe6dc', '#e8e0d5', '#efe6dc', '#a9583f'],
        mine: ['#8fb2ea', '#b3cbf2', '#1f3c9c', '#2a4fc0', '#1f3c9c'],
        noticed: ['#efb7a3', '#e39a83', '#efb7a3', '#e39a83', '#a9583f']
      };
      const acc = hat;
      if (look) hat = 'noticed';
      const fk = (ink * 0.55).toFixed(2) + 'px solid #a9583f';
      let cubeInk = false, OL = false;
      const c = PAL[hat] || PAL.helmet;
      const L = [];
      const f2 = q => q.toFixed(2) + 'px';
      const lerp = (a, b2, t) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b2.slice(1), 16); const ch = sh => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t); return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')'; };
      const ell = (ox, oy, rx, ry, z0, z1, n, dark, light, flat) => {
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1), zz = z0 + (z1 - z0) * t, u = (t - 0.5) * 2;
          let sc = Math.sqrt(Math.max(0.12, 1 - u * u));
          if (flat && u < 0) sc = Math.max(sc, 0.84);
          const ol = (OL && Math.abs(u) < 0.13) ? 'box-shadow:0 0 0 ' + (ink * 0.55).toFixed(2) + 'px #a9583f;' : '';
          L.push({ cls: '', style: b + 'left:' + f2(ox - rx * sc) + ';top:' + f2(oy - ry * sc) + ';width:' + f2(2 * rx * sc) + ';height:' + f2(2 * ry * sc) + ';border-radius:50%;' + ol + 'background:' + lerp(dark, light, t) + ';transform:translateZ(' + f2(zz) + ')' });
        }
      };
      const cube = (x, y, z0, w, d, h, top, side, r) => {
        const sd = st => ({ cls: '', style: b + (cubeInk ? 'border:' + fk + ';' : '') + st });
        L.push(
          sd('left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;transform-origin:0 0;transform:translateZ(' + z0 + 'px) rotateX(90deg);background:' + side),
          sd('left:' + x + 'px;top:' + (y + d) + 'px;width:' + w + 'px;height:' + h + 'px;transform-origin:0 0;transform:translateZ(' + z0 + 'px) rotateX(90deg);background:' + side),
          sd('left:' + x + 'px;top:' + y + 'px;width:' + h + 'px;height:' + d + 'px;transform-origin:0 0;transform:translateZ(' + z0 + 'px) rotateY(-90deg);background:' + side),
          sd('left:' + (x + w) + 'px;top:' + y + 'px;width:' + h + 'px;height:' + d + 'px;transform-origin:0 0;transform:translateZ(' + z0 + 'px) rotateY(-90deg);background:' + side),
          sd('left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + d + 'px;transform:translateZ(' + (z0 + h) + 'px);border-radius:' + r + 'px;background:' + top));
      };
      if (seat === 'stool') cube(-10, -10, 0, 20, 20, 13, '#e8e0d5', '#f3ece3', 8);
      else {
        cube(-2, -2, 0, 4, 4, 9, '#f1e9df', '#d6d3cc', 1);
        cube(-11, -9, 9, 22, 18, 4, '#e8e0d5', '#f3ece3', 7);
        cube(-9, 8, 13, 18, 4, 14, '#e8e0d5', '#f3ece3', 3);
      }
      cubeInk = false;
      cube(-6.5, -15, 0, 5, 4, 11, c[2], c[3], 1.5);
      cube(1.5, -15, 0, 5, 4, 11, c[2], c[3], 1.5);
      cube(-7, -14, 11, 14, 11, 4, c[2], c[3], 3);
      cube(-6, seat === 'stool' ? 5 : 12, seat === 'stool' ? 15 : 10, 12, 5, 14, c[4], 'linear-gradient(180deg,rgba(0,0,0,.18),rgba(0,0,0,.04)),' + c[4], 5);
      ell(0, 0, 11.5, 9.5, 12, 33, 10, c[0], c[0], true);
      const cTag = (i0, cl) => { for (let i = i0; i < L.length; i++) L[i].cls = (L[i].cls ? L[i].cls + ' ' : '') + cl; };
      let i0 = L.length; ell(-10, -5, 3.2, 3.2, 18, 24, 4, c[0], c[0], false); cTag(i0, 'cPawL');
      i0 = L.length; ell(10, -5, 3.2, 3.2, 18, 24, 4, c[0], c[0], false); cTag(i0, 'cPawR');
      const iHead = L.length;
      ell(0, 0.5, 12.5, 11, 26, 47, 13, c[0], c[0], false);
      const onHead = (az, el, push, w, h, st) => {
        const ra = az * Math.PI / 180, re = el * Math.PI / 180;
        const x = 12.5 * push * Math.sin(ra) * Math.cos(re), y = 0.5 - 11 * push * Math.cos(ra) * Math.cos(re), z = 36.5 + 10.5 * push * Math.sin(re);
        L.push({ cls: '', style: b + 'left:' + f2(x - w / 2) + ';top:' + f2(y) + ';width:' + f2(w) + ';height:' + f2(h) + ';transform-origin:50% 0;transform:translateZ(' + f2(z - h / 2) + ') rotateZ(' + az + 'deg) rotateX(90deg);border-radius:50%;' + st });
      };
      onHead(-27, 4, 1.04, 2.6, 3.4, 'background:#2b2725');
      onHead(27, 4, 1.04, 2.6, 3.4, 'background:#2b2725');
      onHead(0, -9, 1.03, 4.6, 2.2, 'border-bottom:1px solid #2b2725;border-radius:0 0 50% 50%;box-sizing:border-box');
      [[-66, -4], [-70, -12], [66, -4], [70, -12]].forEach(w => onHead(w[0], w[1], 1.08, 8, 0.9, 'background:#a9583f;border-radius:1px'));
      const earsOn = !(acc === 'beanie' || acc === 'cap' || acc === 'bucket');
      if (earsOn) [-1, 1].forEach(sx => { for (let i = 0; i < 6; i++) { const t = i / 5, r = 4.6 * (1 - t) + 0.5, zz = 42 + t * 10; L.push({ cls: '', style: b + 'left:' + f2(sx * 6.8 - r) + ';top:' + f2(1.5 - r * 0.85) + ';width:' + f2(2 * r) + ';height:' + f2(1.7 * r) + ';border-radius:50%;background:' + c[0] + ';transform:translateZ(' + f2(zz) + ')' }); } });
      if (acc === 'headphones' || acc === 'mine') {
        ell(-13, 0.5, 2.6, 3.8, 32.5, 41.5, 4, '#2b2725', '#3a3532', false);
        ell(13, 0.5, 2.6, 3.8, 32.5, 41.5, 4, '#2b2725', '#3a3532', false);
        L.push({ cls: '', style: b + 'left:-14px;top:0.5px;width:28px;height:32px;transform-origin:50% 0;transform:translateZ(21px) rotateX(90deg);border:2.4px solid transparent;border-bottom-color:#2b2725;border-radius:50%' });
      } else if (acc === 'beanie') {
        ell(0, 2, 12.9, 11.8, 39, 51, 6, '#c8714f', '#d27c5a', false);
        ell(0, 2.5, 3.2, 3.2, 50, 56, 3, '#d9a548', '#e0b45e', false);
      } else if (acc === 'cap') {
        ell(0, 2, 12.6, 11.4, 40, 50.5, 5, '#7d9f62', '#88aa6c', false);
        L.push({ cls: '', style: b + 'left:-8px;top:-17px;width:16px;height:12px;border-radius:50% 50% 45% 45%;background:#6e8f55;transform:translateZ(42.5px)' });
      } else if (acc === 'bucket') {
        ell(0, 1.5, 12.3, 11.2, 41, 52, 5, '#d9a548', '#e0b45e', false);
        L.push({ cls: '', style: b + 'left:-17px;top:-15.5px;width:34px;height:32px;border-radius:50%;background:#cf9a3f;transform:translateZ(42.5px)' });
      } else {
        onHead(-27, 4, 1.12, 6.4, 6.4, 'border:1.3px solid #2b2725;box-sizing:border-box');
        onHead(27, 4, 1.12, 6.4, 6.4, 'border:1.3px solid #2b2725;box-sizing:border-box');
        onHead(0, 6, 1.1, 3, 1.3, 'background:#2b2725;border-radius:1px');
      }
      cTag(iHead, 'cHead');
      let A = dx === 1 ? 90 : dx === -1 ? -90 : dy === 1 ? 180 : 0;
      if (look) { const T = 180 - rot; const d = (T + 360 * Math.round((A - T) / 360)) - A; A = A + Math.max(-55, Math.min(55, d)); }
      {
        const g = (rot + A) * Math.PI / 180, t = TILT * Math.PI / 180, cg = Math.cos(g), sg = Math.sin(g), ct = Math.cos(t), st2 = Math.sin(t);
        const pad = ink * 0.85;
        const hull = (cx, cy, cz, a, bb2, c2, push) => {
          const a2 = a * a, b2 = bb2 * bb2, c3 = c2 * c2;
          const p = cg * cg * a2 + sg * sg * b2, r = ct * ct * (sg * sg * a2 + cg * cg * b2) + st2 * st2 * c3, q = ct * sg * cg * (a2 - b2);
          const m = (p + r) / 2, d = Math.sqrt(((p - r) / 2) * ((p - r) / 2) + q * q);
          const A1 = Math.sqrt(m + d) + pad, A2 = Math.sqrt(Math.max(0.01, m - d)) + pad, th = 0.5 * Math.atan2(2 * q, p - r) * 180 / Math.PI;
          L.push({ cls: '', style: b + 'left:' + f2(-A1) + ';top:' + f2(-A2) + ';width:' + f2(2 * A1) + ';height:' + f2(2 * A2) + ';border-radius:50%;background:rgba(169,88,63,.92);transform:translate3d(' + f2(cx) + ',' + f2(cy) + ',' + f2(cz) + ') rotateZ(' + (-A) + 'deg) rotateZ(' + (-rot) + 'deg) rotateX(' + (-TILT) + 'deg) translateZ(' + f2(-push) + ') rotate(' + th.toFixed(2) + 'deg)' });
        };
        hull(0, 0, 22.5, 11.5, 9.5, 10.5, 9);
        let j0 = L.length; hull(0, 0.5, 36.5, 12.5, 11, 10.5, 10); cTag(j0, 'cHead');
        j0 = L.length; hull(-10, -5, 21, 3.2, 3.2, 3, 2.5); cTag(j0, 'cPawL'); j0 = L.length; hull(10, -5, 21, 3.2, 3.2, 3, 2.5); cTag(j0, 'cPawR');
        j0 = L.length; if (earsOn) { hull(-6.8, 1.5, 46, 3.4, 2.9, 5, 2.5); hull(6.8, 1.5, 46, 3.4, 2.9, 5, 2.5); } cTag(j0, 'cHead');
        const dl = (-(((fx * 7 + fy * 13) % 37 + 37) % 37) / 10).toFixed(1); L.forEach(fc => { if (fc.cls) fc.style += ';animation-delay:' + dl + 's'; });
      }
      const fo = { wrap: 'position:absolute;left:' + fx + 'px;top:' + fy + 'px;width:0;height:0;transform-style:preserve-3d;transform:rotateZ(' + A + 'deg) scale3d(' + (seat === 'stool' ? '0.85,0.85,0.85' : '1.3,1.3,1.3') + ');transition:transform ' + (look ? '.55s cubic-bezier(.3,1.4,.5,1) .8s' : '.5s ease') + ';' + (pick ? 'cursor:pointer;' : ''), faces: L, pick: pick || null, hasLabel: false, label: '', hasL2: false, l2: '', l2s: '', anchor: '', pill: '' };
      fo.seat = curSeat;
      if (acc === 'mine') pendingBubbles.push({ fx, fy, seat: curSeat, label: 'me', lz: seat === 'stool' ? 52 : 78, me: true, pill: pillBase + 'padding:' + px(2.5) + ' ' + px(8) + ';border-radius:999px;background:#1f3c9c;color:#f6f0e8;border:' + px(2) + ' solid #f6f0e8;font:800 ' + px(11) + '/1.1 Urbanist,sans-serif;box-shadow:0 ' + px(2) + ' ' + px(5) + ' rgba(20,30,80,.35)' });
      if (acc === 'mine') { L.forEach(fc => { fc.style += ';transition:opacity .6s ease;opacity:' + (v.ghost ? .4 : 1); }); if (v.ghost) fo.wrap += 'animation:ghostBob 1.8s ease-in-out infinite;'; else if (v.sat) fo.wrap += 'animation:sitDown 1.4s cubic-bezier(.35,0,.25,1) .15s both;'; }
      if (look) {
        const SAY = ['oop', 'oh hi', 'busy!', 'shh', 'focusing…', 'hm?', '…'];
        pendingBubbles.push({ fx, fy, seat: curSeat, label: SAY[((fx + fy) + (v.sayN || 0)) % SAY.length], lz: seat === 'stool' ? 40 : 64, pill: pillBase.replace('transform:translateX(-50%);', 'transform:none;') + 'padding:' + px(3) + ' ' + px(8) + ';border-radius:' + px(9) + ';background:#e8e0d5;color:#a9583f;border:' + px(2.2) + ' solid #a9583f;font:800 ' + px(11) + '/1.1 Urbanist,sans-serif;transform-origin:0 100%;animation:' + (v.lookOut ? 'bubOut .3s cubic-bezier(.5,-.6,.7,.4) both' : 'bubIn .35s cubic-bezier(.3,1.5,.5,1) 1.3s both') + ';border-bottom-left-radius:' + px(1.5) + ';box-shadow:-' + px(3) + ' ' + px(3) + ' 0 -' + px(1.2) + ' #e8e0d5,-' + px(3) + ' ' + px(3) + ' 0 0 #a9583f' });
      }
      objs.push(fo);
    };
    const WHO = { T1: 'beanie', T2: 'helmet', T3: 'cap', T4: 'helmet', T5: 'headphones', T6: 'bucket', T7: 'cap', T8: 'beanie', PA: 'headphones', PB: 'bucket', R3: 'helmet', SB: 'cap' };
    const plant = (x, y, s) => {
      shadow(x, y, 20 * s, 20 * s, 10, 0.14);
      box(x, y, 0, 20 * s, 20 * s, 15 * s, M.pot, 6, {});
      const leaves = [0, 72, 144, 216, 288].map((a, i) => ({ cls: '', style: b + 'left:' + (10 * s - 11 * s) + 'px;top:' + (10 * s) + 'px;width:' + (22 * s) + 'px;height:' + (32 * s) + 'px;transform-origin:50% 0;transform:translateZ(' + (13 * s) + 'px) rotateZ(' + (a + 15) + 'deg) rotateX(' + (68 + (i % 2) * 10) + 'deg);border-radius:50% 50% 50% 50% / 30% 30% 70% 70%;background:' + (i % 2 ? '#7d9f62' : '#8fb072') + ';border:' + (ink * 0.6).toFixed(2) + 'px solid #5f7f48' }));
      put(x, y, 0, 20 * s, 20 * s, leaves, {});
    };
    const hideFrom = (n0, on) => { if (!on) objs.slice(n0).forEach(o => { o.faces = o.faces.map(f => ({ cls: f.cls, style: f.style + ';display:none' })); o.hasLabel = false; o.pick = null; }); };
    const showWall = (nx, ny) => nx * Math.sin(rot * Math.PI / 180) + ny * Math.cos(rot * Math.PI / 180) < 0.25;
    const WH = 46;

    put(-6, 14, -14, W, D, [{ cls: '', style: b + 'left:0;top:0;width:' + W + 'px;height:' + D + 'px;border-radius:16px;background:rgba(120,85,55,' + (LITE ? '.09' : '.14') + ');' + (LITE ? '' : 'filter:blur(10px)') }]);
    box(0, 0, -12, W, D, 12, M.slab, 6);
    const backOn = showWall(0, -1), leftOn = showWall(-1, 0), rightOn = showWall(1, 0), frontOn = showWall(0, 1);
    box(0, 0, 0, 640, 10, backOn ? WH : 6, M.wall, 2);
    box(0, 0, 0, 10, 470, leftOn ? WH : 6, M.wall, 2);
    box(630, 0, 0, 10, 470, rightOn ? WH : 6, M.wall, 2);
    box(0, 460, 0, 250, 10, frontOn ? WH : 6, M.wall, 2);
    box(390, 460, 0, 250, 10, frontOn ? WH : 6, M.wall, 2);
    { const n0 = objs.length;
      flat(0, 0, 1, 1, 'display:none', { z: 0.7 }); flat(0, 0, 1, 1, 'display:none', { z: 0.7 });
      const sky = 'linear-gradient(180deg,rgba(255,255,255,.35),rgba(255,255,255,0) 60%),#bcdcea;border:' + ink + 'px solid #a9583f';
      box(56, 10, 13, 130, 2, 24, { top: '#fffaf2', y: sky, x: '#fffaf2' }, 0);
      box(262, 10, 13, 130, 2, 24, { top: '#fffaf2', y: sky, x: '#fffaf2' }, 0);
                  box(410, 10, 20, 26, 2, 18, { top: '#fffaf2', y: '#a9583f;border:3px solid #fff', x: '#fffaf2' }, 0);
    hideFrom(n0, backOn); }
    [[446, 10, 4, 156], [446, 164, 120, 4], [446, 172, 4, 60], [446, 280, 184, 4]].forEach(a => box(a[0], a[1], 0, a[2], a[3], 40, M.room, 1));
    { const dm = mat('#c8714f'), knob = { top: '#2b2725', edge: INK, y: '#2b2725', x: '#2b2725' };
      box(566, 164, 0, 22, 4, 40, M.room, 1);
      box(588, 164, 34, 38, 4, 6, M.room, 1);
      box(589, 164.5, 0, 36, 3, 34, Object.assign({}, dm, { yf: 'linear-gradient(180deg,transparent 0 12%,rgba(255,255,255,.22) 12% 46%,transparent 46%),' + dm.y, yb: 'linear-gradient(180deg,transparent 0 12%,rgba(255,255,255,.22) 12% 46%,transparent 46%),' + dm.y }), 0);
      box(619, 167.5, 15, 2.5, 2.5, 2.5, knob, 0); box(619, 161, 15, 2.5, 2.5, 2.5, knob, 0);
      box(446, 232, 0, 4, 6, 40, M.room, 1);
      box(446, 238, 34, 4, 42, 6, M.room, 1);
      box(446.5, 240, 0, 3, 38, 34, Object.assign({}, dm, { xl: 'linear-gradient(180deg,transparent 0 12%,rgba(255,255,255,.22) 12% 46%,transparent 46%),' + dm.x, xr: 'linear-gradient(180deg,transparent 0 12%,rgba(255,255,255,.22) 12% 46%,transparent 46%),' + dm.x }), 0);
      box(443.5, 272, 15, 2.5, 2.5, 2.5, knob, 0); box(450, 272, 15, 2.5, 2.5, 2.5, knob, 0); }
    flat(140, 166, 230, 196, 'display:none', { z: 0.6 });
    shadow(14, 30, 24, 120, 3, 0.12);
    const shelfParts = [];
    const sbox = (...g) => { const o = box(...g); shelfParts.push(o); return o; };
    const sw = mat('#e8e0d5');
    sbox(14, 30, 0, 5, 120, 54, sw, 0);
    sbox(14, 30, 0, 24, 3, 54, sw, 0); sbox(14, 147, 0, 24, 3, 54, sw, 0);
    [0, 17.5, 35, 51].forEach(z => sbox(14, 33, z, 24, 114, 3, sw, 0));
    const BK = ['#c8714f', '#efe6dc', '#d9a548'];
    [3, 20.5, 38].forEach((z0, si) => {
      let y = 35, gi = 0;
      while (true) {
        const w = 7 + ((si * 7 + gi * 5) % 4) * 2.5, hh = 9.5 + ((si * 3 + gi * 7) % 4) * 1.4;
        if (y + w > 145) break;
        const c1 = BK[(si + gi) % 3], c2 = BK[(si + gi + 1) % 2 === 0 ? 1 : 1];
        const spines = 'repeating-linear-gradient(180deg,' + c1 + ' 0 2.4px,rgba(169,88,63,.85) 2.4px 3px,' + c2 + ' 3px 5.4px,rgba(169,88,63,.85) 5.4px 6px)';
        sbox(20, y, z0, 15, w, hh, { top: c1, edge: INK, y: c1, x: c1, xr: spines }, 0);
        y += w + (gi % 3 === 2 ? 4 : 0.6); gi++;
      }
    });
    if (!v.tv && v.sel && (v.sel === 'PA' || v.sel === 'PB')) shelfParts.forEach(o => o.faces.forEach(fc => { fc.style += ';opacity:.22'; }));
    shadow(400, 390, 150, 42, 8, 0.15);
    const fdm = mat('#e8e0d5'); const drw = 'radial-gradient(circle at 25% 55%,#a9583f 0 1.7px,transparent 2.1px),radial-gradient(circle at 75% 55%,#a9583f 0 1.7px,transparent 2.1px),linear-gradient(90deg,transparent 0 49.4%,rgba(0,0,0,.22) 49.4% 50.6%,transparent 50.6%),linear-gradient(180deg,transparent 0 12%,rgba(0,0,0,.14) 12% 15%,transparent 15%),';
    const fd = box(400, 392, 0, 150, 40, 26, Object.assign({}, fdm, { yf: drw + fdm.y, yb: drw + fdm.y }), 6);
    box(398, 390, 26, 154, 44, 3, M.wood, 10);
    box(410, 404, 29, 22, 3, 14, { top: '#e8e0d5', edge: INK, y: '#a9583f', x: '#e8e0d5' }, 0);
    [0, 1, 2].forEach(i => box(520, 400, 29 + i * 3, 13, 13, 3, i === 2 ? cush(P.open) : i === 1 ? cush(P.booked) : cush(P.inuse), 7));
    label(fd, 150, 40, 46, 'Front desk', pillFix);
    shadow(592, 300, 34, 130, 4, 0.14);
    const lkm = mat('#cfd7bd');
    const lk = box(592, 300, 0, 34, 130, 50, Object.assign({}, lkm, { xl: 'radial-gradient(circle at 50% 26%,#d9a548 0 2.3px,rgba(169,88,63,.9) 2.4px 2.9px,transparent 3.1px) 0 0/25px 32.5px,repeating-linear-gradient(90deg,rgba(255,255,255,.18) 0 2px,transparent 2px 23.8px,#a9583f 23.8px 25px),repeating-linear-gradient(180deg,transparent 0 31.3px,#a9583f 31.3px 32.5px),' + lkm.x }), 0);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) box(589, 300 + j * 32.5 + 21, i * 25 + 8, 3, 2.5, 8, { top: '#2b2725', edge: INK, y: '#2b2725', x: '#2b2725' }, 0);
    label(lk, 34, 130, 50, 'Lockers', pillFix);
    // Café counter, left of the entrance: where café orders are picked up.
    shadow(150, 392, 130, 40, 8, 0.15);
    const cfm = mat('#e3c9a8');
    const cf = box(150, 392, 0, 130, 40, 26, cfm, 6);
    box(148, 390, 26, 134, 44, 3, M.wood, 10);
    box(166, 397, 29, 30, 18, 20, { top: '#3a3633', edge: INK, y: '#4a4542', x: '#2b2725' }, 3);
    [0, 1, 2].forEach(i => box(212 + i * 15, 404, 29, 10, 10, 10, { top: '#f6f0e8', edge: INK, y: '#f6f0e8', x: '#e8e0d5' }, 5));
    label(cf, 130, 40, 46, v.cafeHere ? 'Café · pick up here' : 'Café', pillFix);
    plant(108, 404, 1.1); plant(414, 300, 1); plant(24, 420, 1);

    this.seats().forEach(s => {
      curSeat = s.id;
      const x = v.stat[s.id];
      let key = x.s;
      if (v.tv) key = key === 'mine-b' || key === 'mine-c' ? 'booked' : key === 'mine-in' ? 'inuse' : key;
      else if (key === 'mine-b' || key === 'mine-in' || key === 'mine-c') key = 'mine';
      const amDim = !v.tv && !!(v.amen && v.amen.length) && !v.amen.every(k => AMRX[k].test((s.amen || '') + ' ' + s.name));
      const dim = amDim || !v.tv && (v.filter === 'Open' ? !(x.s === 'open' || /^mine/.test(x.s) || v.sel === s.id && v.ghost) : v.filter !== 'All' && s.kind !== v.filter);
      if (dim) key = 'dim';
      const p = P[key];
      const isSel = !v.tv && v.sel === s.id;
      const fl = !!(v.tv && v.flash && v.flash.id === s.id);
      const pick = v.tv || (dim && (v.filter === 'Open' || amDim)) ? null : () => this.pickSeat(s.id);
      const ring = isSel ? 'border:3.5px dashed #a9583f;' : 'border:none;';
      const padBg = isSel ? 'transparent' : (fl ? 'rgba(217,68,47,.16)' : 'transparent');
      const busy = x.s === 'inuse' || x.s === 'mine-in';
      let top;
      if (s.kind === 'Pods') {
        const open = isSel;
        const H = open ? 14 : 52;
        flat(s.x + s.w + 2, s.y + 6, 26, s.d - 12, 'border-radius:10px;background:' + padBg + ';' + ring, { pick, cls: fl ? 'pulse' : '' });
        shadow(s.x, s.y, s.w, s.d, 10, 0.18);
        const shell = dim ? M.grey : cush(p);
        { const n0 = objs.length;
          flat(s.x + 4, s.y + 4, s.w - 8, s.d - 8, 'border-radius:6px;background:repeating-linear-gradient(45deg,rgba(255,255,255,.18) 0 4px,transparent 4px 8px),' + (dim ? '#8e8983' : p.c1), { pick, z: 1 });
          box(s.x + 4, s.y + 6, 14, 6, s.d - 12, 26, { top: '#e8e0d5', edge: INK, y: '#e8e0d5', x: HATCH + '#e8e0d5' }, 2, { pick });
          box(s.x + 10, s.y + 10, 30, 14, 16, 2, M.wood, 2, { pick });
          box(s.x + 14, s.y + 14, 32, 4, 4, 9, M.metal, 1, { pick });
          box(s.x + 11, s.y + 11, 41, 10, 10, 3, { top: '#d9a548', edge: INK, y: '#e8e0d5', x: '#e8e0d5' }, 5, { pick, topExtra: 'box-shadow:0 0 14px 6px rgba(245,213,71,.55);' });
          box(s.x + s.w - 14, s.y + 10, 18, 9, s.d - 20, 3, M.wood, 2, { pick });
          { const n1 = objs.length;
            box(s.x + s.w - 13, s.y + s.d / 2 - 8, 21, 8, 16, 1.5, M.metal, 1, { pick });
            box(s.x + s.w - 6, s.y + s.d / 2 - 8, 21, 1.5, 16, 13, { top: '#e8e0d5', edge: INK, y: '#e8e0d5', x: '#a9583f' }, 0, { pick });
          hideFrom(n1, busy); }
        hideFrom(n0, open); }
        if (!busy) box(s.x + s.w - 38, s.y + s.d / 2 - 10, 0, 20, 20, 13, seatMat, 8, { pick });
        if (busy) figure(s.x + s.w - 28, s.y + s.d / 2, key === 'mine' ? 'mine' : WHO[s.id], pick, 1, 0, !v.tv && v.look === s.id, 'stool');
        top = box(s.x, s.y, 0, s.w, s.d, H, { top: open ? shell.top + ';opacity:.0' : shell.top, edge: shell.edge, y: shell.y, xl: shell.x, xr: 'linear-gradient(90deg,rgba(140,192,224,.4),rgba(198,228,246,.6));border:' + (ink * 0.8).toFixed(2) + 'px solid rgba(169,88,63,.9)', glass: true }, 0, { pick });
        { const n2 = objs.length; box(s.x + 12, s.y + 10, 52, s.w - 24, 6, 2, { top: dim ? '#8e8983' : p.c2, edge: INK }, 3, { pick }); hideFrom(n2, !open); }
        if (!dim) label(top, s.w, s.d, open ? 46 : 54, s.name, pillSeat(p, isSel || key === 'mine'), v.tv ? this.tvLine(x) : null, 'display:flex;align-items:center;gap:' + px(3) + ';margin-top:' + px(1.5) + ';font:600 ' + px(9.5) + '/1 Poppins,sans-serif;color:' + (fl ? '#a9583f' : '#a9583f'));
        return;
      }
      if (s.zone) {
        flat(s.zone[0], s.zone[1], s.zone[2], s.zone[3], 'border-radius:14px;background:' + padBg + ';' + ring, { pick, cls: fl ? 'pulse' : '' });
      } else {
        const x0 = Math.min(s.x, s.chair[0]) - 8, y0 = Math.min(s.y, s.chair[1]) - 8;
        const x1 = Math.max(s.x + s.w, s.chair[0] + 22) + 8, y1 = Math.max(s.y + s.d, s.chair[1] + 18) + 8;
        flat(x0, y0, x1 - x0, y1 - y0, 'border-radius:14px;background:' + padBg + ';' + ring, { pick, cls: fl ? 'pulse' : '' });
      }
      top = table(s.x, s.y, s.w, s.d, pick, p, dim);
      const seatsAt = s.kind === 'Call rooms'
        ? (s.id === 'R3' ? [[500, 26, false], [530, 26, false], [560, 26, false], [500, 124, true], [530, 124, true], [560, 124, true]] : [[529, 178, false], [529, 252, true]])
        : [[s.chair[0], s.chair[1], s.chair[1] > s.y]];
      const occ = !busy ? [] : s.id === 'R3' ? [5, 3, 0, 1].slice(0, Math.max(4, Math.min(6, key === 'mine' ? (v.party || 4) : 4))) : [seatsAt.length - 1];
      if (s.id === 'R3' && busy && key === 'mine' && (v.party || 4) > 4) [4, 2].slice(0, Math.min(2, (v.party || 4) - 4)).forEach(i => occ.push(i));
      seatsAt.forEach((c, i) => { if (occ.indexOf(i) < 0) chair(c[0], c[1], c[2], p, pick); });
      const GUEST = ['beanie', 'headphones', 'bucket', 'cap', 'helmet'];
      occ.forEach((si, j) => {
        const c0 = seatsAt[si], me = j === 0;
        figure(c0[0] + 11, c0[1] + 9, me ? (key === 'mine' ? 'mine' : WHO[s.id]) : GUEST[(j - 1) % GUEST.length], pick, 0, c0[2] ? -1 : 1, me && !v.tv && v.look === s.id, 'chair');
        if (!me && key === 'mine') { const fo = objs[objs.length - 1]; fo.faces.forEach(fc => { fc.style += ';transition:opacity .6s ease;opacity:' + (v.ghost ? .4 : 1); }); if (v.ghost) fo.wrap += 'animation:ghostBob 1.8s ease-in-out ' + (j * 0.2) + 's infinite;'; else if (v.sat) fo.wrap += 'animation:sitDown .9s cubic-bezier(.3,1.25,.5,1) ' + (j * 0.12) + 's both;'; }
      });
      const mx = s.x + s.w / 2, my = s.y + s.d / 2, up = s.chair ? s.chair[1] > s.y : true;
      if (busy && s.kind === 'Desks') {
        box(mx - 13, my - 8, 22, 26, 17, 1.5, M.metal, 2, { pick });
        box(mx - 13, up ? my - 8 : my + 8, 22, 26, 1.5, 16, { top: '#e8e0d5', edge: INK, y: '#a9583f', x: '#e8e0d5' }, 0, { pick });
        box(mx + 18, my - 4, 22, 7, 7, 8, M.cream, 4, { pick });
      }
      // the coaster sits on occupied tables (someone checked in), not on ones that are only booked
      if ((x.s === 'inuse' || (x.s === 'mine-in' && !v.ghost)) && s.kind === 'Desks') box(s.x + s.w - 19, s.y + 5, 22, 14, 14, 3, { top: '#2b2725', edge: INK, y: '#3a3532', x: '#3a3532' }, 7, { pick });
      if (!dim) label(top, s.w, s.d, 4, s.name, pillSeat(p, isSel || key === 'mine'), v.tv ? this.tvLine(x) : null, 'display:flex;align-items:center;gap:' + px(3) + ';margin-top:' + px(1.5) + ';font:600 ' + px(9.5) + '/1 Poppins,sans-serif;color:' + (fl ? '#a9583f' : '#a9583f'));
    });
    curSeat = null;
    const routeObjs = [];
    if (v.route) {
      const P = v.route.pts; let acc = 0; const segs = [];
      for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); segs.push([P[i - 1], P[i], L, acc]); acc += L; }
      segs.forEach(sg => { const ang = Math.atan2(sg[1][1] - sg[0][1], sg[1][0] - sg[0][0]) * 180 / Math.PI; for (let t = 0; t < sg[2] - 4; t += 13) { const x = sg[0][0] + (sg[1][0] - sg[0][0]) * t / sg[2], y = sg[0][1] + (sg[1][1] - sg[0][1]) * t / sg[2]; const done = (sg[3] + t) <= v.route.p * acc; flat(x, y - 2, 8, 4, 'transform:translateZ(1.6px) rotate(' + ang.toFixed(1) + 'deg);transform-origin:0 50%;border-radius:2px;background:' + (done ? 'rgba(169,88,63,.28)' : '#a9583f'), { z: 1.6 }); } });
      let d = v.route.p * acc, pos = P[P.length - 1];
      for (const sg of segs) { if (d <= sg[2]) { pos = [sg[0][0] + (sg[1][0] - sg[0][0]) * d / sg[2], sg[0][1] + (sg[1][1] - sg[0][1]) * d / sg[2]]; break; } d -= sg[2]; }
      routeObjs.push([pos, acc]);
    }
    const here = flat(v.tv ? 306 : 296, 474, v.tv ? 22 : 48, v.tv ? 22 : 8, v.tv ? 'border-radius:50%;background:#a9583f;border:4px solid #e8e0d5' : 'background:transparent', { cls: v.tv ? 'here' : '', z: 1.2 });
    label(here, v.tv ? 22 : 48, v.tv ? 22 : 8, 1, v.tv ? 'You are here' : 'Entrance', pillFix);
    if (v.tv) here.pill = here.pill.replace('left:0;bottom:0;transform:translateX(-50%);', 'left:0;top:0;transform:translate(-50%,' + px(14) + ');');
    if (v.occ && !v.tv) {
      const T = this.seats().find(q => q.id === v.occ);
      if (T) {
        const rr = rot * Math.PI / 180, cs = Math.cos(rr), sn = Math.sin(rr), tr = TILT * Math.PI / 180;
        const proj = (x0, y0, w0, d0) => { const xs = [], ys = []; [[x0, y0], [x0 + w0, y0], [x0, y0 + d0], [x0 + w0, y0 + d0]].forEach(p => { xs.push(p[0] * cs - p[1] * sn); ys.push(p[0] * sn + p[1] * cs); }); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
        const tb = proj(T.x - 14, T.y - 14, T.w + 28, T.d + 28);
        objs.forEach(o => {
          if (!o.oh || o.oh < 28 || o.seat === v.occ || !o.faces || !o.faces.length) return;
          const ob = proj(o.px0, o.py0, o.ow, o.od);
          if (ob.x1 < tb.x0 || ob.x0 > tb.x1) return;
          if ((ob.y0 + ob.y1) / 2 <= (tb.y0 + tb.y1) / 2) return;
          if ((ob.y0 - tb.y1) * Math.cos(tr) > o.oh * Math.sin(tr) + 8) return;
          o.faces.forEach(fc => { fc.style += ';opacity:.16;transition:opacity .4s ease'; });
        });
      }
    }
    routeObjs.forEach(ro => { const dot = flat(ro[0][0] - 8, ro[0][1] - 8, 16, 16, 'transform:translateZ(2.5px);border-radius:50%;background:#a9583f;border:3px solid #f6f0e8;box-sizing:border-box;transition:left .25s linear,top .25s linear', { z: 2.5, cls: 'navdot' }); dot.seat = null; });
    pendingBubbles.forEach(bb => objs.push({ key: 'b' + bb.fx + ',' + bb.fy + ',' + bb.label, wrap: b + 'left:' + bb.fx + 'px;top:' + bb.fy + 'px;width:0;height:0;transform-style:preserve-3d;', faces: [], pick: null, hasLabel: true, label: bb.label, hasL2: false, l2: '', l2s: '', pill: bb.pill, seat: bb.seat, me: !!bb.me,
      anchor: 'position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d;transform:translateZ(' + bb.lz + 'px) rotateZ(' + (-rot) + 'deg) rotateX(' + (-TILT) + 'deg) translateZ(' + (170 / z).toFixed(1) + 'px)' + (bb.me ? '' : ' translateX(' + (bb.lz > 50 ? 9 : 6) + 'px)') + LSCALE + ';transition:' + EASE }));
    // Stable, unique keys: objects keep their DOM elements when others are added or removed.
    { const seen = {}; objs.forEach(o => { const k0 = o.key || 'x'; seen[k0] = (seen[k0] || 0) + 1; o.key = seen[k0] > 1 ? k0 + '#' + seen[k0] : k0; }); }
    return {
      stage: 'position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d;transform:translate(' + (v.px || 0) + 'px,' + (v.py || 0) + 'px) scale(' + z + ');transition:' + EASE,
      floor: 'position:absolute;left:' + (-W / 2) + 'px;top:' + (-D / 2) + 'px;width:' + W + 'px;height:' + D + 'px;transform-style:preserve-3d;transform:rotateX(' + TILT + 'deg) rotateZ(' + rot + 'deg) translateZ(' + (-(v.lift || 0)) + 'px) translate(' + (W / 2 - cx) + 'px,' + (D / 2 - cy) + 'px);transition:' + EASE,
      labels: (() => {
        if (!v.overlay) return [];
        const rr = rot * Math.PI / 180, tt = TILT * Math.PI / 180, ov = v.overlay, out = [], bub = [];
        objs.forEach(o => {
          if (!o.hasLabel || o.lx == null) return;
          if (v.only && o.seat !== v.only) return;
          if (v.fadeOthers && o.seat !== v.fadeOthers) return;
          const X = o.lx - cx, Y = o.ly - cy, Z = o.lz;
          const x1 = X * Math.cos(rr) - Y * Math.sin(rr), y1 = X * Math.sin(rr) + Y * Math.cos(rr);
          const y2 = y1 * Math.cos(tt) - Z * Math.sin(tt), z2 = y1 * Math.sin(tt) + Z * Math.cos(tt);
          const qx = (v.px || 0) + z * x1, qy = (v.py || 0) + z * y2, qz = z * z2;
          const fP = ov.p / Math.max(50, ov.p - qz);
          const sx = ov.ox + (ov.w / 2 + qx - ov.ox) * fP, sy = ov.oy + (ov.h / 2 + qy - ov.oy) * fP;
          (o.isBubble ? bub : out).push({ label: o.label, hasIcons: !!(o.icons && o.icons.length), icons: (o.icons || []).map(k => ({ d: AMICON[k], name: k })), pill: o.pill, wrap: 'position:absolute;left:0;top:0;width:0;height:0;transform:translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) scale(' + (Math.min(z, 1.6) * fP).toFixed(3) + ');transform-origin:0 0;pointer-events:none;transition:' + EASE });
          o.hasLabel = false;
        });
        labelBubbles = bub;
        return out;
      })(),
      get bubbles() { return labelBubbles; },
      objs: v.only ? objs.filter(o => o.seat === v.only).map(o => { o.hasLabel = !!o.me; return o; }) : v.fadeOthers ? objs.map(o => { if (o.seat === v.fadeOthers) { o.hasLabel = !!o.me; return o; } o.faces = o.faces.map(fc => ({ cls: fc.cls, style: fc.style + ';transition:opacity .55s ease;opacity:0' })); o.hasLabel = false; o.pick = null; return o; }) : objs
    };
  }
  renderVals() {
    const st = this.state;
    const SE = this.seats(); const byId = {}; SE.forEach(q => { byId[q.id] = q; });
    const fs = st.focus && byId[st.focus.id];
    let cam = { rot: st.rot, tilt: 56, zoom: st.zoom, cx: null, cy: null, persp: 4000 };
    if (fs) cam = { rot: st.frot, tilt: 58, zoom: st.zoom * 2.4, cx: fs.x + fs.w / 2, cy: fs.y + fs.d / 2, persp: 1600 };
    const VZ = q => (q.kind === 'Desks' ? 1.55 : 1.25);
    if (st.bstep === 3 && st.bmove) { const fz = byId[st.sel]; cam = { rot: st.trot, tilt: 58, zoom: VZ(fz), cx: fz.x + fz.w / 2, cy: fz.y + fz.d / 2, persp: 2000 }; }
    if (st.fx && st.fxOpen && st.scr === 1) cam = { rot: st.xrot, tilt: st.xtilt, zoom: 0.4, cx: null, cy: null, persp: 4000, fx: true };
    this._shownRot = cam.rot;
    const ph = st.scr !== 1 ? { stage: '', floor: '', objs: [], labels: [], bubbles: [] } : this.scene({ look: st.look, lookOut: !!st.lookOut, sayN: st.sayN || 0, tv: false, rot: cam.rot, tilt: cam.tilt, zoom: cam.zoom, cx: cam.cx, cy: cam.cy, drag: st.dragging || (cam.fx && st.fdrag), ease: st.fx ? 'transform .8s cubic-bezier(.25,.9,.3,1)' : st.bstep === 3 && st.bmove ? 'transform 1.15s cubic-bezier(.45,0,.2,1)' : st.bhide && (st.bstep === 2 || st.bstep === 3) ? 'transform .8s cubic-bezier(.3,.8,.3,1)' : null, lift: cam.fx ? 300 : 0, px: cam.fx ? 45 : st.bstep === 3 || st.bhide ? 0 : st.px, py: cam.fx ? -55 : st.bstep === 3 && st.bmove ? -181 : st.bhide ? 90 : st.py, filter: st.openOnly ? 'Open' : 'All', amen: (st.amen || []).slice(), sel: st.noSel ? null : st.sel, stat: st.stat, sat: st.sat, ghost: st.bstep === 1, party: st.party || 4, fadeOthers: st.bstep === 3 ? st.sel : null, occ: st.focus || st.bstep ? st.sel : null });
    const S = byId[st.sel], SX = st.stat[st.sel];
    const FX = st.scr === 1 && st.fx ? this.floorsView(st, SE) : null;
    const fx = FX ? FX.fx : { stage: '', floors: [], posts: [] };
    const fxCur = FX ? FX.cur : { title: '', sub: '', open: 0, bub: '', cta: '', ctaCls: 'cta' };
    const seatPt = q => q.chair ? [q.chair[0] + 11, q.chair[1] + 9] : [q.x + q.w / 2, q.y + q.d + 6];
    const toCafe = st.navTo === 'cafe', CAFE = [215, 378];
    const myId = Object.keys(st.stat).find(k => st.stat[k].s === 'mine-in') || st.sel, myS = byId[myId] || S;
    const tgt = toCafe ? CAFE : seatPt(S), navFrom = toCafe ? seatPt(myS) : [320, 466];
    const ROUTE = this.navRoute(tgt, navFrom) || (toCafe ? [navFrom, [navFrom[0], CAFE[1]], CAFE] : [[320, 466], [385, 446], [385, tgt[1] + 16], [tgt[0], tgt[1] + 16], [tgt[0], tgt[1]]]);
    const np = Math.min(1, st.navP || 0);
    let routeLen = 0; for (let i = 1; i < ROUTE.length; i++) routeLen += Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]);
    const navInfo = toCafe ? { done: np >= 1, dist: Math.max(0, Math.round(routeLen * (1 - np) / 12)) + ' m', step: np >= 1 ? 'You\u2019re at the café counter' : np < 0.5 ? 'Head toward the entrance' : 'The café is just left of the entrance', sub: np >= 1 ? 'Show coaster #07 to collect your order' : 'Your order is ready · ' + myS.name + ' stays held', arrow: 'transform: rotate(' + (np >= 1 ? 0 : np < 0.5 ? 180 : -90) + 'deg); transition: transform .4s ease' } : { done: np >= 1, dist: Math.max(0, Math.round(routeLen * (1 - np) / 12)) + ' m', step: np >= 1 ? 'You\u2019re at ' + S.name : np < 0.25 ? 'Head toward the front desk' : np < 0.55 ? 'Pass the desk, then turn left' : 'Your table is on the ' + (tgt[0] < 385 ? 'left' : 'right'), sub: S.name + ' · ' + (S.amen || ''), arrow: 'transform: rotate(' + (np >= 1 ? 0 : np < 0.25 ? 45 : np < 0.55 ? -90 : (tgt[0] < 385 ? -90 : 90)) + 'deg); transition: transform .4s ease' };
    const posAt = dd => { dd = Math.max(0, Math.min(routeLen, dd)); for (let i = 1; i < ROUTE.length; i++) { const L = Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]); if (dd <= L || i === ROUTE.length - 1) { const t = L ? Math.min(1, dd / L) : 0; return [ROUTE[i - 1][0] + (ROUTE[i][0] - ROUTE[i - 1][0]) * t, ROUTE[i - 1][1] + (ROUTE[i][1] - ROUTE[i - 1][1]) * t]; } dd -= L; } return ROUTE[ROUTE.length - 1]; };
    let navCam = { rot: -38, zoom: 0.5, cx: null, cy: null, py: -60 };
    if (st.scr === 7) {
      const dNow = np * routeLen, a = posAt(dNow - 15), b = posAt(dNow + 45), me = posAt(dNow);
      let hd = -90 - Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      const prev = this._navRot == null ? hd : this._navRot; hd = prev + ((((hd - prev) % 360) + 540) % 360 - 180); this._navRot = hd;
      const zin = Math.min(1, np / 0.12);
      navCam = np >= 1 ? { rot: hd, zoom: 1.05, cx: tgt[0], cy: tgt[1], py: 40 } : { rot: -38 + (hd + 38) * zin, zoom: 0.5 + 0.42 * zin, cx: 320 + (me[0] - 320) * zin, cy: 235 + (me[1] - 235) * zin, py: -60 + 150 * zin };
    } else this._navRot = null;
    const phN = st.scr !== 7 ? { stage: '', floor: '', objs: [] } : this.scene({ look: null, tv: false, cafeHere: toCafe, rot: navCam.rot, tilt: 56 + 6 * Math.min(1, np / 0.12), zoom: navCam.zoom, cx: navCam.cx, cy: navCam.cy, drag: false, px: 0, py: navCam.py, ease: 'transform .6s cubic-bezier(.3,.6,.4,1)', filter: 'All', sel: st.sel, stat: st.stat, occ: st.sel, route: { pts: ROUTE, p: np } });
    let vig = { stage: '', floor: '', objs: [] };
    if (st.scr === 2) { const vs = Object.assign({}, st.stat); vs[st.sel] = { s: 'mine-in', t: '10:00' }; const fz = byId[st.sel]; vig = this.scene({ look: null, tv: false, rot: (st.trot == null ? -30 : st.trot) + (st.vrot || 0), tilt: 58, zoom: fz.kind === 'Desks' ? 1.55 : 1.25, cx: fz.x + fz.w / 2, cy: fz.y + fz.d / 2, drag: true, px: 0, py: 48, filter: 'All', sel: st.sel, stat: vs, only: st.sel, party: st.party || 4,  }); }
    const KIND1 = { 'Desks': 'Desk', 'Pods': 'Pod', 'Call rooms': 'Call room' };
    const selStatus = SX.s === 'open' ? 'open now' : SX.s === 'booked' ? 'booked at ' + SX.t : SX.s === 'inuse' ? 'in use till ' + SX.t : '';
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const D = [
      { name: '1 hour', time: '10:00 – 11:00', end: '11:00' },
      { name: '2 hours', time: '10:00 – 12:00', end: '12:00' },
      { name: '4 hours', time: '10:00 – 2:00', end: '2:00' }
    ];
    const durs = D.map((d, i) => ({ name: d.time.replace(' – ', '–'), cls: st.dur === i ? 'on' : '', pick: () => this.setState({ dur: i }) }));
    const fmtT = m => { const h = Math.floor(m / 60), mm = m % 60; return h + ':' + (mm < 10 ? '0' : '') + mm; };
    const BOOKED = { T1: [[12, 18]], T2: [[0, 4], [28, 32]], T3: [[22, 27]], T5: [[6, 10], [30, 36]], T7: [[5, 8], [20, 24]], PA: [[16, 21]], SB: [[28, 36]] };
    const slotOf = (t, up) => { const p = String(t || '').split(':'); let h = +p[0] || 0; const mm = +p[1] || 0; if (h < 8) h += 12; const q = (h * 60 + mm - 480) / 15; return Math.max(0, Math.min(40, up ? Math.ceil(q) : Math.floor(q))); };
    const blocksFor = id => {
      const out = (BOOKED[id] || []).map(b => b.slice());
      const x = st.stat[id] || {}, mine = st.bstep && id === st.bseat ? st.bprev : x;
      if ((st.day || 0) === 0 && mine) {
        if (mine.s === 'inuse') out.push([0, slotOf(mine.t, true)]);
        if (mine.s === 'booked') { const a = slotOf(mine.t); if (!out.some(b => a >= b[0] && a < b[1])) out.push([a, Math.min(40, a + 6)]); }
      }
      return out.sort((p, q) => p[0] - q[0]);
    };
    const blocks = blocksFor(st.sel);
    const ts = st.ts == null ? 8 : st.ts, te = st.te == null ? 16 : st.te;
    const startMin = 480 + ts * 15, endMin = 480 + te * 15;
    const startLabel = fmtT(startMin), endTime = fmtT(endMin);
    // One table at a time: a desk or pod you've booked is your table. While you hold one, another desk or
    // pod can't be booked until you release it, but a call room can be added for up to 30 minutes.
    const isTableKind = k => byId[k] && byId[k].kind !== 'Call rooms';
    const mineId = Object.keys(st.stat).find(k => isTableKind(k) && /^mine-(b|in)$/.test(st.stat[k].s) && !(st.bstep && k === st.bseat)) || null;
    const callId = Object.keys(st.stat).find(k => st.stat[k] && st.stat[k].s === 'mine-c') || null;
    const mineS = mineId ? byId[mineId] : null;
    const isCallRoom = S.kind === 'Call rooms';
    const addOn = !!mineId && isCallRoom;
    const blocked = !!mineId && !isCallRoom && st.sel !== mineId && !/^mine/.test(SX.s);
    const callBlocked = addOn && !!callId && callId !== st.sel;
    const earlyInfo = (() => {
      // Your booking on the selected table: marked as yours (booked while it was free), or booked for later on a
      // table that's occupied now (the table keeps showing who's there, your time is the picked start).
      const NOW = 600, sx = st.stat[st.sel], S0 = byId[st.sel];
      if (!sx || !S0 || st.scr < 2) return null;
      let startM, startL, pv;
      if (sx.s === 'mine-b') { startM = 480 + slotOf(sx.t) * 15; startL = sx.t; pv = sx.prev; }
      else if (sx.s === 'inuse' || sx.s === 'booked') { startM = startMin; startL = startLabel; pv = { s: sx.s, t: sx.t }; }
      else return null;
      if (startM <= NOW + 5) return null;
      const name = S0.name;
      const earlier = (BOOKED[st.sel] || []).filter(b => b[1] > (NOW - 480) / 15 && b[0] < (startM - 480) / 15);
      if (!pv && !earlier.length) return null;
      const who = pv && pv.s === 'inuse' ? name + ' is in use until ' + pv.t : name + ' has another booking until ' + startL;
      return { title: 'Too early to check in', sub: who + '. Your booking starts at ' + startL + ', so please wait until then. ' + name + ' is held for you.' };
    })();
    const MAXS = addOn ? 2 : (() => { const mt = /(\d+)\s*h max/.exec(S.rule || ''); return mt ? +mt[1] * 4 : 16; })();
    const rate = (() => { const mt = /\$(\d+(?:\.\d+)?)/.exec(S.rule || ''); return mt ? +mt[1] : 0; })();
    const durMin = endMin - startMin, durText = (durMin >= 60 ? Math.floor(durMin / 60) + ' h' : '') + (durMin % 60 ? ' ' + (durMin % 60) + ' min' : '');
    const NS = 40, pct = q => (q / NS * 100).toFixed(2) + '%';
    const ZM = st.hdrag ? 2.4 : 1, zo = st.zo == null ? .5 : st.zo;
    const tl = {
      hours: (ZM > 1 ? [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40] : [0, 8, 16, 24, 32, 40]).map(q => ({ label: ZM > 1 ? fmtT(480 + q * 15) : fmtT(480 + q * 15).replace(':00', ''), style: 'left:' + pct(q) })),
      ticks: ZM > 1 ? Array.from({ length: 39 }, (_, i) => 'left:' + pct(i + 1) + ((i + 1) % 4 ? ';height:30%;top:35%;opacity:.5' : '')) : Array.from({ length: 9 }, (_, i) => 'left:' + pct((i + 1) * 4)),
      zoom: 'width:' + (ZM * 100) + '%;margin-left:' + (-(ZM - 1) * zo * 100).toFixed(2) + '%;transition:width .3s cubic-bezier(.3,.8,.3,1),margin-left ' + (st.hdrag ? '.18s linear' : '.3s cubic-bezier(.3,.8,.3,1)'),
      booked: blocks.map(bk => ({ label: bk[1] - bk[0] >= 4 ? 'Booked' : '', style: 'left:' + pct(bk[0]) + ';width:' + pct(bk[1] - bk[0]) })),
      sel: 'left:' + pct(ts) + ';width:' + pct(te - ts) + ';transition:' + (st.hdrag ? 'none' : 'left .2s ease,width .2s ease'),
      h1: 'left:' + pct(ts) + ';transition:' + (st.hdrag ? 'none' : 'left .2s ease'),
      h2: 'left:' + pct(te) + ';transition:' + (st.hdrag ? 'none' : 'left .2s ease'),
      limit: 'left:' + pct(Math.min(NS, ts + MAXS)) + (ts + MAXS >= NS ? ';opacity:0' : ''),
      beyond: 'left:' + pct(Math.min(NS, ts + MAXS)) + ';right:0' + (ts + MAXS >= NS ? ';opacity:0' : ''),
      before: 'left:0;width:' + pct(Math.max(0, te - MAXS)) + (te - MAXS <= 0 ? ';opacity:0' : '')
    };
    const fitRange = (id, a0) => { const bl = blocksFor(id); let a = a0; for (const bk of bl) if (a >= bk[0] && a < bk[1]) a = bk[1]; let e = Math.min(NS, a + MAXS); for (const bk of bl) if (bk[0] >= a && bk[0] < e) e = bk[0]; return [a, e]; };
    const t = Math.max(0, st.tear);
    const on = st.ck === 1 || st.ck === 3, placed = st.ck >= 1;
    return {
      trackCls: 'tlt',
      h1Cls: 'tlhd' + (st.limOn && st.limWhich === 's' ? ((st.limHit || 0) % 2 ? ' hbA' : ' hbB') : ''),
      h2Cls: 'tlhd' + (st.limOn && st.limWhich === 'e' ? ((st.limHit || 0) % 2 ? ' hbA' : ' hbB') : ''),
      atMax: te - ts >= MAXS, maxShort: (MAXS / 4) + 'h max',
      rangeLabel: startLabel + '–' + endTime,
      tl, durText, startLabel, limCls: st.limOn ? ((st.limHit || 0) % 2 ? 'limA' : 'limB') : '', maxLabel: (MAXS / 4) + ' h max', maxNote: (MAXS / 4) + ' h max per booking', ...(() => { // receipt: check-in 2 min after the booking starts; focus time = time actually spent at the table
        const inM = startMin + 2, spent = (st.tick || 0) >= 1 ? Math.round(st.tick) : Math.max(1, endMin - startMin - 2), outM = inM + spent;
        const h = Math.floor(spent / 60), m = spent % 60;
        return { rcIn: fmtT(inM), rcOut: fmtT(outM), focusVal: (h ? h + 'h ' : '') + m + 'm', focusAria: 'Focus time: ' + (h ? h + (h === 1 ? ' hour ' : ' hours ') : '') + m + (m === 1 ? ' minute' : ' minutes') };
      })(),
      // Cancel a reservation from the ticket and go back to the floor map
      cancelLinkOn: st.scr === 2 && !st.bstep,
      cancelOn: !!st.cancelAsk && st.scr === 2,
      cancelTitle: 'Cancel your ' + S.name + ' booking?',
      cancelSub: S.name + ' · ' + startLabel + '–' + endTime + ' will be released for someone else. You can pick another table on the floor map.',
      cancelOpen: () => this.setState({ cancelAsk: true }),
      cancelKeep: () => this.setState({ cancelAsk: false }),
      cancelConfirm: () => {
        const s3 = Object.assign({}, this.state.stat), x = s3[st.sel];
        if (x && /^mine-(b|in)$/.test(x.s)) s3[st.sel] = x.prev ? { s: x.prev.s, t: x.prev.t } : { s: 'open' };
        this.setState({ stat: s3, cancelAsk: false, ck: 0, brk: false, ext: 0, tick: 0, warn: null, focus: null, noSel: true, torn: false, tear: 0,
          rot: this.nearRot(-38), zoom: 0.54, px: 12, py: -10, toast: S.name + ' booking cancelled' });
        clearTimeout(this._to); this._to = setTimeout(() => this.setState({ toast: '' }), 2400);
        this.go(1);
      },
      ...(() => {
        const m = mineId && st.stat[mineId], inS = !!m && m.s === 'mine-in' && on, bk = !!m && m.s === 'mine-b';
        const mins = Math.max(1, Math.round(st.tick || 0)), dur = (mins >= 60 ? Math.floor(mins / 60) + 'h ' : '') + (mins % 60) + 'm';
        const nm = mineS ? mineS.name : '';
        return {
          activeOn: st.scr === 0 && !st.boot && (inS || bk),
          activeLive: inS,
          activeKick: inS ? 'SESSION IN PROGRESS' : 'UPCOMING BOOKING',
          activeTitle: inS ? nm + ' · ' + dur + ' so far' : nm + ' · ' + startLabel + '–' + endTime,
          activeCta: inS ? 'Return' : 'View ticket',
          activeGo: () => { this.setState({ sel: mineId, noSel: false, focus: null }); this.go(inS ? 3 : 2); },
        };
      })(),
      ruleLine: blocked ? 'You have ' + mineS.name + ' · one table at a time' : callBlocked ? 'You have ' + byId[callId].name + ' booked for a call' : addOn ? 'Up to 30 min · alongside your ' + mineS.name : (S.rule || ''),
      oneAsk: !!st.oneAsk && blocked,
      oneTitle: mineS ? 'You already have ' + mineS.name : '',
      oneSub: mineS ? 'One table at a time. Release ' + mineS.name + ' to book ' + S.name + ', or add a call room for up to 30 min.' : '',
      oneKeepLabel: mineS ? 'Keep ' + mineS.name : '',
      oneReleaseLabel: mineS ? 'Release ' + mineS.name + ' & book ' + S.name : '',
      oneKeep: () => this.setState({ oneAsk: false }),
      oneRelease: () => {
        const s3 = Object.assign({}, this.state.stat); s3[mineId] = { s: 'open' };
        this.setState({ stat: s3, oneAsk: false, ck: 0, brk: false, ext: 0, warn: null, endAsk: false }, () => { try { this.renderVals().book(); } catch (er) {} });
      },
      oneCall: () => {
        const cr = SE.filter(q => q.kind === 'Call rooms'), pick = cr.find(q => (this.state.stat[q.id] || {}).s === 'open') || cr[0];
        this.setState({ oneAsk: false }); if (pick) this.focusSeat(pick.id, 'table');
      },
      callDoneOn: !!st.callDone,
      callDoneTitle: st.callDone ? st.callDone.name + ' is yours' : '',
      callDoneSub: st.callDone ? st.callDone.t + '–' + st.callDone.end + ' · ' + st.callDone.mins + '-min call. ' + st.callDone.with + ' stays booked for you.' : '',
      callDoneClose: () => this.setState({ callDone: null }),
      priceTag: rate ? '$' + rate + ' / hr' : 'Free',
      priceBadge: 'font: 700 11px Inter, sans-serif; letter-spacing: .02em; padding: 3px 8px; border-radius: 999px; ' + (rate ? 'background: #2b2725; color: #f6f0e8' : 'background: rgba(125,159,98,.18); color: #4f6e3a; box-shadow: inset 0 0 0 1.2px rgba(95,127,72,.5)'),
      priceTotal: rate ? '$' + (rate * (endMin - startMin) / 60).toFixed(2) : 'Free',
      priceInline: rate ? 'color: #2b2725' : 'color: #4f6e3a',
      hsDown: e => { const r = e.currentTarget.parentElement.getBoundingClientRect(); this._hd = { which: 's', x0: e.clientX, base: ts, per: r.width / NS * 2.4 / ZM }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} this.setState({ hdrag: true, zo: ts / NS, tp: null }); },
      heDown: e => { const r = e.currentTarget.parentElement.getBoundingClientRect(); this._hd = { which: 'e', x0: e.clientX, base: te, per: r.width / NS * 2.4 / ZM }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} this.setState({ hdrag: true, zo: te / NS, tp: null }); },
      trDown: e => {
        if (this._hd) return;
        const r = e.currentTarget.getBoundingClientRect(), per = r.width / NS;
        const slot = clamp(Math.floor((e.clientX - r.left) / per), 0, NS - 1);
        const cs = this.state.ts == null ? 8 : this.state.ts, ce = this.state.te == null ? 16 : this.state.te, dur = ce - cs;
        let a = clamp(slot - Math.floor(dur / 2), 0, NS - 1);
        for (const bk of blocks) if (slot >= bk[0] && slot < bk[1]) return;
        for (const bk of blocks) if (a < bk[1] && bk[1] <= slot + 1 && a + 0 < bk[1] && bk[0] <= slot) a = Math.max(a, bk[1]);
        let en = Math.min(NS, a + dur); for (const bk of blocks) if (bk[0] >= a && bk[0] < en) en = bk[0];
        if (en - a < 1) return;
        this._hd = { which: 'm', x0: e.clientX, base: a, dur: en - a, full: dur, per: per * 2.4 / ZM };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {}
        this.setState({ ts: a, te: en, hdrag: true, zo: (a + (en - a) / 2) / NS });
      },
      hMove: e => {
        const h = this._hd; if (!h) return;
        const follow = (lo, hi) => { const Z = 2.4, span = NS / Z, pad = 2.5, z0 = this.state.zo == null ? .5 : this.state.zo; let V0 = (Z - 1) * z0 / Z * NS; if (hi - lo > span - 2 * pad) { const fx = h.which === 'e' ? hi : lo; lo = hi = fx; } if (lo < V0 + pad) V0 = lo - pad; else if (hi > V0 + span - pad) V0 = hi - span + pad; const nz = clamp(V0 * Z / ((Z - 1) * NS), 0, 1); return Math.abs(nz - z0) > 0.002 ? { zo: nz } : {}; };
        if (h.which === 'm') {
          const a = clamp(Math.round(h.base + (e.clientX - h.x0) / h.per), 0, NS - 1);
          for (const bk of blocks) if (a >= bk[0] && a < bk[1]) return;
          let en = Math.min(NS, a + h.full); for (const bk of blocks) if (bk[0] >= a && bk[0] < en) en = bk[0];
          if (en - a >= 1) this.setState(Object.assign({ ts: a, te: en }, follow(a, en)));
          return;
        }
        const v2 = Math.round(h.base + (e.clientX - h.x0) / h.per);
        const cs = this.state.ts == null ? 8 : this.state.ts, ce = this.state.te == null ? 16 : this.state.te;
        const bump = () => { const now = Date.now(); if (this._lastBump && now - this._lastBump < 700) return; this._lastBump = now; try { navigator.vibrate && navigator.vibrate([18, 40, 18]); } catch (er) {} this.tick(); clearTimeout(this._limT); this.setState({ limHit: (this.state.limHit || 0) + 1, limOn: true, limWhich: h.which }); this._limT = setTimeout(() => this.setState({ limOn: false }), 900); };
        if (h.which === 's') { const capLo = Math.max(0, ce - MAXS); let lo = capLo; for (const bk of blocks) if (bk[1] <= ce && bk[1] > lo) lo = bk[1]; if (v2 < lo && lo === capLo && capLo > 0) bump(); const nv = clamp(v2, lo, ce - 1); this.setState(Object.assign({ ts: nv }, follow(nv, nv))); }
        else { const capHi = Math.min(NS, cs + MAXS); let hi = capHi; for (const bk of blocks) if (bk[0] >= cs && bk[0] < hi) hi = bk[0]; if (v2 > hi && hi === cs + MAXS) bump(); const nv = clamp(v2, cs + 1, hi); this.setState(Object.assign({ te: nv }, follow(nv, nv))); }
      },
      hUp: () => { if (!this._hd) return; this._hd = null; this.setState({ hdrag: false }); },
      ...(() => {
        const setR = (a, e2, which) => {
          a = clamp(a, 0, NS - 1);
          if (blocks.some(bk => a >= bk[0] && a < bk[1])) { this.tick(); return; }
          let hi = Math.min(NS, a + MAXS); for (const bk of blocks) if (bk[0] >= a && bk[0] < hi) hi = bk[0];
          if (which === 'e' && e2 > hi) { this.tick(); try { navigator.vibrate && navigator.vibrate([18, 40, 18]); } catch (er) {} }
          this.setState({ ts: a, te: clamp(e2, a + 1, hi) });
        };
        const hm = m => { const h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; };
        const parse = v => { const mt = /^(\d{1,2})[:.]?(\d{2})$/.exec(String(v || '').trim()); if (!mt) return null; let hh = +mt[1]; if (hh < 8) hh += 12; const m = hh * 60 + +mt[2]; return Math.round((m - 480) / 15); };
        const tp = st.tp, cur = tp === 'e' ? te : ts;
        const okS = q => q >= 0 && q < NS && !blocks.some(bk => q >= bk[0] && q < bk[1]);
        const hiE = (() => { let hi = Math.min(NS, ts + MAXS); for (const bk of blocks) if (bk[0] >= ts && bk[0] < hi) hi = bk[0]; return hi; })();
        const okE = q => q > ts && q <= hiE;
        const stepTo = d => { const c0 = this.state.tp === 'e' ? te : ts; let q = c0 + d; if (this.state.tp === 'e') { if (!okE(q)) { this.tick(); return; } setR(ts, q, 'e'); } else { let tries = 0; while (q >= 0 && q < NS && !okS(q) && tries++ < 40) q += Math.sign(d); if (!okS(q)) { this.tick(); return; } setR(q, te + (q - ts), 's'); } };
        return {
          tsCls: 'tbtn' + (tp === 's' ? ' on' : ''), teCls: 'tbtn' + (tp === 'e' ? ' on' : ''),
          openS: () => this.setState({ tp: this.state.tp === 's' ? null : 's' }), openE: () => this.setState({ tp: this.state.tp === 'e' ? null : 'e' }),
          wheelS: e => { if (this.state.tp !== 's') this.setState({ tp: 's' }); }, wheelE: e => { if (this.state.tp !== 'e') this.setState({ tp: 'e' }); },
          twOn: !!tp && st.bstep === 1, twHead: tp === 'e' ? 'END' : 'START',
          twItems: [-2, -1, 0, 1, 2].map(d => { const q = cur + d, ok = tp === 'e' ? okE(q) : okS(q), inR = q >= 0 && q <= NS; return { label: inR ? fmtT(480 + q * 15) : '', cls: 'twI' + (d === 0 ? ' mid' : '') + (inR && !ok && d !== 0 ? ' no' : ''), pick: () => { if (d === 0) { this.setState({ tp: null }); return; } if (inR && ok) stepTo(d); } }; }),
          twWheel: e => { if (e && e.preventDefault) try { e.preventDefault(); } catch (er) {} this._twAcc = (this._twAcc || 0) + (e.deltaY || 0); if (Math.abs(this._twAcc) >= 40) { stepTo(this._twAcc > 0 ? 1 : -1); this._twAcc = 0; } },
          twDown: e => { this._tw = { y: e.clientY }; },
          twMove: e => { const t = this._tw; if (!t) return; const dy = e.clientY - t.y; if (Math.abs(dy) >= 26) { stepTo(dy > 0 ? -1 : 1); t.y = e.clientY; t.m = true; } },
          twUp: () => { this._tw = null; },
          twDone: () => this.setState({ tp: null }),
          startVal: hm(startMin), endVal: hm(endMin),
          sMinus: () => setR(ts - 1, te, 's'), sPlus: () => setR(ts + 1, Math.max(te, ts + 2), 's'),
          eMinus: () => setR(ts, te - 1, 'e'), ePlus: () => setR(ts, te + 1, 'e'),
          sType: e => { const q = parse(e.target.value); if (q == null) return; setR(q, te + (q - ts), 's'); },
          eType: e => { const q = parse(e.target.value); if (q == null) return; setR(ts, q, 'e'); },
        };
      })(),
      durs, endTime, nOpen: SE.filter(q => st.stat[q.id].s === 'open').length,
      ...(() => {
        const hq = (st.hq || '').trim().toLowerCase(), ham = st.ham || [];
        const mainOpen = SE.filter(q => st.stat[q.id].s === 'open').length;
        let HS = [
          { id: 'main', name: 'Carnegie Library – Main', kind: 'Library · free', hours: 'Open · until 20:00', late: false, walk: '4 min', open: mainOpen, total: SE.length, am: ['outlet', 'monitor', 'quiet', 'window', 'screen'], x: 62, y: 59 },
          { id: 'cafe', name: 'Café on Forbes', kind: 'Café · buy a drink', hours: 'Closes 16:00', late: true, walk: '2 min', open: 2, total: 8, am: ['outlet', 'window'], x: 30, y: 55 },
          { id: 'cowork', name: 'Cowork Hub', kind: 'Cowork · $4 / hr', hours: 'Open 24 h', late: false, walk: '7 min', open: 4, total: 20, am: ['outlet', 'monitor', 'screen'], x: 80, y: 41 },
          { id: 'loft', name: 'Craig St Study Loft', kind: 'Study room · free', hours: 'Open · until 22:00', late: false, walk: '9 min', open: 0, total: 10, am: ['quiet', 'outlet'], x: 18, y: 38 }
        ];
        HS = [
          { id: 'main', name: 'Carnegie Library – Main', kind: '4400 Forbes Ave', hours: 'Open · until 20:00', late: false, walk: '16 min', open: mainOpen, total: SE.length, am: ['outlet', 'monitor', 'quiet', 'window', 'screen'], x: 24.7, y: 62.5 },
          { id: 'sbux', name: 'Starbucks · S Craig St', kind: '417 S Craig St', hours: 'Open · until 19:00', late: false, walk: '11 min', open: 3, total: 10, am: ['outlet', 'window'], x: 37.1, y: 54.9 },
          { id: 'laprima', name: 'La Prima Espresso', kind: 'Wean Hall, 5th floor', hours: 'Open · until 18:00', late: false, walk: '6 min', open: 5, total: 16, am: ['outlet'], x: 63.4, y: 62.8 }
        ];
        const AML = { outlet: 'Outlets', monitor: 'Monitor', quiet: 'Soundproof', window: 'Window', screen: 'Screen' };
        const match = h => (!hq || (h.name + ' ' + h.kind).toLowerCase().includes(hq)) && ham.every(k => h.am.includes(k));
        const goSpot = h => () => { if (this._hMoved) return; if (h.id === 'main') { this.go(1); return; } clearTimeout(this._to); this.setState({ toast: 'Only Main Library is bookable in this prototype' }); this._to = setTimeout(() => this.setState({ toast: '' }), 2000); };
        const list = HS.filter(match);
        return {
          homePan: 'position: absolute; inset: -210px -100px; transform: translate(' + (st.mapX || 0) + 'px, ' + (st.mapY || 0) + 'px); transition: ' + (st.mapDrag ? 'none' : 'transform .35s cubic-bezier(.2,.8,.3,1)'),
          mapDown: e => { this._mapD = { x: e.clientX, y: e.clientY, ox: this.state.mapX || 0, oy: this.state.mapY || 0, m: false }; this.setState({ mapDrag: true }); },
          mapMove: e => { const d = this._mapD; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.abs(dx) + Math.abs(dy) > 5) d.m = true; if (!d.m) return; const cl = (v, a) => Math.max(-a, Math.min(a, v)); this.setState({ mapX: cl(d.ox + dx, 70), mapY: cl(d.oy + dy, 90) }); },
          mapUp: () => { const d = this._mapD; if (!d) return; this._mapD = null; this._hMoved = d.m; setTimeout(() => { this._hMoved = false; }, 40); this.setState({ mapDrag: false }); },
          hq: st.hq || '', hqIn: e => this.setState({ hq: e && e.target ? e.target.value : '' }),
          homeChips: Object.keys(AML).map(k => { const on = ham.includes(k); return { d: AMICON[k], label: AML[k], on: on ? 'true' : 'false', s: 'flex: none; display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 13px 0 11px; border: none; border-radius: 999px; cursor: pointer; font: 600 12px Inter, sans-serif; white-space: nowrap; box-shadow: 0 2px 8px rgba(40,30,20,.12); transition: background .2s ease, color .2s ease; ' + (on ? 'background: #e0612c; color: #fff8f0' : 'background: #ebe4da; color: #4a3426'), tap: () => { const cur = this.state.ham || []; this.setState({ ham: cur.includes(k) ? cur.filter(x => x !== k) : cur.concat(k) }); } }; }),
          homeSpots: HS.map(h => { const m = match(h), full = h.open === 0; return { short: ({ main: 'Carnegie Library', sbux: 'Starbucks', laprima: 'La Prima Espresso' })[h.id] || h.name, lblS: 'position: absolute; left: ' + h.x + '%; top: calc(' + h.y + '% + 4px); transform: translateX(-50%); padding: 2px 8px; border-radius: 999px; background: rgba(246,240,232,.96); box-shadow: 0 1px 4px rgba(40,30,20,.2); font: 700 10.5px Inter, sans-serif; color: #4a3426; white-space: nowrap; pointer-events: none; transition: opacity .25s ease;' + (m ? '' : ' opacity: .3;'), open: h.open, go: goSpot(h), pinLabel: h.name + ', ' + h.open + ' open', pin: 'position: absolute; left: ' + h.x + '%; top: ' + h.y + '%; transform: translate(-50%, -100%); min-width: 34px; height: 30px; padding: 0 8px 4px; box-sizing: border-box; border: none; cursor: pointer; font: 800 14px Inter, sans-serif; display: flex; align-items: center; justify-content: center; clip-path: polygon(0 0, 100% 0, 100% 82%, 60% 82%, 50% 100%, 40% 82%, 0 82%); border-radius: 10px 10px 4px 4px; transition: opacity .25s ease; ' + (full ? 'background: #9d9892; color: #f6f0e8;' : h.id === 'main' ? 'background: #e0612c; color: #fff8f0;' : 'background: #a9583f; color: #f6f0e8;') + (m ? '' : ' opacity: .25;') }; }),
          homeList: list.map(h => { const full = h.open === 0, pct = Math.round(100 * h.open / Math.max(1, h.total)); return { name: h.name, kind: h.kind, walk: h.walk, hours: h.hours, open: h.open, total: h.total, go: goSpot(h), hoursS: 'font: 600 12.5px Inter, sans-serif; color: ' + (h.late ? '#c9503c' : '#5f7f48'), numC: full ? '#9d9892' : '#a9583f', bar: 'display: block; height: 100%; width: ' + pct + '%; border-radius: 3px; background: ' + (full ? '#9d9892' : '#5f8a45'), icons: h.am.map(k => ({ d: AMICON[k], name: AML[k] })), cta: h.id === 'main' ? '→' : full ? 'Full right now' : 'View', ctaS: 'font: 700 13px Inter, sans-serif; ' + (h.id === 'main' ? 'color: #fff8f0; background: #e0612c; width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 18px; line-height: 1' : 'color: #8a7362'), card: 'flex: none; width: 250px; scroll-snap-align: start; display: block; padding: 12px 14px; box-sizing: border-box; border: none; border-radius: 20px; text-align: left; cursor: pointer; background: #ebe4da; box-shadow: 0 2px 8px rgba(40,30,20,.12)' + (h.id === 'main' ? ', inset 0 0 0 2px #e0612c' : '') }; }),
          homeCount: list.length + (list.length === 1 ? ' spot' : ' spots'),
          homeEmpty: list.length === 0
        };
      })(),
      tvMode: !!this.props.tvMode, notTv: !this.props.tvMode,
      tvOpen: SE.filter(q => st.stat[q.id].s === 'open').length, tvBooked: SE.filter(q => /booked|mine-b/.test(st.stat[q.id].s)).length, tvInuse: SE.filter(q => /inuse|mine-in/.test(st.stat[q.id].s)).length,
      tvph: this.props.tvMode ? (() => { const r = this.scene({ look: null, lookOut: false, sayN: 0, tv: true, rot: -38, tilt: 56, zoom: 1.3, cx: null, cy: null, drag: false, ease: null, lift: 0, px: 0, py: 60, filter: 'All', amen: [], sel: null, stat: st.stat, sat: false, ghost: false, party: 4, fadeOthers: null, occ: null }); r.objs.forEach(o => { o.tvTime = o.time || ''; }); return r; })() : { stage: '', floor: '', objs: [] },
      ph, focused: !!fs, selName: S.name, selTitle: S.kind === 'Call rooms' ? S.name : S.name + ' · ' + KIND1[S.kind], selAmen: S.amen, selStatus,
      
      vpStyle: 'position: absolute; inset: 0; overflow: hidden; background: url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'300\' height=\'300\'%3E%3Cfilter id=\'p\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'.45\' numOctaves=\'4\' seed=\'5\' stitchTiles=\'stitch\' result=\'t\'/%3E%3CfeDiffuseLighting in=\'t\' surfaceScale=\'1.6\' lighting-color=\'%23fff\' result=\'l\'%3E%3CfeDistantLight azimuth=\'225\' elevation=\'58\'/%3E%3C/feDiffuseLighting%3E%3CfeComponentTransfer%3E%3CfeFuncR type=\'linear\' slope=\'.22\' intercept=\'.8\'/%3E%3CfeFuncG type=\'linear\' slope=\'.22\' intercept=\'.8\'/%3E%3CfeFuncB type=\'linear\' slope=\'.22\' intercept=\'.8\'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23p)\'/%3E%3C/svg%3E") 0 0/300px 300px,#dcd2c6; background-blend-mode: multiply; perspective: ' + cam.persp + 'px; perspective-origin: 50% ' + (st.bstep === 3 ? '208px' : '45%') + '; transition: perspective .9s ease',
      bgClick: () => { if (this._picked || this._moved || this.state.dragging) { this._picked = false; return; } if (this.state.focus || this.state.bstep === 1 || !this.state.noSel) this.deselect(); },
      exitFocus: () => this.setState({ focus: null, rot: this.nearRot(-38), zoom: 0.54, px: 12, py: -10 }),
      mDown: e => {
        this._pts = this._pts || {}; this._pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        const ids = Object.keys(this._pts);
        if (ids.length >= 2) {
          const a = this._pts[ids[0]], b2 = this._pts[ids[1]];
          this._pinch = { d: Math.max(1, Math.hypot(a.x - b2.x, a.y - b2.y)), z: this.state.zoom }; this._drag = null; this._moved = true;
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {}
          return;
        }
        this._moved = false; this._drag = { x: e.clientX, y: e.clientY, px: st.px, py: st.py, k: this.k(e) };
      },
      mWheel: e => { try { e.preventDefault(); } catch (er) {} const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0015)); this.setState({ zoom: clamp(this.state.zoom * f, 0.3, 1.4) }); },
      zoomIn: () => this.setState({ zoom: clamp(this.state.zoom * 1.25, 0.3, 1.4) }),
      zoomOut: () => this.setState({ zoom: clamp(this.state.zoom / 1.25, 0.3, 1.4) }),
      mMove: e => {
        if (this._pts && this._pts[e.pointerId]) this._pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (this._pinch) {
          const ids = Object.keys(this._pts || {});
          if (ids.length >= 2) { const a = this._pts[ids[0]], b2 = this._pts[ids[1]]; this.setState({ zoom: clamp(this._pinch.z * Math.hypot(a.x - b2.x, a.y - b2.y) / this._pinch.d, 0.3, 1.4), dragging: true }); }
          return;
        }
        const d = this._drag; if (!d) return;
        const dx = (e.clientX - d.x) * d.k, dy = (e.clientY - d.y) * d.k;
        if (!this._moved) { if (Math.abs(dx) + Math.abs(dy) < 5) return; this._moved = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} this.setState({ dragging: true }); }
        this.setState({ px: clamp(d.px + dx, -220, 220), py: clamp(d.py + dy, -180, 180) });
      },
      mUp: e => { if (this._pts && e) delete this._pts[e.pointerId]; if (!this._pts || Object.keys(this._pts).length < 2) this._pinch = null; this._drag = null; if (this.state.dragging) this.setState({ dragging: false }); },
      ctaCls: /^mine/.test(SX.s) || callBlocked ? 'cta off' : 'cta',
      bookLabel: blocked ? 'One table at a time · you have ' + mineS.name : callBlocked ? 'You already have ' + byId[callId].name : addOn && (SX.s === 'open' || SX.s === 'booked') ? 'Add ' + S.name + ' · up to 30 min' : SX.s === 'open' ? 'Book ' + S.name + ' · ' + (rate ? '$' + rate + ' / hr' : 'Free') : SX.s === 'inuse' ? 'Book ' + S.name + ' · free from ' + SX.t : SX.s === 'booked' ? 'Book ' + S.name + ' · other times' : /^mine/.test(SX.s) ? S.name + ' is yours ✓' : S.name + ' isn\u2019t free right now',
      book: () => {
        if (blocked) { this.setState({ oneAsk: true }); return; }
        if (callBlocked) return;
        if (/^mine/.test(SX.s) || st.bstep) return;
        const id = st.sel, stat = Object.assign({}, st.stat);
        if (SX.s === 'open' || SX.s === 'booked') stat[id] = { s: 'mine-in', t: startLabel, end: endTime };
        if (!st.focus) this.focusSeat(id, 'table');
        const bl0 = (BOOKED[id] || []).map(b => b.slice()); if (SX.s === 'inuse') bl0.push([0, slotOf(SX.t, true)]); if (SX.s === 'booked') { const a = slotOf(SX.t); if (!bl0.some(b => a >= b[0] && a < b[1])) bl0.push([a, Math.min(40, a + 6)]); }
        let a0 = 8; for (let pass = 0; pass < 3; pass++) for (const bk of bl0) if (a0 >= bk[0] && a0 < bk[1]) a0 = bk[1];
        let e0 = Math.min(40, a0 + MAXS); for (const bk of bl0) if (bk[0] >= a0 && bk[0] < e0) e0 = bk[0];
        const fLen = e0 - a0, fr = [a0, addOn || fLen <= 1 ? e0 : e0 - Math.max(1, Math.round(fLen / 4))]; // call room add-on: the full 30 min
        this.setState({ stat, bstep: 1, bprev: SX, bseat: id, sat: false, ts: fr[0], te: fr[1] });
      },
      confirm: () => {
        if (st.bstep !== 1) return;
        if (addOn) { // a call room alongside your table: an add-on, no ticket or session hand-off
          const id = st.bseat || st.sel;
          this.setState({ bstep: 2, sat: false });
          clearTimeout(this._bk);
          this._bk = setTimeout(() => {
            const s2 = Object.assign({}, this.state.stat); s2[id] = { s: 'mine-c', t: startLabel, end: endTime };
            this.setState({ stat: s2, bstep: 0, bseat: null, bprev: null, focus: null, noSel: true, rot: this.nearRot(-38), zoom: 0.54, px: 12, py: -10,
              callDone: { id, name: S.name, t: startLabel, end: endTime, mins: endMin - startMin, with: mineS.name } });
            if (this.buzz) this.buzz([18, 70, 32]);
          }, 700);
          return;
        }
        const id = st.bseat || st.sel, wasOpen = !st.bprev || st.bprev.s === 'open' || st.bprev.s === 'booked';
        // 1) "Booked ✓" shows on the sheet, 2) the sheet clears and the camera settles on the table while the cat
        // hops into the seat, 3) the rest of the floor fades and the table eases into its spot on the receipt.
        this.setState({ bstep: 2, sat: false, bhide: false });
        clearTimeout(this._bk);
        this._bk = setTimeout(() => {
          this.setState({ bhide: true, sat: wasOpen });
          this._bk = setTimeout(() => {
          const fr = this.state.frot == null ? this.nearRot(-30) : this.state.frot;
          this.setState({ bstep: 3, bmove: false, trot: fr, vrot: 0 }); // the rest of the floor fades first...
          this._bk = setTimeout(() => {
          this.setState({ bmove: true, focus: null }); // ...then the table glides into its spot on the receipt
          this._bk = setTimeout(() => {
            const s2 = Object.assign({}, this.state.stat); if (wasOpen) s2[id] = { s: 'mine-b', t: startLabel, end: endTime, prev: st.bprev && st.bprev.s !== 'open' ? { s: st.bprev.s, t: st.bprev.t } : null };
            this.setState({ stat: s2, sat: false, bhide: false, bmove: false, bstep: 0, scr: 2, rot: this.state.trot, zoom: 0.54, px: 12, py: -10 }); this.reprint();
          }, 1250);
          }, 600);
          }, wasOpen ? 1900 : 700);
        }, 550);
      },
      cancelBook: () => { const stat = Object.assign({}, st.stat); if (st.bprev && st.bseat) stat[st.bseat] = st.bprev; this.setState({ stat, bstep: 0, bseat: null, bprev: null }); },
      cardHide: !st.focus && !st.bstep ? 'opacity: 0; transform: translateY(30px); pointer-events: none; transition: opacity .3s ease, transform .35s ease;' : 'transform: none; transition: opacity .3s ease, transform .4s cubic-bezier(.2,.9,.3,1);',
      warnOn: !!st.warn, warnTitle: st.warn === 10 ? '10 minutes left' : st.warn === 5 ? '5 minutes left' : st.warn === 0 ? 'Time\u2019s up' : '',
      warnSub: 'Booked until ' + (this._untilStr || ''),
      warnDot: 'background: ' + (st.warn === 0 ? '#fff' : 'conic-gradient(#fff 0 ' + (st.warn === 5 ? 300 : 240) + 'deg, rgba(255,255,255,.3) 0)') + '; box-shadow: 0 0 0 3px rgba(255,255,255,.25)',
      warnTap: () => { clearTimeout(this._warnT); this.setState({ warn: null }); if (this.state.scr !== 3) this.setState({ scr: 3 }); },
      extend: e => { if (e && e.stopPropagation) e.stopPropagation(); if (this._canExt === false) { this.buzz([30, 40, 30]); clearTimeout(this._to); this.setState({ toast: this._extWhy }); this._to = setTimeout(() => this.setState({ toast: '' }), 2400); return; } if (e && e.stopPropagation) e.stopPropagation(); clearTimeout(this._warnT); this.buzz(14); this.tick(); clearTimeout(this._to); const ext = (this.state.ext || 0) + 30; this._warned = {}; this.setState({ ext, warn: null, endAsk: false, toast: 'Extended · now until ' + fmtT((Object.keys(this.state.stat).some(k => /^mine/.test(this.state.stat[k].s)) ? endMin : 632) + ext) }); this._to = setTimeout(() => this.setState({ toast: '' }), 2200); this.startTimer(); },
      endAsk: !!st.endAsk && st.scr === 3,
      ...(() => { const bkMine = Object.keys(st.stat).some(k => st.stat[k].s === 'mine-in' || st.stat[k].s === 'mine-b'), xt = st.ext || 0, len = (bkMine ? endMin - startMin : 120) + xt, endNow = (bkMine ? endMin : 632) + xt, sl = Math.round((endNow - 480) / 15), nb = (BOOKED[S.id] || []).find(b => b[1] > sl && b[0] < sl + 2), cap = len + 30 > 240; this._canExt = !cap && !nb; this._extWhy = cap ? 'You’ve reached the 4-hour max for ' + S.name : nb ? S.name + ' is booked next at ' + fmtT(480 + nb[0] * 15) + ' · can’t extend' : ''; return { extLabel: this._canExt ? (st.warn === 0 ? 'Re-book +30 min' : '+30 min') : cap ? '4 h max reached' : 'Booked next ' + fmtT(480 + nb[0] * 15), extS: this._canExt ? '' : 'opacity: .55; cursor: not-allowed' }; })(),
      endAskOpen: () => this.setState({ endAsk: true }), endOn: (st.ck === 1 || st.ck === 3) && !st.brk,
      brkOn: !!st.brk && st.scr === 3, leaveOn: st.sheet === 'leave' && st.scr === 3, lockOn: st.sheet === 'locker' && st.scr === 3,
      openLeave: () => this.setState({ sheet: 'leave', lvStep: 0 }), openLocker: () => this.setState({ sheet: 'locker' }), closeSheet: () => { if ((this.state.lvStep || 0) === 1) return; this.setState({ sheet: '' }); },
      lv0: (st.lvStep || 0) === 0, lv1: st.lvStep === 1, lv2: st.lvStep === 2,
      startBreak: () => { this.buzz(14); this.setState({ sheet: '', brk: true }); },
      backFromBreak: () => { this.buzz(10); this.setState({ brk: false }); },
      releaseSeat: () => { this.buzz(10); this.setState({ lvStep: 1 }); clearTimeout(this._lv); this._lv = setTimeout(() => { this.buzz([18, 70, 32]); this.setState({ lvStep: 2 }); }, 1900); },
      toReceipt: () => { clearTimeout(this._lv); this.setState({ sheet: '', lvStep: 0, brk: false }); this.go(5); },
      ...(() => { const pad = n => String(n).padStart(2, '0'), TAKEN = [1, 2, 4, 5, 8, 10, 11], lk = st.lk, sel = st.lkSel || 7; return {
        lockerBtn: lk ? 'Locker ' + pad(lk.n) : 'Locker',
        lkNone: !lk, lkHas: !!lk, lkOpen: !!lk && lk.open, lkShut: !!lk && !lk.open,
        lkName: 'locker ' + pad(sel), lkNum: lk ? pad(lk.n) : '', lkTitle: lk ? 'Locker ' + pad(lk.n) + (lk.open ? ' is open' : ' · locked') : 'Store your things',
        lkSub: !lk ? '' : lk.open ? 'Put your things in and shut the door. It locks to your phone.' : st.lkBusy ? 'Unlocking…' : 'Locked to your phone. Unlock it any time during your session.',
        lkDoor: 'position: absolute; inset: 4px; border-radius: 7px; background: #e8e0d5; box-shadow: inset 0 0 0 2px #a9583f; transform-origin: left center; transition: transform .6s cubic-bezier(.3,1.2,.5,1); transform: ' + (lk && lk.open ? 'rotateY(-62deg)' : 'none'),
        lkLed: 'position: absolute; left: 12px; bottom: 12px; width: 10px; height: 10px; border-radius: 50%; background: ' + (lk && lk.open ? '#5f8a45' : '#c9503c') + '; box-shadow: 0 0 6px ' + (lk && lk.open ? 'rgba(95,138,69,.8)' : 'rgba(201,80,60,.7)'),
        lockers: Array.from({ length: 12 }, (_, i) => { const n = i + 1, taken = TAKEN.includes(n), on = !taken && n === sel; return { label: pad(n), on: on ? 'true' : 'false', aria: 'Locker ' + pad(n) + (taken ? ', in use' : ''), pick: () => { if (!taken) this.setState({ lkSel: n }); }, s: 'height: 44px; border: none; border-radius: 9px; font: 800 13px Inter, sans-serif; cursor: ' + (taken ? 'not-allowed' : 'pointer') + '; ' + (taken ? 'background: #9d9892; color: #ebe4da' : on ? 'background: #e0612c; color: #fff8f0' : 'background: #f6f0e8; color: #a9583f; box-shadow: inset 0 0 0 1.5px #a9583f') }; }),
        takeLocker: () => { this.buzz([18, 70, 32]); this.setState({ lk: { n: this.state.lkSel || 7, open: true } }); },
        lockIt: () => { this.buzz([10, 40, 10]); this.setState({ lk: Object.assign({}, this.state.lk, { open: false }) }); },
        unlockIt: () => { if (this.state.lkBusy) return; this.setState({ lkBusy: true }); clearTimeout(this._lku); this._lku = setTimeout(() => { this.buzz([18, 70, 32]); this.setState({ lkBusy: false, lk: Object.assign({}, this.state.lk, { open: true }) }); }, 900); },
        unlockCls: st.lkBusy ? 'cta off' : 'cta', unlockLabel: st.lkBusy ? 'Unlocking…' : 'Unlock with phone',
        releaseLocker: () => { this.setState({ lk: null, sheet: '' }); }
      }; })(),
      endAskClose: () => this.setState({ endAsk: false }),
      endConfirm: () => { this.setState({ endAsk: false }); this.go(5); },
      amChips: [['outlet', 'Outlets'], ['monitor', 'Monitor'], ['quiet', 'Quiet / soundproof'], ['window', 'Window'], ['screen', 'Screen']].map(a => { const on = (st.amen || []).includes(a[0]); return { d: AMICON[a[0]], label: a[1], on: on ? 'true' : 'false', s: 'flex: none; display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 13px 0 11px; border: none; border-radius: 999px; cursor: pointer; font: 600 12px Inter, sans-serif; white-space: nowrap; pointer-events: auto; transition: background .2s ease, color .2s ease; box-shadow: 0 2px 8px rgba(40,30,20,.12); ' + (on ? 'background: #e0612c; color: #fff8f0' : 'background: #ebe4da; color: #4a3426'), tap: () => { const cur = this.state.amen || []; const nx = cur.includes(a[0]) ? cur.filter(k => k !== a[0]) : cur.concat(a[0]); this.setState({ amen: nx }); if (this.state.focus && !this.state.bstep && nx.length) { const fs = this.seats().find(q => q.id === this.state.focus.id); if (fs && !nx.every(k => AMRX[k].test((fs.amen || '') + ' ' + fs.name))) this.deselect(); } } }; }),
      openOnly: !!st.openOnly, openPressed: st.openOnly ? 'true' : 'false',
      openChip: 'display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 10px; border: none; border-radius: 999px; cursor: pointer; font: 700 11px Inter, sans-serif; letter-spacing: .02em; white-space: nowrap; transition: background .2s ease, color .2s ease; ' + (st.openOnly ? 'background: #5f8a45; color: #f6f0e8; box-shadow: 0 2px 8px rgba(40,30,20,.18)' : 'background: #e3ead9; color: #4f6e3a; box-shadow: inset 0 0 0 1.2px rgba(95,127,72,.5), 0 2px 8px rgba(40,30,20,.1)'),
      openDot: 'width: 6px; height: 6px; border-radius: 50%; display: block; background: ' + (st.openOnly ? '#f6f0e8' : '#5f8a45'),
      toggleOpen: () => { const on = !this.state.openOnly; if (on && this.state.focus && !this.state.bstep) { const x = this.state.stat[this.state.focus.id]; if (x && x.s !== 'open' && !/^mine/.test(x.s)) { this.setState({ openOnly: on }); this.deselect(); return; } } this.setState({ openOnly: on }); },
      coOn: !!st.co && st.scr === 1,
      openCo: () => { if (this.state.bstep !== 1) return; this.setState({ co: true, coStep: 0, pay: rate ? 'apple' : 'lib' }); },
      coClose: () => { if ((this.state.coStep || 0) === 0) this.setState({ co: false }); },
      coDate: ['Today, Tue Dec 8', 'Wed Dec 9', 'Thu Dec 10', 'Fri Dec 11', 'Sat Dec 12', 'Sun Dec 13', 'Mon Dec 14'][st.day || 0],
      payHead: rate ? 'PAY WITH' : 'CONFIRM WITH',
      payOpts: (rate ? [['apple', 'Apple Pay', 'Visa •••• 4242', 'Pay', 'background:#2b2725;color:#f6f0e8'], ['card', 'Card', 'Mastercard •••• 8817', '▭', 'background:#e8e0d5;color:#4a3426'], ['lib', 'Library card', 'Free spaces only', 'CLP', 'background:#a9583f;color:#f6f0e8']] : [['lib', 'Library card', 'Carnegie Library •••• 4821', 'CLP', 'background:#a9583f;color:#f6f0e8']]).map(p => { const dis = rate && p[0] === 'lib'; return { name: p[1], sub: p[2], ico: p[3], icoS: p[4], cls: 'po' + (dis ? ' dis' : st.pay === p[0] ? ' on' : ''), pick: () => { if (!dis) this.setState({ pay: p[0] }); } }; }),
      coFine: rate ? 'You won\u2019t be charged if you cancel more than 1 hour before ' + startLabel + '.' : 'Free with your library card.',
      coCta: (st.coStep || 0) === 1 ? (rate ? 'Processing…' : 'Confirming…') : (st.coStep || 0) === 2 ? (rate ? 'Paid ✓' : 'Booked ✓') : rate ? 'Pay ' + '$' + (rate * (endMin - startMin) / 60).toFixed(2) : 'Confirm booking',
      coCtaCls: (st.coStep || 0) === 1 ? 'cta off' : 'cta',
      coPay: () => {
        if ((this.state.coStep || 0) !== 0) return;
        this.setState({ coStep: 1 });
        clearTimeout(this._co);
        this._co = setTimeout(() => { this.buzz([18, 70, 32]); this.sfx('link'); this.setState({ coStep: 2 }); this._co = setTimeout(() => { this.setState({ co: false, coStep: 0 }); try { this.renderVals().confirm(); } catch (er) {} }, 700); }, 1000);
      },
      isGroup: S.id === 'R3', party: st.party || 4, partyLabel: 'You + ' + ((st.party || 4) - 1) + ' others',
      partyMinus: 'width: 34px; padding: 0;' + ((st.party || 4) <= 4 ? ' opacity: .35; cursor: not-allowed;' : ''),
      partyDn: () => { const n = this.state.party || 4; if (n <= 4) { try { navigator.vibrate && navigator.vibrate(18); } catch (er) {} return; } this.setState({ party: n - 1 }); },
      partyUp: () => this.setState({ party: Math.min(12, (this.state.party || 4) + 1) }),
      get cardTop() { return this.uiFade + ' ' + this.cardHide; },
      get grainStyle() { return this.glowOp + ' ' + this.grainMask; },
      uiFade: st.bstep === 3 || (st.bstep === 2 && st.bhide) ? 'opacity: 0; transition: opacity .35s ease; pointer-events: none;' : 'transition: opacity .35s ease;',
      vDown: e => { this._vd = { x: e.clientX, base: st.vrot || 0, k: this.k(e) }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} this.setState({ vdrag: true }); },
      vMove: e => { const d = this._vd; if (!d) return; this.setState({ vrot: d.base + (e.clientX - d.x) * d.k * 0.6 }); },
      vUp: () => { if (!this._vd) return; this._vd = null; this.setState({ vdrag: false }); },
      step0: !st.bstep, step1: st.bstep === 1 || st.bstep === 2,
      days: [['Today', 'Tue 8'], ['Wed', 'Dec 9'], ['Thu', 'Dec 10'], ['Fri', 'Dec 11'], ['Sat', 'Dec 12'], ['Sun', 'Dec 13'], ['Mon', 'Dec 14'], ['Tue', 'Dec 15 🔒']].map((d, i) => ({ top: d[0], sub: d[1].replace(' 🔒', ''), lock: i === 7 ? 'true' : 'false', cls: i === 7 ? 'dchip lock' : (st.day || 0) === i ? 'dchip on' : 'dchip', pick: () => { if (i === 7) { this.tick(); clearTimeout(this._to); this.setState({ toast: 'Bookings open 1 week ahead · Dec 15 opens tomorrow' }); this._to = setTimeout(() => this.setState({ toast: '' }), 2400); return; } this.setState({ day: i }); } })),
      dayLabel: ['Tue, Dec 8', 'Wed, Dec 9', 'Thu, Dec 10', 'Fri, Dec 11', 'Sat, Dec 12', 'Sun, Dec 13', 'Mon, Dec 14'][st.day || 0],
      confirmLabel: st.bstep === 2 ? 'Booked ✓' : 'Book ' + S.name + ' · checkout',
      costRate: rate ? '$' + rate + ' / hr × ' + (+((endMin - startMin) / 60).toFixed(2)) + ' h' : 'Price',
      costTotal: rate ? '$' + (rate * (endMin - startMin) / 60).toFixed(2) : 'Free',
      coTotal: '$' + (rate ? (rate * (endMin - startMin) / 60).toFixed(2) : '0.00'),
      vig,
      ...(() => { const code = 'CLP-' + S.name.replace(/\s+/g, '').toUpperCase() + '-' + startLabel.replace(':', ''); let x = 0; const bars = []; let h = 7; for (let i = 0; i < 46; i++) { h = (h * 31 + code.charCodeAt(i % code.length) + i) % 97; const w = 1 + h % 3, gap = 1 + (h >> 2) % 3; if (i % 2 === 0 || i < 3 || i > 43) bars.push({ x, w }); x += w + gap; }
        return { bcCode: code, bcBars: bars, bcView: '0 0 ' + x + ' 50', bcAria: 'Booking barcode ' + code,
          bcHint: st.bcScan === 2 ? 'Scanned ✓' : st.bcScan ? 'Scanning…' : st.bcHold ? 'Scanning… keep holding' : 'Demo: librarian long-presses the code to scan',
          bcFill: 'width: ' + (st.bcHold ? 100 : 0) + '%; transition: width ' + (st.bcHold ? '1s linear' : '.2s ease'),
          bcDone: !!st.bcScan && st.bcScan === 2,
          bcCtx: e => { if (e && e.preventDefault) e.preventDefault(); },
          bcDown: e => { if (this.state.bcScan || !this.state.bcBig) return; clearTimeout(this._bc); this.setState({ bcHold: true }); this._bc = setTimeout(() => { this.setState({ bcHold: false, bcScan: 1 }); this.tick(); this.buzz(20); this._bc = setTimeout(() => { this.sfx('link'); this.buzz([18, 70, 32]); this.setState({ bcScan: 2 }); this._bc = setTimeout(() => { this.setState({ bcBig: false }); this.go(6); }, 1100); }, 500); }, 1000); },
          bcUp: () => { if (this.state.bcHold) { clearTimeout(this._bc); this.setState({ bcHold: false }); } } }; })(),
      rcptS: 'transform: translate(' + ((st.rX || 0)).toFixed(1) + 'px,' + ((st.rY || 0)).toFixed(1) + 'px) rotate(' + (-3.2 + (st.rAng || 0)).toFixed(2) + 'deg)' + (st.rDrag ? ' scale(1.03)' : '') + '; transition: ' + (st.rDrag ? 'transform .12s ease' : 'transform .8s cubic-bezier(.25,1.5,.4,1)'),
      rDown: e => { if (e.target && e.target.closest && e.target.closest('button')) return; this._rd = { x: e.clientX, y: e.clientY, k: this.k(e), m: false, id: e.pointerId, el: e.currentTarget }; },
      rMove: e => { const d = this._rd; if (!d) return; const dx = (e.clientX - d.x) * d.k, dy = (e.clientY - d.y) * d.k; if (!d.m) { if (Math.hypot(dx, dy) < 4) return; d.m = true; try { d.el.setPointerCapture(d.id); } catch (er) {} this.setState({ rDrag: true }); } const damp = v => v * (1 - Math.min(0.55, Math.abs(v) / 600)); this.setState({ rX: damp(dx), rY: damp(dy), rAng: Math.max(-14, Math.min(14, dx / 14)) }); },
      rUp: () => { const d = this._rd; this._rd = null; if (d && d.m) this.setState({ rDrag: false, rAng: 0, rX: 0, rY: 0 }); },
      printed: st.printed, notTorn: !st.torn, torn: st.torn, bcBig: !!st.bcBig && st.scr === 2,
      bcOpen: () => { if (this.state.bcBig) return; this.tick(); this.setState({ bcBig: true }); }, stubLooseCls: 'paperL stubLoose' + (st.bcBig && st.scr === 2 ? ' big' : ''), bcVeil: 'bcVeil' + (st.bcBig && st.scr === 2 ? ' on' : ''), bcHead: 'bcHead' + (st.bcBig && st.scr === 2 ? ' on' : ''), bcFoot: 'bcFoot' + (st.bcBig && st.scr === 2 ? ' on' : ''), bcClose: () => { if (this.state.bcScan) return; clearTimeout(this._bc); this.setState({ bcBig: false, bcHold: false }); },
      stubT: 'transform-origin: 0% 0%; transform: translate(' + (t * 0.9).toFixed(1) + 'px,' + (t * 0.25).toFixed(1) + 'px) rotate(' + (t * 0.06).toFixed(2) + 'deg); transition: ' + (st.tearDrag ? 'none' : 'transform .35s cubic-bezier(.3,1.4,.5,1)'),
      stubStyle: 'height: 64px; margin-top: -1px; padding: 0 24px; box-sizing: border-box; display: flex; justify-content: space-between; align-items: center; border-top: 1.5px dashed rgba(90,58,42,.25); cursor: grab; touch-action: none; user-select: none; transform-origin: 0% 0%; transform: translate(' + (t * 0.9).toFixed(1) + 'px,' + (t * 0.2).toFixed(1) + 'px) rotate(' + (t * 0.05).toFixed(2) + 'deg); transition: ' + (st.tearDrag ? 'none' : 'transform .35s cubic-bezier(.3,1.4,.5,1)'),
      reprint: () => this.reprint(),
      tDown: e => { this._t = { x: e.clientX, k: this.k(e) }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} this.setState({ tearDrag: true }); },
      tMove: e => { if (!this._t) return; const d = Math.max(0, (e.clientX - this._t.x) * this._t.k); this.setState({ tear: d }); if (d > 110) { this._t = null; this.tick(); this.buzz && this.buzz(25); this.setState({ torn: true, tearDrag: false, tear: 0 }); } },
      tUp: () => { if (!this._t) return; const tap = Math.abs(this.state.tear || 0) < 4; this._t = null; this.setState({ tearDrag: false, tear: 0 }); if (tap) { clearTimeout(this._to); this.setState({ toast: 'Drag the stub right to tear it off' }); this._to = setTimeout(() => this.setState({ toast: '' }), 1600); } },
      ckTitle: st.ck === 3 ? 'Welcome to your table' : st.ck === 1 ? 'You\u2019re checked in' : st.ck === 2 ? (st.landed ? 'Linking…' : 'Setting it down…') : 'Place your coaster',
      ckSub: st.ck === 3 ? S.name + ' is yours. Settle in.' : st.ck === 1 ? 'Coaster #07 linked to the ' + S.name + ' mat.' : st.ck === 2 ? (st.landed ? 'Coaster found the ' + S.name + ' mat.' : 'Easy does it.') : 'Set it down on the ' + S.name + ' mat.',
      ...(() => { const hasBk = Object.keys(st.stat).some(k => st.stat[k].s === 'mine-in' || st.stat[k].s === 'mine-b'), dur = (hasBk ? (endMin - startMin) * 60 : 1800) + (st.ext || 0) * 60, left = Math.max(0, Math.round(dur - (hasBk ? 120 : 0) - (st.tick || 0) * 60)), fr = dur ? left / dur : 0, deg = (fr * 360).toFixed(1), h = Math.floor(left / 3600), mm = Math.floor(left % 3600 / 60), ss = left % 60, p2 = n => (n < 10 ? '0' : '') + n;
        const up = on && left === 0; this._sess = { dur, base: hasBk ? 120 : 0 }; this._upNow = up;
        const wf = on && left > 0 && left < 600 ? (600 - left) / 600 : 0, wEnd = (+deg + wf * (360 - +deg)).toFixed(1);
        const N = 40, R0 = 65, H = 30, fw = (2 * Math.PI * R0 / N + 0.8).toFixed(2);
        const puckFaces = Array.from({ length: N }, (_, i) => { const a = i * 360 / N, lit = up || (on && (a + 4.5) <= +deg), wh = !lit && wf > 0 && (a + 4.5) <= +wEnd; const led = i % 2 === 0;
          const band = (up || wh) ? (led ? 'radial-gradient(ellipse 55% 42% at 50% 50%, #ffffff 0%, #fbfaf6 35%, #e9e6df 75%, #dcd8d0 100%)' : 'linear-gradient(#efece6,#fbfaf7 50%,#efece6)') : lit ? (led ? 'radial-gradient(ellipse 55% 42% at 50% 50%, #fff6d0 0%, #ffc25a 28%, #ff4a24 62%, #e8241a 100%)' : 'linear-gradient(#ff3d1f,#ff5a2a 50%,#ff3d1f)') : 'linear-gradient(#c9c5be,#e4e1dc 45%,#b9b5ae)';
          return 'position:absolute;left:' + (R0 - fw / 2).toFixed(2) + 'px;top:' + R0 + 'px;width:' + fw + 'px;height:' + H + 'px;transform-origin:50% 0;transform:rotateZ(' + (a + 180) + 'deg) translateY(' + R0 + 'px) translateZ(' + H + 'px) rotateX(-90deg);' + BACKHIDE + 'background:linear-gradient(#1d1b1a 0 22%, transparent 22% 70%, #141312 70% 100%),' + band + ';' + (LITE ? '' : up ? 'animation:upFlash .9s ease-in-out infinite' : wh ? 'box-shadow:0 0 10px 2px rgba(255,255,255,.6)' : lit ? 'box-shadow:0 0 14px 3px rgba(255,50,25,.5);' + (st.ledFresh ? 'animation:ledIn 2s cubic-bezier(.4,0,.2,1) both, ledPulse 2.6s ease-in-out 2s infinite' : 'animation:ledPulse 2.6s ease-in-out infinite') : ''); });
        const upVals = up ? { ckTitle: 'Time\u2019s up', ckSub: 'Book more time, or free up ' + S.name + ' for the next person.', glowArc: 'background: radial-gradient(circle, rgba(255,255,255,1) 50%, rgba(255,255,255,.85) 70%, rgba(255,255,255,0) 95%); animation: upGlow .9s ease-in-out infinite', glowArc2: 'background: none' } : {};
        this._untilStr = fmtT((hasBk ? endMin : 632) + (st.ext || 0));
        return Object.assign({ untilLabel: 'Checked in ' + fmtT(hasBk ? startMin + 2 : 602) + ' · ' + (up ? 'ended ' : 'booked until ') + this._untilStr,
          matStyle: 'position: absolute; left: calc(50% - 140px); top: 150px; width: 280px; height: 280px; border-radius: 26px; box-sizing: border-box; border: 2.5px solid ' + (up ? '#fff' : '#d8391f') + '; transform: perspective(900px) rotateX(38deg); transform-style: preserve-3d; transition: background .8s ease, border-color .8s ease; background: ' + (up ? '#3a3633' : '#f3eee6') + '; ' + (up ? 'animation: matFlash .9s ease-in-out infinite' : 'box-shadow: 0 18px 30px -18px rgba(60,30,20,.35)'),
          upCard: up && st.scr === 3,
          endEarly: !up, endAskSub: up ? 'This frees up ' + S.name + '.' : 'You still have ' + (h ? h + ' h ' : '') + mm + ' min left.', puckFaces, tLeft: (h ? h + ':' + p2(mm) : mm) + ':' + p2(ss),
          glowOp: 'opacity: ' + (on ? 1 : 0) + '; transform: translate(' + st.cdx.toFixed(1) + 'px,' + st.cdy.toFixed(1) + 'px);' + (st.cdrag ? ' transition: transform .06s linear, opacity 2.4s ease;' : '') + (on ? '' : ' animation: none;'),
          glowArc: 'background: conic-gradient(from 0deg, rgba(255,90,60,0) 0deg, rgba(255,90,60,.6) 14deg, rgba(255,105,70,.55) ' + Math.max(14, deg - 26) + 'deg, rgba(255,160,110,.4) ' + deg + 'deg, ' + (wf > 0 ? 'rgba(255,255,255,.85) ' + deg + 'deg, rgba(255,255,255,.85) ' + wEnd + 'deg, rgba(255,255,255,0) ' + Math.min(360, +wEnd + 6) + 'deg)' : 'rgba(255,160,110,0) ' + Math.min(360, +deg + 6) + 'deg)'),
          glowArc2: 'background: conic-gradient(from 0deg, rgba(255,190,110,0) 0deg, rgba(255,170,90,.5) ' + Math.max(0, deg - 6) + 'deg, rgba(255,225,170,.9) ' + deg + 'deg, rgba(255,190,110,0) ' + Math.min(360, +deg + 10) + 'deg); filter: blur(2px)',
          grainMask: 'opacity: ' + (on ? 0.35 : 0) + '; background-color: transparent; clip-path: none; -webkit-mask-image: radial-gradient(circle,transparent 52%,#000 62%,#000 72%,transparent 92%), conic-gradient(#000 0deg ' + deg + 'deg, transparent ' + Math.min(360, +deg + 6) + 'deg); -webkit-mask-composite: source-in; mask-image: radial-gradient(circle,transparent 52%,#000 62%,#000 72%,transparent 92%), conic-gradient(#000 0deg ' + deg + 'deg, transparent ' + Math.min(360, +deg + 6) + 'deg); mask-composite: intersect;' }, upVals); })(),
      ringStyle: 'position: absolute; left: 70px; top: 70px; width: 140px; height: 140px; border-radius: 50%; border: 2px solid rgba(255,90,50,.6); pointer-events: none; ' + (st.ck === 2 ? 'animation: ripple 1s ease-out 1.25s infinite both' : on && !st.ckQuiet ? 'animation: ripple 1.4s ease-out 0.15s 1 both' : 'opacity: 0'),
      coasterStyle: 'position: absolute; left: 75px; top: 75px; width: 130px; height: 130px; border-radius: 50%; transform-style: preserve-3d; cursor: grab; ' + (placed
        ? 'transform: translate3d(' + st.cdx.toFixed(1) + 'px,' + st.cdy.toFixed(1) + 'px,' + (st.cdrag ? 14 : 0) + 'px) rotate(-8deg); ' + (st.ck === 2 ? 'animation: coasterLand 1.7s linear both; transition: none' : 'transition: ' + (st.cdrag ? 'transform .06s linear' : 'transform .6s cubic-bezier(.3,1.1,.5,1)'))
        : 'transform: translate3d(0px,0px,72px) rotate(-8deg); animation: hover3d 2.4s ease-in-out infinite; transition: none'),
      hoverShadow: 'position: absolute; left: 80px; top: 80px; width: 120px; height: 120px; border-radius: 50%; background: rgba(60,30,20,.28); pointer-events: none; ' + (st.ck === 0 ? 'animation: hoverShadow 2.4s ease-in-out infinite; filter: blur(10px)' : st.ck === 2 ? 'animation: shadowLand 1.7s linear both' : 'opacity: 0; filter: blur(3px); transform: scale(1.02); transition: opacity .8s ease'),
      doneStyle: (st.ckQuiet ? 'transition: none; ' : 'transition: opacity .5s ease .5s, transform .5s ease .5s; ') + 'opacity: ' + (on ? 1 : 0) + '; transform: translateY(' + (on ? 0 : 10) + 'px)',
      cDown: e => { if (this.state.ck !== 1 && this.state.ck !== 3) return; this._c = { x: e.clientX, y: e.clientY, k: this.k(e) }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} this.setState({ cdrag: true }); },
      cMove: e => { if (!this._c) return; const c = this._c; this.setState({ cdx: clamp((e.clientX - c.x) * c.k, -60, 60), cdy: clamp((e.clientY - c.y) * c.k, -60, 60) }); },
      cUp: () => { if (!this._c) return; this._c = null; this.setState({ cdrag: false, cdx: 0, cdy: 0 }); },
      replayCk: () => this.replayCk(),
      s6: st.scr === 6, s7: st.scr === 7,
      sentOn: !!st.sent && st.scr === 4, sentSub: st.sent ? 'Pick up at the café counter · about 6 min' : '', sentSubOld: st.sent ? 'We\u2019ll buzz you when it\u2019s ready at the café counter · about 6 min' : '', sentItems: st.sent ? st.sent.items : [],
      sentGrace: !!st.sent && st.sent.stage < 0,
      graceBar: 'display: block; height: 100%; background: #a9583f; width: ' + (st.sent ? (st.sent.grace / 10 * 100).toFixed(1) : 0) + '%; transition: width .25s linear',
      graceLabel: st.sent ? 'Sending in ' + Math.ceil(st.sent.grace) + 's' : '',
      ordChange: () => { if (this.state.sent) this.cancelOrd(this.state.sent.id, true); },
      ordCancel: () => { if (this.state.sent) this.cancelOrd(this.state.sent.id, false); },
      sentDone: () => { this.setState({ sent: null, odetail: false }); this.backToTable(); },
      ordUndo: e => { if (e && e.stopPropagation) e.stopPropagation(); if (this.state.ord) this.cancelOrd(this.state.ord.id, false); },
      ordGrace: !!st.ord && st.ord.stage < 0,
      hasOrd: !!st.ord && st.scr === 3 && !this._upNow, noOrd: !st.ord, ckVis: st.scr === 3 && (this._upNow || !!st.ord) ? 'hidden' : 'visible',
      ordTitle: st.ord ? (st.ord.stage >= 3 ? 'Picked up · enjoy!' : st.ord.stage === 2 ? 'Ready at the café counter' : 'Order · ' + st.ord.n + ' item' + (st.ord.n > 1 ? 's' : '') + ((st.ords || []).filter(o => o.stage < 3).length > 1 ? ' (+' + ((st.ords || []).filter(o => o.stage < 3).length - 1) + ' more)' : '')) : '',
      ordSub: st.ord ? (st.ord.stage < 0 ? 'Sending in ' + Math.ceil(st.ord.grace) + 's' : ['Received · about 6 min', 'Preparing · about 3 min', 'Tap for directions · show coaster #07', ''][st.ord.stage]) : '',
      ordSteps: [0, 1, 2, 3].map(i => st.ord && st.ord.stage >= i ? 'ostep on' : 'ostep'),
      ordCls: 'ostat' + (st.ord && st.ord.stage === 2 ? ' ready' : ''),
      ordIco: st.ord && st.ord.stage >= 3 ? '✓' : '☕',
      flyOn: !!st.fly, flySrc: st.fly ? st.fly.src : '',
      flyStyle: st.fly ? 'position: absolute; z-index: 60; pointer-events: none; object-fit: contain; left: ' + st.fly.x.toFixed(1) + 'px; top: ' + st.fly.y.toFixed(1) + 'px; width: ' + st.fly.w.toFixed(1) + 'px; height: ' + st.fly.h.toFixed(1) + 'px; transform: rotate(' + (st.fly.r || 0) + 'deg); transition: ' + (st.fly.go ? 'left .6s cubic-bezier(.3,.8,.25,1), top .6s cubic-bezier(.3,.8,.25,1), width .6s cubic-bezier(.3,.8,.25,1), height .6s cubic-bezier(.3,.8,.25,1), transform .6s cubic-bezier(.3,.8,.25,1), filter .6s ease' : 'none') + '; filter: ' + (st.fly.go ? 'drop-shadow(10px 14px 12px rgba(40,25,10,.22))' : 'drop-shadow(0 0 0 rgba(40,25,10,0))') + '; mix-blend-mode: ' + (st.fly.go ? 'normal' : 'multiply') + '; opacity: ' + (st.fly.op == null ? 1 : st.fly.op) + (st.fly.go ? '; transition-property: left, top, width, height, transform, filter, opacity; transition-duration: .55s; transition-timing-function: cubic-bezier(.5,0,.3,1)' : '') : '',
      fxOn: st.scr === 1 && !!st.fx, fx, fxCur,
      fxUi: 'opacity: ' + (st.fxOpen ? 1 : 0) + '; transition: opacity .55s ease;' + (st.fxOpen ? '' : ' pointer-events: none;'),
      fxCard: 'transform: translateY(' + (st.fxOpen ? 0 : 40) + 'px); opacity: ' + (st.fxOpen ? 1 : 0) + '; transition: transform .6s cubic-bezier(.2,.9,.3,1), opacity .45s ease;', fxTabs: [1, 2, 3].map(n => ({ n: 'Floor ' + n, cls: (st.fsel || 1) === n ? 'fxt on' : 'fxt', go: () => this.setState({ fsel: n }) })),
      openFloors: () => { if (this.state.bstep || this.state.fx) return; clearTimeout(this._fxT); const snap = { rot: cam.rot, tilt: cam.tilt, zoom: cam.zoom, cx: cam.cx == null ? 320 : cam.cx, cy: cam.cy == null ? 235 : cam.cy, px: st.px || 0, py: st.py || 0 }; this.setState({ fx: true, fxOpen: false, fsel: 1, fxCam: snap }); this._fxT = setTimeout(() => this.setState({ fxOpen: true, xrot: -18 + 360 * Math.round((snap.rot + 18) / 360), xtilt: 76 }), 40); },
      closeFloors: () => this.closeFx(),
      fxEnter: () => { if ((this.state.fsel || 1) === 1) this.closeFx(); },
      fxDown: e => { clearTimeout(this._intro2); this._fxd = { x: e.clientX, y: e.clientY, r: this.state.xrot == null ? -32 : this.state.xrot, t: this.state.xtilt == null ? 58 : this.state.xtilt, m: false, el: e.currentTarget, id: e.pointerId }; },
      fxMove: e => { const d = this._fxd; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.m && Math.abs(dx) + Math.abs(dy) > 4) { d.m = true; try { d.el.setPointerCapture(d.id); } catch (er) {} } if (d.m) this.setState({ fdrag: true, xrot: d.r + dx * 0.5, xtilt: Math.max(0, Math.min(88, d.t - dy * 0.35)) }); },
      fxUp: () => { const d = this._fxd; this._fxd = null; if (this.state.fdrag) this.setState({ fdrag: false }); this._fxMoved = d && d.m; setTimeout(() => { this._fxMoved = false; }, 30); },
      goCoaster: () => this.go(6),
      cpTitle: (st.cp || 0) === 2 ? 'Coaster linked' : (st.cp || 0) === 1 ? 'Link coaster #07' : 'Take coaster #07',
      cpStepLabel: (st.cp || 0) === 2 ? 'ALL SET' : (st.cp || 0) === 1 ? 'STEP 2 · LINK' : 'STEP 1 · PICK UP',
      cpSub: (st.cp || 0) === 2 ? 'It unlocks ' + S.name + ' and your locker.' : (st.cp || 0) === 1 ? 'Tap your phone on it, or scan the QR underneath.' : 'From the stand by the front desk. Yours is glowing yellow.',
      cpReadyGlow: 'position: absolute; left: -32px; top: -32px; width: 160px; height: 160px; border-radius: 50%; pointer-events: none; background: radial-gradient(circle, rgba(255,200,40,.5) 32%, rgba(255,210,80,.2) 52%, rgba(255,220,120,0) 70%); filter: blur(6px); transition: opacity .5s ease; opacity: ' + ((st.cp || 0) === 0 ? 1 : 0) + ';' + ((st.cp || 0) === 0 ? ' animation: glowBreath 1.6s ease-in-out infinite;' : ''),
      cpStandWrap: 'position: absolute; left: 50%; top: 150px; width: 210px; height: 210px; margin-left: -105px',
      cpStack: [0, 1, 2, 3].filter(i => !((st.cp || 0) > 0 && i === 3)).map(i => this.puck3d(48, 16, 24, 0, { ready: i === 3, noShadow: i > 0, wrap: 'transform:translateZ(' + (i * 16) + 'px) rotateZ(' + [0, 23, -11, 8][i] + 'deg);' })),
      cpMineWrap: 'position: absolute; left: 50%; top: 360px; width: 240px; height: 260px; margin-left: -120px; transition: opacity .5s ease, transform .9s cubic-bezier(.33,0,.2,1); opacity: ' + ((st.cp || 0) > 0 ? 1 : 0) + '; transform: translateY(' + ((st.cp || 0) > 0 ? 0 : -190) + 'px) scale(' + ((st.cp || 0) > 0 ? 1 : 0.7) + ');' + ((st.cp || 0) > 0 ? '' : ' pointer-events: none;'),
      cpMinePk: [this.puck3d(70, 28, 40, (st.cp || 0) === 2 ? 360 : (st.cpSweep || 0), { ready: (st.cp || 0) < 2, pulse: (st.cp || 0) === 2, wrap: 'animation:hover3d 2.4s ease-in-out infinite;' })],
      cpGlow: 'position: absolute; left: 20px; top: 20px; width: 200px; height: 200px; border-radius: 50%; pointer-events: none; background: radial-gradient(circle, rgba(255,90,60,.55) 30%, rgba(255,120,80,.25) 52%, rgba(255,140,100,0) 70%); filter: blur(6px); transition: opacity .8s ease; opacity: ' + ((st.cp || 0) === 2 ? 1 : 0) + ';' + ((st.cp || 0) === 2 ? ' animation: glowBreath 2.6s ease-in-out infinite;' : ''),
      cpChip: 'display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 12px; font: 600 12px Inter, sans-serif; white-space: nowrap; ' + ((st.cp || 0) === 2 ? 'background: #a9583f; color: #f3eee6; border: 2px solid #a9583f' : 'background: #f3eee6; color: #a9583f; border: 2px solid #a9583f') + '; box-shadow: 0 2.5px 0 #a9583f',
      cpLinking: (st.cp || 0) === 1 && !!st.cpBusy,
      cpTag: (st.cp || 0) === 2 ? '✓ ' + S.name : 'tap to link',
      cpPick: () => { if ((this.state.cp || 0) === 0) this.setState({ cp: 1 }); },
      cpLink: () => this.cpDoLink(),
      cpCta: (st.cp || 0) === 2 ? 'Find ' + S.name : (st.cp || 0) === 1 ? 'Linking…' : 'I took it',
      cpChoose: (st.cp || 0) === 1 && !st.cpBusy && !st.qr, cpShowCta: !((st.cp || 0) === 1 && !st.cpBusy),
      cpNfc: () => this.cpDoLink(),
      cpNfcHint: (st.cp || 0) === 1 && !st.cpBusy && !st.qr,
      cpQr: () => { this.setState({ qr: 1 }); clearTimeout(this._qr); this._qr = setTimeout(() => { this.setState({ qr: 2 }); this.buzz(20); this.tick(); this._qr = setTimeout(() => { this.setState({ qr: 0 }); this.cpDoLink(true); }, 700); }, 1700); },
      qrCancel: () => { clearTimeout(this._qr); this.setState({ qr: 0 }); },
      qrOn: !!st.qr && st.scr === 6, qrOk: st.qr === 2,
      qrCells: (() => { const out = []; const fin = (x0, y0) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (x === 0 || y === 0 || x === 6 || y === 6 || (x > 1 && x < 5 && y > 1 && y < 5)) out.push({ x: x0 + x, y: y0 + y }); }; fin(0, 0); fin(14, 0); fin(0, 14); let h = 11; for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue; h = (h * 73 + x * 7 + y * 13) % 101; if (h % 2) out.push({ x, y }); } return out; })(),
      cpCtaCls: (st.cp || 0) === 1 ? 'cta off' : 'cta',
      cpNext: () => { const c = this.state.cp || 0; if (c === 0) { clearTimeout(this._cpA); this.setState({ cp: 1 }); } else if (c === 2) this.go(7); },
      phN, navDist: navInfo.dist, navStep: navInfo.step, navSub: navInfo.sub, navArrow: navInfo.arrow,
      navToName: toCafe ? 'the café counter' : S.name,
      navCta: toCafe ? (navInfo.done ? 'Got my order · back to ' + myS.name : 'Walking… ' + navInfo.dist) : navInfo.done ? 'I\u2019m at ' + S.name + ' · check in' : 'Walking… ' + navInfo.dist,
      navCtaCls: navInfo.done ? 'cta' : 'cta off',
      // Too early: the prototype's "now" is 10:00 (the first bookable slot). If your booking starts later and
      // the table is taken before then (someone still in it, or an earlier booking), ask the user to wait.
      navDone: () => {
        if (!navInfo.done) return;
        if (toCafe) { const o = this.state.ord; if (o) this.patchOrd(o.id, { stage: 3 }); this.setState({ sel: myId, toast: 'Enjoy! Back at ' + myS.name }); clearTimeout(this._to); this._to = setTimeout(() => this.setState({ toast: '' }), 2600); this.go(3); return; }
        if (earlyInfo) { this.setState({ earlyAsk: true }); return; }
        this.go(3);
      },
      earlyOn: !!st.earlyAsk && !!earlyInfo,
      earlyTitle: earlyInfo ? earlyInfo.title : '',
      earlySub: earlyInfo ? earlyInfo.sub : '',
      earlyOk: () => this.setState({ earlyAsk: false }),
      earlyTicket: () => { this.setState({ earlyAsk: false }); this.go(2); },
      s0: st.scr === 0, s1: st.scr === 1, s2: st.scr === 2, s3: st.scr === 3, s4: st.scr === 4, s5: st.scr === 5,
      steps: [[0, 'Home', 'Find a desk'], [1, 'Pick a table', '3D map, time, book'], [2, 'You\u2019re booked', 'Ticket + directions'], [6, 'Grab a coaster', 'Self-serve stand, link it'], [7, 'Find your table', 'Walk the route'], [3, 'Check in', 'Coaster on the mat'], [4, 'Café order', 'Pick up at the counter'], [5, 'End session', 'Receipt']].map((t, k) => ({ n: k + 1, name: t[1], hint: t[2], cls: st.scr === t[0] ? 'stp on' : 'stp', go: () => { clearTimeout(this._boot); this.setState({ demo: false, boot: false }); this.go(t[0]); } })),
      goPick: () => this.go(1), goCheck: () => this.go(3), goCheck0: () => this.setState({ scr: 3 }), goOrder: () => { const o = this.state.ord; if (o && o.stage === 2 && this.state.scr === 3) { this._toCafe = true; this.go(7); return; } this.go(4); }, goWrap: () => this.go(5),
      goHome: () => this.go(0), restart: () => this.restart(), bootOn: !!this.state.boot, demo: !!this.state.demo, demoOpen: () => this.setState({ demo: true }), demoClose: () => this.setState({ demo: false }), demoRestart: () => { this.setState({ demo: false }); this.restart(); }, bootCls: this.state.boot === 'out' ? 'boot out' : 'boot', bootTap: () => { if (this.state.boot !== true) return; this.setState({ boot: 'out' }); clearTimeout(this._boot); this._boot = setTimeout(() => this.setState({ boot: false }), 450); },
      ...(() => {
        const IMG = { coffee: '/assets/7bd7b5f1b16401383e1c62018cb04e73.webp', latte: '/assets/a6c636d549b3ed5edb7621254c418962.webp', matcha: '/assets/35b2f3cca5f2b4ae81f307cb54ca7237.webp', tea: '/assets/e29abf8c4ba6ee367b72e22c84ef2592.webp', croissant: '/assets/c7b4ab7958de898ca4792beb04be7db2.webp', toast: '/assets/30099948402d484e1f8514167f328ba8.webp', cookie: '/assets/cbcc82bc0c1335450b1c93bb87c96c7c.webp' };
        const ILL = { coffee: '/assets/f27193b8ba4f02be476343269147b5e3.webp', latte: '/assets/e7755c3e27ff995cc3fe37f6e7e73d09.webp', matcha: '/assets/5adc0dcdc7c3160920a63156ee8fdfc8.webp', tea: '/assets/7f1bc4a933b147a9bda3662fc9356266.webp', croissant: '/assets/4691e57f25b11b05910ab19389967b5f.webp', toast: '/assets/05ce1bbbbed1d3a611e93cdbcdd214fb.webp', cookie: '/assets/bd259e5f1c5da2837fddef35e607652f.webp' };
        const SH = [[124, 290, 100, 62, '70,40,15'], [240, 220, 120, 96, '70,45,25'], [124, 290, 100, 62, '60,100,35'], [121, 290, 96, 60, '170,100,20'], [300, 205, 285, 150, '80,50,25'], [300, 199, 290, 150, '80,50,25'], [300, 195, 285, 150, '80,50,25']];
        const DR = (p) => [['Small', '237 ml', p[0]], ['Medium', '354 ml', p[1]], ['Large', '473 ml', p[2]]];
        const M = [
          { tab: 'Iced coffee', ill: ILL.coffee, note: 'Cold brew, splash of cream', name: 'Iced coffee', img: IMG.coffee, desc: 'Cold brew over ice with a splash of cream.', opts: DR([4, 4.5, 5]), ex: [['ice', 'Extra ice'], ['oat', 'Oat milk'], ['van', 'Vanilla']], drink: true, tall: true },
          { tab: 'Latte', ill: ILL.latte, note: 'Double shot, latte art', name: 'Latte', img: IMG.latte, desc: 'Double shot with steamed milk, poured with a little art.', opts: DR([4.5, 5, 5.5]), ex: [['oat', 'Oat milk'], ['shot', 'Extra shot']], drink: true },
          { tab: 'Matcha', ill: ILL.matcha, note: 'Ceremonial grade', name: 'Iced matcha latte', img: IMG.matcha, desc: 'Ceremonial matcha whisked over cold milk.', opts: DR([5, 5.5, 6]), ex: [['oat', 'Oat milk'], ['honey', 'Honey']], drink: true, tall: true },
          { tab: 'Iced tea', ill: ILL.tea, note: 'Lemon & mint', name: 'Iced black tea', img: IMG.tea, desc: 'Fresh-brewed black tea with lemon and mint.', opts: DR([3, 3.5, 4]), ex: [['lemon', 'Lemon'], ['mint', 'Mint']], drink: true, tall: true },
          { tab: 'Croissant', ill: ILL.croissant, note: 'Baked this morning', name: 'Butter croissant', img: IMG.croissant, desc: 'Flaky, baked this morning.', opts: [['One', 'baked today', 3.75]], ex: [['warm', 'Warmed'], ['jam', 'Jam']] },
          { tab: 'Avo toast', ill: ILL.toast, note: 'Sourdough, chili flakes', name: 'Avocado toast', img: IMG.toast, desc: 'Sourdough, smashed avocado, chili flakes, microgreens.', opts: [['One', 'sourdough', 8.5]], ex: [['chili', 'Extra chili'], ['egg', 'Add egg']] },
          { tab: 'Cookies', ill: ILL.cookie, note: 'Sea salt, dark choc', name: 'Chocolate chip cookie', img: IMG.cookie, desc: 'Brown butter dough, dark chocolate, sea salt.', opts: [['One', 'single', 2.5], ['Two', 'pair', 4.5]], ex: [['warm', 'Warmed']] } ];
        const it = Math.min(st.item, M.length - 1), m = M[it], q0 = (st.qty[it] || []);
        const total = M.reduce((t, mm, a) => t + mm.opts.reduce((u, o, b) => u + ((st.qty[a] || [])[b] || 0) * o[2], 0), 0);
        const size = Math.min(st.size, m.opts.length - 1);
        return {
          omenu: !st.odetail, odetail: !!st.odetail, ctaShow: !!st.odetail || total > 0,
          backLabel: st.odetail ? 'Menu' : 'My table',
          oBack: () => { if (this.state.odetail) this.setState({ odetail: false }); else this.backToTable(); },
          mpages: (() => {
            const open = i => e => { if (this._mfMoved) return; if (e && e.stopPropagation) e.stopPropagation(); this.flyOpen(i, e, M[i].img); };
            const from = mm => mm.opts[0][2].toFixed(2).replace(/\.00$/, '');
            const P = [
              { label: 'COFFEE', title: 'Coffee bar.', section: 'FRESHLY BREWED', bg: '#f3eee6', ink: '#a9583f', ids: [0, 1] },
              { label: 'TEA', title: 'Tea & matcha.', section: 'ICED & STEEPED', bg: '#c9d3a8', ink: '#34481f', ids: [2, 3] },
              { label: 'BAKES', title: 'Bakes & bites.', section: 'BAKED THIS MORNING', bg: '#eab08f', ink: '#5e2414', ids: [4, 5, 6] } ];
            const nf = st.mflip || 0, dg = st.mfDrag;
            const SZ = [[266, 500, -1.6], [302, 556, 1.1], [336, 610, -0.7]];
            const SPLIT = { COFFEE: 3, TEA: 1, BAKES: 2 };
            return P.map((p, k) => {
              let ang = 0;
              if (dg && dg.k === k) ang = dg.ang;
              const moving = dg && dg.k === k, lifted = !!(st.mfLift && st.mfLift.includes(k)), away = false, rel = (k - nf + 3) % 3;
              const z = moving ? 40 : 10 - rel, sz = SZ[k], sp = SPLIT[p.label] || 2;
              return {
                label: p.label, isFront: k === nf, title: p.title, section: p.section,
                lh: p.label.slice(0, sp), lv: p.label.slice(sp),
                style: 'width: ' + sz[0] + 'px; height: ' + sz[1] + 'px; z-index: ' + z + '; transform: rotate(' + (sz[2] + ang) + 'deg); opacity: ' + (away && !moving ? 0 : 1) + '; transition: ' + (moving ? 'none' : 'transform .6s cubic-bezier(.3,1.15,.4,1), opacity .25s ease .35s') + ';' + (away && !moving ? ' pointer-events: none;' : ''),
                faceF: 'background: ' + p.bg + '; color: ' + p.ink + '; clip-path: ' + this.deckle(sz[0], sz[1], k * 17 + 3),
                shadeF: 'background: ' + p.bg + '; clip-path: ' + this.deckle(sz[0], sz[1], k * 17 + 3),
                cornerH: 'right: 50px; bottom: 10px; color: ' + p.ink,
                cornerV: 'right: 10px; bottom: 10px; color: ' + p.ink,
                go: e => { if (this._mfMoved) return; if (e && e.stopPropagation) e.stopPropagation(); const n = this.state.mflip || 0; if (k !== n) this.setState({ mflip: k, mfDrag: null }); },
                body: 'position: absolute; left: 30px; right: 30px; top: 32px; bottom: 30px; transition: opacity .3s ease; ' + (k === nf ? 'opacity: 1' : 'opacity: 0; visibility: hidden; pointer-events: none'),
                rows: p.ids.map((id, n) => { const mm = M[id];
                  // [leftPct, topPct, imgW, imgH, captionMode, rot]
                  const LAY = { COFFEE: [[78, 0, 112, 204, 'below', 2], [2, 252, 112, 96, 'below', -3]], TEA: [[94, 0, 120, 216, 'below', 2], [10, 244, 110, 180, 'below', -3]], BAKES: [[44, 0, 250, 162, 'below', 2], [0, 214, 200, 130, 'below', -3], [96, 398, 176, 112, 'below', 2]] };
                  const L = (LAY[p.label] || LAY.BAKES).map(z => [z[0] * .84, z[1] * .86, z[2] * .84, z[3] * .84, z[4], z[5]]);
                  const q = L[n] || L[0], mode = q[4];
                  return { n: n + 1, name: mm.tab === 'Avo toast' ? 'Avocado toast' : mm.tab, price: from(mm), img: mm.img, open: open(id),
                    pos: 'position: absolute; left: ' + q[0] + 'px; top: ' + q[1] + 'px; cursor: pointer; display: inline-flex; align-items: ' + (mode === 'below' ? 'center' : 'flex-end') + '; flex-direction: ' + (mode === 'below' ? 'column' : 'row') + '; gap: ' + (mode === 'below' ? 4 : 6) + 'px; transform: rotate(' + q[5] + 'deg)',
                    ph: 'flex: none; width: ' + q[2] + 'px; height: ' + q[3] + 'px; display: flex; align-items: flex-end; justify-content: center',
                    imgS: 'max-width: 100%; max-height: 100%; object-fit: contain; mix-blend-mode: multiply; filter: saturate(.92) contrast(1.04)',
                    cap: 'display: flex; flex-direction: column; gap: 1px; white-space: nowrap; ' + (mode === 'below' ? 'align-items: center; text-align: center' : 'align-items: flex-start; padding-bottom: 14px'),
                    nameS: 'font: 700 14px/1.15 Inter, sans-serif', priceS: 'font: 500 13px Inter, sans-serif; opacity: .65' };
                }),
              };
            });
          })(),
          mdropS: st.mdrop ? 'animation: menuDrop .85s cubic-bezier(.25,.8,.3,1) both' : '',
          tagStyle: 'animation: ' + ((st.mflip || 0) % 2 ? 'tagSwingA' : 'tagSwingB') + ' 1.1s cubic-bezier(.3,.7,.4,1) both',
          mfBack: () => { if (this._mfMoved) return; const n = this.state.mflip || 0; this.setState({ mflip: (n + 2) % 3 }); },
          mfDown: e => { this._mf = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: Date.now(), v: 0, m: false, el: e.currentTarget, id: e.pointerId, w: Math.max(1, e.currentTarget.getBoundingClientRect().width) }; this._mfMoved = false; },
          mfMove: e => { const d = this._mf; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.m) { if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy) * 0.8) return; d.m = true; this._mfMoved = true; try { d.el.setPointerCapture(d.id); } catch (er) {} }
            const now = Date.now(), dt = Math.max(1, now - d.lt); d.v = d.v * 0.4 + ((e.clientX - d.lx) / dt) * 0.6; d.lx = e.clientX; d.lt = now;
            const n = this.state.mflip || 0, frac = -dx / (d.w * 0.4) * 112;
            if (dx < 0) this.setState({ mfDrag: { k: n, ang: Math.max(0, Math.min(112, frac)) } });
            else if (dx > 0) this.setState({ mfDrag: { k: (n + 2) % 3, ang: Math.max(0, Math.min(112, 112 + frac)) } });
            else this.setState({ mfDrag: null }); },
          mfUp: () => { const d = this._mf; this._mf = null; const g = this.state.mfDrag; if (g) { const n = this.state.mflip || 0; let nn = n; const v = d ? d.v : 0; if (g.k === n && (g.ang > 18 || v < -0.25)) nn = (n + 1) % 3; if (g.k === (n + 2) % 3 && (g.ang < 94 || v > 0.25)) nn = (n + 2) % 3; this.setState({ mflip: nn, mfDrag: null }); try { navigator.vibrate && navigator.vibrate(8); } catch (er) {} } setTimeout(() => { this._mfMoved = false; }, 30); },
          items: M.map((mm, i) => ({ name: mm.tab, img: mm.img, cls: it === i ? 'itab on' : 'itab', thumb: 'width: 44px; height: 44px; border-radius: 50%; object-fit: contain; background: #ebe4da; padding: 4px; box-sizing: border-box; display: block' + (it === i ? '; box-shadow: 0 0 0 2px #a9583f' : ''), pick: () => this.setState({ item: i, size: 0, wob: st.wob + 1 }) })),
          heroImg: m.img,
          heroImgStyle: (st.flyHide ? 'opacity: 0; ' : 'opacity: 1; ') + 'position: relative; display: block; width: ' + SH[it][0] + 'px; height: ' + SH[it][1] + 'px; pointer-events: none; user-select: none',
          shContact: (() => { const z = SH[it], b = z[2]; const pl = b > 200; return (st.flyHide ? 'opacity: 0; transition: opacity .2s ease; ' : 'opacity: 1; transition: opacity .5s ease; ') + 'position: absolute; left: ' + (z[3] - b * (pl ? 0.46 : 0.5)) + 'px; bottom: ' + (pl ? -6 : -b * 0.05).toFixed(1) + 'px; width: ' + (b * (pl ? 0.92 : 1)).toFixed(1) + 'px; height: ' + (pl ? 26 : b * 0.14).toFixed(1) + 'px; border-radius: 50%; background: radial-gradient(ellipse, rgba(40,25,10,.5), rgba(40,25,10,.18) 55%, rgba(40,25,10,0) 72%); filter: blur(3px)'; })(),
          shCast: (() => { const z = SH[it], b = z[2], c = z[4]; const pl = b > 200; return (st.flyHide ? 'opacity: 0; transition: opacity .2s ease; ' : 'opacity: 1; transition: opacity .5s ease; ') + 'position: absolute; left: ' + (z[3] - b * (pl ? 0.42 : 0.35)).toFixed(1) + 'px; bottom: ' + (pl ? -14 : -b * 0.13).toFixed(1) + 'px; width: ' + (b * (pl ? 1.3 : 1.45)).toFixed(1) + 'px; height: ' + (b * (pl ? 0.24 : 0.36)).toFixed(1) + 'px; border-radius: 50%; background: radial-gradient(ellipse at 62% 50%, rgba(' + c + ',.3), rgba(' + c + ',.12) 45%, rgba(' + c + ',0) 70%); filter: blur(9px); transform: skewX(-18deg)'; })(),
          heroStyle: 'transform: scale(' + (m.drink ? [0.86, 0.94, 1.02][size] : 1) + ')',
          heroCls: 'hero' + (st.clk ? (st.wob % 2 ? ' wobA' : ' wobB') : ''),
          clink: () => this.setState({ wob: st.wob + 1, clk: true }),
          itName: m.name, itDesc: m.desc,
          sizes: m.opts.map((o, i) => ({ name: o[0], vol: o[1], price: '$' + o[2].toFixed(2), cls: 'szRow' + (size === i ? ' on' : ''), pick: () => this.setState({ size: i, wob: st.wob + 1 }) })),
          aq: st.aq || 1, aqDn: () => this.setState({ aq: Math.max(1, (this.state.aq || 1) - 1) }), aqUp: () => this.setState({ aq: Math.min(9, (this.state.aq || 1) + 1) }),
          extras: m.ex.map(x => { const k = it + ':' + x[0], on = !!st.ex[k]; return { name: (on ? '✓ ' : '+ ') + x[1], cls: on ? 'opt on' : 'opt', pick: () => this.setState({ ex: Object.assign({}, st.ex, { [k]: !on }), wob: st.wob + 1 }) }; }),
          addLabel: st.odetail ? 'Add ' + (st.aq || 1) + ' · $' + (m.opts[size][2] * (st.aq || 1)).toFixed(2) : 'Send order · $' + total.toFixed(2),
          cartN: st.qty.reduce((a, r) => a + r.reduce((x, y) => x + (y || 0), 0), 0), cartHas: st.qty.some(r => r.some(y => y)),
          badgeCls: 'bdg ' + ((st.bump || 0) % 2 ? 'pA' : 'pB'),
          oBackMenu: () => { if (this.state.odetail) this.setState({ odetail: false }); },
          sendLabel: total > 0 ? 'View cart' : 'Your cart is empty', sendTotal: total > 0 ? '$' + total.toFixed(2) : '',
          sendCls: 'cta sendBtn' + (total > 0 ? '' : ' off'),
          pgTabs: ['COFFEE', 'TEA', 'BAKES'].map((n, k) => ({ n, cls: (st.mflip || 0) === k ? 'pgT on' : 'pgT', go: () => this.setState({ mflip: k, mfDrag: null }) })),
          mfPrev: () => this.setState({ mflip: ((this.state.mflip || 0) + 2) % 3, mfDrag: null }),
          mfNext: () => this.setState({ mflip: ((this.state.mflip || 0) + 1) % 3, mfDrag: null }),
          cartLine: (() => { const n = st.qty.reduce((a, r) => a + r.reduce((x, y) => x + (y || 0), 0), 0); return n ? n + ' in your order' : 'to your table'; })(),
          cartOn: !!st.ocart && st.scr === 4, cartView: st.ocart === 1, coView: st.ocart === 2,
          cartLines: (() => { const out = []; M.forEach((mm, a) => mm.opts.forEach((o, b) => { const q = (st.qty[a] || [])[b] || 0; if (q) { const set = d => { const qty = this.state.qty.map(r => r.slice()); qty[a][b] = Math.max(0, q + d); const left = qty.reduce((x, r) => x + r.reduce((y, z) => y + (z || 0), 0), 0); this.setState(Object.assign({ qty }, left ? {} : { ocart: 0 })); }; out.push({ name: (mm.opts.length > 1 ? o[0] + ' ' : '') + mm.name, img: mm.img, q, price: '$' + (o[2] * q).toFixed(2), dec: () => set(-1), inc: () => set(1) }); } })); return out; })(),
          subTotal: '$' + total.toFixed(2), taxTotal: '$' + (total * 0.07).toFixed(2), grandTotal: '$' + (total * 1.07).toFixed(2),
          cartClose: () => this.setState({ ocart: 0, opay: 0 }),
          toCheckout: () => this.setState({ ocart: 2 }),
          backToCart: () => { if (!this.state.opay) this.setState({ ocart: 1 }); },
          oPayOpts: [['apple', 'Apple Pay', 'Visa •••• 4242', 'Pay', 'background:#2b2725;color:#f6f0e8'], ['card', 'Card', 'Mastercard •••• 8817', '▭', 'background:#e8e0d5;color:#4a3426']].map(p => ({ name: p[1], sub: p[2], ico: p[3], icoS: p[4], cls: 'po' + ((st.opm || 'apple') === p[0] ? ' on' : ''), pick: () => this.setState({ opm: p[0] }) })),
          placeLabel: st.opay === 1 ? 'Placing order…' : 'Place order · $' + (total * 1.07).toFixed(2), placeCls: st.opay === 1 ? 'cta off' : 'cta',
          placeOrder: () => { if (this.state.opay) return; const items = []; M.forEach((mm, a) => mm.opts.forEach((o, b) => { const q = (st.qty[a] || [])[b] || 0; if (q) items.push({ name: (mm.opts.length > 1 ? o[0] + ' ' : '') + (mm.tab === 'Avo toast' ? 'avocado toast' : mm.tab.toLowerCase()), q }); })); if (!items.length) return; this.setState({ opay: 1 }); clearTimeout(this._op); this._op = setTimeout(() => { this.setState({ opay: 0, ocart: 0 }); this.sendOrder(items, total * 1.07); }, 1100); },
          addOrder: e => {
            if (this.state.odetail) { const qty = st.qty.map(r => r.slice()); while (qty.length <= it) qty.push([]); qty[it][size] = (qty[it][size] || 0) + (st.aq || 1); this.flyToCart(e, m.img, () => { clearTimeout(this._to); this.setState({ qty, odetail: false, bump: (this.state.bump || 0) + 1, toast: '✓ ' + ((st.aq || 1) > 1 ? (st.aq || 1) + ' × ' : '') + m.name + ' added', aq: 1 }); this._to = setTimeout(() => this.setState({ toast: '' }), 1600); }); return; }
            const items = []; M.forEach((mm, a) => mm.opts.forEach((o, b) => { const q = (st.qty[a] || [])[b] || 0; if (q) items.push({ name: (mm.opts.length > 1 ? o[0] + ' ' : '') + (mm.tab === 'Avo toast' ? 'avocado toast' : mm.tab.toLowerCase()), q }); }));
            if (!items.length) return;
            this.setState({ ocart: 1 });
          },
          price: '$' + m.opts[size][2].toFixed(2),
        };
      })(),
      hasToast: !!st.toast, toast: st.toast,
    };
  }
  go(i) {
    const prevScr = this.state.scr;
    if (this.state.bstep && i !== 1) { clearTimeout(this._bk); this.setState({ bstep: 0, sat: false, bhide: false, bmove: false }); }
    this.setState({ scr: i });
    if (i === 2) { clearTimeout(this._bc); this.setState({ bcScan: 0, bcHold: false }); this.reprint(); }
    if (i === 3) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { this._ac = this._ac || new AC(); if (this._ac.state === 'suspended') this._ac.resume(); } } catch (er) {} if (!((this.state.ck === 1 || this.state.ck === 3) && prevScr !== 7)) this.replayCk(); }
    if (i === 1 && prevScr === 0) { clearTimeout(this._intro); clearTimeout(this._intro2); clearTimeout(this._fxT); const r0 = this.state.rot == null ? -38 : this.state.rot; this.setState({ fx: true, fxOpen: true, fdrag: true, fsel: 1, xrot: -18 + 360 * Math.round((r0 + 18) / 360), xtilt: 76, fxCam: { rot: r0, tilt: 56, zoom: this.state.zoom || 0.54, cx: 320, cy: 235, px: this.state.px || 0, py: this.state.py || 0 } }); this._intro = setTimeout(() => { this.setState({ fdrag: false }); }, 60); }
    if (i === 4) { clearTimeout(this._md); this.setState({ mdrop: true, odetail: false, mflip: 0, mfDrag: null }); this._md = setTimeout(() => this.setState({ mdrop: false }), 900); }
    if (i === 6) { clearInterval(this._cpI); clearTimeout(this._cpT); clearTimeout(this._cpA); clearTimeout(this._qr); this.setState({ cp: 0, cpBusy: false, cpSweep: 0, qr: 0 }); this._cpA = setTimeout(() => { if (this.state.scr === 6 && (this.state.cp || 0) === 0) { this.buzz(10); this.setState({ cp: 1 }); } }, 2200); }
    if (i === 3) { const s3 = Object.assign({}, this.state.stat); Object.keys(s3).forEach(k => { if (s3[k].s === 'mine-b') s3[k] = Object.assign({}, s3[k], { s: 'mine-in' }); }); this.setState({ stat: s3 }); }
    if (i === 5) { clearInterval(this._tk); clearTimeout(this._warnT); this.setState({ ck: 0, warn: null, endAsk: false, ext: 0 }); }
    if (i === 5) { const s5 = Object.assign({}, this.state.stat); Object.keys(s5).forEach(k => { if (s5[k].s === 'mine-in' || s5[k].s === 'mine-b') s5[k] = { s: 'open' }; }); this.setState({ stat: s5, focus: null, rot: this.nearRot(-38), zoom: 0.54, px: 12, py: -10 }); }
    clearInterval(this._nav);
    this.setState({ navTo: i === 7 && this._toCafe ? 'cafe' : null }); this._toCafe = false;
    if (i === 7) { this.setState({ navP: 0 }); this._nav = setInterval(() => { const p = (this.state.navP || 0) + 0.025; this.setState({ navP: Math.min(1, p) }); if (p >= 1) clearInterval(this._nav); }, 160); }
  }
  restart() {
    clearTimeout(this._boot); this.setState({ boot: true });
    clearTimeout(this._ck); clearTimeout(this._ck2); clearTimeout(this._ck3); clearTimeout(this._sent); (this._ordT || []).forEach(clearTimeout); clearInterval(this._grace); Object.values(this._ordT || {}).forEach(a => (a || []).forEach(clearTimeout)); this.setState({ ord: null, ords: [], sent: null, warn: null, ext: 0, endAsk: false, bcScan: 0 }); clearInterval(this._tk); clearTimeout(this._p); clearTimeout(this._to); clearTimeout(this._bk);
    this.setState({ ts: 8, te: 16, co: false, coStep: 0, sat: false, bstep: 0, day: 0, scr: 0, focus: null, noSel: true, rot: this.nearRot(-38), zoom: 0.54, px: 12, py: -10, sel: 'T3', torn: false, tear: 0, ck: 0, cart: 0, toast: '', qty: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0], [0], [0, 0]],
      stat: { T1: { s: 'booked', t: '11:00' }, T2: { s: 'open' }, T3: { s: 'open' }, T4: { s: 'inuse', t: '12:30' }, T5: { s: 'open' }, T6: { s: 'inuse', t: '13:15' }, T7: { s: 'open' }, T8: { s: 'booked', t: '11:30' }, PA: { s: 'open' }, PB: { s: 'inuse', t: '11:45' }, R3: { s: 'booked', t: '14:30' }, SB: { s: 'open' } } });
  }
  sfx(kind) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this._ac = this._ac || new AC(); const ac = this._ac; if (ac.state === 'suspended') ac.resume();
      const t0 = ac.currentTime + 0.01;
      const tone = (dt, f, g, dur, type, f2) => { const o = ac.createOscillator(), gn = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + dt); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dt + dur); gn.gain.setValueAtTime(0.0001, t0 + dt); gn.gain.exponentialRampToValueAtTime(g, t0 + dt + 0.012); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + dur); o.connect(gn); gn.connect(ac.destination); o.start(t0 + dt); o.stop(t0 + dt + dur + 0.02); };
      if (kind === 'land') { tone(0, 150, 0.22, 0.16, 'sine', 70); tone(0, 900, 0.025, 0.05, 'triangle', 500); }
      else if (kind === 'link') { tone(0, 659, 0.11, 0.5); tone(0.12, 988, 0.1, 0.6); tone(0.24, 1319, 0.08, 0.9); tone(0.24, 1976, 0.02, 0.7); }
    } catch (er) {}
  }
  puck3d(R0, H, N, deg, opts) {
    opts = opts || {}; const D = R0 * 2, fw = (2 * Math.PI * R0 / N + 0.8).toFixed(2);
    const faces = Array.from({ length: N }, (_, i) => { const a = i * 360 / N, lit = (a + 180 / N) <= deg, led = i % 2 === 0;
      const yel = !lit && opts.ready;
      const band = lit ? (led ? 'radial-gradient(ellipse 55% 42% at 50% 50%, #fff6d0 0%, #ffc25a 28%, #ff4a24 62%, #e8241a 100%)' : 'linear-gradient(#ff3d1f,#ff5a2a 50%,#ff3d1f)') : yel ? (led ? 'radial-gradient(ellipse 55% 42% at 50% 50%, #fffbe6 0%, #ffe98a 30%, #ffc21a 65%, #f0a800 100%)' : 'linear-gradient(#ffc21a,#ffd54a 50%,#ffc21a)') : 'linear-gradient(#c9c5be,#e4e1dc 45%,#b9b5ae)';
      if (yel) return 'position:absolute;left:' + (R0 - fw / 2).toFixed(2) + 'px;top:' + R0 + 'px;width:' + fw + 'px;height:' + H + 'px;transform-origin:50% 0;transform:rotateZ(' + (a + 180) + 'deg) translateY(' + R0 + 'px) translateZ(' + H + 'px) rotateX(-90deg);' + BACKHIDE + 'background:linear-gradient(#1d1b1a 0 22%, transparent 22% 70%, #141312 70% 100%),' + band + ';' + (LITE ? '' : 'box-shadow:0 0 12px 2px rgba(255,196,30,.55);animation:ledPulse 1.6s ease-in-out infinite');
      return 'position:absolute;left:' + (R0 - fw / 2).toFixed(2) + 'px;top:' + R0 + 'px;width:' + fw + 'px;height:' + H + 'px;transform-origin:50% 0;transform:rotateZ(' + (a + 180) + 'deg) translateY(' + R0 + 'px) translateZ(' + H + 'px) rotateX(-90deg);' + BACKHIDE + 'background:linear-gradient(#1d1b1a 0 22%, transparent 22% 70%, #141312 70% 100%),' + band + ';' + (lit && !LITE ? 'box-shadow:0 0 12px 2px rgba(255,50,25,.5);' + (opts.pulse ? 'animation:ledPulse 2.6s ease-in-out infinite' : '') : ''); });
    return { wrap: 'position:absolute;left:0;top:0;width:' + D + 'px;height:' + D + 'px;transform-style:preserve-3d;' + (opts.wrap || ''),
      shadow: 'position:absolute;inset:2px;border-radius:50%;background:rgba(0,0,0,' + (opts.noShadow ? 0 : .3) + ');filter:blur(3px)',
      faces, top: 'position:absolute;inset:0;border-radius:50%;transform:translateZ(' + H + 'px);background:radial-gradient(circle at 50% 50%, #f4f2ee 0 10.5%, #d9d6d0 11.5%, #161514 13%, #1a1918 58%, #2e2b29 61%, #3a3633 63%, #1f1d1c 66%, #1b1a19 100%);box-shadow:inset 0 0 0 1.2px rgba(255,255,255,.08)' };
  }
  cpDoLink() {
    if ((this.state.cp || 0) !== 1 || this.state.cpBusy) return;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { this._ac = this._ac || new AC(); if (this._ac.state === 'suspended') this._ac.resume(); } } catch (er) {}
    this.setState({ cpBusy: true, cpSweep: 0 }); this.buzz(10); clearInterval(this._cpI); clearTimeout(this._cpT);
    this._cpI = setInterval(() => { const d = Math.min(360, (this.state.cpSweep || 0) + 18); this.setState({ cpSweep: d }); if (d >= 360) clearInterval(this._cpI); }, 65);
    this._cpT = setTimeout(() => { clearInterval(this._cpI); this.buzz([18, 70, 32]); this.sfx('link'); this.setState({ cp: 2, cpBusy: false, cpSweep: 360 }); }, 1400);
  }
  flyOpen(i, e, src) {
    const el = e && e.target && e.target.closest ? e.target.closest('[data-mi]') : null, img = el && el.querySelector ? el.querySelector('img') : null, scr = el && el.closest ? el.closest('.scr') : null;
    if (!img || !scr) { this.setState({ item: i, size: 0, odetail: true }); return; }
    const SR = scr.getBoundingClientRect(), k = SR.width / scr.offsetWidth || 1, bw = scr.clientLeft || 0, bt = scr.clientTop || 0;
    const rel = r => ({ x: (r.left - SR.left) / k - bw, y: (r.top - SR.top) / k - bt, w: r.width / k, h: r.height / k });
    const a = rel(img.getBoundingClientRect());
    clearTimeout(this._fly1); clearTimeout(this._fly2);
    this.setState({ item: i, size: 0, aq: 1, odetail: true, clk: false, flyHide: true, fly: Object.assign({ src, r: 0, go: false }, a) });
    this._fly1 = setTimeout(() => {
      const h = scr.querySelector('.heroImg'); if (!h) { this.setState({ fly: null, flyHide: false }); return; }
      const b = rel(h.getBoundingClientRect());
      this.setState({ fly: Object.assign({ src, r: 0, go: true }, b) });
      this._fly2 = setTimeout(() => this.setState({ fly: null, flyHide: false }), 620);
    }, 40);
  }
  deckle(w, h, seed) {
    let x = seed * 9301 + 49297; const rnd = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
    const pts = [], st = 5, j = () => (rnd() * 2.6).toFixed(1);
    for (let i = 0; i <= w; i += st) pts.push(i + 'px ' + j() + 'px');
    for (let i = 0; i <= h; i += st) pts.push('calc(100% - ' + j() + 'px) ' + i + 'px');
    for (let i = w; i >= 0; i -= st) pts.push(i + 'px calc(100% - ' + j() + 'px)');
    for (let i = h; i >= 0; i -= st) pts.push(j() + 'px ' + i + 'px');
    return 'polygon(' + pts.join(',') + ')';
  }
  sendOrder(items, total) {
    clearTimeout(this._to); clearInterval(this._grace);
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { this._ac = this._ac || new AC(); if (this._ac.state === 'suspended') this._ac.resume(); } } catch (er) {}
    this.buzz([18, 70, 32]); this.sfx('link');
    const id = Date.now(), G = 10;
    const ord = { id, items, total, stage: -1, n: items.reduce((a, b) => a + b.q, 0), qty: this.state.qty.map(r => r.slice()), grace: G };
    const ords = (this.state.ords || []).filter(o => o.stage < 3).concat([ord]);
    this.setState({ sent: ord, ord, ords, toast: '', qty: this.state.qty.map(r => r.map(() => 0)) });
    this._grace = setInterval(() => {
      const o = (this.state.ords || []).find(x => x.id === id); if (!o) { clearInterval(this._grace); return; }
      const g = Math.max(0, +(o.grace - 0.25).toFixed(2));
      this.patchOrd(id, { grace: g });
      if (g <= 0) { clearInterval(this._grace); this.patchOrd(id, { stage: 0 }); if (this.state.sent && this.state.sent.id === id) this.setState({ sent: null, scr: this.state.scr === 4 ? 3 : this.state.scr, odetail: false });
        this._ordT = this._ordT || {}; this._ordT[id] = [5000, 11000, 30000].map((t, k) => setTimeout(() => { this.patchOrd(id, { stage: k + 1 }); if (k === 1) { this.buzz([20, 60, 20, 60, 20]); this.sfx('link'); clearTimeout(this._to); this.setState({ toast: 'Your order is ready at the café counter' }); this._to = setTimeout(() => this.setState({ toast: '' }), 3500); } }, t)); }
    }, 250);
  }
  patchOrd(id, p) { const ords = (this.state.ords || []).map(o => o.id === id ? Object.assign({}, o, p) : o); const cur = ords.find(o => o.id === id); this.setState(Object.assign({ ords }, this.state.ord && this.state.ord.id === id ? { ord: cur } : {}, this.state.sent && this.state.sent.id === id ? { sent: cur } : {})); }
  cancelOrd(id, restore) {
    clearInterval(this._grace); ((this._ordT || {})[id] || []).forEach(clearTimeout);
    const o = (this.state.ords || []).find(x => x.id === id); const ords = (this.state.ords || []).filter(x => x.id !== id);
    clearTimeout(this._to);
    this.setState({ ords, ord: ords.length ? ords[ords.length - 1] : null, sent: null, qty: restore && o ? o.qty : this.state.qty, odetail: false, toast: restore ? 'Order reopened' : 'Order cancelled' });
    this._to = setTimeout(() => this.setState({ toast: '' }), 2200);
  }
  flyToCart(e, src, done) {
    const scr = e && e.target && e.target.closest ? e.target.closest('.scr') : null;
    const h = scr && scr.querySelector('.heroImg'), ic = scr && scr.querySelector('.ordIco');
    if (!h || !ic) { done(); return; }
    const SR = scr.getBoundingClientRect(), k = SR.width / scr.offsetWidth || 1, bw = scr.clientLeft || 0, bt = scr.clientTop || 0;
    const rel = r => ({ x: (r.left - SR.left) / k - bw, y: (r.top - SR.top) / k - bt, w: r.width / k, h: r.height / k });
    const a = rel(h.getBoundingClientRect()), b = rel(ic.getBoundingClientRect());
    clearTimeout(this._fly1); clearTimeout(this._fly2);
    this.setState({ flyHide: true, fly: Object.assign({ src, r: 0, go: false, op: 1 }, a) });
    this._fly1 = setTimeout(() => {
      this.setState({ fly: { src, r: -14, go: true, op: .2, x: b.x + b.w / 2 - 10, y: b.y + b.h / 2 - 10, w: 20, h: 20 } });
      this._fly2 = setTimeout(() => { ic.classList.remove('hit'); void ic.offsetWidth; ic.classList.add('hit'); this.buzz(12); this.setState({ fly: null, flyHide: false }); done(); }, 560);
    }, 30);
  }
  buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (er) {} }
  tick() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this._ac = this._ac || new AC();
      const ac = this._ac, t0 = ac.currentTime;
      [[0, 1900, 0.18], [0.07, 1400, 0.12]].forEach(([dt, f, g]) => {
        const o = ac.createOscillator(), gn = ac.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t0 + dt); o.frequency.exponentialRampToValueAtTime(f * 0.35, t0 + dt + 0.05);
        gn.gain.setValueAtTime(0.0001, t0 + dt); gn.gain.exponentialRampToValueAtTime(g, t0 + dt + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.055);
        o.connect(gn); gn.connect(ac.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.07);
      });
    } catch (e) {}
  }
  backToTable() {
    const active = this.state.ck === 1 || this.state.ck === 3;
    this.setState({ scr: 3, odetail: false, ckQuiet: true, ck: active ? this.state.ck : 3, landed: true, cdx: 0, cdy: 0, cdrag: false });
    if (!active) { this.setState({ tick: 0, ext: 0, warn: null }); this._warned = {}; this.startTimer(); }
  }
  replayCk() {
    clearTimeout(this._ck);
    this.setState({ ck: 0, cdx: 0, cdy: 0, landed: false, ckQuiet: false });
    clearTimeout(this._ck2); clearTimeout(this._ck3);
    this._ck = setTimeout(() => { this.setState({ ck: 2 }); this._ck2 = setTimeout(() => { this.buzz(10); this.sfx('land'); this.setState({ landed: true }); this._ck2 = setTimeout(() => { this.buzz([18, 70, 32]); this.sfx('link'); clearTimeout(this._lf); this.setState({ ck: 1, tick: 0, ext: 0, warn: null, ledFresh: true }); this._warned = {}; this._lf = setTimeout(() => this.setState({ ledFresh: false }), 2600); this.startTimer(); this._ck3 = setTimeout(() => { if (this.state.ck === 1) this.setState({ ck: 3 }); }, 1900); }, 1000); }, 1330); }, 2400);
    clearInterval(this._tk);
  }
  startTimer() {
    clearInterval(this._tk);
    this._tk = setInterval(() => {
      const st = this.state; if (!(st.ck === 1 || st.ck === 3)) return;
      const tick = (st.tick || 0) + 0.25; const ss = this._sess || { dur: 1800, base: 0 }; const left = Math.round(ss.dur - ss.base - tick * 60);
      if (left < -1) { clearInterval(this._tk); return; }
      this._warned = this._warned || {};
      let warn = st.warn;
      [[600, 10], [300, 5], [0, 0]].forEach(([th, w]) => { if (left <= th && !this._warned[w] && (w === 0 || left > 0)) { this._warned[w] = true; warn = w; this.buzz(w === 0 ? [30, 80, 30, 80, 30] : [20, 60, 20]); this.sfx('land'); clearTimeout(this._warnT); this._warnT = setTimeout(() => this.setState({ warn: null }), w === 0 ? 6000 : 4500); } });
      this.setState(left <= 0 ? { tick, warn } : { tick, warn });
      if (left <= 0) clearInterval(this._tk);
    }, 250);
  }
  componentDidMount() {
    this._spin = setInterval(() => { if (this.state.scr === 2 && !this.state.vdrag) this.setState({ vrot: (this.state.vrot || 0) + 0.45 }); }, 50);
    try {
      if (!document.getElementById('pencilWobbleSvg')) {
        const NS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('id', 'pencilWobbleSvg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
        svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
        svg.innerHTML = '<filter id="pencilWobble" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>';
        document.body.appendChild(svg);
      }
    } catch (e) {}
  }
  reprint() {
    clearTimeout(this._p);
    this.setState({ printed: false, torn: false, tear: 0, bcBig: false, bcScan: 0 });
    this._p = setTimeout(() => this.setState({ printed: true }), 60);
  }
  componentWillUnmount() { clearTimeout(this._p); clearTimeout(this._lk); clearTimeout(this._ck); clearTimeout(this._to); clearInterval(this._spin); clearInterval(this._nav); clearTimeout(this._cpT); }
}
export default Component;
