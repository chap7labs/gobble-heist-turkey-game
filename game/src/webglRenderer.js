// Gobble Heist: Hearth & Harvest - WebGL2 5-Pass 3D Renderer
import { ZONES } from './config.js';
import {
  clamp, lerp, smoothstep, vec3Sub, vec3Cross, vec3Norm,
  mat4Perspective, mat4LookAt, mat4Mul, mat4TRS, mat3NormalFromMat4,
} from './math3d.js';
import { MeshBuilder, buildMeshLibrary } from './meshes.js';

const { sin, cos, abs, min, max, hypot, atan2, tan, PI } = Math;
const STRIDE = 48, MAX_FX = 512, ZLIST = [ZONES.BARN, ZONES.ORCHARD, ZONES.KITCHEN, ZONES.CREEK];
const L_OVEN = [1, 0.416, 0.102], L_LANT = [0.72, 0.50, 0.22], L_DOOR = [0.549, 0.886, 1];
const l3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function cloneTint(m, tint, matId = null) {
  const d = new Float32Array(m.data);
  for (let i = 0; i < d.length; i += 12) { d[i + 8] *= tint[0]; d[i + 9] *= tint[1]; d[i + 10] *= tint[2]; if (matId !== null) d[i + 11] = matId; }
  return { data: d, indices: m.indices };
}

function blendZones(a, b, t) {
  const hz = l3(a.horizon, b.horizon, t), sc = l3(a.sunColor, b.sunColor, t), ft = clamp((lerp(a.fogDensity, b.fogDensity, t) - 0.005) / 0.007, 0, 1);
  return {
    sunDir: vec3Norm(l3(a.sunDir, b.sunDir, t)), zenith: l3(a.zenith, b.zenith, t), horizon: hz, sunColor: sc, sunHalo: l3(hz, sc, 0.55),
    ambient: l3(a.ambientColor, b.ambientColor, t), fogColor: l3(a.fogColor, b.fogColor, t), groundColor: l3(a.groundTint, b.groundTint, t),
    twilight: lerp(a.twilight, b.twilight, t), fogNear: lerp(26, 14, ft), fogFar: lerp(128, 86, ft),
  };
}

function sampleZoneLighting(z, zb) {
  if (zb && zb.from && zb.to) return blendZones(ZONES[zb.from] || ZONES.BARN, ZONES[zb.to] || ZONES.BARN, clamp(zb.t ?? 0, 0, 1));
  const pz = typeof zb === 'number' ? zb : z, cuts = [180, 360, 540], bands = [20, 20, 14];
  for (let i = 0; i < 3; i++) if (pz >= cuts[i] - bands[i] && pz <= cuts[i] + bands[i]) return blendZones(ZLIST[i], ZLIST[i + 1], smoothstep(cuts[i] - bands[i], cuts[i] + bands[i], pz));
  for (let i = 0; i < 4; i++) if (pz < ZLIST[i].zEnd || i === 3) return blendZones(ZLIST[i], ZLIST[i], 0);
  return blendZones(ZONES.BARN, ZONES.BARN, 0);
}

export function createWebGLRenderer(canvas) {
  let gl = null, progs = null, meshes = {}, fxGpu = null, width = 1280, height = 720, aspect = 1280 / 720, cSm = null;
  const u1 = (l, v) => gl.uniform1f(l, v), u3 = (l, v) => gl.uniform3fv(l, v), m4 = (l, v) => gl.uniformMatrix4fv(l, false, v);
  const cull = (on) => (on ? gl.enable : gl.disable).call(gl, gl.CULL_FACE);

  function compile(type, src, lbl) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const e = gl.getShaderInfoLog(s) || 'Compile error'; gl.deleteShader(s); throw new Error(`Shader [${lbl}]: ${e}`); }
    return s;
  }

  function link(name, vs, fs) {
    const p = gl.createProgram(), v = compile(gl.VERTEX_SHADER, vs, `${name}.vert`), f = compile(gl.FRAGMENT_SHADER, fs, `${name}.frag`);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); gl.deleteShader(v); gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const e = gl.getProgramInfoLog(p) || 'Link error'; gl.deleteProgram(p); throw new Error(`Program [${name}]: ${e}`); }
    return p;
  }

  const getU = (p, names) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
  const setAttribs = (szs) => { let o = 0; szs.forEach((s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, STRIDE, o); o += s * 4; }); };

  function uploadMesh(m) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ebo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.indices, gl.STATIC_DRAW);
    setAttribs([3, 3, 2, 3, 1]); gl.bindVertexArray(null);
    return { vao, count: m.indices.length, type: m.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
  }

  async function init() {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 context unavailable');
    const loadP = async (n) => {
      const [vs, fs] = await Promise.all(['vert', 'frag'].map(async (e) => {
        const r = await fetch(`./shaders/${n}.${e}`);
        if (!r.ok) throw new Error(`Shader fetch (${r.status}): ${n}.${e}`);
        return r.text();
      }));
      return link(n, vs, fs);
    };
    const [skyP, worldP, actorP, fxP] = await Promise.all(['sky', 'world', 'actor', 'fx'].map(loadP));
    const l3u = (n) => [0, 1, 2].map((i) => `${n}[${i}]`);
    const cmn = ['uModel', 'uViewProj', 'uNormalMat', 'uCamPos', 'uSunDir', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uFogColor', 'uFogNear', 'uFogFar', 'uTime', ...l3u('uLightPos'), ...l3u('uLightColor'), ...l3u('uLightRadius')];
    progs = {
      sky: { p: skyP, u: getU(skyP, ['uCamForward', 'uCamRight', 'uCamUp', 'uAspect', 'uTanHalfFov', 'uHorizonColor', 'uZenithColor', 'uSunDir', 'uSunColor', 'uSunHalo', 'uTime', 'uTwilight']) },
      world: { p: worldP, u: getU(worldP, [...cmn, 'uAlpha']) },
      actor: { p: actorP, u: getU(actorP, [...cmn, 'uMatMode', 'uRimColor', 'uRimPower', 'uHitFlash']) },
      fx: { p: fxP, u: getU(fxP, ['uViewProj', 'uCamRight', 'uCamUp']) },
    };
    const lib = buildMeshLibrary(); meshes = {};
    for (const [k, v] of Object.entries(lib)) meshes[k] = uploadMesh(v);
    for (const z of ZLIST) meshes[`ground_${z.id}`] = uploadMesh(cloneTint(lib.groundTile, z.groundTint, z.id === 'KITCHEN' ? 0 : 3));
    meshes.floorCone = uploadMesh(cloneTint(lib.floorCone, [1.22, 0.88, 0.65]));
    meshes.floorConeLantern = uploadMesh(cloneTint(lib.floorCone, [1, 1.55, 2.2]));
    const sb = new MeshBuilder(); sb.addSlab(0, 0, 0, 1, 1, 1, [0.58, 0.36, 0.2], 2, 0.02, 1, 1);
    meshes.timberSlab = uploadMesh(sb.build());
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ebo = gl.createBuffer(), idx = new Uint16Array(MAX_FX * 6);
    for (let i = 0; i < MAX_FX; i++) { const v = i * 4; idx.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6); }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, MAX_FX * 4 * STRIDE, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    setAttribs([3, 2, 4, 3]); gl.bindVertexArray(null);
    fxGpu = { vao, vbo, data: new Float32Array(MAX_FX * 4 * 12) };
    resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
    gl.enable(gl.DEPTH_TEST); cull(true); gl.cullFace(gl.BACK);
  }

  function resize(w, h) {
    width = max(1, Math.floor(w || 1280)); height = max(1, Math.floor(h || 720)); aspect = width / height;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    if (gl) gl.viewport(0, 0, width, height);
  }

  function applyCommon(u, vp, eye, l, dl, t) {
    m4(u.uViewProj, vp); u3(u.uCamPos, eye); u3(u.uSunDir, l.sunDir); u3(u.uSunColor, l.sunColor);
    u3(u.uSkyColor, l.ambient); u3(u.uGroundColor, l.groundColor); u3(u.uFogColor, l.fogColor);
    u1(u.uFogNear, l.fogNear); u1(u.uFogFar, l.fogFar); u1(u.uTime, t);
    for (let i = 0; i < 3; i++) { u3(u[`uLightPos[${i}]`], dl.pos[i]); u3(u[`uLightColor[${i}]`], dl.col[i]); u1(u[`uLightRadius[${i}]`], dl.rad[i]); }
  }

  function drawMat(key, model, u) {
    const m = meshes[key]; if (!m) return;
    m4(u.uModel, model); gl.uniformMatrix3fv(u.uNormalMat, false, mat3NormalFromMat4(model));
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.type, 0);
  }

  function computeLights(state, light, player) {
    let best = null, bestD = Infinity;
    for (const o of state.world?.ovens || []) { const d = abs(o.z - player.z) * (o.active || (o.heatIntensity || 0) > 0.2 ? 0.45 : 1); if (d < bestD) { bestD = d; best = o; } }
    const heat = best ? (best.heatIntensity ?? (best.active ? 1 : 0.35)) : 0;
    const p0 = best ? [best.x + sin(best.ry || 0) * 0.9, 1.35, best.z + cos(best.ry || 0) * 0.9] : [0, -20, 0];
    const f = state.farmer, tw = 1 + light.twilight * 0.65;
    let p1 = [0, -20, 0], r1 = 0;
    if (f && f.active !== false) { const fy = f.yaw || 0; p1 = [f.x - cos(fy) * 0.42 + sin(fy) * 0.5, (f.y || 0) + 1, f.z + sin(fy) * 0.42 + cos(fy) * 0.5]; r1 = 12 + light.twilight * 8; }
    return { pos: [p0, p1, [0, 2.2, ZONES.KITCHEN.exitZ]], col: [L_OVEN.map((c) => c * (0.7 + heat * 0.8)), L_LANT.map((c) => c * tw), L_DOOR], rad: [best ? 9 + heat * 9 : 0, r1, 26] };
  }

  function drawFx(pts, kA, kB, u, vp, cr, cu) {
    const d = fxGpu.data, offs = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; let n = 0;
    for (let i = 0; i < pts.length && n < MAX_FX; i++) {
      const p = pts[i], k = p.kind ?? 0; if (k !== kA && k !== kB) continue;
      const a = p.a ?? (p.color ? p.color[3] : 1); if (a <= 0.005) continue;
      const c = p.color || [1, 1, 1], r = p.r ?? c[0], g = p.g ?? c[1], b = p.b ?? c[2], sz = p.size ?? 0.3, rot = p.rot ?? 0;
      for (let v = 0; v < 4; v++) d.set([p.x, p.y, p.z, offs[v][0], offs[v][1], r, g, b, a, sz, rot, k], (n * 4 + v) * 12);
      n++;
    }
    if (!n) return;
    gl.useProgram(progs.fx.p); m4(u.uViewProj, vp); u3(u.uCamRight, cr); u3(u.uCamUp, cu);
    gl.bindVertexArray(fxGpu.vao); gl.bindBuffer(gl.ARRAY_BUFFER, fxGpu.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n * 48));
    gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
  }

  function render(state = {}) {
    if (!gl || !progs) return;
    const t = state.time || 0, p = state.player || { x: 0, y: 0, z: 6, yaw: 0 }, w = state.world || {}, ov = state.cameraOverride;
    const sM = typeof state.shake === 'number' ? state.shake : 0;
    const sx = typeof state.shake === 'object' ? (state.shake.x || 0) : sin(t * 53) * sM * 0.35;
    const sy = typeof state.shake === 'object' ? (state.shake.y || 0) : cos(t * 61) * sM * 0.25;
    let eye, target, fov;
    if (ov) { eye = ov.eye; target = ov.target; fov = ov.fov || (52 * PI) / 180; }
    else {
      const cO = (p.crouching || p.hidden) ? -0.45 : 0, gO = p.gliding ? 0.38 : 0;
      const dE = [p.x * 0.68, max(1.75, p.y + 3.9 + cO + gO), p.z - 6.8], dT = [p.x * 0.72, p.y + 1.05 + cO * 0.35, p.z + 5.2];
      if (!cSm || abs(cSm.eye[2] - dE[2]) > 22) cSm = { eye: dE.slice(), target: dT.slice() };
      else for (let i = 0; i < 3; i++) { cSm.eye[i] = lerp(cSm.eye[i], dE[i], 0.24); cSm.target[i] = lerp(cSm.target[i], dT[i], 0.28); }
      eye = [cSm.eye[0] + sx, cSm.eye[1] + sy, cSm.eye[2]]; target = [cSm.target[0] + sx * 0.4, cSm.target[1], cSm.target[2]];
      fov = (54 * PI) / 180;
    }
    const fwd = vec3Norm(vec3Sub(target, eye)), right = vec3Norm(vec3Cross(fwd, [0, 1, 0])), up = vec3Cross(right, fwd);
    const vp = mat4Mul(mat4Perspective(fov, aspect, 0.2, 210), mat4LookAt(eye, target, [0, 1, 0]));
    const light = sampleZoneLighting(p.z, ov?.zoneBlend), dl = computeLights(state, light, p);
    const f = state.farmer, hd = state.hound;
    const proj = (wx, wy, wz) => {
      const cw = vp[3] * wx + vp[7] * wy + vp[11] * wz + vp[15];
      if (cw <= 0.1) return { x: 0, y: 0, visible: false };
      const sx = ((vp[0] * wx + vp[4] * wy + vp[8] * wz + vp[12]) / cw * 0.5 + 0.5) * 1280;
      const sy = (0.5 - (vp[1] * wx + vp[5] * wy + vp[9] * wz + vp[13]) / cw * 0.5) * 720;
      return { x: sx, y: sy, visible: sx > 20 && sx < 1260 && sy > 20 && sy < 700 };
    };
    let nOv = null, nOvD = 1e9;
    for (const o of w.ovens || []) { const d = hypot(o.x - p.x, o.z - p.z); if (d < nOvD) { nOvD = d; nOv = o; } }
    const inKit = state.zone?.id === 'KITCHEN' || (p.z >= ZONES.KITCHEN.zStart && p.z < ZONES.KITCHEN.zEnd);
    const inCrk = state.zone?.id === 'CREEK' || state.phase === 'ESCAPED' || p.z >= ZONES.CREEK.zStart;
    const off = { x: 0, y: 0, visible: false };
    state.anchors = {
      farmerSpeech: f && f.active !== false ? proj(f.x, (f.y || 0) + 2.55, f.z) : off,
      kitchenMenu: inKit ? proj(5.9, 2.95, 521.5) : off,
      ovenSign: nOv && nOvD <= 18 ? proj(nOv.x + sin(nOv.ry || 0) * 0.45, 2.48, nOv.z + cos(nOv.ry || 0) * 0.45) : off,
      escapeSign: inKit && abs(ZONES.KITCHEN.exitZ - p.z) <= 45 ? proj(0, 4.75, ZONES.KITCHEN.exitZ) : off,
      sanctuarySign: inCrk ? proj(3.2, 2.25, 560.0) : off,
      turkeyPop: proj(p.x, (p.y || 0) + 1.55, p.z),
    };

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); cull(false);
    {
      const { p: sp, u } = progs.sky; gl.useProgram(sp);
      u3(u.uCamForward, fwd); u3(u.uCamRight, right); u3(u.uCamUp, up); u1(u.uAspect, aspect); u1(u.uTanHalfFov, tan(fov * 0.5));
      u3(u.uHorizonColor, light.horizon); u3(u.uZenithColor, light.zenith); u3(u.uSunDir, light.sunDir);
      u3(u.uSunColor, light.sunColor); u3(u.uSunHalo, light.sunHalo); u1(u.uTime, t); u1(u.uTwilight, light.twilight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); cull(true);

    const wu = progs.world.u, zMin = min(eye[2], target[2]) - 44, zMax = max(eye[2], target[2]) + 135;
    const inV = (z, pad = 16) => z >= zMin - pad && z <= zMax + pad;
    const da = (k, pos, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => drawMat(k, mat4TRS(pos, rx, ry, rz, sx, sy, sz), wu);
    const d0 = (k, pos, ry = 0) => da(k, pos, 0, ry);
    gl.useProgram(progs.world.p); applyCommon(wu, vp, eye, light, dl, t); u1(wu.uAlpha, 1);

    for (const zn of ZLIST) for (let z0 = zn.zStart; z0 < zn.zEnd; z0 += 18) {
      const z1 = min(zn.zEnd, z0 + 18), cz = (z0 + z1) * 0.5;
      if (inV(cz, 18)) da(`ground_${zn.id}`, [0, zn.id === 'CREEK' && z0 >= 554 && z1 <= 598 ? -0.35 : 0, cz], 0, 0, 0, 22, 1, z1 - z0);
    }
    const props = w.props || [];
    for (const pr of props) {
      if (pr.mesh === 'lightShaft' || !inV(pr.z, 32)) continue;
      const dbl = pr.mesh === 'cornStalk' || pr.mesh === 'waterTile'; if (dbl) cull(false);
      da(pr.mesh, [pr.x, pr.y || 0, pr.z], pr.rx || 0, pr.ry || 0, pr.rz || 0, pr.sx ?? 1, pr.sy ?? 1, pr.sz ?? 1);
      if (dbl) cull(true);
    }
    for (const r of w.ramps || []) if (inV(r.z, 10)) da('timberSlab', [r.x, r.height * 0.5, r.z], -atan2(r.height, r.length), r.ry || 0, 0, r.width, 0.22, hypot(r.length, r.height));
    for (const o of w.obstacles || []) if (inV(o.z, 14)) o.type === 'loftBeam' ? da('timberSlab', [o.x, o.y, o.z], 0, o.ry || 0, 0, o.width, o.height, o.length) : d0(o.type, [o.x, o.y || 0, o.z], o.ry || 0);
    for (const h of w.hidingSpots || []) if (inV(h.z, 8)) d0(h.type, [h.x, 0, h.z], h.ry || 0);
    for (const g of w.gravySpills || []) if (inV(g.z, 6)) d0('gravySpill', [g.x, 0.01, g.z], g.ry || 0);
    for (let i = 0; i < (w.cornRings || []).length; i++) { const rg = w.cornRings[i]; if (!rg.collected && inV(rg.z, 6)) d0('cornRing', [rg.x, rg.y + sin(t * 3.8 + i * 0.9) * 0.14, rg.z], t * 2.4 + i * 0.7); }
    for (const o of w.ovens || []) {
      if (!inV(o.z, 12)) continue;
      const ry = o.ry || 0, hi = o.heatIntensity ?? (o.active ? 1 : 0.22); d0('brickOven', [o.x, 0, o.z], ry);
      if (hi > 0.05) { cull(false); const fs = 0.52 + hi * 0.78 + sin(t * 17 + o.z) * 0.06; da('ovenFlames', [o.x + sin(ry) * 0.74, 0.88, o.z + cos(ry) * 0.74], 0, ry, 0, fs, fs, fs); cull(true); }
    }
    for (const k of w.knives || []) { const kz = k.currZ ?? k.z; if (inV(kz, 10)) da('carvingKnife', [k.currX ?? k.x, k.currY ?? k.y ?? 0.94, kz], 0, k.currYaw ?? k.ry ?? 0, k.active ? sin(t * 14) * 0.08 : 0, 1.38, 1.38, 1.38); }

    const au = progs.actor.u; gl.useProgram(progs.actor.p); applyCommon(au, vp, eye, light, dl, t);
    const dc = (r, k, m, pos, rx = 0, ry = 0, rz = 0) => { u1(au.uMatMode, m); drawMat(k, mat4Mul(r, mat4TRS(pos, rx, ry, rz, 1, 1, 1)), au); };
    const dusk = light.twilight > 0.4;
    {
      const sq = (p.crouching || p.hidden) ? 0.62 : 1, wd = (p.crouching || p.hidden) ? 1.12 : 1, vs = p.visualScale || 1;
      const sp = p.stridePhase ?? (t * 12), air = (p.y || 0) > 0.12, bob = air ? 0 : abs(sin(sp)) * 0.055;
      const legA = air ? 0.35 : sin(sp) * 0.55, wSpr = p.wingSpread ?? (p.gliding ? 0.95 : 0);
      const wFlap = p.gliding ? sin(t * 22) * 0.28 : (air ? sin(t * 20) * 0.62 : sin(sp) * 0.12);
      const root = mat4TRS([p.x, (p.y || 0) + bob, p.z], p.pitch || 0, p.yaw || 0, p.roll || 0, wd * vs, sq * vs, wd * vs);
      gl.uniform3f(au.uRimColor, 1, dusk ? 0.84 : 0.78, dusk ? 0.42 : 0.38); u1(au.uRimPower, 2.3);
      u1(au.uHitFlash, p.hitFlash ?? (p.invulnTimer > 0 ? (sin(t * 28) * 0.5 + 0.5) * 0.55 : 0));
      u1(au.uMatMode, 1); drawMat('turkeyBody', root, au);
      dc(root, 'turkeyTail', 1, [0, 0.56, -0.34], -0.14 + sin(t * 6) * 0.08);
      dc(root, 'turkeyHead', 0, [0, 0.78, 0.16], sin(sp * 2) * 0.1);
      cull(false); for (const s of [-1, 1]) dc(root, s < 0 ? 'turkeyWingL' : 'turkeyWingR', 1, [s * 0.28, 0.56, 0.02], wFlap * 0.4, s * wSpr * 0.35, s * (wSpr * 0.85 + wFlap)); cull(true);
      for (const s of [-1, 1]) dc(root, 'turkeyLeg', 3, [s * 0.15, 0.36, 0.02], -s * legA);
    }
    if (f && f.active !== false && inV(f.z, 26)) {
      const legA = sin(f.stridePhase ?? (t * 9.5)) * 0.48, root = mat4TRS([f.x, f.y || 0, f.z], 0, f.yaw || 0, 0, 1, 1, 1);
      gl.uniform3f(au.uRimColor, 1, dusk ? 0.84 : 0.68, dusk ? 0.42 : 0.24); u1(au.uRimPower, 2.6); u1(au.uHitFlash, 0);
      dc(root, 'farmerTorso', 2, [0, 0.84, 0], 0.06); dc(root, 'farmerHead', 0, [0, 1.82, 0.04], 0.04);
      dc(root, 'farmerArmCleaver', 0, [0.42, 1.72, 0.04], -0.25 - (f.cleaverSwing || 0) * 1.35);
      dc(root, 'farmerArmLantern', 0, [-0.42, 1.72, 0.06], -0.22 + sin(t * 3.2) * 0.12);
      for (const s of [-1, 1]) dc(root, 'farmerLeg', 0, [s * 0.2, 0.86, 0], -s * legA);
    }
    if (hd && hd.active && inV(hd.z, 26)) {
      const sp = hd.stridePhase ?? (t * 14), lF = sin(sp) * 0.55, lB = sin(sp + 2.4) * 0.55;
      const root = mat4TRS([hd.x, hd.y || 0, hd.z], 0, hd.yaw || 0, 0, 1, 1, 1);
      gl.uniform3f(au.uRimColor, 1, 0.82, 0.34); u1(au.uRimPower, 2.5); u1(au.uHitFlash, 0);
      u1(au.uMatMode, 0); drawMat('houndBody', root, au);
      dc(root, 'houndHead', 0, [0, 0.56, 0.44], hd.sniffing ? 0.34 + sin(t * 11) * 0.14 : sin(t * 5) * 0.06);
      dc(root, 'houndTail', 0, [0, 0.62, -0.36], 0, 0, sin(t * 14) * 0.45);
      for (const [z, a] of [[0.28, lF], [-0.28, lB]]) for (const [s, o] of [[-1, 0], [1, 0.3]]) dc(root, 'houndLeg', 0, [s * 0.15, 0.42, z], a + o);
    }

    gl.useProgram(progs.world.p); applyCommon(wu, vp, eye, light, dl, t);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); cull(false);
    gl.uniform1f(wu.uAlpha, 0.36);
    const pSh = max(0.45, 0.85 - (p.y || 0) * 0.12);
    da('shadowDisc', [p.x, 0.01, p.z], 0, 0, 0, pSh, 1, pSh);
    if (f && f.active !== false) da('shadowDisc', [f.x, 0.01, f.z], 0, 0, 0, 0.85, 1, 0.85);
    if (hd && hd.active) da('shadowDisc', [hd.x, 0.01, hd.z], 0, 0, 0, 0.65, 1, 0.82);
    for (const pr of props) if (pr.mesh === 'barrel' && inV(pr.z, 18)) da('shadowDisc', [pr.x, 0.01, pr.z], 0, 0, 0, 0.78 * (pr.sx ?? 1), 1, 0.78 * (pr.sz ?? 1));
    for (const h of w.hidingSpots || []) if (h.type === 'barrel' && inV(h.z, 18)) da('shadowDisc', [h.x, 0.01, h.z], 0, 0, 0, 0.78, 1, 0.78);

    for (const o of w.ovens || []) {
      const hi = o.heatIntensity ?? (o.active ? 1 : 0); if (!inV(o.z, 12) || (!o.warning && hi <= 0.05)) continue;
      const rng = o.heatRange || 6.8, ry = o.ry || 0; u1(wu.uAlpha, clamp(0.32 + hi * 0.54 + sin(t * 9) * 0.07, 0.24, 0.88));
      da('floorCone', [o.x + sin(ry) * 0.55, 0.02, o.z + cos(ry) * 0.55], 0, ry, 0, rng * tan(o.heatHalfAngle || 0.5) * 1.95, 1, rng);
    }
    if (f && f.active !== false && f.lanternLit !== false && inV(f.z, 24)) {
      const rng = f.coneRange || 11.5; u1(wu.uAlpha, 0.24 + light.twilight * 0.18);
      da('floorConeLantern', [f.x, 0.02, f.z], 0, f.yaw || 0, 0, rng * tan(f.coneHalfAngle || 0.44) * 1.85, 1, rng);
    }
    for (const k of w.knives || []) {
      const kz = k.currZ ?? k.z; if (!inV(kz, 10) || (!k.active && !k.warning)) continue;
      const wa = k.warningAlpha ?? (k.active ? 1 : 0.5 + 0.5 * sin(t * 10));
      u1(wu.uAlpha, clamp(0.68 + wa * 0.28, 0.55, 0.92)); da('floorArc', [k.currX ?? k.x, 0.02, kz], 0, k.currYaw ?? k.ry ?? 0, 0, 1.85, 1, 1.85);
    }
    if (hd && hd.active && inV(hd.z, 22)) {
      const sp = hd.sniffPulse ?? (0.5 + 0.5 * sin(t * 5)), sc = 1.4 + sp * 1.45;
      u1(wu.uAlpha, 0.28 + sp * 0.32); da('floorRing', [hd.x, 0.02, hd.z], 0, t * 1.6, 0, sc, 1, sc);
    }
    if (f && f.active !== false && (f.cleaverSwing || 0) > 0.35 && inV(f.z, 26)) {
      u1(wu.uAlpha, 0.24);
      drawMat('cleaverSlash', mat4Mul(mat4TRS([f.x, f.y || 0, f.z], 0, f.yaw || 0, 0, 1, 1, 1), mat4TRS([0.42, 1.96, 0.44], 0.32, 0, -0.22, 1.15, 1.15, 1.15)), wu);
    }

    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); u1(wu.uAlpha, 0.12);
    for (const pr of props) if (pr.mesh === 'lightShaft' && inV(pr.z, 24)) da('lightShaft', [pr.x, pr.y || 0, pr.z], pr.rx || 0, pr.ry || 0, pr.rz || 0, pr.sx ?? 1, pr.sy ?? 1, pr.sz ?? 1);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const pts = state.particles || state.fx || [];
    if (pts.length) { const fu = progs.fx.u; drawFx(pts, 0, 1, fu, vp, right, up); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); drawFx(pts, 2, 3, fu, vp, right, up); }
    gl.disable(gl.BLEND); gl.depthMask(true); cull(true);
  }

  return { init, resize, render };
}
