// Gobble Heist: Hearth & Harvest — Procedural Sculpted 3D Mesh Library
// Vertex format: 12 floats [x, y, z, nx, ny, nz, u, v, r, g, b, matId]
const n3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const colFn = (c) => (typeof c === 'function' ? c : () => c);
function basis(ax, ay, az, bx, by, bz) {
  const [tx, ty, tz] = n3(bx - ax, by - ay, bz - az), len = Math.hypot(bx - ax, by - ay, bz - az) || 1;
  const up = Math.abs(ty) < 0.92 ? [0, 1, 0] : [1, 0, 0];
  const [rx, ry, rz] = n3(up[1] * tz - up[2] * ty, up[2] * tx - up[0] * tz, up[0] * ty - up[1] * tx);
  return { len, t: [tx, ty, tz], r: [rx, ry, rz], f: [ty * rz - tz * ry, tz * rx - tx * rz, tx * ry - ty * rx] };
}
function rotV(x, y, z, rx, ry, rz) {
  if (rx) { const c = Math.cos(rx), s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; }
  if (ry) { const c = Math.cos(ry), s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; }
  if (rz) { const c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; }
  return [x, y, z];
}

export class MeshBuilder {
  constructor() { this.verts = []; this.idx = []; }
  vCount() { return this.verts.length / 12; }
  pv(x, y, z, nx, ny, nz, u, v, c, m = 0) {
    const n = n3(nx, ny, nz), i = this.vCount();
    this.verts.push(x, y, z, n[0], n[1], n[2], u, v, c[0], c[1], c[2], m);
    return i;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  _grid(base, rows, cols, flip = false) {
    const st = cols + 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = base + r * st + c, b = a + st;
      flip ? this.quad(a, a + 1, b + 1, b) : this.quad(a, b, b + 1, a + 1);
    }
  }
  addLathe(prof, segs = 13, color = [1, 1, 1], mat = 0, off = [0, 0, 0], rot = [0, 0, 0]) {
    const base = this.vCount(), cf = colFn(color), rows = prof.length;
    for (let i = 0; i < rows; i++) {
      const [r, y] = prof[i], p = prof[Math.max(0, i - 1)], q = prof[Math.min(rows - 1, i + 1)];
      const dr = q[0] - p[0], dy = q[1] - p[1], v = i / Math.max(1, rows - 1);
      for (let j = 0; j <= segs; j++) {
        const u = j / segs, a = u * 6.283185, ca = Math.cos(a), sa = Math.sin(a);
        const rp = rotV(r * ca, y, r * sa, rot[0], rot[1], rot[2]), rn = rotV(dy * ca, -dr, dy * sa, rot[0], rot[1], rot[2]);
        this.pv(rp[0] + off[0], rp[1] + off[1], rp[2] + off[2], rn[0], rn[1], rn[2], u, v, cf(u, v, i), mat);
      }
    }
    this._grid(base, rows - 1, segs);
  }
  addEllipsoid(cx, cy, cz, rx, ry, rz, sU = 10, sV = 7, color = [1, 1, 1], mat = 0, warp = null) {
    const base = this.vCount(), cf = colFn(color);
    for (let iv = 0; iv <= sV; iv++) {
      const v = iv / sV, ph = v * Math.PI, sp = Math.sin(ph), cp = Math.cos(ph);
      for (let iu = 0; iu <= sU; iu++) {
        const u = iu / sU, th = u * 6.283185, lx = sp * Math.cos(th), ly = cp, lz = sp * Math.sin(th);
        let x = lx * rx, y = ly * ry, z = lz * rz;
        if (warp) [x, y, z] = warp(x, y, z, u, v);
        this.pv(cx + x, cy + y, cz + z, lx / (rx || 1), ly / (ry || 1), lz / (rz || 1), u, v, cf(u, v), mat);
      }
    }
    this._grid(base, sV, sU);
  }
  addCapsule(ax, ay, az, bx, by, bz, rA, rB = rA, sR = 8, sH = 2, color = [1, 1, 1], mat = 0) {
    const { len, t, r, f } = basis(ax, ay, az, bx, by, bz), cf = colFn(color), base = this.vCount(), rings = [];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 1.5708; rings.push([-Math.cos(a) * rA, Math.sin(a) * rA, -Math.cos(a), Math.sin(a)]); }
    for (let i = 0; i <= sH; i++) { const s = i / sH; rings.push([s * len, rA + (rB - rA) * s, 0, 1]); }
    for (let i = 1; i <= 3; i++) { const a = (i / 3) * 1.5708; rings.push([len + Math.sin(a) * rB, Math.cos(a) * rB, Math.sin(a), Math.cos(a)]); }
    for (let ir = 0; ir < rings.length; ir++) {
      const [d, rad, ny, nr] = rings[ir], v = ir / (rings.length - 1);
      for (let j = 0; j <= sR; j++) {
        const u = j / sR, a = u * 6.283185, ca = Math.cos(a), sa = Math.sin(a);
        const vx = r[0] * ca + f[0] * sa, vy = r[1] * ca + f[1] * sa, vz = r[2] * ca + f[2] * sa;
        this.pv(ax + t[0] * d + vx * rad, ay + t[1] * d + vy * rad, az + t[2] * d + vz * rad, t[0] * ny + vx * nr, t[1] * ny + vy * nr, t[2] * ny + vz * nr, u, v, cf(u, v), mat);
      }
    }
    this._grid(base, rings.length - 1, sR);
  }
  addFeatherBlade(len, wid, arch = 0.14, curl = 0.18, sL = 5, sW = 3, color = [0.7, 0.3, 0.1], mat = 0, xf = null, round = false) {
    const base = this.vCount(), cf = colFn(color), off = xf?.pos || [0, 0, 0], rot = xf?.rot || [0, 0, 0];
    for (const s of [1, -1]) for (let il = 0; il <= sL; il++) {
      const v = il / sL, yB = v * len, zB = (-arch * v * v - curl * v * v * v) * len;
      const tap = round ? Math.sin(v * 2.64) ** 0.52 * 0.84 + 0.18 * (1 - v) : Math.sin(v ** 0.65 * Math.PI) * (1 - v * 0.25) + 0.14 * (1 - v);
      for (let iw = 0; iw <= sW; iw++) {
        const u = iw / sW, xn = (u - 0.5) * 2, cam = (1 - xn * xn) * 0.03 * len, yP = round ? yB - 0.08 * xn * xn * v * v * len : yB;
        const rp = rotV(xn * wid * 0.5 * tap, yP, zB + (cam + 0.009) * s, ...rot), rn = rotV(-xn * 0.25 * s, -0.18 * s, s, ...rot);
        this.pv(rp[0] + off[0], rp[1] + off[1], rp[2] + off[2], ...rn, u, v, cf(u, v), mat);
      }
    }
    this._grid(base, sL, sW, false); this._grid(base + (sL + 1) * (sW + 1), sL, sW, true);
  }
  addCylinder(ax, ay, az, bx, by, bz, rA, rB = rA, sR = 9, capA = true, capB = true, color = [1, 1, 1], mat = 0) {
    const { len, t, r, f } = basis(ax, ay, az, bx, by, bz), cf = colFn(color), base = this.vCount();
    for (let i = 0; i <= 1; i++) {
      const rad = i ? rB : rA, d = i ? len : 0;
      for (let j = 0; j <= sR; j++) {
        const u = j / sR, a = u * 6.283185, ca = Math.cos(a), sa = Math.sin(a), vx = r[0] * ca + f[0] * sa, vy = r[1] * ca + f[1] * sa, vz = r[2] * ca + f[2] * sa;
        this.pv(ax + t[0] * d + vx * rad, ay + t[1] * d + vy * rad, az + t[2] * d + vz * rad, vx, vy, vz, u, i, cf(u, i), mat);
      }
    }
    this._grid(base, 1, sR);
    if (capA && rA > 0) this._cap(ax, ay, az, t, r, f, rA, sR, true, cf(0.5, 0), mat);
    if (capB && rB > 0) this._cap(bx, by, bz, t, r, f, rB, sR, false, cf(0.5, 1), mat);
  }
  _cap(cx, cy, cz, t, r, f, rad, sR, flip, col, mat) {
    const d = flip ? -1 : 1, c = this.pv(cx, cy, cz, t[0] * d, t[1] * d, t[2] * d, 0.5, 0.5, col, mat), ring = this.vCount();
    for (let j = 0; j <= sR; j++) {
      const a = (j / sR) * 6.283185, ca = Math.cos(a), sa = Math.sin(a);
      this.pv(cx + (r[0] * ca + f[0] * sa) * rad, cy + (r[1] * ca + f[1] * sa) * rad, cz + (r[2] * ca + f[2] * sa) * rad, t[0] * d, t[1] * d, t[2] * d, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, col, mat);
    }
    for (let j = 0; j < sR; j++) this.tri(c, ring + j + (flip ? 1 : 0), ring + j + (flip ? 0 : 1));
  }
  addTorus(cx, cy, cz, majR, minR, sM = 16, sm = 7, color = [1, 0.8, 0.2], mat = 0, axis = 'y') {
    const base = this.vCount(), cf = colFn(color);
    for (let i = 0; i <= sM; i++) {
      const u = i / sM, th = u * 6.283185, ct = Math.cos(th), st = Math.sin(th);
      for (let j = 0; j <= sm; j++) {
        const v = j / sm, ph = v * 6.283185, cp = Math.cos(ph), sp = Math.sin(ph), rr = majR + minR * cp;
        let lx = rr * ct, ly = minR * sp, lz = rr * st, nx = cp * ct, ny = sp, nz = cp * st;
        if (axis === 'z') { [ly, lz] = [lz, -ly]; [ny, nz] = [nz, -ny]; } else if (axis === 'x') { [lx, ly] = [ly, -lx]; [nx, ny] = [ny, -nx]; }
        this.pv(cx + lx, cy + ly, cz + lz, nx, ny, nz, u, v, cf(u, v), mat);
      }
    }
    this._grid(base, sM, sm);
  }
  addSlab(cx, cy, cz, sx, sy, sz, color = [0.6, 0.4, 0.3], mat = 0, bev = 0.03, sX = 1, sZ = 1, rot = null) {
    const cf = colFn(color), hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5, b = Math.min(bev, hx * 0.3, hy * 0.3, hz * 0.3);
    for (const [n, u, v, d, su, sv] of [
      [[0, 1, 0], [1, 0, 0], [0, 0, 1], hy, sX, sZ], [[0, -1, 0], [1, 0, 0], [0, 0, -1], hy, 1, 1],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0], hz, sX, 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], hz, sX, 1],
      [[1, 0, 0], [0, 0, -1], [0, 1, 0], hx, sZ, 1], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], hx, sZ, 1],
    ]) {
      const base = this.vCount(), sU = Math.abs(u[0]) * (hx - b) + Math.abs(u[1]) * (hy - b) + Math.abs(u[2]) * (hz - b), sV = Math.abs(v[0]) * (hx - b) + Math.abs(v[1]) * (hy - b) + Math.abs(v[2]) * (hz - b), rn = rot ? rotV(...n, ...rot) : n;
      for (let iv = 0; iv <= sv; iv++) for (let iu = 0; iu <= su; iu++) {
        const uu = iu / su, vv = iv / sv, tu = (uu - 0.5) * 2 * sU, tv = (vv - 0.5) * 2 * sV;
        let p = [n[0] * d + u[0] * tu + v[0] * tv, n[1] * d + u[1] * tu + v[1] * tv, n[2] * d + u[2] * tu + v[2] * tv];
        if (rot) p = rotV(...p, ...rot);
        this.pv(cx + p[0], cy + p[1], cz + p[2], ...rn, uu, vv, cf(uu, vv), mat);
      }
      this._grid(base, sv, su);
    }
  }
  addCone(cx, cy, cz, r, h, sR = 11, color = [0.2, 0.5, 0.3], mat = 0, cap = true) {
    const base = this.vCount(), cf = colFn(color), sl = r / (h || 1);
    for (let i = 0; i <= 1; i++) for (let j = 0; j <= sR; j++) {
      const u = j / sR, a = u * 6.283185, ca = Math.cos(a), sa = Math.sin(a), rad = i ? 0.001 : r;
      this.pv(cx + rad * ca, cy + i * h, cz + rad * sa, ca, sl, sa, u, i, cf(u, i), mat);
    }
    this._grid(base, 1, sR);
    if (cap) this._cap(cx, cy, cz, [0, 1, 0], [1, 0, 0], [0, 0, 1], r, sR, true, cf(0.5, 0), mat);
  }
  build() { return { data: new Float32Array(this.verts), indices: this.vCount() > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) }; }
}

const { sin, cos, abs, floor, PI } = Math, TAU = 6.283185;
const C = {
  chest: [0.44, 0.2, 0.09], crim: [0.68, 0.15, 0.1], cream: [0.9, 0.8, 0.64], amber: [0.9, 0.56, 0.16],
  gold: [0.98, 0.8, 0.22], beak: [0.96, 0.68, 0.16], watt: [0.88, 0.12, 0.14], dark: [0.09, 0.08, 0.09],
  white: [0.98, 0.98, 0.97], skin: [0.92, 0.68, 0.52], cheek: [0.9, 0.44, 0.38], plaidR: [0.76, 0.16, 0.13],
  plaidG: [0.12, 0.34, 0.18], denim: [0.11, 0.22, 0.44], leath: [0.26, 0.15, 0.09], straw: [0.89, 0.74, 0.4],
  steel: [0.82, 0.86, 0.92], brass: [0.88, 0.68, 0.24], hound: [0.4, 0.21, 0.11], espr: [0.16, 0.08, 0.05],
  bark: [0.36, 0.22, 0.13], wal: [0.24, 0.13, 0.08], terra: [0.68, 0.3, 0.2], brick: [0.58, 0.24, 0.17],
  fHot: [1, 0.88, 0.38], fMid: [1, 0.44, 0.1], gravy: [0.32, 0.17, 0.07], kSteel: [0.48, 0.56, 0.66],
  copp: [0.82, 0.46, 0.24], dCrim: [0.46, 0.09, 0.08],
};
const mk = (fn) => { const b = new MeshBuilder(); fn(b); return b.build(); };

export function buildMeshLibrary() {
  const wing = (s) => mk((b) => {
    b.addEllipsoid(s * 0.14, -0.04, -0.08, 0.14, 0.16, 0.28, 9, 6, C.chest, 0);
    for (let i = 0; i < 4; i++) b.addFeatherBlade(0.46 - i * 0.05, 0.16, 0.12, 0.08, 5, 2, (_u, v) => (v > 0.78 ? C.amber : C.crim), 0,
      { pos: [s * (0.14 + i * 0.04), -0.06 - i * 0.03, -0.06 - i * 0.05], rot: [-1.15, s * 0.24, s * (-0.55 - i * 0.12)] });
  });
  const fArm = (k) => mk((b) => {
    b.addCapsule(0, 0, 0, 0, -0.34, 0.14, 0.095, 0.078, 8, 2, C.plaidR, 2);
    b.addCapsule(0, -0.34, 0.14, 0, -0.52, 0.38, 0.076, 0.064, 8, 2, C.skin, 0);
    b.addEllipsoid(0, -0.53, 0.41, 0.082, 0.072, 0.085, 8, 6, C.skin, 0);
    if (k) {
      b.addCapsule(0, -0.56, 0.36, 0, -0.46, 0.68, 0.042, 0.036, 7, 2, C.wal, 0);
      b.addEllipsoid(0, -0.52, 0.47, 0.046, 0.018, 0.018, 6, 4, C.brass, 1);
      b.addEllipsoid(0, -0.49, 0.57, 0.044, 0.018, 0.018, 6, 4, C.brass, 1);
      b.addSlab(0, -0.26, 1.0, 0.022, 0.44, 0.76, [0.92, 0.95, 0.98], 7, 0.008, 1, 2);
      b.addSlab(0, -0.47, 1.0, 0.008, 0.045, 0.76, C.white, 7, 0.003, 1, 2);
      b.addSlab(0, -0.05, 0.99, 0.028, 0.035, 0.74, [0.76, 0.8, 0.86], 7, 0.006, 1, 1);
    } else {
      b.addCylinder(0, -0.6, 0.44, 0, -0.66, 0.44, 0.12, 0.12, 9, 1, 1, C.brass, 1);
      b.addCone(0, -0.94, 0.44, 0.14, 0.1, 9, C.brass, 1, 1);
      b.addEllipsoid(0, -0.78, 0.44, 0.085, 0.11, 0.085, 8, 6, C.fHot, 6);
    }
  });
  return {
    turkeyBody: mk((b) => {
      b.addLathe([[0.01, 0.04], [0.24, 0.08], [0.43, 0.24], [0.49, 0.46], [0.44, 0.68], [0.3, 0.86], [0.14, 0.96], [0.01, 0.99]], 13,
        (_u, v) => [0.44 + 0.08 * (1 - v), 0.2 + 0.04 * sin(v * PI), 0.09 + 0.02 * v], 0);
      b.addEllipsoid(0, 0.46, 0.22, 0.32, 0.31, 0.29, 10, 7, C.cream, 0);
      b.addEllipsoid(0, 0.56, -0.34, 0.22, 0.18, 0.16, 9, 6, C.dCrim, 0);
    }),
    turkeyHead: mk((b) => {
      b.addCapsule(0, 0, 0, 0, 0.28, 0.1, 0.11, 0.095, 8, 2, C.dCrim, 0); b.addCapsule(0, 0.28, 0.1, 0, 0.48, 0.06, 0.095, 0.11, 8, 2, C.chest, 0);
      b.addEllipsoid(0, 0.56, 0.08, 0.16, 0.16, 0.17, 10, 7, C.chest, 0);
      for (const s of [-1, 1]) { b.addEllipsoid(s * 0.088, 0.61, 0.19, 0.078, 0.084, 0.052, 8, 6, C.white, 1); b.addEllipsoid(s * 0.092, 0.61, 0.236, 0.032, 0.036, 0.026, 6, 5, C.dark, 1); b.addCapsule(s * 0.032, 0.7, 0.21, s * 0.148, 0.67, 0.17, 0.02, 0.014, 6, 1, C.dark, 0); }
      b.addCapsule(0, 0.55, 0.21, 0, 0.59, 0.39, 0.064, 0.012, 8, 2, C.beak, 1); b.addCapsule(0, 0.49, 0.2, 0, 0.454, 0.346, 0.046, 0.01, 7, 2, C.amber, 1);
      b.addEllipsoid(0, 0.52, 0.24, 0.044, 0.042, 0.055, 7, 5, [0.34, 0.04, 0.05], 0);
      b.addCapsule(0, 0.45, 0.19, 0.02, 0.31, 0.22, 0.042, 0.028, 7, 2, C.watt, 0); b.addCapsule(0, 0.66, 0.16, 0.035, 0.55, 0.29, 0.025, 0.016, 7, 2, C.watt, 0);
    }),
    turkeyTail: mk((b) => {
      for (let i = 0; i < 11; i++) { const t = i / 10 - 0.5; b.addFeatherBlade(0.9 - abs(t) * 0.14, 0.27, 0.1, 0.1, 6, 4, (_u, v) => (v < 0.3 ? [0.22, 0.09, 0.05] : v < 0.68 ? [0.54, 0.25, 0.1] : v < 0.84 ? [0.12, 0.06, 0.04] : [0.94, 0.86, 0.7]), 0, { pos: [t * 0.16, 0.02, -abs(t) * 0.04 + (i % 2) * 0.012], rot: [-0.3 - abs(t) * 0.12, 0, -t * 1.62] }, true); }
    }),
    turkeyWingL: wing(-1), turkeyWingR: wing(1),
    turkeyLeg: mk((b) => {
      b.addCapsule(0, 0, 0, 0, -0.34, 0.02, 0.052, 0.032, 7, 2, C.beak, 1);
      for (const a of [-0.45, 0, 0.45]) b.addCapsule(0, -0.35, 0.02, sin(a) * 0.16, -0.37, 0.02 + cos(a) * 0.16, 0.024, 0.014, 6, 1, C.beak, 1);
      b.addCapsule(0, -0.35, 0.02, 0, -0.36, -0.09, 0.022, 0.012, 6, 1, C.beak, 1);
    }),
    farmerTorso: mk((b) => {
      b.addLathe([[0.28, 0], [0.36, 0.18], [0.4, 0.46], [0.38, 0.76], [0.24, 0.94], [0.14, 1]], 13, (u, v) => (((floor(u * 10) + floor(v * 8)) & 1) === 0 ? C.plaidR : C.plaidG), 2);
      b.addCylinder(0, 0, 0, 0, 0.34, 0, 0.33, 0.39, 12, 0, 0, C.denim, 0);
      for (const s of [-1, 1]) b.addCapsule(s * 0.18, 0.34, 0.33, s * 0.15, 0.88, 0.14, 0.052, 0.046, 6, 2, C.denim, 0);
      b.addEllipsoid(0, 0.44, 0.23, 0.34, 0.44, 0.2, 10, 7, [0.95, 0.94, 0.91], 0);
      b.addTorus(0, 0.22, 0.02, 0.39, 0.052, 15, 6, C.leath, 1, 'y'); b.addEllipsoid(0, 0.22, 0.42, 0.095, 0.075, 0.04, 7, 5, C.brass, 1);
    }),
    farmerHead: mk((b) => {
      b.addEllipsoid(0, 0.24, 0, 0.22, 0.24, 0.22, 10, 7, C.skin, 0); b.addEllipsoid(0, 0.21, 0.22, 0.068, 0.056, 0.065, 8, 6, C.cheek, 0);
      for (const s of [-1, 1]) {
        b.addEllipsoid(s * 0.11, 0.19, 0.17, 0.06, 0.045, 0.04, 7, 5, C.cheek, 0); b.addEllipsoid(s * 0.075, 0.27, 0.19, 0.036, 0.04, 0.026, 7, 5, C.white, 1); b.addEllipsoid(s * 0.075, 0.27, 0.212, 0.018, 0.02, 0.016, 6, 4, C.dark, 1);
        b.addCapsule(s * 0.025, 0.305, 0.215, s * 0.125, 0.345, 0.175, 0.022, 0.016, 6, 1, C.dark, 0);
        b.addCapsule(s * 0.02, 0.14, 0.22, s * 0.14, 0.1, 0.18, 0.042, 0.018, 7, 2, C.bark, 0); b.addCapsule(s * 0.14, 0.1, 0.18, s * 0.17, 0.15, 0.15, 0.018, 0.01, 6, 1, C.bark, 0);
      }
      b.addLathe([[0.56, 0.36], [0.41, 0.38], [0.24, 0.42], [0.23, 0.56], [0.16, 0.64], [0.02, 0.66]], 14, (_u, v) => (v > 0.35 && v < 0.56 ? C.crim : C.straw), 0);
    }),
    farmerArmCleaver: fArm(true), farmerArmLantern: fArm(false),
    farmerLeg: mk((b) => {
      b.addCapsule(0, 0, 0, 0, -0.42, 0.02, 0.135, 0.105, 8, 2, C.denim, 0); b.addCapsule(0, -0.42, 0.02, 0, -0.74, 0, 0.102, 0.088, 8, 2, C.denim, 0);
      b.addCylinder(0, -0.7, 0, 0, -0.86, 0.02, 0.095, 0.1, 8, 0, 1, C.leath, 1); b.addEllipsoid(0, -0.83, 0.11, 0.105, 0.075, 0.17, 8, 6, C.leath, 1);
    }),
    houndBody: mk((b) => {
      b.addCapsule(0, 0.48, -0.38, 0, 0.54, 0.36, 0.23, 0.26, 10, 2, C.hound, 0); b.addEllipsoid(0, 0.57, -0.02, 0.24, 0.19, 0.32, 9, 6, C.espr, 0); b.addEllipsoid(0, 0.48, 0.42, 0.21, 0.22, 0.18, 9, 6, C.cream, 0);
      b.addTorus(0, 0.55, 0.37, 0.22, 0.045, 14, 6, [0.84, 0.14, 0.14], 0, 'z'); b.addEllipsoid(0, 0.34, 0.44, 0.042, 0.052, 0.022, 6, 4, C.brass, 1);
    }),
    houndHead: mk((b) => {
      b.addEllipsoid(0, 0.12, 0.04, 0.17, 0.16, 0.18, 9, 7, C.hound, 0);
      b.addCapsule(0, 0.09, 0.12, 0, 0.07, 0.34, 0.1, 0.072, 8, 2, C.cream, 0);
      b.addEllipsoid(0, 0.11, 0.38, 0.048, 0.038, 0.042, 6, 5, C.dark, 1);
      for (const s of [-1, 1]) { b.addEllipsoid(s * 0.08, 0.17, 0.17, 0.026, 0.026, 0.024, 6, 4, C.dark, 1); b.addCapsule(s * 0.15, 0.18, 0.02, s * 0.2, -0.04, 0.08, 0.068, 0.042, 7, 2, C.espr, 0); }
    }),
    houndLeg: mk((b) => { b.addCapsule(0, 0, 0, 0, -0.38, 0.02, 0.075, 0.048, 7, 2, C.hound, 0); b.addEllipsoid(0, -0.4, 0.05, 0.065, 0.045, 0.09, 7, 5, C.cream, 0); }),
    houndTail: mk((b) => b.addCapsule(0, 0, 0, 0, 0.28, -0.2, 0.055, 0.025, 7, 2, C.hound, 0)),
    brickOven: mk((b) => {
      b.addSlab(0, 0.42, 0, 2.5, 0.84, 2.2, C.brick, 1, 0.06, 2, 2);
      b.addLathe([[1.18, 0.82], [1.14, 1.32], [0.96, 1.72], [0.62, 2.04], [0.34, 2.18], [0.34, 2.85], [0.42, 2.92]], 13, (_u, v) => (v > 0.72 ? C.dark : C.terra), 1);
      b.addEllipsoid(0, 1.24, 0.78, 0.68, 0.54, 0.4, 10, 7, C.fMid, 6);
      b.addEllipsoid(0, 1.22, 0.9, 0.46, 0.34, 0.28, 9, 6, [1, 0.95, 0.72], 6);
      b.addTorus(0, 1.24, 0.96, 0.7, 0.09, 14, 6, C.dark, 7, 'z');
      for (let i = -2; i <= 2; i++) b.addCylinder(i * 0.22, 0.88, 1.02, i * 0.22, 1.56, 1.02, 0.025, 0.025, 6, 1, 1, C.steel, 7);
    }),
    ovenFlames: mk((b) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU, r = i ? 0.36 : 0;
        b.addFeatherBlade(0.85 + (i % 2) * 0.32, 0.34, 0.14, -0.18, 5, 2, (_u, v) => (v < 0.45 ? C.fHot : C.fMid), 6, { pos: [cos(a) * r, 0.05, sin(a) * r], rot: [0.12, a, 0.08] });
      }
    }),
    carvingKnife: mk((b) => {
      b.addCapsule(0, 0, -0.62, 0, 0, -0.12, 0.068, 0.072, 8, 2, C.leath, 0);
      b.addCylinder(0, 0, -0.12, 0, 0, -0.02, 0.082, 0.082, 8, 1, 1, C.brass, 1);
      const segs = 7, base = b.vCount();
      for (const s of [1, -1]) for (let i = 0; i <= segs; i++) {
        const t = i / segs, z = -0.02 + t * 1.12, w = 0.22 * (1 - t ** 1.8 * 0.88), yT = 0.1 - t * 0.03;
        b.pv(s * 0.026, yT, z, s * 0.8, 0.4, 0, t, 1, C.steel, 7); b.pv(s * 0.004, yT - w, z, s * 0.9, -0.3, 0, t, 0, C.white, 7);
      }
      for (let i = 0; i < segs; i++) { const a = base + i * 2, c = base + (segs + 1) * 2 + i * 2; b.quad(a, a + 2, a + 3, a + 1); b.quad(c, c + 1, c + 3, c + 2); }
    }),
    gravySpill: mk((b) => {
      for (const l of [[0, 0.03, 0, 1.05, 0.045, 0.92], [0.62, 0.025, 0.34, 0.56, 0.038, 0.48], [-0.58, 0.025, -0.38, 0.52, 0.038, 0.46], [0.36, 0.025, -0.62, 0.46, 0.034, 0.42], [-0.44, 0.025, 0.54, 0.48, 0.035, 0.4]])
        b.addEllipsoid(l[0], l[1], l[2], l[3], l[4], l[5], 9, 5, (_u, v) => (v < 0.4 ? C.amber : C.gravy), 1);
    }),
    cornRing: mk((b) => {
      b.addTorus(0, 0, 0, 0.46, 0.11, 16, 7, C.gold, 6, 'z');
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.addEllipsoid(cos(a) * 0.46, sin(a) * 0.46, 0, 0.075, 0.075, 0.13, 6, 5, C.amber, 6); }
    }),
    barrel: mk((b) => {
      b.addLathe([[0.01, 0], [0.46, 0.02], [0.54, 0.35], [0.56, 0.65], [0.54, 0.95], [0.46, 1.24], [0.01, 1.26]], 13, (u, v) => { const p = sin(u * 50.26) * 0.04; return [C.bark[0] + 0.14 + p, C.bark[1] + 0.09 + p, C.bark[2] + 0.04 + v * 0.03]; }, 2);
      b.addTorus(0, 0.24, 0, 0.53, 0.035, 14, 5, C.dark, 7, 'y'); b.addTorus(0, 1.02, 0, 0.53, 0.035, 14, 5, C.dark, 7, 'y');
    }),
    haystack: mk((b) => {
      b.addLathe([[0.01, 0], [0.95, 0.04], [1.02, 0.45], [0.92, 0.88], [0.64, 1.22], [0.24, 1.4], [0.01, 1.44]], 13, (u, v) => { const w = sin(u * 24 + v * 12) * 0.05; return [0.86 + w, 0.68 + w * 0.8, 0.26]; }, 5);
      b.addTorus(0, 0.45, 0, 1.01, 0.03, 14, 5, C.bark, 5, 'y'); b.addTorus(0, 0.9, 0, 0.89, 0.03, 14, 5, C.bark, 5, 'y');
    }),
    pumpkin: mk((b) => {
      b.addEllipsoid(0, 0.36, 0, 0.48, 0.36, 0.48, 20, 8, (_u, v) => [0.94 - v * 0.1, 0.44 - v * 0.08, 0.08], 5,
        (x, y, z, u, v) => { const r = 1 + 0.11 * cos(u * 50.26) * sin(v * PI); return [x * r, y, z * r]; });
      b.addCapsule(0, 0.68, 0, 0.08, 0.9, -0.04, 0.065, 0.035, 7, 2, [0.22, 0.44, 0.14], 5);
    }),
    mapleTree: mk((b) => {
      b.addLathe([[0.52, 0], [0.36, 0.5], [0.28, 1.8], [0.22, 3.2], [0.1, 3.8]], 10, C.bark, 0);
      for (const l of [[0, 4.4, 0, 1.55, 1.25, 1.55, [0.92, 0.46, 0.1]], [1.05, 3.9, 0.45, 1.15, 0.98, 1.15, [0.85, 0.24, 0.1]],
        [-1.02, 4, -0.38, 1.12, 0.95, 1.1, [0.95, 0.64, 0.14]], [0.32, 3.8, -0.95, 1.05, 0.9, 1.05, [0.8, 0.2, 0.09]],
        [-0.25, 5.1, 0.25, 1.05, 0.88, 1.05, [0.96, 0.56, 0.12]]]) b.addEllipsoid(...l.slice(0, 6), 10, 6, l[6], 0);
    }),
    pineTree: mk((b) => {
      b.addCylinder(0, 0, 0, 0, 1.8, 0, 0.28, 0.16, 8, 1, 0, C.bark, 0);
      b.addCone(0, 1.4, 0, 1.55, 2.2, 10, [0.1, 0.38, 0.2], 0); b.addCone(0, 2.8, 0, 1.22, 2, 10, [0.12, 0.46, 0.24], 0); b.addCone(0, 4.1, 0, 0.84, 1.8, 10, [0.16, 0.56, 0.28], 0);
    }),
    cornStalk: mk((b) => {
      b.addCylinder(0, 0, 0, 0, 2.35, 0, 0.08, 0.035, 7, 1, 1, [0.46, 0.56, 0.2], 0);
      b.addEllipsoid(0.11, 1.35, 0.04, 0.09, 0.24, 0.09, 7, 5, C.gold, 1);
      for (let i = 0; i < 4; i++) b.addFeatherBlade(0.85, 0.2, 0.24, 0.16, 4, 2, [0.48, 0.58, 0.18], 0, { pos: [0, 0.75 + i * 0.34, 0], rot: [0.95, i * 1.57 + 0.4, 0.15] });
    }),
    barnWall: mk((b) => {
      b.addSlab(0, 0.35, 0, 1, 0.7, 10, [0.45, 0.43, 0.42], 3, 0.03, 1, 3);
      b.addSlab(0, 2.85, 0, 0.85, 4.3, 10, [0.64, 0.17, 0.14], 2, 0.03, 1, 4);
      b.addSlab(0.45, 4.85, 0, 0.14, 0.28, 10, C.cream, 2, 0.02, 1, 2); b.addSlab(0.45, 0.85, 0, 0.14, 0.24, 10, C.cream, 2, 0.02, 1, 2);
    }),
    barnRoof: mk((b) => {
      b.addSlab(0, 5.4, 0, 15.6, 0.42, 0.52, C.bark, 2, 0.03, 4, 1);
      for (const s of [-1, 1]) b.addCapsule(s * 7.2, 4.9, 0, 0, 7.6, 0, 0.26, 0.24, 7, 2, [0.48, 0.2, 0.14], 2);
    }),
    kitchenCounter: mk((b) => {
      b.addSlab(0, 0.56, 0, 3.1, 1.12, 1.45, C.terra, 1, 0.04, 2, 2);
      b.addSlab(0, 1.2, 0, 3.3, 0.18, 1.65, [0.84, 0.64, 0.38], 5, 0.04, 3, 2);
      for (const s of [-1, 1]) b.addCylinder(s * 1.2, 1.28, 0, s * 1.2, 3.1, 0, 0.05, 0.05, 7, 1, 1, C.dark, 7);
      b.addCylinder(-1.3, 3.1, 0, 1.3, 3.1, 0, 0.06, 0.06, 7, 1, 1, C.brass, 1);
    }),
    escapeDoor: mk((b) => {
      for (const s of [-1, 1]) b.addSlab(s * 2.55, 2.2, 0, 0.5, 4.4, 0.6, C.bark, 2, 0.04, 1, 1);
      b.addSlab(0, 4.68, 0, 5.6, 0.56, 0.68, C.bark, 2, 0.04, 2, 1); b.addSlab(0, 4.68, -0.35, 3.8, 0.42, 0.08, [0.08, 0.46, 0.26], 0, 0.02, 1, 1);
      b.addSlab(0, 0.05, 0, 4.8, 0.1, 1.6, [0.92, 0.96, 1], 8, 0.02, 2, 1); b.addSlab(-1.74, 2.18, 2.28, 4.2, 4.3, 0.16, [0.48, 0.28, 0.15], 2, 0.03, 2, 1, [0, -1.31, 0]);
      b.addEllipsoid(-1.31, 2.05, 3.87, 0.12, 0.12, 0.18, 7, 5, C.brass, 1);
    }),
    creekBridge: mk((b) => {
      const sp = 38;
      for (let i = 0; i < 16; i++) { const t = i / 15 - 0.5; b.addSlab(0, cos(t * PI) * 1.65, t * sp, 4.6, 0.22, 1.85, [0.58, 0.36, 0.18], 2, 0.03, 2, 1); }
      for (const s of [-1, 1]) {
        for (const tz of [-0.46, 0, 0.46]) b.addCylinder(s * 2.15, cos(tz * PI) * 1.65, tz * sp, s * 2.15, cos(tz * PI) * 1.65 + 1.25, tz * sp, 0.11, 0.09, 7, 1, 1, C.bark, 2);
        b.addCapsule(s * 2.15, 1.25, -sp * 0.46, s * 2.15, 2.85, 0, 0.09, 0.09, 7, 2, C.bark, 2);
        b.addCapsule(s * 2.15, 2.85, 0, s * 2.15, 1.25, sp * 0.46, 0.09, 0.09, 7, 2, C.bark, 2);
      }
    }),
    groundTile: mk((b) => b.addSlab(0, -0.25, 0, 1, 0.5, 1, [1, 1, 1], 0, 0, 4, 4)),
    waterTile: mk((b) => {
      const seg = 8, base = b.vCount();
      for (let iz = 0; iz <= seg; iz++) for (let ix = 0; ix <= seg; ix++) b.pv(ix / seg - 0.5, 0, iz / seg - 0.5, 0, 1, 0, ix / seg, iz / seg, [0.08, 0.56, 0.48], 4);
      b._grid(base, seg, seg);
    }),
    shadowDisc: mk((b) => {
      const seg = 16, c = b.pv(0, 0.015, 0, 0, 1, 0, 0.5, 0.5, [0.04, 0.04, 0.06], 9), r = b.vCount();
      for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU; b.pv(cos(a), 0.015, sin(a), 0, 1, 0, 0.5 + 0.5 * cos(a), 0.5 + 0.5 * sin(a), [0.04, 0.04, 0.06], 9); }
      for (let i = 0; i < seg; i++) b.tri(c, r + i + 1, r + i);
    }),
    floorCone: mk((b) => {
      const seg = 12, c = b.pv(0, 0.04, 0, 0, 1, 0, 0.5, 0, [1, 0.55, 0.16], 8), r = b.vCount();
      for (let i = 0; i <= seg; i++) { const a = (i / seg - 0.5) * 1.05; b.pv(sin(a), 0.04, cos(a), 0, 1, 0, i / seg, 1, [1, 0.36, 0.1], 8); }
      for (let i = 0; i < seg; i++) b.tri(c, r + i + 1, r + i);
    }),
    floorArc: mk((b) => {
      const seg = 16, base = b.vCount();
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, a = (u - 0.5) * PI * 1.1, sa = sin(a), ca = cos(a);
        b.pv(sa * 0.72, 0.045, ca * 0.72, 0, 1, 0, u, 0, [1, 0.18, 0.14], 8); b.pv(sa, 0.045, ca, 0, 1, 0, u, 1, [1, 0.12, 0.1], 8);
      }
      for (let i = 0; i < seg; i++) { const k = base + i * 2; b.quad(k, k + 2, k + 3, k + 1); }
    }),
    floorRing: mk((b) => {
      const seg = 20, base = b.vCount();
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, a = u * TAU, ca = cos(a), sa = sin(a);
        b.pv(ca * 0.8, 0.04, sa * 0.8, 0, 1, 0, u, 0, [1, 0.76, 0.24], 8); b.pv(ca, 0.04, sa, 0, 1, 0, u, 1, [1, 0.56, 0.16], 8);
      }
      for (let i = 0; i < seg; i++) { const k = base + i * 2; b.quad(k, k + 1, k + 3, k + 2); }
    }),
    lightShaft: mk((b) => {
      const c = [0.82, 0.95, 1];
      b.quad(b.pv(-0.4, 1, 0, 0, 0.5, 0.86, 0, 0, c, 8), b.pv(0.4, 1, 0, 0, 0.5, 0.86, 1, 0, c, 8), b.pv(0.55, 0, 1, 0, 0.5, 0.86, 1, 1, c, 8), b.pv(-0.55, 0, 1, 0, 0.5, 0.86, 0, 1, c, 8));
    }),
    kitchenWall: mk((b) => {
      b.addSlab(0, 0.85, 0, 0.9, 1.7, 10, C.wal, 2, 0.03, 1, 4); b.addSlab(-0.04, 3.35, 0, 0.82, 3.3, 10, [0.88, 0.82, 0.7], 5, 0.03, 1, 4);
      b.addSlab(0.45, 1.75, 0, 0.14, 0.2, 10, [0.34, 0.19, 0.11], 2, 0.02, 1, 3); b.addSlab(0.66, 3.25, 0, 0.65, 0.12, 5.2, C.kSteel, 7, 0.02, 1, 2);
      for (const z of [-1.8, 1.8]) b.addSlab(0.55, 3.05, z, 0.45, 0.28, 0.12, C.dark, 7, 0.01, 1, 1);
      for (let i = -1; i <= 1; i++) { const z = i * 1.7; b.addCylinder(0.68, 3.19, z, 0.68, 2.92, z, 0.025, 0.025, 6, 1, 1, C.dark, 7); b.addCylinder(0.68, 2.92, z, 0.68, 2.6, z, 0.26, 0.28, 10, 1, 1, i ? C.kSteel : C.copp, 7); }
    }),
    kitchenBeam: mk((b) => {
      b.addSlab(0, 4.85, 0, 15.6, 0.44, 0.52, C.wal, 2, 0.03, 4, 1);
      for (const s of [-1, 1]) b.addCylinder(s * 1.4, 4.65, 0, s * 1.4, 3.95, 0, 0.04, 0.04, 6, 1, 1, C.dark, 7);
      b.addCylinder(-1.8, 3.95, 0, 1.8, 3.95, 0, 0.05, 0.05, 7, 1, 1, C.dark, 7);
      for (let i = -1; i <= 1; i++) { b.addCylinder(i, 3.95, 0, i, 3.55, 0, 0.025, 0.025, 6, 1, 1, C.dark, 7); b.addCylinder(i, 3.55, 0, i, 3.45, 0.04, 0.24, 0.24, 10, 1, 1, i ? C.kSteel : C.copp, 7); }
    }),
    cleaverSlash: mk((b) => {
      const seg = 14, base = b.vCount(), c = [0.95, 0.98, 1];
      for (let i = 0; i <= seg; i++) { const t = i / seg, a = (t - 0.5) * 2.2, sa = sin(a), ca = cos(a), w = sin(t * PI) * 0.13; b.pv(sa * (1.12 - w), 0.1 - t * 0.16, ca * (1.12 - w), 0, 1, 0, t, 0, c, 8); b.pv(sa * (1.12 + w * 0.35), 0.08 - t * 0.16, ca * (1.12 + w * 0.35), 0, 1, 0, t, 1, c, 8); }
      for (let i = 0; i < seg; i++) { const k = base + i * 2; b.quad(k, k + 2, k + 3, k + 1); b.quad(k, k + 1, k + 3, k + 2); }
    }),
    brazier: mk((b) => {
      for (let i = 0; i < 3; i++) { const a = i * 2.0944; b.addCapsule(cos(a) * 0.46, 0.04, sin(a) * 0.46, cos(a) * 0.24, 0.62, sin(a) * 0.24, 0.045, 0.038, 6, 1, C.dark, 7); }
      b.addTorus(0, 0.55, 0, 0.32, 0.032, 12, 5, C.dark, 7, 'y'); b.addLathe([[0.01, 0.52], [0.28, 0.56], [0.44, 0.72], [0.48, 0.86], [0.44, 0.86], [0.24, 0.68], [0.01, 0.64]], 12, [0.22, 0.24, 0.28], 7);
      b.addEllipsoid(0, 0.72, 0, 0.34, 0.12, 0.34, 8, 5, C.fMid, 6);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, r = i ? 0.22 : 0; b.addFeatherBlade(0.65 + (i % 2) * 0.22, 0.26, 0.1, -0.14, 4, 2, (_u, v) => (v < 0.45 ? C.fHot : C.fMid), 6, { pos: [cos(a) * r, 0.72, sin(a) * r], rot: [0.1, a, 0.08] }); }
    }),
  };
}
