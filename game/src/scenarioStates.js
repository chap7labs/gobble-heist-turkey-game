import { ZONES } from './config.js';
import { spawnEffectParticle } from './kitchenHazards.js';

export function loadPlayableCheckpointState(st, id) {
  const { player: p, farmer: f, hound: h, world: w } = st;
  const [z, cam, s, cp, cf, ch, cov, ckn] = SHOTS[id] || SHOTS.escaped_sanctuary;
  const [phase, time, cd = 120, cb = null, score, closeShaves, knivesDodged, cornCollected, combo] = s;
  const isP = phase === 'PLAYING';

  Object.assign(st, {
    particles: [],
    decoys: [],
    events: [],
    shake: 0,
    zone: ZONES[z],
    phase,
    mode: phase.toLowerCase(),
    time,
    countdownSec: cd,
    caughtBy: cb,
    demoHoverId: isP ? 'choice_1' : null,
    tacticalSplit: isP ? { active: true, id: 'kitchen_split', title: 'KITCHEN SPLIT \u2014 YOUR CALL', timer: 2.5, resolved: null, cooldown: 0 } : null,
    callout: isP ? { text: 'CLOSE SHAVE!', rewardText: '+450', timer: 1.6, maxTimer: 2 } : null,
    cameraOverride: { eye: cam[0], target: cam[1], fov: cam[2] * PI / 180, zoneBlend: cam[3] },
  });

  if (score) {
    Object.assign(st, {
      score,
      closeShaves,
      knivesDodged,
      cornCollected,
      combo,
      maxCombo: combo,
      skillStreak: { tier: combo, label: SK[combo - 1] },
    });
    if (!isP) st.bestScore = Math.max(st.bestScore || 0, 6480);
  }

  p.vx = p.vy = p.vz = p.hideTimer = p.ventSprintTimer = 0;
  p.gliding = p.hidden = false;
  [p.x, p.y, p.z, p.yaw, p.wingSpread, p.visualScale, p.stamina, p.stridePhase = 0.5, p.crouching = false, p.lives = 3, p.hitFlash = 0, p.pitch = 0, p.roll = 0] = cp;
  p.animPhase = p.stridePhase;

  f.active = true;
  f.y = 0;
  [f.x, f.z, f.yaw, f.state, f.alert, f.cleaverSwing, f.searches, f.gapMeters, f.stridePhase = 0.6, f.lanternLit = true] = cf;
  f.animPhase = f.stridePhase;

  if (ch) {
    h.active = true;
    h.y = 0;
    [h.x, h.z, h.yaw, h.state, h.sniffPulse, h.stridePhase = 0.4] = ch;
    h.animPhase = h.stridePhase;
  } else {
    h.active = false;
  }

  const ov = cov && nearZ(w.ovens, cov[1]);
  if (ov) {
    [ov.x, ov.z, ov.ry, ov.side] = cov;
    ov.heatIntensity = ov.warningIntensity = 1;
    ov.active = ov.warning = true;
  }
  const kn = ckn && nearZ(w.knives, ckn[2], 'baseZ');
  if (kn) {
    [kn.currX, kn.currY, kn.currZ, kn.currYaw, kn.warningAlpha] = ckn;
    kn.currPitch = ckn[5] ?? 0.56;
    kn.x = kn.currX;
    kn.z = kn.currZ;
    kn.ry = kn.currYaw;
    kn.active = kn.warning = true;
  }

  const sp = (x, y, z, r, g, b, kind, ad = 0, rot = 0, size = 0.22) =>
    spawnEffectParticle(st, { x, y, z, size, rot, r, g, b, kind, life: 1, additive: ad });

  if (phase === 'ESCAPED') {
    for (let i = 18; i--;) {
      const a = i * PI / 9;
      sp(-1.15 + cos(a) * (1.25 + (i % 3) * 0.35), 2.75 + abs(sin(a)) * 0.95, 575.15 + sin(a) * 0.5, 1, i % 2 ? 0.82 : 0.54, 0.18, i % 3 ? 2 : 1, i % 3, i);
    }
  } else if (phase !== 'TITLE') {
    const c = phase === 'CAUGHT';
    const ox = ov.x + sin(ov.ry) * 0.75;
    const oz = ov.z + cos(ov.ry) * 0.75;
    for (let i = c ? 8 : 6; i--;) sp(p.x + (isP ? 0.25 + i * 0.18 : -0.35 + i * 0.16), p.y + 0.35 + (i % 3) * 0.25, p.z + (isP ? 0.15 + i * 0.16 : -0.25 - i * 0.18), i % 2 ? 1 : 0.86, i % 2 ? 0.72 : 0.34, i % 2 ? 0.2 : 0.12, 1, 0, i, 0.26);
    if (isP) for (let i = 0; i < 5; i++) spawnEffectParticle(st, { x: p.x + 0.52 + i * 0.16, y: p.y + 0.34 + i * 0.16, z: p.z + 0.48 + (i % 2) * 0.32, size: 0.34 + (i % 2) * 0.10, rot: -0.24, r: 1, g: 0.86, b: 0.40, a: 0.62, kind: 3, life: 1, additive: 1 });
    for (let i = c ? 14 : 18; i--;) sp(ox + ((i % 6) - 2.5) * 0.14, 0.75 + (i % 4) * 0.22, oz + ((i % 3) - 1) * 0.32, 1, 0.5 + (i % 3) * 0.16, 0.12, 2, 1);
  }
}

function nearZ(list, z, key = 'z') {
  let best = null;
  for (const item of list) {
    if (!best || abs(item[key] - z) < abs(best[key] - z)) best = item;
  }
  return best;
}

const { sin, cos, abs, PI } = Math;
const SK = ['NERVOUS', 'NIMBLE', 'SLIPPERY', 'UNROASTABLE'];
const SHOTS = {
  kitchen_chase: [
    'KITCHEN', [[4, 2.5, 508.8], [-0.65, 1.38, 518.4], 45, 516], ['PLAYING', 18.4, 102, null, 3850, 3, 7, 24, 3],
    [0.55, 0.42, 513.8, 2.38, 1.05, 1.12, 60, 2.2, false, 3, 0, 0.04, -0.12], [3.25, 516.0, -1.68, 'CORNERING', 1, 0.88, 2, 3, 1.8], [1.15, 518.6, 0.35, 'FLANKING', 0.35, 2.4],
    [-4.55, 517.4, 2.28, -1], [1.55, 1.96, 515.4, -1.28, 0.98, 0.56],
  ],
  title_barnyard: [
    'BARN', [[0.4, 2.25, 17.6], [-0.15, 1.55, 25.8], 44, 24], ['TITLE', 3.2],
    [-1.1, 1.24, 22.8, PI - 0.52, 0.72, 1.32, 100, 0.3], [-3.2, 31.5, PI + 0.25, 'PATROL', 0.2, 0.75, 0, 9], [-2.1, 30.2, PI - 0.12, 'SNIFFING', 0.4],
  ],
  caught_kitchen: [
    'KITCHEN', [[3.2, 2.35, 508.8], [0.2, 1.35, 517.5], 46, 516], ['CAUGHT', 22.6, 0, 'FARMER & 450\u00B0F OVEN', 3850, 3, 7, 24, 3],
    [1.25, 0.05, 515.4, 2.3, 0.65, 1.18, 12, 0.5, true, 0, 0], [2.85, 516.6, -1.8, 'LUNGE', 1, 0.95, 2, 2, 1.4], [0.35, 517.8, -1.2, 'BARKING', 0.85],
    [4.85, 518.2, -2.08, 1],
  ],
  escaped_sanctuary: [
    'CREEK', [[1.35, 3.15, 583.2], [0.35, 1.95, 567], 46, 605], ['ESCAPED', 48.2, 0, null, 6480, 5, 11, 38, 4],
    [-1.15, 1.76, 575.5, 0.55, 0.98, 1.28, 92], [-0.9, 553.5, 0.12, 'PATROL', 0, 0.95, 0, 22, 0.6, false],
  ],
};
SHOTS.sanctuary_debrief = SHOTS.escaped_sanctuary;
