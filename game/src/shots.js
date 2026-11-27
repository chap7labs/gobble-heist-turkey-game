// Gobble Heist: Hearth & Harvest — Deterministic Screenshot Presets (?shot=)
import { ZONES } from './config.js';
import { spawnParticle } from './hazards.js';

const DEG = Math.PI / 180;

function nearestByZ(list, z, prop = 'z') {
  let best = null, bestD = 1e9;
  for (let i = 0; i < (list || []).length; i++) {
    const d = Math.abs((list[i][prop] ?? 0) - z);
    if (d < bestD) { bestD = d; best = list[i]; }
  }
  return best;
}

function hideRingsInRange(rings, zMin, zMax) {
  for (const rg of rings || []) {
    if (rg.z >= zMin && rg.z <= zMax) rg.collected = true;
  }
}

export function applyShotPreset(state, shotName) {
  const p = state.player;
  const f = state.farmer;
  const h = state.hound;
  const w = state.world;
  state.particles = [];
  state.decoys = [];
  state.events = [];
  state.callout = null;
  state.shake = 0;
  f.active = true;
  f.lanternLit = true;
  h.active = true;

  if (shotName === 'kitchen_chase') {
    state.phase = 'PLAYING';
    state.mode = 'playing';
    state.zone = ZONES.KITCHEN;
    state.time = 18.4;
    state.score = 3850;
    state.combo = 3;
    state.stamina = 74;
    hideRingsInRange(w.cornRings, 505, 562);
    w.props.push({ id: 'shot_k_pump', mesh: 'pumpkin', x: 4.8, y: 0, z: 512.5, rx: 0, ry: 0.5, rz: 0, sx: 0.95, sy: 0.95, sz: 0.95, zone: 'KITCHEN' });
    for (const o of w.obstacles || []) {
      if (o.z >= 505 && o.z <= 538) { o.y = -20; o.z = -100; }
    }
    for (const hs of w.hidingSpots || []) {
      if (hs.z >= 505 && hs.z <= 538) { hs.y = -20; hs.z = -100; }
    }
    Object.assign(p, {
      x: -0.25, y: 0.68, z: 515.2, yaw: 2.02, wingSpread: 0.96, visualScale: 1.24,
      gliding: false, crouching: false, hidden: false,
      lives: 3, stamina: 74, stridePhase: 2.1, animPhase: 2.1, hitFlash: 0,
    });
    const ov = nearestByZ(w.ovens, 518);
    if (ov) {
      Object.assign(ov, {
        x: -4.25, z: 519.6, ry: Math.PI * 0.5 - 0.42, side: -1,
        heatRange: 7.8, heatHalfAngle: 0.50, heatIntensity: 1.0,
        active: true, warning: true, warningIntensity: 1.0,
      });
    }
    const kn = nearestByZ(w.knives, 518, 'baseZ');
    if (kn) {
      Object.assign(kn, {
        currX: -2.05, currY: 1.08, currZ: 521.4, x: -2.05, z: 521.4,
        currYaw: 0.55, ry: 0.55, active: true, warning: true, warningAlpha: 0.95,
      });
    }
    Object.assign(f, {
      x: 2.15, y: 0, z: 515.6, yaw: -1.45, state: 'CHASING',
      alert: 1.0, cleaverSwing: 0.92, stridePhase: 1.8, animPhase: 1.8,
    });
    Object.assign(h, {
      x: 0.72, y: 0, z: 514.4, yaw: -1.15, state: 'BARKING',
      sniffPulse: 0.78, stridePhase: 2.4, animPhase: 2.4,
    });
    state.callout = { text: 'CLOSE SHAVE!', rewardText: '+450', timer: 1.6, maxTimer: 2.0 };
    for (let i = 0; i < 6; i++) {
      spawnParticle(state, {
        x: -0.6 + i * 0.16, y: 0.85 + (i % 3) * 0.22, z: 515.1 - i * 0.18,
        size: 0.24, rot: i * 0.8, r: i % 2 ? 0.9 : 0.64, g: i % 2 ? 0.54 : 0.26, b: 0.12,
        a: 0.95, kind: 1, life: 1.0,
      });
    }
    for (let i = 0; i < 16; i++) {
      spawnParticle(state, {
        x: -3.55 + (i % 6) * 0.16, y: 0.78 + (i % 4) * 0.22, z: 519.4 + ((i % 3) - 1) * 0.35,
        size: 0.22, r: 1.0, g: 0.50 + (i % 3) * 0.16, b: 0.12,
        a: 0.95, kind: 2, life: 1.0, additive: true,
      });
    }
    state.cameraOverride = { eye: [3.6, 2.35, 509.6], target: [-0.95, 1.35, 519.2], fov: 44 * DEG, zoneBlend: 516 };
    return;
  }

  if (shotName === 'title_barnyard') {
    state.phase = 'TITLE';
    state.mode = 'title';
    state.zone = ZONES.BARN;
    state.time = 3.2;
    hideRingsInRange(w.cornRings, 12, 34);
    w.props.push(
      { id: 'shot_barrel', mesh: 'barrel', x: -1.1, y: 0, z: 22.8, rx: 0, ry: 0.3, rz: 0, sx: 1, sy: 1, sz: 1, zone: 'BARN' },
      { id: 'shot_pump', mesh: 'pumpkin', x: -2.4, y: 0, z: 24.2, rx: 0, ry: 0.8, rz: 0, sx: 1.15, sy: 1.15, sz: 1.15, zone: 'BARN' },
      { id: 'shot_haystack', mesh: 'haystack', x: -3.5, y: 0, z: 26.0, rx: 0, ry: 0.4, rz: 0, sx: 1, sy: 1, sz: 1, zone: 'BARN' },
    );
    Object.assign(p, {
      x: -1.1, y: 1.24, z: 22.8, yaw: Math.PI + 0.55, wingSpread: 0.45, visualScale: 1.32,
      gliding: false, crouching: false, hidden: false,
      lives: 3, stamina: 100, stridePhase: 0.3, animPhase: 0.3, hitFlash: 0,
    });
    Object.assign(f, {
      x: -3.2, y: 0, z: 31.5, yaw: Math.PI + 0.25, state: 'PATROL',
      alert: 0.2, cleaverSwing: 0.75, stridePhase: 0.6, animPhase: 0.6,
    });
    Object.assign(h, {
      x: -2.1, y: 0, z: 30.2, yaw: Math.PI - 0.12, state: 'SNIFFING',
      sniffPulse: 0.4, stridePhase: 0.4, animPhase: 0.4,
    });
    state.cameraOverride = { eye: [0.4, 2.25, 17.6], target: [-0.15, 1.55, 25.8], fov: 44 * DEG, zoneBlend: 24 };
    return;
  }

  if (shotName === 'twilight_glide') {
    state.phase = 'PLAYING';
    state.mode = 'playing';
    state.zone = ZONES.ORCHARD;
    state.time = 11.8;
    state.score = 2410;
    state.combo = 2;
    for (const rg of w.cornRings || []) {
      if (rg.z < 273) rg.collected = true;
    }
    for (const o of w.obstacles || []) {
      if (o.type === 'mapleTree' && o.z >= 264 && o.z <= 300 && Math.abs(o.x) < 4.2) {
        o.x = o.x < 0 ? -5.8 : 5.8;
      }
    }
    w.props.push({ id: 'shot_brazier', mesh: 'brazier', x: -2.4, y: 0, z: 275.5, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, zone: 'ORCHARD' });
    const kn = nearestByZ(w.knives, 276, 'baseZ');
    if (kn) {
      Object.assign(kn, {
        currX: -1.15, currY: 1.12, currZ: 275.4, x: -1.15, z: 275.4,
        currYaw: 0.4, ry: 0.4, active: true, warning: true, warningAlpha: 1.0,
      });
    }
    Object.assign(p, {
      x: 0.25, y: 3.15, z: 274.5, yaw: -0.22, gliding: true, wingSpread: 1.0, visualScale: 1.15,
      crouching: false, hidden: false, onGround: false,
      lives: 3, stamina: 62, stridePhase: 0.8, animPhase: 0.8, hitFlash: 0,
    });
    w.cornRings.push(
      { id: 'shot_r0', x: -0.1, y: 3.0, z: 277.2, radius: 0.72, collected: false, zone: 'ORCHARD' },
      { id: 'shot_r1', x: -0.5, y: 2.9, z: 280.0, radius: 0.72, collected: false, zone: 'ORCHARD' },
      { id: 'shot_r2', x: -0.9, y: 2.7, z: 282.8, radius: 0.72, collected: false, zone: 'ORCHARD' },
    );
    Object.assign(f, {
      x: 2.35, y: 0, z: 272.2, yaw: -0.78, state: 'CHASING',
      alert: 0.9, cleaverSwing: 0.85, stridePhase: 1.2, animPhase: 1.2,
    });
    Object.assign(h, {
      x: 0.1, y: 0, z: 272.6, yaw: -0.35, state: 'BARKING',
      sniffPulse: 0.75, stridePhase: 1.6, animPhase: 1.6,
    });
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      spawnParticle(state, {
        x: 0.35 + i * 0.11, y: 3.05 - i * 0.04, z: 273.8 - t * 3.3,
        size: i % 2 ? 0.22 : 0.18, rot: i * 0.5, r: i % 2 ? 0.85 : 1.0, g: i % 2 ? 0.48 : 0.82, b: 0.22,
        a: 0.95, kind: i % 2 ? 1 : 2, life: 1.0, additive: i % 2 === 0,
      });
    }
    for (let i = 0; i < 8; i++) {
      spawnParticle(state, {
        x: -2.4 + ((i % 3) - 1) * 0.16, y: 1.15 + (i % 4) * 0.22, z: 275.5 + ((i % 2) - 0.5) * 0.2,
        size: 0.22, r: 1.0, g: 0.55 + (i % 2) * 0.2, b: 0.14, a: 0.95, kind: 2, life: 1.0, additive: true,
      });
    }
    state.cameraOverride = { eye: [4.2, 2.55, 264.0], target: [-0.25, 1.95, 276.5], fov: 48 * DEG, zoneBlend: 274 };
    return;
  }

  // 'sanctuary_debrief'
  state.phase = 'ESCAPED';
  state.mode = 'escaped';
  state.zone = ZONES.CREEK;
  state.time = 48.2;
  state.score = 6480;
  state.closeShaves = 5;
  state.knivesDodged = 11;
  state.cornCollected = 38;
  state.combo = 4;
  state.maxCombo = 4;
  state.bestScore = Math.max(state.bestScore || 0, 6480);
  hideRingsInRange(w.cornRings, 556, 596);
  Object.assign(p, {
    x: -1.15, y: 1.76, z: 575.5, yaw: 0.55, wingSpread: 0.98, visualScale: 1.28,
    gliding: false, crouching: false, hidden: false,
    lives: 3, stamina: 92, stridePhase: 0.5, animPhase: 0.5, hitFlash: 0,
  });
  Object.assign(f, {
    x: -0.9, y: 0, z: 553.5, yaw: 0.12, state: 'PATROL', cleaverSwing: 0.95, lanternLit: false,
  });
  h.active = false;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    spawnParticle(state, {
      x: -1.15 + Math.cos(a) * (1.25 + (i % 3) * 0.35), y: 2.75 + Math.abs(Math.sin(a)) * 0.95, z: 575.5 + Math.sin(a) * 0.5 - 0.35,
      size: 0.22, rot: i * 0.7, r: 1.0, g: i % 2 ? 0.82 : 0.54, b: 0.18,
      a: 0.95, kind: i % 3 === 0 ? 1 : 2, life: 1.0, additive: i % 3 !== 0,
    });
  }
  state.cameraOverride = { eye: [1.35, 3.15, 583.2], target: [0.35, 1.95, 567.0], fov: 46 * DEG, zoneBlend: 605 };
}
