// The birds' minds: blue tits at the feeder and two robins. No graphics in here, so it can be tested on its own.
// Places to sit (`perches`: foot point p, surface direction n, way out o) and the free flights between them (`ways`) were found with rays in the real scene:
// ways[i][j] is the shape of an arc from i to j that touches nothing, or '.' when there is none. A bird only ever flies along those.
const PI = Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), un = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const turn = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = cross(k, v); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };   // v turned about axis k
const LIKE = { tit: { net: 5, chain: 0.8, gutter: 0.7, sill: 1.3, post: 0.9, ground: 0.7, 'roof edge': 0.35, branch: 0.7, hedge: 0.8, basket: 1.6, trough: 1.6, pot: 1.4, lantern: 0.5, 'nest box': 0.4, table: 0.8, pipes: 0.6, log: 0.3 }, robin: { ground: 5, post: 1.5, sill: 1.6, log: 1.6, 'roof edge': 0.15, net: 0.12, branch: 0.35, hedge: 0.5, trough: 1.4, pot: 1.8, table: 1.2, pipes: 1.2, lantern: 0.15, basket: 0.1, gutter: 0.05, chain: 0, 'nest box': 0.1 } };
const STAY = { net: [7, 20], ground: [8, 20], chain: [1.5, 3], sill: [3, 9], trough: [3, 8], basket: [3, 8], pot: [3, 8] };
export class Flock {
  // data: {kinds, ways: arc shapes, groups: [{perches, ways}], links}; who: [[kind, group], ...]
  constructor(data, rnd = Math.random, who = [['tit', 0], ['tit', 0], ['tit', 0], ['tit', 1], ['tit', 1], ['robin', 0], ['robin', 1]]) {
    this.d = data; this.rnd = rnd; this.time = 0; this.you = null; this.still = 9; this.rush = 0; this.visit = 60 + rnd() * 90; this.count = { flights: 0, feeder: 0, fled: 0, back: 0, chases: 0, supplant: 0, visits: 0 };
    this.birds = who.map(([kind, g], id) => { const b = { id, kind, home: g, g, at: -1, to: -1, spot: [0, 0], mode: 'sit', act: 'look', actT: 0.5 + rnd(), stay: 2 + rnd() * 5, landed: 9, landing: 0, scared: 0, hungry: rnd(), yaw: 0, pitch: 0, roll: 0, ty: 0, tp: 0, tr: 0, saccade: 0, tail: 0, tailV: 0, lean: 0, leanTo: 0, open: 0, flap: 0, beat: rnd() * 6, tuck: 0, hopT: 0, p: [0, 0, 0], v: [0, 0, 0], hip: [0, 0, 0], foot: [0, 0, 0], fF: [1, 0, 0], fU: [0, 0, 1], bF: [1, 0, 0], bU: [0, 0, 1], light: [0, 0, 0, 0, 0], blink: 0, K: data.kinds[kind] }; return b; });
    for (const b of this.birds) { const c = this.options(b, true); this.place(b, c.length ? this.pick(c) : 0); }
  }
  pick(c) { let s = 0; for (const [, w] of c) s += w; let r = this.rnd() * s; for (const [i, w] of c) { r -= w; if (r <= 0) return i; } return c[0][0]; }
  P(b, i = b.at) { return this.d.groups[b.g].perches[i]; }
  foot(b, i = b.at, s = b.spot) { const q = this.P(b, i).p; return [q[0] + s[0], q[1] + s[1], q[2]]; }
  dist(p) { let d = this.you ? Math.hypot(p[0] - this.you[0], p[1] - this.you[1], this.you[2]) : 99; for (const c of this.cats || []) if (c.outdoors) d = Math.min(d, Math.hypot(p[0] - c.pos[0], p[1] - c.pos[1]) * 1.25); return d; } // how far the nearest danger is: you, or a cat outdoors
  // how close you may come
  shy(b) { const near = b.kind === 'robin' ? 2 : 3; return near * (this.rush > 0 ? 1.7 : 1) * (this.still > 10 && b.scared <= 0 ? 0.8 : 1); }
  taken(b, i) { const q = this.P(b, i).p; return this.birds.some((o) => { if (o === b || o.g !== b.g) return false; const r = o.at === i || o.to === i ? 1 : 0; const z = o.mode === 'fly' ? this.foot(o, o.to, o.goalSpot) : o.foot; return r || Math.hypot(z[0] - q[0], z[1] - q[1], z[2] - q[2]) < 0.13; }); }
  // where it could go now, and how much it would like to
  options(b, start = false, cover = false) {
    const G = this.d.groups[b.g], W = start ? null : G.ways[b.at], out = [], eaters = this.birds.filter((o) => o !== b && o.g === b.g && (o.to >= 0 ? G.perches[o.to].k === 'net' : o.at >= 0 && G.perches[o.at].k === 'net')).length, bit = b.kind === 'tit' ? 1 : 2;
    G.perches.forEach((q, i) => { if (i === b.at || (W && W[i] === '.') || !(q.s & bit) || this.taken(b, i)) return; const d = this.dist(q.p); if (d < this.shy(b) + 0.9) return; let w = LIKE[b.kind][q.k] ?? 0.4;
      if (q.k === 'net') w *= eaters > 1 ? 0.05 : b.hungry > 0.5 ? 1.6 : 0.15; if (cover) w = (q.c ? 3 : 0.15) * Math.min(d, 9); else { if (b.scared > 0) w *= q.c ? 3 : d < 7 ? 0.02 : 0.5; if (W) { const l = len(sub(q.p, this.foot(b))); w *= b.kind === 'robin' ? 1.6 / (1 + l * 0.35) : 1.2 / (1 + l * 0.10); } } if (w > 0) out.push([i, w]); }); return out;
  }
  // how a bird stands on a perch: forward and up of its feet. psi = which way round on a net (0 = head up, pi = upside down)
  stance(b, i, face) { const q = this.P(b, i), n = q.n; if (q.k !== 'net' && q.k !== 'chain') return [[Math.cos(face), Math.sin(face), 0], [0, 0, 1]]; const up = un(sub([0, 0, 1], n.map((v) => v * n[2]))), sd = cross(n, up), h = un(add(up.map((v) => v * Math.cos(face)), sd, Math.sin(face))), f = un(add(h.map((v) => v * 0.9), n, 0.28)); return [f, un(sub(n, f.map((v) => v * dot(n, f))))]; }
  facing(b, i) { const q = this.P(b, i); if (q.k === 'net') return this.rnd() < 0.22 || q.n[2] < -0.3 ? PI * (0.75 + 0.5 * this.rnd()) : (this.rnd() - 0.5) * 2.4; if (q.k === 'chain') return (this.rnd() - 0.5) * 0.8; if (q.f) return Math.atan2(q.f[1], q.f[0]) + (this.rnd() - 0.5) * 1.1 + (q.k === 'sill' && this.rnd() < 0.5 ? PI : 0); return this.rnd() * 2 * PI - PI; }
  place(b, i) { b.at = i; b.to = -1; b.mode = 'sit'; b.spot = [0, 0]; b.face = this.facing(b, i); b.landed = 9; const [f, u] = this.stance(b, i, b.face); b.fF = f; b.fU = u; b.foot = this.foot(b); this.pose(b, 0); b.light = [b.g, i, b.g, i, 0]; }
  // the arc, the same as the one that was tested
  arc(b, u) { const F = b.fly, v = 1 - u; let p = [0, 0, 0]; const k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; for (let i = 0; i < 4; i++) p = add(p, F.c[i], k[i]); return p; }
  go(b, i, why = '', link = null) {
    const A = this.P(b), g1 = link ? link.g : b.g, B = this.d.groups[g1].perches[i], way = this.d.ways[link ? link.w : +this.d.groups[b.g].ways[b.at][i]], goalSpot = B.r > 0.2 ? [(this.rnd() - 0.5) * 0.3, (this.rnd() - 0.5) * 0.3] : [0, 0], s0 = [b.spot[0], b.spot[1], 0], s1 = [goalSpot[0], goalSpot[1], 0];
    const p0 = add(A.p, A.n, 0.035), p1 = add(B.p, B.n, 0.035), D = sub(p1, p0), d = len(D), side = un([-D[1], D[0], 0]).map((v) => v * way[1] * d), k = Math.min(0.45, d * 0.35), up = [0, 0, way[0] * d], c0 = add(add(add(add(p0, A.o, k), D, 0.15), side), up), c1 = add(add(add(add(p1, B.o, k), D, -0.15), side), up);
    b.goalSpot = goalSpot; const c = [add(p0, s0), add(c0, s0), add(c1, s1), add(p1, s1)]; let L = 0, last = c[0]; const along = [0]; b.fly = { c }; for (let j = 1; j <= 24; j++) { const q = this.arc(b, j / 24); L += len(sub(q, last)); last = q; along.push(L); }
    const face = this.facing({ g: g1, at: i, kind: b.kind }, i), old = b.g; b.g = g1; const st = this.stance(b, i, face); b.g = old; b.fly = { c, L, along, t: 0, T: 0.16 + L / ((b.kind === 'tit' ? 5.0 : 5.4) + L * 0.09) + 0.32 * Math.min(1, L), face, st, from: { hip: [...b.hip], bF: [...b.bF], bU: [...b.bU] }, g1, link, off: this.rnd() * 6, small: L < 0.5 };
    b.mode = 'fly'; b.to = i; b.why = why; b.pushed = null; b.light = [b.g, b.at, g1, i, 0]; if (link) { b.g = g1; b.at = -1; } this.count.flights++;
  }
  flee(b) { let c = this.options(b, false, true); if (!c.length) c = this.d.groups[b.g].perches.map((q, i) => [i, this.dist(q.p) ** 2]).filter(([i, d]) => i !== b.at && this.d.groups[b.g].ways[b.at][i] !== '.' && d > this.dist(b.foot) ** 2 * 0.8 + 1); if (!c.length) return false; b.scared = 11 + this.rnd() * 13; this.count.fled++; b.away = true; this.go(b, this.pick(c), 'flee'); return true; }
  look(b, y, p, r = 0) { b.ty = clamp(y, -1.9, 1.9); b.tp = clamp(p, -1.1, 1.2); b.tr = r; }
  // what to do next while it stays
  newAct(b) {
    const k = this.P(b).k, r = this.rnd(), robin = b.kind === 'robin'; b.t = 0; b.leanTo = 0;
    if (k === 'net') { b.act = r < 0.68 ? 'peck' : r < 0.86 ? 'look' : r < 0.93 ? 'preen' : 'shift'; } else if (k === 'ground') { b.act = robin ? (r < 0.42 ? 'run' : r < 0.60 ? 'bob' : r < 0.84 ? 'peck' : 'look') : r < 0.45 ? 'peck' : r < 0.75 ? 'run' : 'look'; } else if (/trough|basket|pot|table|log/.test(k)) b.act = r < 0.35 ? 'peck' : r < 0.6 ? 'look' : r < 0.75 ? (robin ? 'bob' : 'preen') : 'turn'; else b.act = r < 0.5 ? 'look' : r < 0.68 ? 'preen' : r < 0.82 && robin ? 'bob' : 'turn';
    b.actT = { peck: 0.7 + this.rnd() * 1.6, look: 0.8 + this.rnd() * 2, preen: 1.2 + this.rnd() * 2, run: 3, bob: 0.9 + this.rnd(), turn: 0.35, shift: 0.3 }[b.act];
    if (b.act === 'run') { const q = this.P(b), a = this.rnd() * 2 * PI, l = q.r * Math.sqrt(this.rnd()), to = [Math.cos(a) * l, Math.sin(a) * l]; if (Math.hypot(to[0] - b.spot[0], to[1] - b.spot[1]) < 0.06 || this.dist(add(q.p, [...to, 0])) < this.shy(b) + 0.3) { b.act = 'look'; b.actT = 1; } else b.run = to; }
    if (b.act === 'turn' || b.act === 'shift') { const q = this.P(b); b.turnTo = q.k === 'net' || q.k === 'chain' ? clamp(b.face + (this.rnd() - 0.5) * 1.4, -PI * 1.25, PI * 1.25) : q.f ? this.facing(b, b.at) : b.face + (this.rnd() - 0.5) * 3; }
  }
  update(dt, you, speed) {
    this.time += dt; if (you) { const v = speed ?? (this.you ? Math.hypot(you[0] - this.you[0], you[1] - this.you[1]) / Math.max(dt, 1e-4) : 0); this.still = v > 0.3 ? 0 : this.still + dt; this.rush = v > 3 && v < 12 ? 0.6 : Math.max(0, this.rush - dt); this.you = [you[0], you[1], you[2] || 0]; }
    // now and then one robin looks in on the other one's garden, and is seen off
    const R = this.birds.filter((b) => b.kind === 'robin'); this.visit -= dt; if (this.visit < 0 && R.length > 1) { this.visit = 80 + this.rnd() * 120; const b = R[(this.rnd() * 2) | 0]; if (b.g === b.home) b.trip = 1; }
    for (const b of this.birds) this.one(b, dt); return this;
  }
  one(b, dt) {
    b.landed += dt; b.scared = Math.max(0, b.scared - (this.still > 2 || this.dist(b.foot) > 9 ? dt : dt * 0.3)); b.hungry = clamp(b.hungry + dt * 0.02, 0, 1); const was = b.p;
    if (b.mode === 'fly') this.wing(b, dt); else {
      const q = this.P(b); if (this.dist(b.foot) < this.shy(b) && this.flee(b)) return; b.stay -= dt; b.t = (b.t || 0) + dt; b.actT -= dt; b.open += (0 - b.open) * Math.min(1, dt * 18);
      const rival = b.kind === 'robin' && this.birds.find((o) => o !== b && o.kind === 'robin' && o.g === b.g);
      if (rival && b.g !== b.home) { if (len(sub(rival.foot, b.foot)) < 1.6 || b.stay < -14) b.trip = 1; } else if (rival && rival.mode === 'sit' && b.landed > 1.2 && b.g === b.home) { const c = this.options(b).map(([i]) => [i, len(sub(this.P(b, i).p, rival.foot))]).filter(([, d]) => d < 1.5 && d > 0.15).sort((x, y) => x[1] - y[1]); if (c.length) { this.count.chases++; this.go(b, c[0][0], 'chase'); return; } b.stay = Math.min(b.stay, 1); }
      if (b.trip && this.d.links) { const L = this.d.links.filter((l) => l[0] === b.g && l[1] === b.at); if (L.length) { const l = L[(this.rnd() * L.length) | 0]; if (!this.taken({ ...b, g: l[2], at: -1 }, l[3]) && this.dist(this.d.groups[l[2]].perches[l[3]].p) > 4) { b.trip = 0; this.count.visits++; b.stay = 4; this.go(b, l[3], 'visit', { g: l[2], w: l[4] }); return; } } else if (b.stay > 1.5) b.stay = 0.5; }
      if (b.stay <= 0 && b.act !== 'run') { let c = this.options(b); if (b.trip) { const s = new Set((this.d.links || []).filter((l) => l[0] === b.g).map((l) => l[1])), z = c.filter(([i]) => s.has(i)); if (z.length) c = z; } if (c.length) {
        // a hungry tit may push another one off the feeder, and sometimes the two fly after each other
        const G = this.d.groups[b.g], prey = b.kind === 'tit' && b.hungry > 0.4 && this.rnd() < 0.22 && this.birds.find((o) => o !== b && o.g === b.g && o.kind === 'tit' && o.mode === 'sit' && o.landed > 3 && G.ways[b.at][o.at] !== '.' && this.dist(o.foot) > this.shy(b) + 0.9);
        if (prey) { const i = prey.at, e = this.options(prey).filter(([j]) => j !== b.at); if (e.length) { this.count.supplant++; this.go(b, i, 'push'); b.after = this.rnd() < 0.5 ? prey : null; prey.pushed = { i: this.pick(e), t: Math.max(0.05, b.fly.T - 0.28) }; return; } }
        this.go(b, this.pick(c), ''); return; } b.stay = 1.5; }
      if (b.pushed) { b.pushed.t -= dt; if (b.pushed.t <= 0) { const i = b.pushed.i; b.pushed = null; let c = this.taken(b, i) ? this.options(b) : [[i, 1]]; if (c.length) { this.go(b, this.pick(c), 'pushed'); return; } } }
      if (b.after && b.after.mode === 'fly' && b.landed > 0.15) { const o = b.after, z = this.P(o, o.to).p; b.after = null; if (o.g === b.g) { const c = this.options(b).map(([i]) => [i, len(sub(this.P(b, i).p, z))]).filter(([, d]) => d < 2.5).sort((x, y) => x[1] - y[1]); if (c.length) { this.count.chases++; this.go(b, c[0][0], 'chase'); return; } } }
      if (b.actT <= 0) this.newAct(b); this.behave(b, q, dt); this.pose(b, dt);
    }
    b.v = [(b.p[0] - was[0]) / dt, (b.p[1] - was[1]) / dt, (b.p[2] - was[2]) / dt];
    // the head: quick jerks, then quite still
    const k = 1 - Math.exp(-dt * (b.act === 'peck' && b.mode === 'sit' ? 38 : 30)); b.yaw += (b.ty - b.yaw) * k; b.pitch += (b.tp - b.pitch) * k; b.roll += (b.tr - b.roll) * k; b.lean += (b.leanTo - b.lean) * (1 - Math.exp(-dt * 14)); b.tailV += ((0 - b.tail) * 220 - b.tailV * 16) * dt; b.tail += b.tailV * dt;
  }
  behave(b, q, dt) {
    const net = q.k === 'net' || q.k === 'chain', robin = b.kind === 'robin'; b.saccade -= dt; b.crouch = 0; b.puff = 0; b.lift = 0;
    if (b.act === 'peck') { const c = (b.t * (robin ? 2.2 : 3.6)) % 1, down = c < 0.32 ? Math.sin(c / 0.32 * PI) : 0; b.leanTo = net ? 0.10 + down * 0.10 : robin ? (down > 0.2 ? 1.05 : 0.35) : down > 0.2 ? 0.95 : 0.5; this.look(b, net ? 0.15 * Math.sin(b.t * 2) : 0, net ? 0.35 + down * 0.55 : down > 0.2 ? 0.75 : -0.1, 0); b.crouch = net ? 0 : 0.35 * (robin ? 0.8 : 1); if (c > 0.75 && b.saccade < 0) { b.saccade = 0.5; } }
    else if (b.act === 'preen') { const s = b.side ??= 1; if (b.t < dt * 2) b.side = this.rnd() < 0.5 ? 1 : -1; this.look(b, s * 1.75, 0.5 + 0.16 * Math.sin(b.t * 26), s * 0.35); b.puff = 1; b.leanTo = 0.05; }
    else if (b.act === 'run') { // both feet together, a row of little hops
      const dx = b.run[0] - b.spot[0], dy = b.run[1] - b.spot[1], r = Math.hypot(dx, dy), want = Math.atan2(dy, dx), off = wrap(want - b.face); b.face += clamp(off, -14 * dt, 14 * dt); if (Math.abs(off) < 0.5) { const st = robin ? 0.085 : 0.06, T = robin ? 0.115 : 0.13; b.hopT += dt / T; const s = Math.min(r, st / T * dt); b.spot = [b.spot[0] + dx / (r || 1) * s, b.spot[1] + dy / (r || 1) * s]; b.lift = Math.abs(Math.sin(b.hopT * PI)) * (robin ? 0.012 : 0.010); } this.look(b, 0, 0.05); b.leanTo = 0.22; if (r < 0.012) { b.act = robin && this.rnd() < 0.6 ? 'bob' : 'look'; b.t = 0; b.actT = 0.7 + this.rnd() * 1.6; b.hopT = 0; } }
    else if (b.act === 'bob') { if (b.t < dt * 1.5 || (b.t % 0.75) < dt) { b.tailV = 7; b.flick = 0.14; } b.leanTo = -0.10; b.crouch = 0.5 * Math.max(0, Math.sin((b.t % 0.75) * 9)) * ((b.t % 0.75) < 0.35 ? 1 : 0); this.scan(b, robin); }
    else if (b.act === 'turn' || b.act === 'shift') { const o = net ? b.turnTo - b.face : wrap(b.turnTo - b.face); b.face += clamp(o, -11 * dt, 11 * dt); b.lift = net ? 0 : Math.sin(clamp(b.t / 0.3, 0, 1) * PI) * 0.008; b.flick = net ? 0.1 : b.flick; }
    else this.scan(b, robin);
    if (b.flick > 0) { b.flick -= dt; b.open = Math.max(b.open, 0.16); }
  }
  scan(b, robin) { if (b.saccade < 0) { b.saccade = 0.25 + this.rnd() * (robin ? 1.1 : 0.7); let y = (this.rnd() - 0.5) * 2.4, p = (this.rnd() - 0.45) * 0.6, r = this.rnd() < (robin ? 0.35 : 0.2) ? (this.rnd() - 0.5) * 0.9 : 0; if (this.dist(b.foot) < 7 && this.rnd() < 0.5) { const h = Math.atan2(b.bF[1], b.bF[0]); y = clamp(wrap(Math.atan2(this.you[1] - b.foot[1], this.you[0] - b.foot[0]) - h), -1.6, 1.6); p = -0.15; } this.look(b, y, p, r); } }
  // standing: feet on the spot, the body over them, bowing about the hips
  pose(b, dt) {
    const [f, u] = this.stance(b, b.at, b.face), K = b.K, q = this.P(b), net = q.k === 'net' || q.k === 'chain', s = 0.001; b.fF = f; b.fU = u; b.foot = add(this.foot(b), [0, 0, 1], net ? 0 : b.lift || 0); b.tuck = Math.max(0, b.tuck - dt * 9);
    const sd = cross(u, f), l = b.lean; b.bF = turn(f, sd, l); b.bU = turn(u, sd, l); const h = K.hip[2] * s * (1 - 0.32 * (b.crouch || 0) - (net ? 0.12 : 0)); b.hip = add(add(b.foot, u, h), f, K.hip[0] * s); b.p = add(b.hip, u, 0.01); b.tailLift = net ? -0.05 : q.k === 'ground' ? 0.42 : 0.1; b.light[4] = 1;
  }
  wing(b, dt) {
    const F = b.fly; F.t += dt; const x = clamp(F.t / F.T, 0, 1), a = 0.16, u = x < a ? x * x / (2 * a) / (1 - a) : x > 1 - a ? 1 - (1 - x) ** 2 / (2 * a) / (1 - a) : (x - a / 2) / (1 - a);   // gathers speed, brakes before landing
    const at = (s) => { const z = clamp(s, 0, 1) * F.L, A = F.along; let j = 1; while (j < 24 && A[j] < z) j++; return this.arc(b, (j - 1 + (z - A[j - 1]) / (A[j] - A[j - 1] || 1)) / 24); };   // even speed along the arc
    let p = at(u); const q = at(u + 0.02), pr = at(u - 0.02), dir = un(sub(q, pr)), away = ss(0, 0.16, u), near = ss(0.80, 1, u);
    // bounding: a burst of wingbeats lifts it, then it folds its wings and drops a little
    const T = 0.52, c = ((F.t + F.off) % T) / T, free = F.T > 0.9 ? ss(0.22, 0.32, u) * (1 - ss(0.62, 0.72, u)) : 0, shut = c > 0.62 ? 1 : 0; p = [p[0], p[1], p[2] + free * 0.045 * Math.sin((c - 0.3) * 2 * PI)];
    b.beat += dt * 2 * PI * (b.kind === 'tit' ? 15 : 12.5) * (F.small ? 1.15 : 1); const want = free > 0.5 && shut ? 0 : 1; b.open += (want - b.open) * Math.min(1, dt * 26); if (u > 0.985) b.open *= 0.8; b.flap = 0.25 + 0.95 * Math.sin(b.beat); b.act = 'fly';
    const flat = un([dir[0], dir[1], clamp(dir[2], -0.75, 0.75)]), hz = un([dir[0] || 1e-3, dir[1], 0]), sd = un(cross([0, 0, 1], hz)), flare = near * 0.75 + (1 - away) * 0.35, ax = turn(flat, sd, (b.K.pitch - 0.12) * 1 - flare), up = un(cross(ax, sd)), st = F.st;
    const k0 = 1 - away, k1 = ss(0.86, 1, u); let f = un(mix(ax, st[0], k1)); if (k0 > 0) f = un(mix(f, F.from.bF, k0)); let U = un(mix(up, st[1], k1)); if (k0 > 0) U = un(mix(U, F.from.bU, k0)); U = un(sub(U, f.map((v) => v * dot(U, f)))); b.bF = f; b.bU = U; b.fF = f; b.fU = U;
    const h1 = this.landHip(b, F), a0 = F.c[0], a1 = F.c[3]; b.hip = add(add(p, sub(F.from.hip, a0), 1 - away), sub(h1, a1), ss(0.7, 1, u)); { const lo = Math.min(F.c[0][2], F.c[3][2], 0.02) + 0.012; if (b.hip[2] < lo) b.hip[2] = lo; } b.p = [...b.hip]; b.tuck = ss(0, 0.12, u) * (1 - ss(0.78, 0.95, u)); b.foot = sub(sub(b.hip, U.map((v) => v * b.K.hip[2] * 0.001)), f.map((v) => v * b.K.hip[0] * 0.001)); b.tailLift = 0.1 - 0.5 * near + (b.why === 'x' ? 0 : 0); b.lean = b.leanTo = 0; b.light[4] = u; b.flick = 0;
    const lvl = Math.asin(clamp(f[2], -1, 1)); this.look(b, 0, clamp(lvl + 0.05, -0.9, 0.9)); b.tp = clamp(lvl - Math.asin(clamp(dir[2], -1, 1)) * 0.5 * (1 - near), -0.9, 1); b.landing = near;
    if (x >= 1) { b.at = b.to; b.to = -1; b.mode = 'sit'; b.spot = b.goalSpot; b.face = F.face; b.landed = 0; b.n = (b.n || 0) + 1; b.open = 0.3; const k = this.P(b).k, s = STAY[k] || [3, 10]; b.stay = s[0] + this.rnd() * (s[1] - s[0]); if (b.why === 'flee') b.stay = 5 + this.rnd() * 6; if (b.scared > 0) b.stay += 1; if (k === 'net') { this.count.feeder++; b.hungry = Math.max(0, b.hungry - 0.6); } if (b.away && b.scared <= 0 && this.dist(b.foot) < 9) { b.away = false; this.count.back++; } b.act = 'look'; b.actT = 0.4 + this.rnd() * 0.5; b.tailV = 5; b.light = [b.g, b.at, b.g, b.at, 1]; this.pose(b, dt); b.tuck = 0; }
  }
  landHip(b, F) { const q = this.d.groups[F.g1].perches[b.to], net = q.k === 'net' || q.k === 'chain', [f, u] = F.st; return add(add([q.p[0] + b.goalSpot[0], q.p[1] + b.goalSpot[1], q.p[2]], u, b.K.hip[2] * 0.001 * (net ? 0.88 : 1)), f, b.K.hip[0] * 0.001); }
}
