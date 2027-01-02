// The roofs of the big house: where you may stand, how high it is there, and the way up and down the ladder. No graphics in here.
const ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class RoofMap {
  constructor(r) { Object.assign(this, r); const s = atob(r.data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); this.g = new Uint16Array(b.buffer); }
  at(i, j) { return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.g[j * this.w + i]; }
  // height of the roof in metres, smooth between the measured points
  height(p) {
    const u = (p[0] - this.x0) / this.st, v = (p[1] - this.y0) / this.st, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; let s = 0, k = 0;
    for (const [q, w] of [[this.at(i, j), (1 - a) * (1 - b)], [this.at(i + 1, j), a * (1 - b)], [this.at(i, j + 1), (1 - a) * b], [this.at(i + 1, j + 1), a * b]]) { const h = q & 1023; if (h) { s += h * w; k += w; } } return k ? s / k / 100 : 0;
  }
  allowed(p) { return this.at(Math.round((p[0] - this.x0) / this.st), Math.round((p[1] - this.y0) / this.st)) > 32767; }
  // how steep it is in the direction you walk: + is uphill
  slope(p, dx, dy) { const l = Math.hypot(dx, dy); if (l < 1e-6) return 0; const x = dx / l * 0.2, y = dy / l * 0.2, a = this.height([p[0] + x, p[1] + y]), b = this.height([p[0] - x, p[1] - y]); return a && b ? clamp((a - b) / 0.4, -2, 2) : 0; }
  // walk by (dx,dy); at an edge, a dormer or the chimney you slide along it instead of falling
  move(p, dx, dy) {
    const l = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(l / 0.05)); let cur = [p[0], p[1]]; if (l < 1e-9) return cur;
    for (let k = 0; k < n; k++) { let hit = null; for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35]) { const c = Math.cos(t), s = Math.sin(t), m = c / n, q = [cur[0] + (dx * c - dy * s) * m, cur[1] + (dx * s + dy * c) * m]; if (this.allowed(q)) { hit = q; break; } } if (!hit) break; cur = hit; }
    return cur;
  }
}
// One trip on the ladder. step(dt) gives where you are; up: walk to the foot, climb rung by rung, step over the gutter. Down is the same backwards, facing the roof, as people do.
export class Climb {
  constructor(L, roof, from, yaw, up) {
    this.up = up; this.face = L.face * Math.PI / 180; this.yaw = yaw; this.t = 0; this.leg = 0; this.done = false; const hOn = roof.height(L.on), F = [...L.foot, 0], T = [...L.top, L.rise], O = [...L.on, hOn], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const S = [from[0], from[1], up ? 0 : roof.height(from)];
    this.legs = up ? [[S, F, Math.max(0.7, dist(S, F) / 1.3)], [F, T, 3.1, 1], [T, O, 1.5, 2]] : [[S, O, Math.max(1.1, dist(S, O) / 1.1)], [O, T, 1.7, 2], [T, F, 2.9, 1]]; this.p = S; this.roll = 0; this.move = 0;
  }
  // nothing in the way between you and the foot of the ladder
  static free(map, p, q) { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.1) || 1; for (let i = 0; i <= n; i++) if (!map.allowed([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n], 0.12)) return false; return true; }
  step(dt) {
    const [a, b, T, kind] = this.legs[this.leg]; this.t = Math.min(T, this.t + dt); const s = this.t / T; let u = ease(s), lift = 0; this.roll = 0;
    if (kind === 1) { const n = 6, w = 2 * Math.PI * n; u = ease(s) * 0.35 + s * 0.65; u -= Math.sin(w * u) / w * 0.72; this.roll = Math.sin(Math.PI * n * u) * 0.011 * Math.sin(Math.PI * s); }   // rung by rung, weight from foot to foot
    if (kind === 2) { lift = Math.sin(Math.PI * u) * 0.10; }
    const q = a.map((v, i) => v + (b[i] - v) * u); q[2] += lift; if (kind === 2) q[2] = this.up ? a[2] + (b[2] - a[2]) * ease(clamp(s * 1.25, 0, 1)) + lift : b[2] + (a[2] - b[2]) * ease(clamp((1 - s) * 1.25, 0, 1)) + lift;
    this.move = Math.hypot(q[0] - this.p[0], q[1] - this.p[1]); this.p = q; this.turning = this.leg === 0 || kind === 2;
    if (this.turning) this.yaw = this.face; if (this.t >= T) { this.t = 0; if (++this.leg >= this.legs.length) this.done = true; } return q;
  }
}
