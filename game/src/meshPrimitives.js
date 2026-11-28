// Gobble Heist - Mesh Primitives & Shared Palette
export class MeshBuilder {
  constructor() { this.verts = []; this.idx = []; }
  static make(fn) { const b = new MeshBuilder(); fn(b); return b.build(); }
  static fromSpecs(specs) { return Object.fromEntries(Object.entries(specs).map(([k, fn]) => [k, MeshBuilder.make(fn)])); }
  vCount() { return this.verts.length / 12; }
  pv(x, y, z, nx, ny, nz, u, v, c, m = 0) { const i = this.vCount(); this.verts.push(x, y, z, ...n3(nx, ny, nz), u, v, ...c, m); return i; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  el(l, col, m = 0, u = 8, v = 6) { for (const a of l) this.addEllipsoid(...a.slice(0, 6), a[8] ?? u, a[9] ?? v, a[6] ?? col, a[7] ?? m); }
  cp(l, col, m = 0, s = 7, h = 2) { for (const a of l) this.addCapsule(...a.slice(0, 8), a[10] ?? s, a[11] ?? h, a[8] ?? col, a[9] ?? m); }
  cy(l, m = 7, s = 7) { for (const a of l) this.addCylinder(...a.slice(0, 8), a[10] ?? s, 1, 1, a[8], a[9] ?? m); }
  sl(l) { for (const s of l) this.addSlab(...s); }
  _loop(rows, cols, fn, flip = false) {
    const base = this.vCount(), st = cols + 1;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) fn(c / cols, r / rows, c, r);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = base + r * st + c, b = a + st;
      flip ? this.quad(a, a + 1, b + 1, b) : this.quad(a, b, b + 1, a + 1);
    }
  }
  _extrude(ax, ay, az, bx, by, bz, rings, sR, color, mat) {
    const { len, t, r, f } = basis(ax, ay, az, bx, by, bz), cf = colFn(color), o = [ax, ay, az], rs = rings(len);
    this._loop(rs.length - 1, sR, (u, v, _j, ir) => {
      const [d, rad, ny, nr] = rs[ir], a = u * TAU, dir = v3(r, cos(a), f, sin(a));
      this.pv(...v3(o, 1, t, d, dir, rad), ...v3(t, ny, dir, nr), u, v, cf(u, v), mat);
    });
    return { t, r, f, o, cf };
  }
  addLathe(prof, segs = 13, color = W, mat = 0, off = [0, 0, 0]) {
    const cf = colFn(color), rows = prof.length;
    this._loop(rows - 1, segs, (u, v, _j, i) => {
      const [r, y] = prof[i], p = prof[max(0, i - 1)], q = prof[min(rows - 1, i + 1)], a = u * TAU, ca = cos(a), sa = sin(a);
      this.pv(r * ca + off[0], y + off[1], r * sa + off[2], (q[1] - p[1]) * ca, p[0] - q[0], (q[1] - p[1]) * sa, u, v, cf(u, v, i), mat);
    });
  }
  addEllipsoid(cx, cy, cz, rx, ry, rz, sU = 10, sV = 7, color = W, mat = 0, warp = null) {
    const cf = colFn(color);
    this._loop(sV, sU, (u, v) => {
      const ph = v * PI, th = u * TAU, lx = sin(ph) * cos(th), ly = cos(ph), lz = sin(ph) * sin(th);
      const p = warp ? warp(lx * rx, ly * ry, lz * rz, u, v) : [lx * rx, ly * ry, lz * rz];
      this.pv(cx + p[0], cy + p[1], cz + p[2], lx / rx, ly / ry, lz / rz, u, v, cf(u, v), mat);
    });
  }
  addCapsule(ax, ay, az, bx, by, bz, rA, rB = rA, sR = 8, sH = 2, color = W, mat = 0) {
    this._extrude(ax, ay, az, bx, by, bz, (len) => {
      const rs = [], q = 0.5236;
      for (let i = 0; i < 3; i++) rs.push([-cos(i * q) * rA, sin(i * q) * rA, -cos(i * q), sin(i * q)]);
      for (let i = 0; i <= sH; i++) rs.push([(i / sH) * len, rA + (rB - rA) * (i / sH), 0, 1]);
      for (let i = 1; i <= 3; i++) rs.push([len + sin(i * q) * rB, cos(i * q) * rB, sin(i * q), cos(i * q)]);
      return rs;
    }, sR, color, mat);
  }
  addFeatherBlade(len, wid, arch = 0.14, curl = 0.18, sL = 5, sW = 3, color = W, mat = 0, xf = null, round = false) {
    const cf = colFn(color), off = xf?.pos || [0, 0, 0], rot = xf?.rot;
    for (const s of [1, -1]) this._loop(sL, sW, (u, v) => {
      const xn = (u - 0.5) * 2, tap = round ? sin(v * 2.64) ** 0.52 * 0.84 + 0.18 * (1 - v) : sin(v ** 0.65 * PI) * (1 - v * 0.25) + 0.14 * (1 - v);
      const rp = rotV(xn * wid * 0.5 * tap, v * len * (round ? 1 - 0.08 * xn * xn * v : 1), (-arch * v * v - curl * v * v * v) * len + ((1 - xn * xn) * 0.03 * len + 0.009) * s, rot, off);
      this.pv(...rp, ...rotV(-xn * 0.25 * s, -0.18 * s, s, rot), u, v, cf(u, v), mat);
    }, s < 0);
  }
  addCylinder(ax, ay, az, bx, by, bz, rA, rB = rA, sR = 9, capA = true, capB = true, color = W, mat = 0) {
    const { t, r, f, o, cf } = this._extrude(ax, ay, az, bx, by, bz, (len) => [[0, rA, 0, 1], [len, rB, 0, 1]], sR, color, mat);
    if (capA && rA > 0) this._cap(o, t, r, f, rA, sR, true, cf(0.5, 0), mat);
    if (capB && rB > 0) this._cap([bx, by, bz], t, r, f, rB, sR, false, cf(0.5, 1), mat);
  }
  _cap(o, t, r, f, rad, sR, flip, col, mat) {
    const n = t.map((v) => (flip ? -v : v)), c = this.pv(...o, ...n, 0.5, 0.5, col, mat), ring = this.vCount();
    for (let j = 0; j <= sR; j++) { const a = (j / sR) * TAU, ca = cos(a), sa = sin(a); this.pv(...v3(o, 1, r, ca * rad, f, sa * rad), ...n, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, col, mat); }
    for (let j = 0; j < sR; j++) this.tri(c, ring + j + (flip ? 1 : 0), ring + j + (flip ? 0 : 1));
  }
  addTorus(cx, cy, cz, majR, minR, sM = 16, sm = 7, color = W, mat = 0, axis = 'y') {
    const cf = colFn(color);
    this._loop(sM, sm, (v, u) => {
      const th = u * TAU, ph = v * TAU, ct = cos(th), st = sin(th), cp = cos(ph), sp = sin(ph), rr = majR + minR * cp;
      let lx = rr * ct, ly = minR * sp, lz = rr * st, nx = cp * ct, ny = sp, nz = cp * st;
      if (axis === 'z') { [ly, lz] = [lz, -ly]; [ny, nz] = [nz, -ny]; }
      this.pv(cx + lx, cy + ly, cz + lz, nx, ny, nz, u, v, cf(u, v), mat);
    });
  }
  addSlab(cx, cy, cz, sx, sy, sz, color = W, mat = 0, bev = 0.03, sX = 1, sZ = 1, rot = null) {
    const cf = colFn(color), h = [sx * 0.5, sy * 0.5, sz * 0.5], b = min(bev, sx * 0.15, sy * 0.15, sz * 0.15), seg = [sX, 1, sZ];
    for (let na = 0; na < 3; na++) for (const ns of [1, -1]) {
      const ua = (na + 1) % 3, va = (na + 2) % 3, n = [0, 0, 0];
      n[na] = ns;
      const rn = rotV(...n, rot);
      this._loop(seg[va], seg[ua], (uu, vv) => {
        const p = [0, 0, 0];
        p[na] = h[na] * ns; p[ua] = (uu - 0.5) * 2 * (h[ua] - b) * -ns; p[va] = (vv - 0.5) * 2 * (h[va] - b);
        this.pv(...rotV(...p, rot, [cx, cy, cz]), ...rn, uu, vv, cf(uu, vv), mat);
      });
    }
  }
  addCone(cx, cy, cz, r, h, sR = 11, color = W, mat = 0, cap = true) {
    this.addLathe([[r, 0], [0.001, h]], sR, color, mat, [cx, cy, cz]);
    if (cap) this._cap([cx, cy, cz], [0, 1, 0], [1, 0, 0], [0, 0, 1], r, sR, true, colFn(color)(0.5, 0), mat);
  }
  build() { return { data: new Float32Array(this.verts), indices: this.vCount() > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) }; }
}

export const PALETTE = Object.freeze({
  chest: [0.44, 0.2, 0.09], crim: [0.68, 0.15, 0.1], cream: [0.98, 0.92, 0.78], amber: [0.9, 0.56, 0.16],
  gold: [0.98, 0.8, 0.22], beak: [1, 0.78, 0.14], watt: [0.98, 0.14, 0.14], dark: [0.09, 0.08, 0.09],
  white: [0.98, 0.98, 0.97], skin: [1, 0.8, 0.64], cheek: [0.9, 0.44, 0.38], plaidR: [0.92, 0.16, 0.16],
  plaidG: [0.12, 0.34, 0.18], denim: [0.16, 0.44, 0.96], leath: [0.26, 0.15, 0.09], straw: [1, 0.86, 0.34],
  steel: [0.82, 0.86, 0.92], brass: [0.88, 0.68, 0.24], hound: [0.4, 0.21, 0.11], espr: [0.16, 0.08, 0.05],
  bark: [0.36, 0.22, 0.13], wal: [0.24, 0.13, 0.08], terra: [0.68, 0.3, 0.2], brick: [0.52, 0.18, 0.13],
  fHot: [1, 0.88, 0.38], fMid: [1, 0.44, 0.1], gravy: [0.32, 0.17, 0.07], kSteel: [0.48, 0.56, 0.66],
  copp: [0.82, 0.46, 0.24], dCrim: [0.46, 0.09, 0.08],
});

const { sin, cos, abs, min, max, hypot, PI } = Math, TAU = 6.283185, W = [1, 1, 1];
const colFn = (c) => (typeof c === 'function' ? c : () => c);
const v3 = (a, sa, b, sb, c = [0, 0, 0], sc = 0) => [0, 1, 2].map((i) => a[i] * sa + b[i] * sb + c[i] * sc);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function n3(x, y, z) { const l = hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
function basis(ax, ay, az, bx, by, bz) {
  const d = [bx - ax, by - ay, bz - az], len = hypot(...d) || 1, t = d.map((v) => v / len);
  const r = n3(...cross(abs(t[1]) < 0.92 ? [0, 1, 0] : [1, 0, 0], t));
  return { len, t, r, f: cross(t, r) };
}
function rotV(x, y, z, r, o = [0, 0, 0]) {
  const p = [x, y, z];
  if (r) for (const [i, a, b] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) if (r[i]) {
    const c = cos(r[i]), s = sin(r[i]);
    [p[a], p[b]] = [p[a] * c - p[b] * s, p[a] * s + p[b] * c];
  }
  return [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
}
