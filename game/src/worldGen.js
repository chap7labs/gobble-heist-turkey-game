import { COURSE_LENGTH, ZONES } from './config.js';
import { createRng } from './math3d.js';

export function generateEscapeCourse(seed = 1) {
  const { PI, sin, abs, max, min } = Math;
  const rng = createRng(seed);
  const obstacles = [], hidingSpots = [], ovens = [], knives = [];
  const gravySpills = [], cornRings = [], ramps = [], props = [];
  let zone = 'BARN';

  const obs = (t, x, y, z, r, w, h, l, ry, beam = false) =>
    obstacles.push({ id: `obs_${obstacles.length}`, type: t, x, y, z, radius: r, width: w, height: h, length: l, ry, isLoftBeam: beam, zone });
  const hide = (t, x, z, r, h, ry = 0) =>
    hidingSpots.push({ id: `hide_${hidingSpots.length}`, type: t, x, z, radius: r, height: h, ry, zone });
  const prop = (mesh, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) =>
    props.push({ id: `prop_${props.length}`, mesh, x, y, z, rx: 0, ry, rz: 0, sx, sy, sz, zone });
  const knife = (kind, x, z, speed, amp, phase) =>
    knives.push({ id: `knife_${knives.length}`, kind, x, y: 0.94, z, baseX: 0, baseZ: z, speed, amplitude: amp, phase, length: 1.5, radius: 0.64, warningLead: 1.05, zone });
  const oven = (x, z, ry, side, heatRange, heatHalfAngle, cyclePeriod, activeDuration, phase) =>
    ovens.push({ id: `oven_${ovens.length}`, x, z, ry, side, heatRange, heatHalfAngle, cyclePeriod, activeDuration, phase, zone });
  const gravy = (x, z, radius, ry) =>
    gravySpills.push({ id: `gravy_${gravySpills.length}`, x, z, radius, ry, zone });
  const ringArc = (x0, x1, z0, z1, n, peakY) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      cornRings.push({ id: `ring_${cornRings.length}`, x: x0 + (x1 - x0) * t, y: 0.85 + sin(t * PI) * peakY, z: z0 + (z1 - z0) * t, radius: 0.72, collected: false, zone });
    }
  };

  for (let z = 6; z < 176; z += 12) {
    prop('barnWall', -7.5, 0, z, 0, 1, 1, 1.2);
    prop('barnWall', 7.5, 0, z, PI, 1, 1, 1.2);
    if (z % 24 === 6) prop('barnRoof', 0, 0, z);
  }
  hide('barrel', -1.1, 22.8, 0.72, 1.28, 0.3);
  obs('pumpkin', -2.4, 0, 24.2, 0.58, 1.1, 0.9, 1.1, 0.8);
  hide('haystack', -3.5, 26.0, 1.05, 1.44, 0.4);
  [42, 64, 88, 114, 140, 164].forEach((z, i) => {
    const s = i % 2 === 0 ? 1 : -1;
    if (i === 0 || i === 3) {
      const rx = s * 3.1;
      ramps.push({ id: `ramp_${ramps.length}`, x: rx, z: z - 4, width: 2.6, length: 5.5, height: 2.35, ry: 0, zone });
      obs('loftBeam', rx, 2.25, z + 4.5, 1.4, 2.8, 0.35, 10.5, 0, true);
      ringArc(rx, rx, max(38, z - 2), z + 8, 4, 1.9);
    } else ringArc(-s * 2.8, s * 2.4, max(38, z - 4), z + 6, 3, 0.45);
    hide('barrel', -s * 4.4, z, 0.72, 1.28);
    hide('haystack', s * 0.6, z + 7, 1.05, 1.44);
    obs('haystack', -s * 1.4, 0, z + 11, 1.0, 2.0, 1.4, 2.0, rng.range(0, 3));
  });
  knife('sweep', 0, 76, 1.8, 4.5, 0);
  knife('sweep', 0, 126, 2.2, 5.0, 1.4);
  oven(5.6, 152, -1.5708, 1, 6.4, 0.48, 4.2, 1.7, 0.2);

  zone = 'ORCHARD';
  for (let z = 186; z < 356; z += 14) {
    prop('mapleTree', -8.2 + rng.range(-0.6, 0.6), 0, z, rng.range(0, 6.2), 1.05);
    prop('mapleTree', 8.2 + rng.range(-0.6, 0.6), 0, z + 5, rng.range(0, 6.2), 1.1, 1.0, 1.1);
    for (let k = 0; k < 2; k++) for (const s of [-1, 1]) prop('cornStalk', s * (6.4 - k * 0.5), 0, z + 2.5 + k * 4, rng.range(0, 6));
  }
  for (let i = 0; i < 8; i++) {
    const z = 194 + i * 20, lane = (i % 3) - 1, tX = lane * 3.8 + rng.range(-0.4, 0.4), hX = -lane * 3.6 || 4.1;
    obs('mapleTree', tX, 0, z, 0.68, 1.3, 4.8, 1.3, rng.range(0, 6));
    hide(i % 2 === 0 ? 'haystack' : 'barrel', hX, z + 5, 0.95, 1.4);
    const pX = rng.range(-4.5, 4.5);
    if (abs(pX - hX) > 1.8) obs('pumpkin', pX, 0, z + 10, 0.58, 1.1, 0.9, 1.1, rng.range(0, 6));
    if (i % 2 === 1) gravy(-tX * 0.5, z + 12, 1.35, rng.range(0, 6));
    ringArc(-tX * 0.6, tX * 0.5, z + 2, z + 13, 3, 0.7);
    if (i % 2 === 0) knife('sweep', 0, z + 15, 2.6 + i * 0.14, 5.4, i * 1.1);
  }

  zone = 'KITCHEN';
  for (let z = 366; z < 536; z += 12) {
    prop('kitchenWall', -7.5, 0, z, 0, 1, 1.1, 1.2);
    prop('kitchenWall', 7.5, 0, z, PI, 1, 1.1, 1.2);
  }
  for (let z = 368; z < 536; z += 14) prop('kitchenBeam', 0, 0, z);
  for (let i = 0; i < 7; i++) {
    const z = 374 + i * 20, s = i % 2 === 0 ? -1 : 1, islX = -s * 2.1;
    oven(s * 5.7, z, -s * 1.5708, s, 7.4, 0.52, 3.4 - i * 0.08, 1.65, (i * 0.85) % 3.4);
    obs('kitchenCounter', islX, 0, z + 9, 1.35, 3.2, 1.28, 1.6, 0);
    hide('barrel', s * 4.4, z + 11, 0.72, 1.28);
    if (i % 2 === 0) gravy(s * 1.4, z + 5, 1.45, rng.range(0, 6));
    knife(i % 3 === 1 ? 'thrown' : 'sweep', s * 5.2, z + 14, 3.3 + i * 0.16, 5.8, i * 0.9);
    ringArc(-islX, s * 1.2, z + 2, min(505, z + 12), 3, 0.55);
  }
  oven(-3.85, 517.8, 0.92, -1, 8.2, 0.54, 2.84, 1.65, 0.25);
  knife('sweep', 0, 521.0, 4.4, 5.2, 0.7);
  prop('escapeDoor', 0, 0, ZONES.KITCHEN.exitZ, 0, 1.15);
  for (const [x, r] of [[-1.1, 0.12], [1.1, -0.12]]) prop('lightShaft', x, 0.05, 540.5, r, 2.2, 4.2, 7.5);

  zone = 'CREEK';
  prop('waterTile', 0, 0.02, 576, 0, 26, 1, 56);
  prop('creekBridge', 0, 0, 575);
  for (let z = 548; z <= 634; z += 10) {
    prop('pineTree', -6.2 - rng.range(0, 2.2), 0, z, rng.range(0, 6), 1.1, 1.15, 1.1);
    prop('pineTree', 6.2 + rng.range(0, 2.2), 0, z + 3, rng.range(0, 6), 1.05, 1.2, 1.05);
  }
  ringArc(-2.0, 2.0, 598, 624, 5, 0.45);

  const triggers = [
    ['trig_barn', 'zone', 0, ZONES.BARN.label, 'BARN'], ['trig_orchard', 'zone', 180, ZONES.ORCHARD.label, 'ORCHARD'],
    ['trig_hound_orchard', 'hound', 195, 'FARM HOUND RELEASED', 'ORCHARD'], ['trig_kitchen', 'zone', 360, ZONES.KITCHEN.label, 'KITCHEN'],
    ['trig_door', 'doorway', 540, ZONES.CREEK.label, 'CREEK'], ['trig_escape', 'escape', 626, 'SANCTUARY REACHED', 'CREEK'],
  ].map(([id, type, z, label, zone]) => ({ id, type, z, label, zone }));
  return { obstacles, hidingSpots, ovens, knives, gravySpills, cornRings, ramps, props, triggers, totalLength: COURSE_LENGTH };
}
