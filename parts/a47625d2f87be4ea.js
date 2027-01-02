// A cat's life outdoors: in and out through the door that stands ajar, and round the garden. No graphics in here, so it can be tested on its own.
import { WalkMap } from 'walk';
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), near = (a, b, k) => a + (b - a) * k, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// where a cat fits, as a grid, and the shortest way from one place to another
export class CatPaths {
  constructor(world, size = 0.25, r = 0.22) {
    this.map = new WalkMap(world, r); if (world.catBars) { this.map.segs.push([...world.catBars.fence, 0.01]); this.map.polys = [...this.map.polys, world.catBars.tall]; } /* the wire fence, and the tall grass behind it */ this.s = size; const X = world.boundary.map((p) => p[0]), Y = world.boundary.map((p) => p[1]); this.x0 = Math.min(...X); this.y0 = Math.min(...Y); this.w = Math.ceil((Math.max(...X) - this.x0) / size) + 1; this.h = Math.ceil((Math.max(...Y) - this.y0) / size) + 1;
    const n = this.w * this.h; this.ok = new Uint8Array(n); for (let i = 0; i < n; i++) this.ok[i] = this.map.allowed(this.at(i), 0) ? 1 : 0;
    if (world.door) { const D = new Door(world.door), a = this.snap(D.xy(D.exit.at(-1)), 1), R = new Uint8Array(n), Q = [a]; R[a] = 1; while (Q.length) { const i = Q.pop(); for (const j of [i - 1, i + 1, i - this.w, i + this.w]) if (j >= 0 && j < n && this.ok[j] && !R[j]) { R[j] = 1; Q.push(j); } } this.ok = R; } // only what can be reached from the door
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint32Array(n); this.run = 0;
  }
  at(i) { return [this.x0 + (i % this.w) * this.s, this.y0 + Math.floor(i / this.w) * this.s]; }
  cell(p) { const x = Math.round((p[0] - this.x0) / this.s), y = Math.round((p[1] - this.y0) / this.s); return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
  free(p) { const i = this.cell(p); return i >= 0 && this.ok[i] === 1; }
  roomy(p) { return this.free(p) && this.map.allowed(p, 0); } // free, and not just by the coarseness of the grid
  snap(p, R = 1.5) { const c = this.cell(p); if (c >= 0 && this.ok[c]) return c; let b = -1, d = R; const k = Math.ceil(R / this.s); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const q = this.cell([p[0] + i * this.s, p[1] + j * this.s]); if (q >= 0 && this.ok[q]) { const e = dist(this.at(q), p); if (e < d) { d = e; b = q; } } } return b; }
  clear(a, b) { const d = dist(a, b), n = Math.ceil(d / 0.1); for (let i = 1; i < n; i++) if (!this.free([near(a[0], b[0], i / n), near(a[1], b[1], i / n)])) return false; return true; }
  find(a, b) {
    const A = this.snap(a), B = this.snap(b); if (A < 0 || B < 0) return null; const run = ++this.run, { w, g, from, seen, ok } = this, bx = B % w, by = (B / w) | 0, H = [], F = [], est = (i) => { const x = Math.abs(i % w - bx), y = Math.abs(((i / w) | 0) - by); return Math.max(x, y) + 0.4142 * Math.min(x, y); };
    const push = (i, f) => { let k = H.length; H.push(i); F.push(f); while (k) { const q = (k - 1) >> 1; if (F[q] <= f) break; H[k] = H[q]; F[k] = F[q]; k = q; } H[k] = i; F[k] = f; }, pop = () => { const r = H[0], i = H.pop(), f = F.pop(), n = H.length; if (n) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; H[k] = H[c]; F[k] = F[c]; k = c; } H[k] = i; F[k] = f; } return r; };
    g[A] = 0; seen[A] = run; from[A] = -1; push(A, est(A)); let hit = false;
    while (H.length) { const i = pop(); if (i === B) { hit = true; break; } const x = i % w; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy || x + dx < 0 || x + dx >= w) continue; const j = i + dx + dy * w; if (j < 0 || j >= ok.length || !ok[j]) continue; if (dx && dy && (!ok[i + dx] || !ok[i + dy * w])) continue; const c = g[i] + (dx && dy ? 1.4142 : 1); if (seen[j] !== run || c < g[j] - 1e-4) { g[j] = c; seen[j] = run; from[j] = i; push(j, c + est(j)); } } }
    if (!hit) return null; const P = []; for (let i = B; i >= 0; i = from[i]) P.push(this.at(i)); P.reverse(); const out = []; let k = 0; while (k < P.length - 1) { let m = Math.min(P.length - 1, k + 60); while (m > k + 1 && !this.clear(P[k], P[m])) m--; out.push(P[m]); k = m; } if (!out.length) out.push(P[0]); return out;
  }
}

// one way of describing the door: t along the wall, n out of it
export class Door {
  constructor(d) { Object.assign(this, d); const c = d.w * Math.cos(d.open), s = d.w * Math.sin(d.open); this.tip = [d.hinge + d.dir * c, d.n + s]; }
  xy([t, n]) { return [this.o[0] + this.u[0] * t - this.u[1] * n, this.o[1] + this.u[1] * t + this.u[0] * n]; }
  tn(p) { const x = p[0] - this.o[0], y = p[1] - this.o[1]; return [x * this.u[0] + y * this.u[1], y * this.u[0] - x * this.u[1]]; }
  // floor inside, over the threshold, down to the paving
  z(p, ground) { const q = this.tn(p), n = q[1] - this.n, t = (q[0] - this.hinge) * this.dir; if (n > 0.65 || n < -3 || t > 1.2 || t < -0.6) return ground; const K = [[-0.37, 0.06], [-0.13, 0.125], [0.05, 0.125], [0.15, 0.06], [0.33, ground]]; if (n <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (n <= K[i][0]) { const q = (n - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return near(K[i - 1][1], K[i][1], q * q * (3 - 2 * q)); } return ground; }
}

export class Roam {
  constructor(mind, paths, world, toms = [], rnd = Math.random) {
    this.m = mind; this.paths = paths; this.door = new Door(world.door); this.w = mind.windows.findIndex((w) => w.name === world.door.window); this.toms = toms; this.rnd = rnd; this.paving = world.paving; this.rooms = Object.values(world.buildings);
    this.out = false; this.next = 14 + rnd() * 16; this.time = 0; this.route = []; this.plan = null; this.lonely = 20; this.count = { trips: 0, stuck: 0, you: 0, tom: 0, bird: 0, walk: 0 };
    const D = this.door; this.exit = D.exit.map((q) => D.xy(q)); this.homeW = world.catWindows.filter((w) => w.cat && w.house === 'west');
  }
  ground(p) { return WalkMap.inside(p, this.paving) ? 0 : -0.05; }
  z(p) { return this.door.z(p, this.ground(p)); }
  // true = she is outdoors and this has moved her; false = the ordinary life at the windows goes on
  step(p, dt) {
    const m = this.m; this.time += dt; this.lonely += dt; if (!this.out) {
      this.next -= dt; if (this.next > 0 || m.state !== 'sit' || m.at < 0) return false;
      if (m.at !== this.w) { m.go(this.w); m.mood = 'sky'; m.moodT = 1; return false; } if (m.sat < 1.4) return false; this.leave(); }
    m.time += dt; const v = m.last ? dist(p, m.last) / Math.max(dt, 1e-4) : 0; m.last = [p[0], p[1]]; this.v = v; m.interest = clamp(m.interest + (v > 0.4 && dist(p, m.pos) < 12 ? 0.08 : -0.02) * dt, 0.15, 1); m.veil = 0; m.hop = 0; m.pitch = 0; m.hidden = false;
    this.left -= dt; this.shyOf(p, dt); if (this.route.length) this.follow(dt, p); else if (this.turnTo !== undefined) this.face(dt); else this.stay(p, dt); if (!this.out) return true;
    m.pos[2] = near(m.pos[2], this.z(m.pos), 1 - Math.exp(-dt * 14)); m.aim(p, dt); return true;
  }
  leave() { const m = this.m; this.out = m.outdoors = true; this.left = 110 + this.rnd() * 130; this.count.trips++; m.say('goes outside'); m.mood = 'trees'; this.set(this.exit.map((q) => [...q]), 0.75, { kind: 'out' }); this.doorway = this.exit.length; }
  set(route, speed, plan) { const m = this.m; if (m.state === 'sit') m.up = 0.5; m.state = 'go'; m.at = -1; m.stalk = 0; m.path = []; m.glance = null; this.route = route; this.pace = speed; this.plan = plan; this.turnTo = undefined; this.legT = 0; this.legMax = 0; }
  go(to, speed, plan) { const P = this.paths.find(this.m.pos, to); if (!P) return false; this.doorway = 0; this.set(P, speed, plan); return true; }
  // somewhere to be, r metres from q, where a cat fits and can see it
  around(q, r0, r1, a0, spread = Math.PI) { for (let k = 0; k < 24; k++) { const a = a0 + (this.rnd() - 0.5) * 2 * spread * Math.min(1, 0.35 + k / 12), r = r0 + this.rnd() * (r1 - r0), t = [q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r]; if (this.paths.free(t)) return t; } return null; }
  tom(to = 9) { const m = this.m; for (const t of this.toms) { if (t.at < 0 || t.state !== 'sit') continue; const w = t.windows[t.at], d = dist(w.glass, m.pos); if (d < to && ((m.pos[0] - w.glass[0]) * w.n[0] + (m.pos[1] - w.glass[1]) * w.n[1]) / d > 0.2) return t; } return null; }
  birdsNear(R) { return (this.m.flock || []).filter((b) => b.p[2] < 2.6 && dist(b.p, this.m.pos) < R); }
  think(p) {
    const m = this.m, d = dist(p, m.pos); if (this.left <= 0) { if (this.back()) return; this.left = 20; }
    const ground = this.birdsNear(12).filter((b) => b.p[2] < 0.9 && b.mode === 'sit'), was = this.plan?.kind;
    const k = m.pick({ you: d < 32 ? (was === 'you' ? 0.2 : 0.5 + this.lonely / 45) : 0.15, tom: was === 'tom' ? 0.15 : 1.25, bird: ground.length && was !== 'bird' ? 0.9 : 0, tree: 0.55, walk: 1.1 }); let t = null, sp = 0.52 + this.rnd() * 0.22; const brisk = 1.1 + this.rnd() * 0.2;   // three ways to get about: a stroll, a brisk walk, and a trot when she is in a hurry
    if (k === 'you') { t = this.around(p, 2.3, 3.8, Math.atan2(m.pos[1] - p[1], m.pos[0] - p[0]), 1.1); if (d > 20) sp = 2.1; else if (d > 5) sp = brisk; }
    else if (k === 'tom') { const w = this.homeW[(this.rnd() * this.homeW.length) | 0]; t = this.around(w.glass, w.floor ? 1.8 : 0.45, w.floor ? 4.6 : 1.5, Math.atan2(w.n[1], w.n[0]), 0.7); if (t && dist(t, m.pos) > 9 || this.rnd() < 0.5) sp = brisk; }
    else if (k === 'bird') { this.prey = ground[(this.rnd() * ground.length) | 0]; t = this.around(this.prey.p, 1.2, 1.9, Math.atan2(m.pos[1] - this.prey.p[1], m.pos[0] - this.prey.p[0]), 0.8); sp = 0.8; }
    else if (k === 'tree') { const T = m.trees.filter((q) => { const e = dist(q, m.pos); return e > 2 && e < 15; }); if (T.length) { const q = T[(this.rnd() * T.length) | 0]; t = this.around(q, 0.9, 2, Math.atan2(m.pos[1] - q[1], m.pos[0] - q[0]), 1.4); if (t) this.look = [q[0], q[1], 2 + this.rnd() * 3]; } }
    else { t = this.around(m.pos, 4, 14, this.rnd() * 6.283); const r = this.rnd(); if (r < 0.5) sp = brisk; else if (r < 0.58) sp = 2; }
    if (t && this.go(t, sp, { kind: k })) { this.count[k] = (this.count[k] || 0) + 1; const how = sp > 1.5 ? 'trot' : sp > 1 ? 'brisk' : 'stroll'; this.count[how] = (this.count[how] || 0) + 1; m.say(how + ': ' + k); } else this.rest = 1 + this.rnd() * 2;
  }
  back() { const P = this.paths.find(this.m.pos, this.exit[3]); if (!P) return false; this.set([...P, ...[...this.exit].reverse().slice(1).map((q) => [...q]), [...this.m.windows[this.w].seat.slice(0, 2)]], dist(this.m.pos, this.exit[3]) > 25 ? 2 : 1.2, { kind: 'home' }); this.doorway = 4; this.m.say('goes home'); return true; }
  // you come too close, or too fast: she trots off a little way
  shyOf(p, dt) { const m = this.m, d = p[2] > 0.6 ? 99 : dist(p, m.pos); this.safe = (this.safe || 0) - dt; if (this.safe > 0 || this.doorway && this.route.length && this.route.length <= this.doorway) return; if (d < 0.75 || d < 1.5 && this.v > 2.6) { const t = this.around(m.pos, 2.5, 5, Math.atan2(m.pos[1] - p[1], m.pos[0] - p[0]), 0.9); this.safe = 2; if (t && this.go(t, 2.1, { kind: 'shy' })) { m.up = 0.1; m.say('makes way'); } } }
  follow(dt, p) {
    const m = this.m, to = this.route[0], last = this.route.length === 1, rx = to[0] - m.pos[0], ry = to[1] - m.pos[1], r = Math.hypot(rx, ry), tight = this.doorway && this.route.length <= this.doorway, exact = this.exact > 0 && !tight; this.exact = (this.exact || 0) - dt; m.stride = 0; this.legT += dt; this.legMax ||= 7 + r / 0.22; if (m.up > 0) { m.up -= dt; m.gait = 0; m.lead = wrap(Math.atan2(ry, rx) - m.face); m.speed = near(m.speed, 0.16, Math.min(1, dt * 5)); if (!tight) this.ahead(dt); return; }
    if (this.plan.kind === 'bird' && this.prey) { const d = dist(this.prey.p, m.pos); if (this.prey.p[2] > 1.2 || this.prey.mode === 'fly' || d > 14) { this.arrive(); return; } m.glance = this.prey.p; if (d < 4.5) this.pace = 0.34; } else if (this.plan.kind === 'you' && dist(p, m.pos) < 7) m.glance = [p[0], p[1], 1.5]; else { const t = this.tom(7); m.glance = t ? [t.pos[0], t.pos[1], t.pos[2] + 0.25] : null; }
    // she looks a little way ahead along her path, so corners become curves
    let ax = to[0], ay = to[1]; if (!tight && !exact) { let more = 0.45 - r; for (let i = 1; more > 0 && i < this.route.length; i++) { const a = this.route[i - 1], b = this.route[i], d = dist(a, b) || 1e-6, k = Math.min(1, more / d); ax = near(a[0], b[0], k); ay = near(a[1], b[1], k); more -= d; } }
    const want = Math.atan2(ay - m.pos[1], ax - m.pos[0]), off = wrap(want - m.face), past = rx * Math.cos(m.face) + ry * Math.sin(m.face) < 0; m.lead = off; if (r < (last ? 0.1 : tight ? 0.07 : exact ? 0.05 : 0.22) || last && !tight && r < 0.45 && past || !last && !tight && !exact && r < 0.5 && (past && r < 0.35 || this.route.length - 1 > this.doorway && this.paths.clear(m.pos, this.route[1]))) { this.route.shift(); this.legT = this.legMax = 0; if (last) { this.arrive(); if (this.out) this.ahead(dt); } else this.follow(dt, p); return; }
    if (tight && Math.abs(off) > 1.25 && m.speed < 0.3) { m.pivot(want, dt); m.speed = near(m.speed, 0, Math.min(1, dt * 8)); return; }
    m.steer(want, 2.8, dt); m.turn = near(m.turn, 0, Math.min(1, dt * 10)); const creep = this.plan.kind === 'bird' && this.pace < 0.4; m.crouch = near(m.crouch, creep ? 0.55 : 0, Math.min(1, dt * 4));
    let v = Math.min(this.pace, 0.24 + r * (last ? 1.9 : 6)) * (tight || exact ? (tight ? 0.8 : 1) * Math.max(0.12, Math.cos(Math.min(1.5, Math.abs(off)))) : 1); v = tight || exact ? v : Math.min(v, near(this.pace, 0.27, clamp((Math.abs(off) - 0.25) / 0.9, 0, 1))); m.speed = near(m.speed, v, Math.min(1, dt * 4)); const s = Math.min(r, m.speed * dt); let q = [m.pos[0] + Math.cos(m.face) * s, m.pos[1] + Math.sin(m.face) * s];
    if (tight || exact) q = [m.pos[0] + rx / r * s, m.pos[1] + ry / r * s]; else if (!this.paths.roomy(q)) { q = [m.pos[0] + rx / r * s, m.pos[1] + ry / r * s]; if (!this.paths.free(q)) { // a corner was cut too fine: from here she takes the way step by step
        const n = this.doorway ? this.route.length - this.doorway : this.route.length - 1, c = this.paths.snap(m.pos), P = c >= 0 && n >= 0 && this.paths.find(m.pos, this.route[n]); q = m.pos; if (P) { this.route = [this.paths.at(c), ...P, ...this.route.slice(n + 1)]; this.exact = 1.5; this.legT = this.legMax = 0; } } } m.pos[0] = q[0]; m.pos[1] = q[1]; m.stride = s; m.gait = near(m.gait, clamp(m.speed / 1.1, 0.35, 1), Math.min(1, dt * 6));
    if (this.legT > this.legMax) { this.count.stuck++; this.why = [this.plan.kind, this.route.length, this.doorway, r.toFixed(2), off.toFixed(2), m.speed.toFixed(2), m.pos.map((v) => +v.toFixed(2)).join(), to.map((v) => +v.toFixed(2)).join()].join(' '); m.say('stuck ' + this.why); this.route = []; this.arrive(); }
  }
  arrive() {
    const m = this.m, k = this.plan.kind; this.route = []; this.doorway = 0; m.glance = null; m.crouch = 0; if (k === 'home') { m.outdoors = this.out = false; this.next = 45 + this.rnd() * 60; m.at = -1; m.goal = this.w; m.path = []; m.leg = null; m.mood = 'sky'; m.moodT = 2; m.up = 0; m.say('is inside'); return; }
    if (k === 'out' || k === 'shy') { if (k === 'shy') this.safe = 0.5; this.rest = k === 'out' ? 3 + this.rnd() * 4 : 2; } else this.rest = { you: 12, tom: 16, bird: 7, tree: 9 }[k] || 6; this.rest *= 0.6 + this.rnd() * 0.9;
    const p = m.last, a = k === 'you' ? p : k === 'bird' ? this.prey?.p : k === 'tree' ? this.look : k === 'tom' ? this.tom(9)?.pos : null; if (k === 'you') this.lonely = 0; this.first = k; this.turnTo = a ? Math.atan2(a[1] - m.pos[1], a[0] - m.pos[0]) : m.face + (this.rnd() - 0.5) * 1.6;
  }
  // straight on, where she fits
  ahead(dt) { const m = this.m, s = m.speed * dt, q = [m.pos[0] + Math.cos(m.face) * s, m.pos[1] + Math.sin(m.face) * s]; if (this.paths.roomy(q)) { m.pos[0] = q[0]; m.pos[1] = q[1]; m.stride = s; } else m.speed *= 0.5; }
  // before she sits she walks a small curve towards what she came for. Not all the way: the last bit is for the neck.
  face(dt) { const m = this.m, off = wrap(this.turnTo - m.face); this.faceT = (this.faceT || 0) + dt; if (Math.abs(off) > 0.5 && this.faceT < 3) { m.lead = off; m.steer(this.turnTo, 2.6, dt); m.speed = near(m.speed, 0.25, Math.min(1, dt * 5)); this.ahead(dt); return; } this.faceT = 0; m.home = m.face; m.state = 'sit'; m.gait = 0; m.sat = 0; m.lead = 0; this.turnTo = undefined; this.mood(m.last, { you: 'you', bird: 'bird', tree: 'trees', tom: 'cat' }[this.first]); this.first = null; }
  mood(p, want) {
    const m = this.m, was = m.mood, d = dist(p, m.pos), t = this.tom(), B = this.birdsNear(9), I = m.interest; m.prey = null; m.birds = null; const k = want === 'cat' && !t || want === 'bird' && !B.length ? null : want;
    m.mood = k || m.pick({ you: d < 16 ? 0.9 + I * 1.6 : 0, cat: t ? (was === 'cat' ? 0.5 : 1.8) : 0, bird: B.length ? 1.2 : 0, sky: 0.5, trees: 0.7, room: 0.6, wash: was === 'wash' ? 0 : 0.8 }); m.moodT = { you: 4 + this.rnd() * 6, cat: 5 + this.rnd() * 8, bird: 4 + this.rnd() * 6, wash: 5 + this.rnd() * 6 }[m.mood] || 2.5 + this.rnd() * 4;
    const a = m.home + (this.rnd() - 0.5) * 2; if (m.mood === 'cat') m.mate = t; if (m.mood === 'bird') { B.sort((x, y) => dist(x.p, m.pos) - dist(y.p, m.pos)); m.prey = B[0]; m.gone = 0; } if (m.mood === 'sky') m.spot = [m.pos[0] + Math.cos(a) * 30, m.pos[1] + Math.sin(a) * 30, 12 + this.rnd() * 10]; if (m.mood === 'trees') m.spot = want && this.look || [m.pos[0] + Math.cos(a) * 8, m.pos[1] + Math.sin(a) * 8, 2 + this.rnd() * 3]; if (m.mood === 'room') m.spot = [m.pos[0] + Math.cos(a) * 1.3, m.pos[1] + Math.sin(a) * 1.3, 0]; if (m.mood !== was) m.say(m.mood);
  }
  stay(p, dt) {
    const m = this.m, d = dist(p, m.pos); m.om *= Math.exp(-dt * 7); m.home += m.om * dt; m.face = m.home; m.speed *= Math.exp(-dt * 6); if (m.speed > 0.01) this.ahead(dt); this.rest -= dt; m.moodT -= dt; m.sat += dt; m.stride = 0; if (m.mood === 'you' && d < 6) this.rest = Math.max(this.rest, 0.4 * (this.rnd() < 0.5)); if (m.mood === 'bird' && m.prey && (dist(m.prey.p, m.pos) > 11 || m.prey.p[2] > 4)) m.moodT = 0; if (m.mood === 'cat' && !this.tom()) m.moodT = 0;
    if (m.mood !== 'you' && m.mood !== 'cat' && this.v > 0.4 && d < 6 && this.rnd() < dt * 0.8) { m.mood = 'you'; m.moodT = 4 + this.rnd() * 3; m.say('notices you'); } const back = Math.abs(wrap(Math.atan2(p[1] - m.pos[1], p[0] - m.pos[0]) - m.home)); if (m.mood === 'you' && back > 1.7 && this.rest > 1 && m.sat > 2) { m.state = 'go'; m.path = []; m.up = 0; this.turnTo = Math.atan2(p[1] - m.pos[1], p[0] - m.pos[0]); this.first = 'you'; return; }
    if (this.rest <= 0) { this.think(p); if (this.route.length) return; } if (m.moodT <= 0) this.mood(p);
  }
}
