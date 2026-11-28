// Gobble Heist: Hearth & Harvest - Character Puppet Render Pass & Slab Geometry
import { mat4Mul, mat4TRS } from './math3d.js';
import { MeshBuilder } from './meshPrimitives.js';

export function renderActorsPass(gl, progs, state, eye, light, dl, vp, inV, drawMesh) {
  const t = state.time || 0, p = state.player || { x: 0, y: 0, z: 6, yaw: 0 };
  const f = state.farmer, hd = state.hound, au = progs.actor.u, dusk = light.twilight > 0.4;
  gl.useProgram(progs.actor.p);
  setCommonUniforms(gl, au, vp, eye, light, dl, t);

  const actor = (pos, rot, rim, parts, sc = [1, 1, 1]) => {
    const root = mat4TRS(pos, ...(typeof rot === 'number' ? [0, rot, 0] : rot), ...sc);
    gl.uniform3f(au.uRimColor, 1, rim[0], rim[1]);
    gl.uniform1f(au.uRimPower, rim[2]);
    gl.uniform1f(au.uHitFlash, rim[3] || 0);
    for (const [k, m, tp, rx = 0, ry = 0, rz = 0, dbl] of parts) {
      if (dbl) gl.disable(gl.CULL_FACE);
      gl.uniform1f(au.uMatMode, m);
      drawMesh(k, mat4Mul(root, mat4TRS(tp, rx, ry, rz, 1)), au);
      if (dbl) gl.enable(gl.CULL_FACE);
    }
  };

  const cr = p.crouching || p.hidden, vs = p.visualScale || 1, sp = p.stridePhase ?? (t * 12), air = (p.y || 0) > 0.12;
  const legA = air ? 0.35 : sin(sp) * 0.55, wSpr = p.wingSpread ?? (p.gliding ? 0.95 : 0), xz = (cr ? 1.12 : 1) * vs;
  const wFlap = p.gliding ? sin(t * 22) * 0.28 : (air ? sin(t * 20) * 0.62 : sin(sp) * 0.12);
  const flash = p.hitFlash ?? (p.invulnTimer > 0 ? (sin(t * 28) * 0.5 + 0.5) * 0.55 : 0);
  actor([p.x, (p.y || 0) + (air ? 0 : abs(sin(sp)) * 0.055), p.z], [p.pitch || 0, p.yaw || 0, p.roll || 0], [dusk ? 0.84 : 0.78, dusk ? 0.42 : 0.38, 2.3, flash], [
    ['turkeyBody', 1, [0, 0, 0]], ['turkeyTail', 1, [0, 0.56, -0.34], -0.14 + sin(t * 6) * 0.08], ['turkeyHead', 0, [0, 0.78, 0.16], sin(sp * 2) * 0.1],
    ...[-1, 1].map((s) => [s < 0 ? 'turkeyWingL' : 'turkeyWingR', 1, [s * 0.28, 0.56, 0.02], wFlap * 0.4, s * wSpr * 0.35, s * (wSpr * 0.85 + wFlap), 1]),
    ...[-1, 1].map((s) => ['turkeyLeg', 3, [s * 0.15, 0.36, 0.02], -s * legA]),
  ], [xz, (cr ? 0.62 : 1) * vs, xz]);

  if (f && f.active !== false && inV(f.z, 26)) {
    const fl = sin(f.stridePhase ?? (t * 9.5)) * 0.48;
    actor([f.x, f.y || 0, f.z], f.yaw || 0, [dusk ? 0.84 : 0.68, dusk ? 0.42 : 0.24, 2.6], [
      ['farmerTorso', 2, [0, 0.84, 0], 0.06], ['farmerHead', 0, [0, 1.82, 0.04], 0.04],
      ['farmerArmCleaver', 0, [0.42, 1.72, 0.04], -0.25 - (f.cleaverSwing || 0) * 1.35],
      ['farmerArmLantern', 0, [-0.42, 1.72, 0.06], -0.22 + sin(t * 3.2) * 0.12],
      ['farmerLeg', 0, [-0.2, 0.86, 0], fl], ['farmerLeg', 0, [0.2, 0.86, 0], -fl],
    ]);
  }

  if (hd?.active && inV(hd.z, 26)) {
    const hs = hd.stridePhase ?? (t * 14);
    actor([hd.x, hd.y || 0, hd.z], hd.yaw || 0, [0.82, 0.34, 2.5], [
      ['houndBody', 0, [0, 0, 0]], ['houndHead', 0, [0, 0.56, 0.44], hd.sniffing ? 0.34 + sin(t * 11) * 0.14 : sin(t * 5) * 0.06],
      ['houndTail', 0, [0, 0.62, -0.36], 0, 0, sin(t * 14) * 0.45],
      ...[0, 2.4].flatMap((ph, i) => [[-1, 0], [1, 0.3]].map(([s, o]) => ['houndLeg', 0, [s * 0.15, 0.42, i ? -0.28 : 0.28], sin(hs + ph) * 0.55 + o])),
    ]);
  }
}

export function setU(gl, u, v3, f1) {
  for (const [k, v] of Object.entries(v3)) gl.uniform3fv(u[k], v);
  for (const [k, v] of Object.entries(f1)) gl.uniform1f(u[k], v);
}

export function setCommonUniforms(gl, u, vp, eye, l, dl, t) {
  gl.uniformMatrix4fv(u.uViewProj, false, vp);
  setU(gl, u, { uCamPos: eye, uSunDir: l.sunDir, uSunColor: l.sunColor, uSkyColor: l.ambient, uGroundColor: l.groundColor, uFogColor: l.fogColor }, { uFogNear: l.fogNear, uFogFar: l.fogFar, uTime: t });
  for (let i = 0; i < 3; i++) setU(gl, u, { [`uLightPos[${i}]`]: dl.pos[i], [`uLightColor[${i}]`]: dl.col[i] }, { [`uLightRadius[${i}]`]: dl.rad[i] });
}

export function renderFxPass(gl, progs, fx, pts, kA, kB, vp, cr, cu) {
  const d = fx.data;
  let n = 0;
  for (let i = 0; i < pts.length && n < 512; i++) {
    const p = pts[i], k = p.kind ?? 0, a = p.a ?? p.color?.[3] ?? 1;
    if ((k !== kA && k !== kB) || a <= 0.005) continue;
    const c = p.color || [1, 1, 1];
    for (let v = 0; v < 4; v++) d.set([p.x, p.y, p.z, ...OFFS[v], p.r ?? c[0], p.g ?? c[1], p.b ?? c[2], a, p.size ?? 0.3, p.rot ?? 0, k], (n * 4 + v) * 12);
    n++;
  }
  if (!n) return;
  const u = progs.fx.u;
  gl.useProgram(progs.fx.p);
  gl.uniformMatrix4fv(u.uViewProj, false, vp);
  gl.uniform3fv(u.uCamRight, cr);
  gl.uniform3fv(u.uCamUp, cu);
  gl.bindVertexArray(fx.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, fx.vbo);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n * 48));
  gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
}

export function buildSlabMesh(col, matId) { return MeshBuilder.make((b) => b.addSlab(0, 0, 0, 1, 1, 1, col, matId, 0)); }

const { sin, abs } = Math, OFFS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
