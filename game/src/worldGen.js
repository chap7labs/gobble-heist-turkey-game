// Gobble Heist: Hearth & Harvest — Deterministic 4-Zone World Generator
import { COURSE_LENGTH, ZONES } from './config.js';
import { createRng } from './math3d.js';

function addRingArc(rings, x0, x1, z0, z1, n, peakY, zone) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    rings.push({ id: `ring_${rings.length}`, x: x0 + (x1 - x0) * t, y: 0.85 + Math.sin(t * Math.PI) * peakY, z: z0 + (z1 - z0) * t, radius: 0.72, collected: false, zone });
  }
}

export function generateWorld(seed = 1) {
  const rng = createRng(seed);
  const obstacles = [], hidingSpots = [], ovens = [], knives = [], gravySpills = [], cornRings = [], ramps = [], props = [];
  const obs = (type, x, y, z, radius, width, height, length, ry, zone, isLoftBeam = false) =>
    obstacles.push({ id: `obs_${obstacles.length}`, type, x, y, z, radius, width, height, length, ry, isLoftBeam, zone });
  const hide = (type, x, z, radius, height, zone) =>
    hidingSpots.push({ id: `hide_${hidingSpots.length}`, type, x, z, radius, height, zone });
  const prop = (mesh, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, zone = 'BARN') =>
    props.push({ id: `prop_${props.length}`, mesh, x, y, z, rx: 0, ry, rz: 0, sx, sy, sz, zone });
  const knife = (kind, x, z, speed, amp, phase, zone) =>
    knives.push({ id: `knife_${knives.length}`, kind, x, y: 0.94, z, baseX: 0, baseZ: z, speed, amplitude: amp, phase, length: 1.5, radius: 0.64, warningLead: 1.05, zone });

  // Zone 1: BARN (0..180m)
  for (let z = 6; z < 176; z += 12) {
    prop('barnWall', -7.5, 0, z, 0, 1, 1, 1.2, 'BARN');
    prop('barnWall', 7.5, 0, z, Math.PI, 1, 1, 1.2, 'BARN');
    if (z % 24 === 6) prop('barnRoof', 0, 0, z, 0, 1, 1, 1, 'BARN');
  }
  [22, 42, 64, 88, 114, 140, 164].forEach((z, i) => {
    const s = i % 2 === 0 ? -1 : 1;
    if (i === 1 || i === 4) {
      const rx = s * 3.1;
      ramps.push({ id: `ramp_${ramps.length}`, x: rx, z: z - 4, width: 2.6, length: 5.5, height: 2.35, ry: 0, zone: 'BARN' });
      obs('loftBeam', rx, 2.25, z + 4.5, 1.4, 2.8, 0.35, 10.5, 0, 'BARN', true);
      addRingArc(cornRings, rx, rx, z - 2, z + 8, 4, 1.9, 'BARN');
    } else addRingArc(cornRings, -s * 2.8, s * 2.4, z - 4, z + 6, 3, 0.45, 'BARN');
    hide('barrel', -s * 4.4, z, 0.72, 1.28, 'BARN');
    hide('haystack', s * 0.6, z + 7, 1.05, 1.44, 'BARN');
    obs('haystack', -s * 1.4, 0, z + 11, 1.0, 2.0, 1.4, 2.0, rng.range(0, 3), 'BARN');
  });
  knife('sweep', 0, 76, 1.8, 4.5, 0, 'BARN');
  knife('sweep', 0, 126, 2.2, 5.0, 1.4, 'BARN');
  ovens.push({ id: 'oven_0', x: 5.6, z: 152, ry: -Math.PI * 0.5, side: 1, heatRange: 6.4, heatHalfAngle: 0.48, cyclePeriod: 4.2, activeDuration: 1.7, phase: 0.2, zone: 'BARN' });

  // Zone 2: ORCHARD (180..360m)
  for (let z = 186; z < 356; z += 14) {
    prop('mapleTree', -8.2 + rng.range(-0.6, 0.6), 0, z, rng.range(0, 6.2), 1.05, 1.05, 1.05, 'ORCHARD');
    prop('mapleTree', 8.2 + rng.range(-0.6, 0.6), 0, z + 5, rng.range(0, 6.2), 1.1, 1.0, 1.1, 'ORCHARD');
    for (let k = 0; k < 2; k++) {
      prop('cornStalk', -6.4 + k * 0.5, 0, z + 3 + k * 4, rng.range(0, 6), 1, 1, 1, 'ORCHARD');
      prop('cornStalk', 6.4 - k * 0.5, 0, z + 2 + k * 4, rng.range(0, 6), 1, 1, 1, 'ORCHARD');
    }
  }
  for (let i = 0; i < 8; i++) {
    const z = 194 + i * 20, lane = (i % 3) - 1, tX = lane * 3.8 + rng.range(-0.4, 0.4), hX = -lane * 3.6 || 4.1;
    obs('mapleTree', tX, 0, z, 0.68, 1.3, 4.8, 1.3, rng.range(0, 6), 'ORCHARD');
    hide(i % 2 === 0 ? 'haystack' : 'barrel', hX, z + 5, 0.95, 1.4, 'ORCHARD');
    const pX = rng.range(-4.5, 4.5);
    if (Math.abs(pX - hX) > 1.8) obs('pumpkin', pX, 0, z + 10, 0.58, 1.1, 0.9, 1.1, rng.range(0, 6), 'ORCHARD');
    if (i % 2 === 1) gravySpills.push({ id: `gravy_${gravySpills.length}`, x: -tX * 0.5, z: z + 12, radius: 1.35, ry: rng.range(0, 6), zone: 'ORCHARD' });
    addRingArc(cornRings, -tX * 0.6, tX * 0.5, z + 2, z + 13, 3, 0.7, 'ORCHARD');
    if (i % 2 === 0) knife('sweep', 0, z + 15, 2.6 + i * 0.14, 5.4, i * 1.1, 'ORCHARD');
  }

  // Zone 3: KITCHEN (360..540m)
  for (let z = 366; z < 536; z += 12) {
    prop('kitchenWall', -7.5, 0, z, 0, 1, 1.1, 1.2, 'KITCHEN');
    prop('kitchenWall', 7.5, 0, z, Math.PI, 1, 1.1, 1.2, 'KITCHEN');
  }
  for (let z = 368; z < 536; z += 14) prop('kitchenBeam', 0, 0, z, 0, 1, 1, 1, 'KITCHEN');
  for (let i = 0; i < 8; i++) {
    const z = 374 + i * 20, s = i % 2 === 0 ? -1 : 1, islX = -s * 2.1;
    ovens.push({ id: `oven_${ovens.length}`, x: s * 5.7, z, ry: s === -1 ? Math.PI * 0.5 : -Math.PI * 0.5, side: s, heatRange: 7.4, heatHalfAngle: 0.52, cyclePeriod: 3.4 - i * 0.08, activeDuration: 1.65, phase: (i * 0.85) % 3.4, zone: 'KITCHEN' });
    obs('kitchenCounter', islX, 0, z + 9, 1.35, 3.2, 1.28, 1.6, 0, 'KITCHEN');
    hide('barrel', s * 4.4, z + 11, 0.72, 1.28, 'KITCHEN');
    if (i % 2 === 0) gravySpills.push({ id: `gravy_${gravySpills.length}`, x: s * 1.4, z: z + 5, radius: 1.45, ry: rng.range(0, 6), zone: 'KITCHEN' });
    knife(i % 3 === 1 ? 'thrown' : 'sweep', s * 5.2, z + 14, 3.3 + i * 0.16, 5.8, i * 0.9, 'KITCHEN');
    addRingArc(cornRings, -islX, s * 1.2, z + 3, z + 14, 3, 0.55, 'KITCHEN');
  }
  prop('escapeDoor', 0, 0, ZONES.KITCHEN.exitZ, 0, 1.15, 1.15, 1.15, 'KITCHEN');
  prop('lightShaft', -1.1, 0.05, 540.5, 0.12, 2.2, 4.2, 7.5, 'KITCHEN');
  prop('lightShaft', 1.1, 0.05, 540.5, -0.12, 2.2, 4.2, 7.5, 'KITCHEN');

  // Zone 4: CREEK (540..640m)
  prop('waterTile', 0, 0.02, 576, 0, 26, 1, 56, 'CREEK');
  prop('creekBridge', 0, 0, 575, 0, 1, 1, 1, 'CREEK');
  addRingArc(cornRings, 0, 0, 558, 592, 6, 2.0, 'CREEK');
  for (let z = 548; z <= 634; z += 10) {
    prop('pineTree', -6.2 - rng.range(0, 2.2), 0, z, rng.range(0, 6), 1.1, 1.15, 1.1, 'CREEK');
    prop('pineTree', 6.2 + rng.range(0, 2.2), 0, z + 3, rng.range(0, 6), 1.05, 1.2, 1.05, 'CREEK');
  }
  addRingArc(cornRings, -1.8, 1.8, 604, 622, 4, 0.4, 'CREEK');

  const triggers = [
    { id: 'trig_barn', type: 'zone', z: 0, label: ZONES.BARN.label, zone: 'BARN' },
    { id: 'trig_orchard', type: 'zone', z: 180, label: ZONES.ORCHARD.label, zone: 'ORCHARD' },
    { id: 'trig_hound_orchard', type: 'hound', z: 195, label: 'FARM HOUND RELEASED', zone: 'ORCHARD' },
    { id: 'trig_kitchen', type: 'zone', z: 360, label: ZONES.KITCHEN.label, zone: 'KITCHEN' },
    { id: 'trig_door', type: 'doorway', z: 540, label: ZONES.CREEK.label, zone: 'CREEK' },
    { id: 'trig_escape', type: 'escape', z: 626, label: 'SANCTUARY REACHED', zone: 'CREEK' },
  ];
  return { obstacles, hidingSpots, ovens, knives, gravySpills, cornRings, ramps, props, triggers, totalLength: COURSE_LENGTH };
}
