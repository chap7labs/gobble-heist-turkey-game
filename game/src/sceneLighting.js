import { ZONES } from './config.js';
import { clamp, lerp, smoothstep, vec3Norm } from './math3d.js';

export function computeZoneLighting(z, zoneBlend) {
  if (zoneBlend?.from && zoneBlend?.to) return blendZones(ZONES[zoneBlend.from] || BARN, ZONES[zoneBlend.to] || BARN, clamp(zoneBlend.t ?? 0, 0, 1));
  const pz = typeof zoneBlend === 'number' ? zoneBlend : z;
  for (const [i, cut, bw] of [[0, 180, 20], [1, 360, 20], [2, 540, 14]]) {
    if (pz >= cut - bw && pz <= cut + bw) return blendZones(ZONE_LIST[i], ZONE_LIST[i + 1], smoothstep(cut - bw, cut + bw, pz));
  }
  const zn = ZONE_LIST.find((x) => pz < x.zEnd) || ZONE_LIST[3];
  return blendZones(zn, zn, 0);
}

export function computeDynamicLights(state, light, player) {
  const [best] = near(state.world?.ovens, (o) => abs(o.z - player.z) * (o.active || (o.heatIntensity || 0) > 0.2 ? 0.45 : 1));
  const heat = best ? (best.heatIntensity ?? (best.active ? 1 : 0.42)) : 0, ry = best?.ry || 0;
  const f = state.farmer, fy = f?.yaw || 0, fOn = f && f.active !== false;
  return {
    pos: [
      best ? [best.x + sin(ry) * 0.95, 1.38, best.z + cos(ry) * 0.95] : [0, -20, 0],
      fOn ? [f.x - cos(fy) * 0.42 + sin(fy) * 0.5, (f.y || 0) + 1, f.z + sin(fy) * 0.42 + cos(fy) * 0.5] : [0, -20, 0],
      [0, 2.2, KITCHEN.exitZ],
    ],
    col: [L_OVEN.map((c) => c * (0.78 + heat * 0.42)), L_LANTERN.map((c) => c * (1 + light.twilight * 0.65)), L_DOOR],
    rad: [best ? (heat > 0.15 ? 11.5 : 8.5) : 0, fOn ? 12 + light.twilight * 8 : 0, 26],
  };
}

export function projectWorldAnchors(vp, state) {
  const p = state.player || { x: 0, y: 0, z: 0 }, off = { x: 0, y: 0, visible: false };
  const [nOv, nOvD] = near(state.world?.ovens, (o) => hypot(o.x - p.x, o.z - p.z));
  const [nKn, nKnD] = near(state.world?.knives, (o) => hypot((o.currX ?? o.x) - p.x, (o.currZ ?? o.z) - p.z));
  const inKit = state.zone?.id === 'KITCHEN' || (p.z >= KITCHEN.zStart && p.z < KITCHEN.zEnd);
  const inCrk = state.zone?.id === 'CREEK' || state.phase === 'ESCAPED' || p.z >= CREEK.zStart;
  return {
    kitchenMenu: inKit ? proj(vp, 5.9, 2.95, 521.5) : off,
    ovenSign: nOv && nOvD <= 18 ? proj(vp, nOv.x + sin(nOv.ry || 0) * 0.45, 2.65, nOv.z + cos(nOv.ry || 0) * 0.45) : off,
    knifeTag: nKn && nKnD <= 16 ? proj(vp, (nKn.currX ?? nKn.x) + 0.15, (nKn.currY ?? nKn.y ?? 1.4) + 0.54, nKn.currZ ?? nKn.z) : off,
    escapeSign: inKit && abs(KITCHEN.exitZ - p.z) <= 45 ? proj(vp, 0, 4.35, KITCHEN.exitZ) : off,
    sanctuarySign: inCrk ? proj(vp, 3.2, 2.25, 560.0) : off,
    turkeyPop: proj(vp, p.x, (p.y || 0) + 1.55, p.z),
  };
}

export function computeCameraRig(state, camSm) {
  const t = state.time || 0, p = state.player || { x: 0, y: 0, z: 6 }, ov = state.cameraOverride;
  if (ov) return { eye: ov.eye, target: ov.target, fov: ov.fov || 0.907571, camSm };
  const sh = state.shake, isO = sh && typeof sh === 'object';
  const sx = isO ? (sh.x || 0) : sin(t * 53) * (sh || 0) * 0.35, sy = isO ? (sh.y || 0) : cos(t * 61) * (sh || 0) * 0.25;
  const cO = (p.crouching || p.hidden) ? -0.45 : 0;
  const dE = [p.x * 0.68, max(1.75, p.y + 3.9 + cO + (p.gliding ? 0.38 : 0)), p.z - 6.8], dT = [p.x * 0.72, p.y + 1.05 + cO * 0.35, p.z + 5.2];
  const sm = camSm && abs(camSm.eye[2] - dE[2]) <= 22 ? camSm : { eye: dE.slice(), target: dT.slice() };
  if (sm === camSm) for (let i = 0; i < 3; i++) { sm.eye[i] = lerp(sm.eye[i], dE[i], 0.24); sm.target[i] = lerp(sm.target[i], dT[i], 0.28); }
  return { eye: [sm.eye[0] + sx, sm.eye[1] + sy, sm.eye[2]], target: [sm.target[0] + sx * 0.4, sm.target[1], sm.target[2]], fov: 0.942478, camSm: sm };
}

export const ZONE_LIST = [ZONES.BARN, ZONES.ORCHARD, ZONES.KITCHEN, ZONES.CREEK];

const { abs, sin, cos, max, hypot } = Math, { BARN, KITCHEN, CREEK } = ZONES;
const L_OVEN = [1.55, 0.72, 0.2], L_LANTERN = [0.76, 0.54, 0.24], L_DOOR = [0.55, 0.89, 1];
const l3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function near(list, distFn) {
  let best = null, bestD = Infinity;
  for (const o of list || []) { const d = distFn(o); if (d < bestD) { bestD = d; best = o; } }
  return [best, bestD];
}

function blendZones(a, b, t) {
  const [zenith, horizon, sunColor, ambient, fogColor, groundColor] =
    ['zenith', 'horizon', 'sunColor', 'ambientColor', 'fogColor', 'groundTint'].map((k) => l3(a[k], b[k], t));
  const ft = clamp((lerp(a.fogDensity, b.fogDensity, t) - 0.005) / 0.007, 0, 1);
  return {
    sunDir: vec3Norm(l3(a.sunDir, b.sunDir, t)), zenith, horizon, sunColor,
    sunHalo: l3(horizon, sunColor, 0.55), ambient, fogColor, groundColor,
    twilight: lerp(a.twilight, b.twilight, t), fogNear: lerp(26, 14, ft), fogFar: lerp(128, 86, ft),
  };
}

function proj(vp, wx, wy, wz) {
  const d = (i) => vp[i] * wx + vp[i + 4] * wy + vp[i + 8] * wz + vp[i + 12], cw = d(3);
  if (cw <= 0.1) return { x: 0, y: 0, visible: false };
  const sx = (d(0) / cw * 0.5 + 0.5) * 1280, sy = (0.5 - d(1) / cw * 0.5) * 720;
  return { x: sx, y: sy, visible: sx > 20 && sx < 1260 && sy > 20 && sy < 700 };
}
