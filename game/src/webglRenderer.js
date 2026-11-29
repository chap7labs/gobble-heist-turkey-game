import {
  clamp, vec3Sub, vec3Cross, vec3Norm,
  mat4Perspective, mat4LookAt, mat4Mul, mat4TRS, mat3NormalFromMat4,
} from './math3d.js';
import { buildCharacterMeshes } from './characterMeshes.js';
import { buildWorldMeshes } from './kitchenWorldMeshes.js';
import {
  computeZoneLighting, computeDynamicLights, projectWorldAnchors, computeCameraRig, ZONE_LIST,
} from './sceneLighting.js';
import {
  renderActorsPass, renderFxPass, buildSlabMesh, setCommonUniforms, setU,
} from './renderPasses.js';

export function createWebGLRenderer(canvas) {
  let gl = null, progs = null, meshes = {}, fx = null, aspect = 1280 / 720, camSm = null;
  const u1 = (l, v) => gl.uniform1f(l, v);
  const cull = (on) => (on ? gl.enable : gl.disable).call(gl, gl.CULL_FACE);
  const depth = (on) => { (on ? gl.enable : gl.disable).call(gl, gl.DEPTH_TEST); gl.depthMask(!!on); cull(on); };
  const blend = (add) => gl.blendFunc(gl.SRC_ALPHA, add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);

  async function init() {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    progs = Object.fromEntries(await Promise.all(['sky', 'world', 'actor', 'fx'].map(async (n) => {
      const [vs, fs] = await Promise.all(['vert', 'frag'].map((e) => fetch(`./shaders/${n}.${e}`).then((r) => {
        if (!r.ok) throw new Error(`${n}.${e}: ${r.status}`);
        return r.text();
      })));
      return [n, buildProg(gl, n, vs, fs)];
    })));

    const lib = { ...buildWorldMeshes(), ...buildCharacterMeshes() };
    meshes = {};
    for (const [k, v] of Object.entries(lib)) meshes[k] = uploadMesh(gl, v);
    if (lib.groundTile) for (const z of ZONE_LIST) meshes[`ground_${z.id}`] = uploadMesh(gl, lib.groundTile, z.groundTint, z.id === 'KITCHEN' ? 0 : 3);
    if (lib.floorCone) {
      meshes.floorCone = uploadMesh(gl, lib.floorCone, [1.22, 0.88, 0.65]);
      meshes.floorConeLantern = uploadMesh(gl, lib.floorCone, [1, 1.55, 2.2]);
    }
    meshes.timberSlab ||= uploadMesh(gl, buildSlabMesh([0.58, 0.36, 0.2], 2));

    fx = makeFxGpu(gl);
    resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
    gl.enable(gl.DEPTH_TEST);
    cull(1);
    gl.cullFace(gl.BACK);
  }

  function resize(nw, nh) {
    const w = max(1, Math.floor(nw || 1280)), h = max(1, Math.floor(nh || 720));
    aspect = w / h;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (gl) gl.viewport(0, 0, w, h);
  }

  function drawMesh(k, mMat, u) {
    const m = meshes[k];
    if (!m) return;
    gl.uniformMatrix4fv(u.uModel, false, mMat);
    gl.uniformMatrix3fv(u.uNormalMat, false, mat3NormalFromMat4(mMat));
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
  }

  function render(state = {}) {
    if (!gl || !progs) return;
    const t = state.time || 0, p = state.player || { x: 0, y: 0, z: 6, yaw: 0 }, w = state.world || {};
    const { eye, target, fov, camSm: nextSm } = computeCameraRig(state, camSm);
    camSm = nextSm;
    const fwd = vec3Norm(vec3Sub(target, eye)), right = vec3Norm(vec3Cross(fwd, [0, 1, 0])), up = vec3Cross(right, fwd);
    const vp = mat4Mul(mat4Perspective(fov, aspect, 0.2, 210), mat4LookAt(eye, target, [0, 1, 0]));
    const light = computeZoneLighting(p.z, state.cameraOverride?.zoneBlend), dl = computeDynamicLights(state, light, p);
    const f = state.farmer, hd = state.hound, fOn = f && f.active !== false;
    state.anchors = projectWorldAnchors(vp, state);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    depth(0);
    gl.useProgram(progs.sky.p);
    setU(gl, progs.sky.u, {
      uCamForward: fwd, uCamRight: right, uCamUp: up, uHorizonColor: light.horizon,
      uZenithColor: light.zenith, uSunDir: light.sunDir, uSunColor: light.sunColor, uSunHalo: light.sunHalo,
    }, { uAspect: aspect, uTanHalfFov: tan(fov * 0.5), uTime: t, uTwilight: light.twilight });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    depth(1);

    const wu = progs.world.u, zMin = min(eye[2], target[2]) - 44, zMax = max(eye[2], target[2]) + 135;
    const inV = (z, pad = 16) => z >= zMin - pad && z <= zMax + pad;
    const da = (k, pos, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => drawMesh(k, mat4TRS(pos, rx, ry, rz, sx, sy, sz), wu);
    const dp = (k, o) => da(k, [o.x, o.y || 0, o.z], o.rx || 0, o.ry || 0, o.rz || 0, o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);

    gl.useProgram(progs.world.p);
    setCommonUniforms(gl, wu, vp, eye, light, dl, t);
    u1(wu.uAlpha, 1);

    for (const zn of ZONE_LIST) {
      for (let z0 = zn.zStart; z0 < zn.zEnd; z0 += 18) {
        const z1 = min(zn.zEnd, z0 + 18), cz = (z0 + z1) * 0.5;
        if (inV(cz, 18)) da(`ground_${zn.id}`, [0, zn.id === 'CREEK' && z0 >= 554 && z1 <= 598 ? -0.35 : 0, cz], 0, 0, 0, 22, 1, z1 - z0);
      }
    }

    const shafts = [], glows = [], shads = [[p.x, p.z, max(0.45, 0.85 - (p.y || 0) * 0.12)]];
    const glw = (a, k, pos, ry, sx, sz = sx) => glows.push([a, k, pos, 0, ry, 0, sx, 1, sz]);
    if (fOn) shads.push([f.x, f.z, 0.85]);
    if (hd?.active) shads.push([hd.x, hd.z, 0.65, 0.82]);

    for (const pr of w.props || []) {
      if (pr.mesh === 'lightShaft') { if (inV(pr.z, 24)) shafts.push(pr); continue; }
      if (!inV(pr.z, 32)) continue;
      if (pr.mesh === 'barrel') shads.push([pr.x, pr.z, 0.78 * (pr.sx ?? 1), 0.78 * (pr.sz ?? 1)]);
      const dbl = pr.mesh === 'cornStalk' || pr.mesh === 'waterTile';
      if (dbl) cull(0);
      dp(pr.mesh, pr);
      if (dbl) cull(1);
    }
    for (const r of w.ramps || []) if (inV(r.z, 10)) da('timberSlab', [r.x, r.height * 0.5, r.z], -atan2(r.height, r.length), r.ry || 0, 0, r.width, 0.22, hypot(r.length, r.height));
    for (const [arr, pad, y0, defM] of [[w.obstacles, 14], [w.hidingSpots, 8, 0], [w.gravySpills, 6, 0.01, 'gravySpill']]) {
      for (const o of arr || []) if (inV(o.z, pad)) {
        if (o.type === 'loftBeam') da('timberSlab', [o.x, o.y, o.z], 0, o.ry || 0, 0, o.width, o.height, o.length);
        else {
          if (o.type === 'barrel') shads.push([o.x, o.z, 0.78]);
          da(defM || o.type, [o.x, y0 ?? o.y ?? 0, o.z], 0, o.ry || 0);
        }
      }
    }
    (w.cornRings || []).forEach((rg, i) => !rg.collected && inV(rg.z, 6) && da('cornRing', [rg.x, rg.y + sin(t * 3.8 + i * 0.9) * 0.14, rg.z], 0, t * 2.4 + i * 0.7));
    for (const o of w.ovens || []) if (inV(o.z, 12)) {
      const ry = o.ry || 0, hi = o.heatIntensity ?? (o.active ? 1 : 0.22), cHi = o.heatIntensity ?? (o.active ? 1 : 0);
      da('brickOven', [o.x, 0, o.z], 0, ry, 0, 1.18);
      if (hi > 0.05) { cull(0); da('ovenFlames', [o.x + sin(ry) * 0.82, 0.92, o.z + cos(ry) * 0.82], 0, ry, 0, (0.52 + hi * 0.78 + sin(t * 17 + o.z) * 0.06) * 1.22); cull(1); }
      if (o.warning || cHi > 0.05) {
        const rng = o.heatRange || 6.8;
        glw(clamp(0.18 + cHi * 0.28 + sin(t * 9) * 0.05, 0.14, 0.46), 'floorCone', [o.x + sin(ry) * 0.55, 0.02, o.z + cos(ry) * 0.55], ry, rng * tan(o.heatHalfAngle || 0.5) * 1.95, rng);
      }
    }
    for (const k of w.knives || []) {
      const kz = k.currZ ?? k.z;
      if (!inV(kz, 10)) continue;
      const kx = k.currX ?? k.x, ky = k.currYaw ?? k.ry ?? 0;
      const kyPos = k.currY ?? k.y ?? 0.94;
      da('carvingKnife', [kx, kyPos, kz], k.currPitch ?? (k.active ? 0.56 : 0.18), ky, k.active ? sin(t * 14) * 0.08 : 0, 1.62);
      if (k.active || k.warning) {
        glows.push([0.86, 'floorArc', [kx, kyPos, kz], 0.52, ky, -0.25, 1.55, 1, 1.55]);
        glows.push([0.82, 'cleaverSlash', [kx, kyPos, kz], 0.42, ky, -0.32, 1.48, 1.48, 1.48]);
      }
    }
    if (fOn && f.lanternLit !== false && inV(f.z, 24)) {
      const rng = f.coneRange || 11.5;
      glw(0.24 + light.twilight * 0.18, 'floorConeLantern', [f.x, 0.02, f.z], f.yaw || 0, rng * tan(f.coneHalfAngle || 0.44) * 1.85, rng);
    }
    if (hd?.active && inV(hd.z, 22)) {
      const sp = hd.sniffPulse ?? (0.5 + 0.5 * sin(t * 5));
      glw(0.16 + sp * 0.18, 'floorRing', [hd.x, 0.02, hd.z], t * 1.6, 1.15 + sp * 0.85);
    }

    renderActorsPass(gl, progs, state, eye, light, dl, vp, inV, drawMesh);

    gl.useProgram(progs.world.p);
    gl.enable(gl.BLEND);
    blend(0);
    gl.depthMask(false);
    cull(0);

    u1(wu.uAlpha, 0.36);
    for (const [sx, sz, wx, wz = wx] of shads) da('shadowDisc', [sx, 0.01, sz], 0, 0, 0, wx, 1, wz);
    for (const [a, ...args] of glows) { u1(wu.uAlpha, a); da(...args); }
    if (fOn && (f.cleaverSwing || 0) > 0.35 && inV(f.z, 26)) {
      u1(wu.uAlpha, 0.24);
      drawMesh('cleaverSlash', mat4Mul(mat4TRS([f.x, f.y || 0, f.z], 0, f.yaw || 0), mat4TRS([0.42, 1.96, 0.44], 0.32, 0, -0.22, 1.15)), wu);
    }

    blend(1);
    u1(wu.uAlpha, 0.12);
    for (const pr of shafts) dp('lightShaft', pr);
    blend(0);

    const pts = w.particles || state.particles || state.fx || [];
    if (pts.length) { renderFxPass(gl, progs, fx, pts, 0, 1, vp, right, up); blend(1); renderFxPass(gl, progs, fx, pts, 2, 3, vp, right, up); }
    gl.disable(gl.BLEND);
    depth(1);
  }

  return { init, resize, render };
}

const { sin, cos, min, max, hypot, atan2, tan } = Math, STRIDE = 48, MAX_FX = 512;

function buildProg(gl, name, vs, fs) {
  const p = gl.createProgram();
  for (const [tp, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(tp);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
  const u = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--; ) {
    const { name: n, size } = gl.getActiveUniform(p, i);
    for (let j = 0; j < size; j++) { const k = j ? n.slice(0, -2) + j + ']' : n; u[k] = gl.getUniformLocation(p, k); }
  }
  return { p, u };
}

function bindVao(gl, vData, iData, szs, dyn = false) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const mkB = (tp, d, u) => { const b = gl.createBuffer(); gl.bindBuffer(tp, b); gl.bufferData(tp, d, u); return b; };
  const vbo = mkB(gl.ARRAY_BUFFER, vData, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  mkB(gl.ELEMENT_ARRAY_BUFFER, iData, gl.STATIC_DRAW);
  let off = 0;
  szs.forEach((sz, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, sz, gl.FLOAT, false, STRIDE, off); off += sz * 4; });
  gl.bindVertexArray(null);
  return { vao, vbo, count: iData.length, type: iData instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
}

function uploadMesh(gl, m, tint = null, matId = null) {
  const d = tint ? new Float32Array(m.data) : m.data;
  if (tint) for (let i = 0; i < d.length; i += 12) { d[i + 8] *= tint[0]; d[i + 9] *= tint[1]; d[i + 10] *= tint[2]; if (matId !== null) d[i + 11] = matId; }
  return bindVao(gl, d, m.indices, [3, 3, 2, 3, 1]);
}

function makeFxGpu(gl) {
  const idx = new Uint16Array(MAX_FX * 6);
  for (let i = 0; i < MAX_FX; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  return { ...bindVao(gl, MAX_FX * 4 * STRIDE, idx, [3, 2, 4, 3], true), data: new Float32Array(MAX_FX * 4 * 12) };
}
