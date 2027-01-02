// The cat's mind. It lives its own life in the small house: it is curious about you, but it also watches the sky, birds and trees,
// washes, dozes and wanders. It decides what it wants; where() and look() tell the body what to do.
const TAU = Math.PI * 2, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), near = (a, b, k) => a + (b - a) * k;
export class CatMind {
  constructor(windows, trees, rnd = Math.random, nature = {}) {
    this.nature = { you: 1, outside: 1, wash: 1, slow: 1, ...nature };   // every cat has its own character
    this.windows = windows; this.trees = trees; this.rnd = rnd; this.at = -1; this.goal = -1; this.state = 'sit'; this.interest = 0.9; this.energy = 0.9; this.mood = 'you'; this.moodT = 3; this.wait = 0; this.still = 0; this.time = 0; this.birds = null; this.flock = null; this.prey = null; this.stalk = 0; this.jaw = 0; this.chat = 0; this.calmT = 0; this.ago = 0;
    this.pos = [0, 0, 0]; this.face = 0; this.hy = 0; this.hp = 0; this.path = null; this.hop = 0; this.veil = 0; this.gait = 0; this.speed = 0; this.crouch = 0; this.twist = 0; this.turn = 0; this.bend = 0; this.om = 0; this.dir = 0; this.pitch = 0; this.log = [];
  }
  say(x) { this.log.push([+this.time.toFixed(1), x]); if (this.log.length > 400) this.log.shift(); }
  pick(o) { let s = 0; for (const k in o) s += Math.max(0, o[k]); let r = this.rnd() * s; for (const k in o) { r -= Math.max(0, o[k]); if (r <= 0) return k; } return Object.keys(o)[0]; }
  // how well you can be seen from a window: -1 = not at all
  score(w, p) { const dx = p[0] - w.glass[0], dy = p[1] - w.glass[1], d = Math.hypot(dx, dy) || 1, f = (dx * w.n[0] + dy * w.n[1]) / d; return f < 0.12 ? -1 : f * 1.2 + 6 / (d + 4) - w.floor * 0.05; }
  // how far you are to the side of a window, in metres; windows side by side in one wall are compared by this, because their views are nearly equal
  side(w, p) { return Math.abs((p[0] - w.glass[0]) * -w.n[1] + (p[1] - w.glass[1]) * w.n[0]); }
  pair(a, b) { return a.floor === b.floor && a.n[0] * b.n[0] + a.n[1] * b.n[1] > 0.98; }
  best(p) { let b = -1, s = -0.99; this.windows.forEach((w, i) => { const q = this.score(w, p); if (q > s) { s = q; b = i; } }); if (b < 0) return b; const f = this.windows[b]; this.windows.forEach((w, i) => { if (this.pair(w, f) && this.score(w, p) > 0 && this.side(w, p) < this.side(this.windows[b], p)) b = i; }); return b; }
  better(b, p) { if (b < 0 || b === this.at) return false; const w = this.windows[b], a = this.windows[this.at]; return this.pair(w, a) ? this.score(a, p) <= 0 || this.side(a, p) - this.side(w, p) > 0.35 * Math.hypot(a.glass[0] - w.glass[0], a.glass[1] - w.glass[1]) : this.score(a, p) <= -1 || this.score(w, p) - this.score(a, p) > 0.12; }
  sit(i) { this.veil = 0; const w = this.windows[i]; this.at = this.goal = i; this.state = 'sit'; this.pos = [...w.seat]; this.face = this.home = Math.atan2(w.n[1], w.n[0]); this.path = null; }
  settle(p) { this.sit(Math.max(0, this.best(p))); }
  // a way through the house: off the sill, across the room, up again. The stairs are out of sight, so another floor just takes longer.
  go(i) {
    const w = this.windows[i], a = this.pos, base = (z) => (z > 2.5 ? 2.6 : 0.02), fa = base(a[2]), fb = base(w.seat[2]), P = [], inn = (s, n, d) => [s[0] - n[0] * d, s[1] - n[1] * d], from = this.at >= 0 ? this.windows[this.at] : null;
    let q = [a[0], a[1]]; if (from && a[2] - fa > 0.12) { q = inn(a, from.n, 1.1); P.push({ hop: 1, to: [...q, fa] }); } const e = inn(w.seat, w.n, w.seat[2] - fb > 0.12 ? 1.1 : 0.01);
    if (fa !== fb) { const c = from ? inn(a, from.n, 1.3) : q, o = inn(w.seat, w.n, 1.3); P.push({ to: [...c, fa] }, { stairs: 1.8, to: [...o, fb] }); } else { const m = inn([(q[0] + e[0]) / 2, (q[1] + e[1]) / 2], w.n, 0.5); if (Math.hypot(q[0] - e[0], q[1] - e[1]) > 2) P.push({ to: [...m, fa] }); }
    P.push({ to: [...e, fb] }); if (w.seat[2] - fb > 0.12) P.push({ hop: 1, to: [...w.seat], face: Math.atan2(w.n[1], w.n[0]) }); this.path = P; this.goal = i; if (this.state === 'sit') this.up = 0.5; this.state = 'go'; this.at = -1; this.leg = null; this.say('to ' + w.name);
  }
  // ---------- real birds (birds.js): how much one of them draws the cat, seen from its window; 0 = not to be seen
  pull(b, w = this.windows[this.at]) {
    if (!w) return 0; const x = b.p[0] - w.glass[0], y = b.p[1] - w.glass[1], z = b.p[2] - w.glass[2], d = Math.hypot(x, y, z), f = x * w.n[0] + y * w.n[1], s = Math.abs(x * -w.n[1] + y * w.n[0]); if (d > 12 || f < -0.03 || s > 0.55 + f * 2.2) return 0;
    return (1.15 - d / 12) * (b.mode === 'fly' || b.act === 'run' ? 1.3 : 1) * (b.p[2] < w.glass[2] ? 1.25 : 1) * (b.landed < 3 ? 1.4 : 1) * (d < 3 ? 1.4 : 1);
  }
  spotBird() { let s = 0, best = null; for (const b of this.flock || []) { const q = this.pull(b) * (0.7 + 0.6 * this.rnd()); if (q > s) { s = q; best = b; } } return best && { b: best, s }; }
  // eyes on this one
  watch(b, t, why) { if (this.mood !== 'bird' || this.prey !== b) this.say('watches ' + b.kind + (why || '')); this.mood = 'bird'; this.prey = b; this.moodT = t; this.gone = 0; this.birds = null; this.calmT = 0; }
  newMood(p) {
    const w = this.windows[this.at], seen = this.score(w, p) > 0, day = this.energy, I = this.interest, was = this.mood, d = Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]), real = this.flock ? this.spotBird() : null; this.prey = null;
    const C = this.nature; this.mood = this.pick({ you: seen ? (0.5 + I * 3.2 + (d < 6 ? 0.8 : 0)) * C.you * (real && d < 14 ? 1 + Math.min(this.ago, 60) / 9 : 1) : 0, sky: 0.75 * C.outside, bird: real ? (was === 'bird' ? 0.45 : 1.3) * (0.8 + 1.2 * real.s) * C.outside * (seen && d < 6 ? 0.8 : 1) : was === 'bird' ? 0.1 : 0.5 * C.outside, trees: 0.95 * C.outside, room: 0.25, wash: was === 'wash' ? 0 : (0.35 + (1 - I) * 0.5) * C.wash, doze: day < 0.45 && I < 0.5 ? 1.6 : 0.04, wander: seen && d < 20 ? 0 : I < 0.45 ? 0.55 : 0.08 });
    this.moodT = { you: 4 + this.rnd() * 7, sky: 3 + this.rnd() * 5, bird: 3.5 + this.rnd() * 3, trees: 3 + this.rnd() * 6, room: 1.5 + this.rnd() * 2, wash: 5 + this.rnd() * 6, doze: 12 + this.rnd() * 20, wander: 0.1 }[this.mood];
    const a = Math.atan2(w.n[1], w.n[0]), o = [w.glass[0], w.glass[1]];
    if (this.mood === 'sky') this.spot = [o[0] + Math.cos(a + (this.rnd() - 0.5) * 1.5) * 30, o[1] + Math.sin(a + (this.rnd() - 0.5) * 1.5) * 30, 14 + this.rnd() * 14];
    if (this.mood === 'trees') { const c = this.trees.filter((t) => { const x = t[0] - o[0], y = t[1] - o[1], r = Math.hypot(x, y); return r < 40 && r > 3 && (x * w.n[0] + y * w.n[1]) / r > 0.35; }); if (c.length) { const t = c[(this.rnd() * c.length) | 0]; this.spot = [t[0], t[1], 2.5 + this.rnd() * 3.5]; } else this.mood = 'sky', this.spot = [o[0] + w.n[0] * 30, o[1] + w.n[1] * 30, 18]; }
    if (this.mood === 'bird' && real) { const was_ = was; this.watch(real.b, 5 + this.rnd() * 9); if (was_ === 'bird') this.moodT *= 0.6; if (this.ago > 25 && seen) this.moodT = Math.min(this.moodT, 5); return; }
    if (this.mood === 'bird') { const s = this.rnd() < 0.5 ? 1 : -1; this.birds = { a: a - s * 0.9, v: s * 1.8 / this.moodT, h: 0.28 + this.rnd() * 0.25 }; }
    if (this.mood === 'room') this.spot = [this.pos[0] - w.n[0] * 0.3 + (this.rnd() - 0.5) * 3, this.pos[1] - w.n[1] * 0.3 + (this.rnd() - 0.5) * 3, this.pos[2] - 0.3];
    if (this.mood !== was) this.say(this.mood);
  }
  update(p, dt) {
    if (this.at < 0 && this.state === 'sit' && !this.outdoors) this.settle(p); if (this.roam && this.roam.step(p, dt)) return this; this.time += dt; const v = this.last ? Math.hypot(p[0] - this.last[0], p[1] - this.last[1]) / Math.max(dt, 1e-4) : 0; this.last = [p[0], p[1]];
    const d = Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]), moving = v > 0.4; this.still = moving ? 0 : this.still + dt;
    this.interest = clamp(this.interest + (moving ? 0.10 * (d < 18 ? 1 : 0.35) : -0.022) * dt, 0.08, 1); this.energy = clamp(this.energy + (this.mood === 'doze' && this.state === 'sit' ? 0.03 : this.state === 'go' ? -0.012 : -0.004) * dt, 0, 1);
    if (this.state === 'go') this.walk(dt); else {
      const eye = this.heed(p, dt), b = this.best(eye); this.moodT -= dt;
      // you moved somewhere it can see better from another window: a cat-like pause, longer when it is less interested
      this.sat = (this.sat ?? 9) + dt; if (this.sat > 2.5 && this.better(b, eye) && this.mood !== 'doze' && !(this.roam && this.roam.next <= 0)) { this.wait += dt * (0.25 + this.interest); if (this.wait > 0.7 * this.nature.slow) { this.wait = 0; this.go(b); if (!this.stare) { this.mood = 'you'; this.moodT = 5; } } } else this.wait = 0;
      if (this.state === 'sit') {
        if (this.mood === 'doze' && moving && d < 9) { this.moodT = Math.min(this.moodT, 0.4); this.mood = 'you'; this.moodT = 6; this.say('wakes up'); }
        if (this.mood !== 'you' && this.mood !== 'doze' && !this.stare && moving && d < 7 && this.rnd() < dt * 0.9) { this.mood = 'you'; this.moodT = 4 + this.rnd() * 4; this.say('notices you'); }
        if (this.flock && !this.stare) this.birdlife(p, dt);
        if (this.moodT <= 0) this.newMood(p);
        if (this.mood === 'wander') { const same = this.windows.map((w, i) => i).filter((i) => i !== this.at); this.go(same[(this.rnd() * same.length) | 0]); this.mood = 'sky'; this.moodT = 0; this.stay = 1; }
      }
    }
    this.aim(p, dt); return this;
  }
  // another cat in the garden! How well it can be seen from a window: 0 = not at all
  sees(w, q) { const x = q[0] - w.glass[0], y = q[1] - w.glass[1], d = Math.hypot(x, y) || 1, f = (x * w.n[0] + y * w.n[1]) / d; return f < 0.15 || d > 13 ? 0 : f * (1.3 - d / 13); }
  // Nearly always it stares at her, and goes to the window that shows her best; but it stays where it is while you are close by and looking in. Gives back whom it follows.
  heed(p, dt) {
    const f = this.friend; this.cool = (this.cool || 0) - dt; if (!f || !f.outdoors || !this.windows[this.at]) { this.stare = 0; return p; } const here = this.sees(this.windows[this.at], f.pos), any = Math.max(...this.windows.map((w) => this.sees(w, f.pos))), held = this.score(this.windows[this.at], p) > 0 && Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]) < 9 && here <= 0;
    if (this.stare > 0) { this.stare = Math.max(0, this.stare - dt); if (any <= 0 || held) this.stare = 0; if (!this.stare) { this.cool = 3 + this.rnd() * 5; this.moodT = 0; this.mate = null; this.ago = 30; } } else if (this.cool <= 0 && any > 0 && !held) { if (this.rnd() < 0.85) { this.stare = 9 + this.rnd() * 16; this.say('stares at the other cat'); } else this.cool = 3; }
    if (!this.stare) return p; if (here > 0) { this.mood = 'cat'; this.mate = f; this.moodT = 1; this.prey = null; } return f.pos;
  }
  // something lands close by: the head snaps round, even away from you or out of a doze. It keeps some time for you in between.
  birdlife(p, dt) {
    this.calmT += dt; const w = this.windows[this.at]; this.ago = this.mood === 'you' ? 0 : this.ago + dt; const due = this.ago > 18 && this.score(w, p) > 0 && Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1]) < 14;  // due = you are there and it has not looked at you for a while
    if (this.mood !== 'wander' && !due) for (const b of this.flock) { const id = b.id * 1e6 + (b.n || 0); if (b.mode !== 'sit' || b.landed > 0.4 || (this.heard ||= {})[b.id] === id) continue; this.heard[b.id] = id; if (b.g !== undefined && Math.hypot(b.p[0] - w.glass[0], b.p[1] - w.glass[1], b.p[2] - w.glass[2]) > 4.5 || !this.pull(b, w)) continue;
      const busy = this.mood === 'bird' && this.prey ? 0.3 : this.mood === 'you' ? (this.calmT > 9 ? 0.4 : 0) : this.mood === 'doze' ? 0.45 : 0.85; if (this.rnd() < busy) { this.watch(b, 4 + this.rnd() * 7, ' landing'); break; } }
    if (this.mood === 'bird' && this.prey) { const s = this.pull(this.prey, w); this.gone = s > 0 ? 0 : (this.gone || 0) + dt; if (this.gone > 1.1) { const o = this.spotBird(); if (o && !due && this.rnd() < 0.5) this.watch(o.b, 3 + this.rnd() * 5); else { this.moodT = 0; this.prey = null; this.say('lost the bird'); } } }
  }
  // turn towards a bearing: gathers speed, slows down again, and the spine bends into the turn
  steer(to, max, dt) { const off = wrap(to - this.face), want = clamp(off * 4.5, -max, max); this.om += clamp(want - this.om, -11 * dt, 11 * dt); let s = this.om * dt; if (Math.abs(off) < 0.004 || Math.abs(s) > Math.abs(off)) { s = off; this.om = 0; } this.face += s; this.bend = near(this.bend, clamp(this.om * 0.25, -0.7, 0.7), Math.min(1, dt * 6)); return s; }
  // turn on the spot, stepping round
  pivot(to, dt) { this.lead = wrap(to - this.face); const tn = this.steer(to, 2.7, dt); this.stride = Math.abs(tn) * 0.38; this.gait = near(this.gait, Math.abs(tn) > 2e-4 ? 0.5 : 0, Math.min(1, dt * 10)); this.turn = near(this.turn, clamp(this.om, -1, 1), Math.min(1, dt * 12)); }
  walk(dt) {
    const L = this.path[0]; if (!L) { const i = this.goal, home = Math.atan2(this.windows[i].n[1], this.windows[i].n[0]); if (Math.abs(wrap(home - this.face)) > 0.015) { this.pivot(home, dt); return; } this.at = i; this.state = 'sit'; this.home = Math.atan2(this.windows[i].n[1], this.windows[i].n[0]); this.pos = [...this.windows[i].seat]; this.gait = 0; this.hop = 0; this.sat = 0; this.say('sits at ' + this.windows[i].name); this.moodT = Math.max(this.moodT, 1); return; }
    this.stride = 0; if (this.up > 0) { this.up -= dt; this.gait = 0; return; } // first stand up
    if (!this.leg) this.leg = { t: 0, from: [...this.pos] }; const g = this.leg, to = L.to, dx = to[0] - g.from[0], dy = to[1] - g.from[1], len = Math.hypot(dx, dy); g.t += dt; let done = false;
    if (L.stairs) { done = g.t > L.stairs; this.hidden = !done; if (done) this.pos = [...to]; }
    else if (L.hop) { // gather, leap, land
      g.pre ??= Math.max(0.42, Math.abs(wrap((L.face ?? Math.atan2(dy, dx)) - this.face)) > 0.1 ? Math.abs(wrap((L.face ?? Math.atan2(dy, dx)) - this.face)) / 2.6 + 0.85 : 0); const pre = g.pre, up = to[2] > g.from[2], D = up ? 0.6 : 0.56, q = clamp((g.t - pre) / D, 0, 1); this.dir = L.face ?? Math.atan2(dy, dx); this.pivot(this.dir, dt); /* the feet step round while turning */ this.crouch = g.t < pre ? Math.sin(clamp((g.t - pre + 0.3) / 0.3, 0, 1) * Math.PI / 2) * (Math.abs(wrap(this.dir - this.face)) < 1.2 ? 1 : 0.4) : Math.max(0, 1 - q * 5);
      // the visible half of the leap stays above the sill: away into the dark room before the drop, and out of the dark on the way up. So the window frame never slices the cat.
      const S = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, sill = up ? to[2] : g.from[2], floor = up ? g.from[2] : to[2], o = up ? 1 - q : q; // o: 0 at the window, 1 on the floor
      const e = up ? 1 - Math.pow(1 - q, 1.35) : Math.pow(q, 1.25), fall = o < 0.5 ? 0 : (o - 0.5) / 0.5; this.pos = [near(g.from[0], to[0], e), near(g.from[1], to[1], e), sill + 0.075 * Math.sin(Math.PI * Math.min(1, o / 0.62)) - (sill - floor) * Math.pow(fall, 1.5)]; if (q <= 0) this.pos[2] = g.from[2]; else if (q >= 1) this.pos[2] = to[2];
      this.veil = S(o, 0.2, 0.56); this.hop = q > 0 && q < 1 ? Math.sin(q * Math.PI) : 0; this.pitch = q > 0 && q < 1 ? (up ? -0.42 * Math.sin(Math.PI * Math.pow(q, 0.7)) : near(-0.2, 0.42, q) * Math.sin(Math.PI * Math.pow(q, 0.8))) : 0;
      if (q >= 1) this.crouch = Math.sin(clamp((g.t - pre - D) / 0.24, 0, 1) * Math.PI) * 0.55; done = g.t > pre + D + 0.24; if (done) { this.hop = 0; this.pitch = 0; this.crouch = 0; }
    } else { const rx = to[0] - this.pos[0], ry = to[1] - this.pos[1], r = Math.hypot(rx, ry), want = Math.atan2(ry, rx), off = wrap(want - this.face); this.lead = off; this.steer(want, 3.4, dt); this.turn = near(this.turn, 0, Math.min(1, dt * 10)); this.speed = near(this.speed, Math.abs(off) > 1 ? 0.25 : Math.min(this.mood === 'you' ? 2.3 : 1.2, 0.45 + r * 2.4), Math.min(1, dt * 5)); const s = Math.min(r, this.speed * dt); if (r > 1e-3) { this.pos[0] += rx / r * s; this.pos[1] += ry / r * s; } this.veil = near(this.veil, this.windows[this.goal].seat[2] - (to[2] > 2.5 ? 2.6 : 0.02) > 0.12 ? 1 : 0, Math.min(1, dt * 5)); this.pos[2] = to[2]; this.gait = near(this.gait, clamp(this.speed / 1.1, 0.35, 1), Math.min(1, dt * 6)); this.crouch = 0; this.stride = s; done = r < 0.03 || len < 0.03; }
    if (done) { this.path.shift(); this.leg = null; this.hidden = false; }
  }
  // seated, only the chest follows, gently
  chest(to, max, dt) { this.tv = near(this.tv || 0, clamp((to - this.twist) * 4, -max, max), Math.min(1, dt * 9)); this.twist += this.tv * dt; }
  // eyes and head: a quick turn, then stillness, the way cats do it
  aim(p, dt) {
    const o = [this.pos[0], this.pos[1], this.pos[2] + 0.33]; let t = null, wash = 0; this.lids = 0; this.pupil = 0.3;
    if (this.state === 'go') t = Math.abs(this.lead || 0) > 0.45 ? null : this.glance || null; else if (this.mood === 'cat' && this.mate) { const q = this.mate.pos; t = [q[0], q[1], q[2] + 0.24]; this.pupil = 0.7; }
    else if (this.mood === 'you') { const w = this.windows[this.at], hi = p.length > 3 && (this.outdoors || w && (p[3] - this.pos[0]) * w.n[0] + (p[4] - this.pos[1]) * w.n[1] > 1); t = hi ? [p[3], p[4], p[2] + 1.6] : [p[0], p[1], 1.6]; this.pupil = this.interest > 0.7 ? 0.65 : 0.35; } else if (this.mood === 'bird' && this.prey) { if (!this.gone) this.mark = [...this.prey.p]; t = this.mark || this.prey.p; this.pupil = 1; } else if (this.mood === 'bird' && this.birds) { const b = this.birds; b.a += b.v * dt; t = [o[0] + Math.cos(b.a) * 20, o[1] + Math.sin(b.a) * 20, o[2] + 20 * (b.h + Math.sin(this.time * 2.7) * 0.05)]; this.pupil = 0.85; } else if (this.mood === 'wash') wash = 1; else if (this.mood !== 'doze') t = this.spot;
    { // hunting: down low, tail tip going, and now and then the teeth chatter at a bird out of reach
      if (this.mood === 'cat' && this.state === 'sit') this.stalk += (0.3 - this.stalk) * Math.min(1, dt * 2); const on = this.state === 'sit' && this.mood === 'bird' && this.prey && !this.gone, near_ = on && Math.hypot(t[0] - o[0], t[1] - o[1], t[2] - o[2]) < 5; if (on || this.mood !== 'cat') this.stalk += ((on ? (near_ ? 1 : 0.6) : 0) - this.stalk) * Math.min(1, dt * (on ? 3.5 : 1.4)); if (on && near_ && this.chat <= 0 && this.rnd() < dt * 0.16) this.chat = 0.8 + this.rnd() * 1.3; this.chat = on ? Math.max(0, this.chat - dt) : 0; this.jaw = this.chat > 0 ? 0.35 + 0.65 * Math.max(0, Math.sin(this.time * 46)) * (Math.sin(this.time * 5.1) > -0.4 ? 1 : 0.2) : 0; }
    let y = this.state === 'go' ? clamp((this.lead || 0) * 0.95, -1.05, 1.05) : 0, q = 0; /* the eyes go round a corner first, then the head, the shoulders and at last the hips */ if (t) { y = wrap(Math.atan2(t[1] - o[1], t[0] - o[0]) - this.face); q = -Math.atan2(t[2] - o[2], Math.hypot(t[0] - o[0], t[1] - o[1])); }
    if (this.state === 'sit') { const body = clamp(wrap((t && this.mood !== 'room' ? Math.atan2(t[1] - o[1], t[0] - o[0]) : this.home) - this.home), -0.5, 0.5); this.face = this.home; this.chest(clamp(body * 0.8, -0.36, 0.36), 0.9, dt); this.bend = near(this.bend, 0, Math.min(1, dt * 6)); this.turn = this.lead = 0; if (!this.outdoors) this.om = 0; } else { this.chest(0, 1.4, dt); }
    if (t) y -= this.twist;
    if (wash) { const c = this.time * 0.9 % TAU; y = 0.55 * Math.sign(Math.sin(this.time * 0.23) || 1); q = 0.75 + Math.sin(this.time * 7.5) * 0.13; this.lids = 0.55 + 0.1 * Math.sin(c); } if (this.mood === 'doze' && this.state === 'sit') { q = 0.28 + Math.sin(this.time * 0.8) * 0.03; this.lids = 1; }
    this.over = clamp(y, -1.9, 1.9) - clamp(y, -1.25, 1.25); y = clamp(y, -1.25, 1.25); q = clamp(q, -0.75, 0.95); const e = Math.hypot(y - this.hy, q - this.hp), fast = wash ? 10 : this.mood === 'bird' ? (this.prey ? 13 : 9) : e > 0.25 ? 7 : 3; const k = 1 - Math.exp(-dt * fast); if (e > (this.prey && this.mood === 'bird' ? 0.012 : 0.03) || wash) { this.hy += (y - this.hy) * k; this.hp += (q - this.hp) * k; }
  }
}
