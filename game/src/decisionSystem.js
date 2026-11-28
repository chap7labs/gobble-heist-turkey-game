import { PHYSICS } from './config.js';
import { awardEscapeScore, spawnEffectParticle } from './kitchenHazards.js';

const { max, hypot, cos, sin } = Math;

export function evaluateTacticalSplit(state, dt) {
  if (state?.phase !== 'PLAYING' || !state.player) return;
  const { player: p, farmer: f, tacticalSplit: split } = state;

  if (split?.active) {
    split.timer = max(0, (split.timer || 0) - dt);
    if (split.timer <= 0) closeSplit(state, split, 'AUTO_FLOW');
    return;
  }

  const cd = max(0, (split?.cooldown ?? state.splitCooldown ?? 0) - dt);
  if (split) split.cooldown = cd;
  state.splitCooldown = cd;
  if (p.z < 370 || p.z > 536 || cd > 0) return;

  const nearOven = (state.world?.ovens || []).some((o) => (o.active || o.heatIntensity > 0.25 || o.warningIntensity > 0.35) && o.z - p.z >= -2 && o.z - p.z <= 12);
  const nearFarmer = f && f.active !== false && /CHAS|CORN/.test(f.state) && hypot(p.x - f.x, p.z - f.z) <= 10;

  if (nearOven || nearFarmer) {
    state.tacticalSplit = { active: true, id: 'kitchen_split', timer: 3.5, resolved: null, cooldown: 0 };
  }
}

export function resolveTacticalChoice(state, choiceIndex) {
  const { tacticalSplit: split, player: p, farmer: f } = state || {};
  if (state?.phase !== 'PLAYING' || !split?.active || !p) return false;

  const c = Number(choiceIndex);
  if (c !== 1 && c !== 2) return false;
  const vent = c === 1;

  if (vent) {
    const ms = p.maxStamina || PHYSICS.maxStamina || 100;
    if ((p.stamina ?? 0) < 25) return false;
    Object.assign(p, {
      stamina: max(0, p.stamina - ms * 0.4),
      ventSprintTimer: 1.6,
      hidden: false,
      crouching: false,
      hideTimer: 0,
      vy: max(p.vy || 0, 7.6),
      onGround: false,
      wingSpread: max(p.wingSpread || 0, 0.9),
    });
  } else {
    Object.assign(p, { hidden: true, crouching: true, hideTimer: 1.4, vx: 0, vz: 0 });
    if (f) {
      if (f.state !== 'SEARCHING') f.searches = (f.searches || 0) + 1;
      Object.assign(f, { state: 'SEARCHING', stateTimer: 2.6, alert: 0.35 });
    }
  }

  awardEscapeScore(state, vent ? 400 : 250, vent ? 'OVEN VENT SPRINT!' : 'HAY BARREL HIDE!');
  spawnSplitBurst(state, p, vent);
  closeSplit(state, split, vent ? 'VENT_SPRINT' : 'HAY_BARREL_HIDE');
  state.events?.push(...(vent ? ['dash'] : ['hide', 'smoke']));
  return true;
}

function closeSplit(state, split, resolved) {
  Object.assign(split, { active: false, resolved, cooldown: 14 });
  state.splitCooldown = 14;
}

function spawnSplitBurst(state, p, vent) {
  const spd = vent ? 2.8 : 1.9;
  const col = vent ? [1, 0.76, 0.22, 1, 0.52, 0.12] : [0.85, 0.76, 0.62, 0.85, 0.58, 0.24];
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628, alt = i % (vent ? 2 : 3) === 0, c = cos(a), s = sin(a), k = alt ? 3 : 0;
    spawnEffectParticle(state, {
      x: p.x + c * 0.4, y: p.y + 0.5 + (i % 3) * 0.16, z: p.z + s * 0.4,
      vx: c * spd, vy: (vent ? 2.2 : 1.1) + (i % 3) * (vent ? 0.7 : 0.4), vz: s * spd - (vent ? 1.2 : 0),
      size: alt ? (vent ? 0.22 : 0.24) : (vent ? 0.26 : 0.72), rot: i * 0.6, vrot: vent ? 5.5 : 4,
      r: col[k], g: col[k + 1], b: col[k + 2], a: vent ? 0.96 : 0.85,
      kind: alt ? (vent ? 2 : 1) : (vent ? 1 : 0), life: vent ? 0.65 : 0.72, additive: vent && alt,
    });
  }
}
