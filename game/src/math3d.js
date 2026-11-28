// Gobble Heist: Hearth & Harvest — Column-Major 3D Math, Spatial Queries & Deterministic RNG

export function mat4TRS(pos, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const px = Array.isArray(pos) ? pos[0] : pos.x;
  const py = Array.isArray(pos) ? pos[1] : pos.y;
  const pz = Array.isArray(pos) ? pos[2] : pos.z;
  const cx = Math.cos(rx);
  const sxn = Math.sin(rx);
  const cy = Math.cos(ry);
  const syn = Math.sin(ry);
  const cz = Math.cos(rz);
  const szn = Math.sin(rz);
  const m = new Float32Array(16);
  m[0] = (cy * cz + syn * sxn * szn) * sx;
  m[1] = cx * szn * sx;
  m[2] = (-syn * cz + cy * sxn * szn) * sx;
  m[4] = (-cy * szn + syn * sxn * cz) * sy;
  m[5] = cx * cz * sy;
  m[6] = (syn * szn + cy * sxn * cz) * sy;
  m[8] = syn * cx * sz;
  m[9] = -sxn * sz;
  m[10] = cy * cx * sz;
  m[12] = px;
  m[13] = py;
  m[14] = pz;
  m[15] = 1;
  return m;
}

export function mat4LookAt(eye, target, up) {
  const f = vec3Norm(vec3Sub(target, eye));
  const s = vec3Norm(vec3Cross(f, up));
  const u = vec3Cross(s, f);
  const m = new Float32Array(16);
  m[0] = s[0];
  m[4] = s[1];
  m[8] = s[2];
  m[12] = -vec3Dot(s, eye);
  m[1] = u[0];
  m[5] = u[1];
  m[9] = u[2];
  m[13] = -vec3Dot(u, eye);
  m[2] = -f[0];
  m[6] = -f[1];
  m[10] = -f[2];
  m[14] = vec3Dot(f, eye);
  m[15] = 1;
  return m;
}

export function mat4Perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY * 0.5);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / (aspect || 1);
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

export function pointInCone2D(px, pz, ox, oz, dirX, dirZ, maxR, halfAng) {
  const dx = px - ox;
  const dz = pz - oz;
  const d2 = dx * dx + dz * dz;
  if (d2 > maxR * maxR) return false;
  if (d2 < 1e-6) return true;
  return (dx * dirX + dz * dirZ) / Math.sqrt(d2) >= Math.cos(halfAng);
}

export function distPointToSegment2D(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const l2 = abx * abx + abz * abz;
  if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / l2, 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function mat4Mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return o;
}

export function mat3NormalFromMat4(m) {
  const a00 = m[0];
  const a01 = m[1];
  const a02 = m[2];
  const a10 = m[4];
  const a11 = m[5];
  const a12 = m[6];
  const a20 = m[8];
  const a21 = m[9];
  const a22 = m[10];
  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  let det = a00 * b01 + a01 * b11 + a02 * b21;
  const o = new Float32Array(9);
  if (Math.abs(det) < 1e-8) {
    o[0] = 1;
    o[4] = 1;
    o[8] = 1;
    return o;
  }
  det = 1 / det;
  o[0] = b01 * det;
  o[1] = b11 * det;
  o[2] = b21 * det;
  o[3] = (-a22 * a01 + a02 * a21) * det;
  o[4] = (a22 * a00 - a02 * a20) * det;
  o[5] = (-a21 * a00 + a01 * a20) * det;
  o[6] = (a12 * a01 - a02 * a11) * det;
  o[7] = (-a12 * a00 + a02 * a10) * det;
  o[8] = (a11 * a00 - a01 * a10) * det;
  return o;
}

export function createRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.next = next;
  next.range = (a, b) => a + (b - a) * next();
  next.int = (a, b) => Math.floor(a + (b - a + 1) * next());
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  next.chance = (p) => next() < p;
  return next;
}

// Low-level scalar & vector helpers
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

export function vec3(x = 0, y = 0, z = 0) {
  return [x, y, z];
}

export function vec3Sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vec3Add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vec3Scale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function vec3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vec3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vec3Norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
}

export function vec3Dist2D(a, b) {
  const ax = Array.isArray(a) ? a[0] : a.x;
  const az = Array.isArray(a) ? a[2] : a.z;
  const bx = Array.isArray(b) ? b[0] : b.x;
  const bz = Array.isArray(b) ? b[2] : b.z;
  return Math.hypot(ax - bx, az - bz);
}
