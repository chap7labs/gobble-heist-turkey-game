import { DIFFICULTIES, SCORING } from './config.js';
import { clamp, pointInCone2D as inC, vec3Dist2D as d2d } from './math3d.js';
import { awardEscapeScore, damageTurkey } from './kitchenHazards.js';

export function stepFarmerSearchAndCornerAI(st, dt) {
  const { player: p, farmer: f, hound: h, events: ev } = st;
  const df = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST;
  const inZ = p.z < 548;
  stepHound(st, p, f, h, df, dt);

  for (const d of st.decoys) {
    if (d2d(f, d) > d.radius + 0.6) continue;
    if (f.state !== 'BLINDED') { f.state = 'BLINDED'; f.stateTimer = 1.6; }
    if (!d._credited) { d._credited = true; awardEscapeScore(st, SCORING.DECOY_BONUS, 'CRANBERRY DECOY!'); }
    break;
  }

  if (p.z - f.z > 24 && f.state !== 'BLINDED' && p.z < 540) {
    f.z = p.z - 14;
    f.x = clamp(p.x * 0.5, -4.5, 4.5);
  }
  if (f.state === 'BLINDED') {
    f.alert = max(0, f.alert - dt * 0.8);
    f.yaw += dt * 3.4;
    f.cleaverSwing = 0;
    f.lanternAngle = sin(st.time * 8) * 0.65;
    f.animPhase += dt * 3.5;
    if ((f.stateTimer -= dt) <= 0) toSearch(f);
    f.gapMeters = max(0, round(d2d(p, f)));
    return;
  }

  const dFP = d2d(f, p);
  const dHP = d2d(h, p);
  const see = inZ
    && (!p.hidden || (h.state === 'BARKING' && dHP <= 7.5))
    && (inC(p.x, p.z, f.x, f.z, sin(f.yaw), cos(f.yaw), f.visionRange, f.visionHalfAngle) || (dFP < 4.5 && !p.hidden));
  let ch = f.state === 'CHASING' || f.state === 'CORNERING';

  if (see) {
    f.alert = clamp(f.alert + dt * 1.45 * df.detectionMul, 0, 1);
    f.targetX = p.x;
    f.targetZ = p.z;
    if (f.state === 'PATROL') {
      f.state = 'SUSPICIOUS';
      if (f.alert > 0.35) ev.push('spotted');
    }
    if (f.state !== 'LUNGE' && (f.alert >= 0.72 || dFP < 9.5)) {
      if (!ch) ev.push('spotted');
      f.state = (p.z >= 360 && dFP <= 8) || (h.state === 'FLANKING' && dFP <= 10) ? 'CORNERING' : 'CHASING';
      ch = true;
    }
  } else {
    f.alert = clamp(f.alert - dt * 0.3, 0, 1);
    if (ch) { toSearch(f); ch = false; }
    else if ((f.state === 'SEARCHING' && (f.stateTimer -= dt) <= 0) || (f.state === 'SUSPICIOUS' && f.alert <= 0.05)) f.state = 'PATROL';
  }

  if (ch && (f.stateTimer = max(0, f.stateTimer - dt)) <= 0 && dFP <= 2.6 && !p.hidden && inZ) {
    f.state = 'LUNGE';
    f.stateTimer = 0.62;
    ev.push('knifeSwing');
    ch = false;
  }

  const fs = df.farmerSpeed;
  f.cleaverSwing = 0;
  if (f.state === 'LUNGE') {
    const prog = 1 - clamp((f.stateTimer -= dt) / 0.62, 0, 1);
    f.cleaverSwing = sin(prog * PI);
    steer(f, p.x, p.z, prog < 0.7 ? fs * 1.32 : fs * 0.35, dt);
    if (prog >= 0.36 && prog <= 0.8 && d2d(f, p) < 1.28 && p.invulnTimer <= 0 && p.dashTimer <= 0 && damageTurkey(st, 'CLEAVER STRIKE!') && !p.lives) {
      st.caughtBy = p.z >= 360 ? 'FARMER & 450\u00B0F OVEN' : 'FARMER CLEAVER';
    }
    if (f.stateTimer <= 0) {
      f.state = p.z >= 360 && dFP <= 8 ? 'CORNERING' : 'CHASING';
      f.stateTimer = 0.75;
    }
  } else if (f.state === 'CORNERING') {
    f.cleaverSwing = 0.55;
    steer(f, p.x, p.z, fs * 1.06, dt);
  } else if (f.state === 'CHASING') steer(f, p.x, p.z, fs, dt);
  else if (f.state !== 'PATROL') steer(f, f.targetX, f.targetZ, fs * 0.82, dt);
  else steer(f, sin(st.time * 0.9) * 3.8, min(548, max(f.z + 6, p.z - 8)), fs * 0.78, dt);

  f.lanternAngle = sin(st.time * 2.4) * (ch ? 0.14 : 0.42);
  f.animPhase += dt * fs * 0.95;
  f.gapMeters = max(0, round(d2d(p, f)));
}

export function createFarmerHunter(dc) {
  return {
    x: -1.8, y: 0, z: -10, yaw: 0, state: 'PATROL', alert: 0, stateTimer: 0,
    targetX: 0, targetZ: 8, lanternAngle: 0, cleaverSwing: 0, animPhase: 0,
    visionRange: 17.5 * (dc?.detectionMul || 1), visionHalfAngle: 0.56,
    searches: 0, gapMeters: 14, active: true, lanternLit: true,
  };
}

export function createScentHound() {
  return {
    x: 2.2, y: 0, z: 185, yaw: PI, state: 'SNIFFING', stateTimer: 0,
    animPhase: 0, sniffPulse: 0, targetX: 0, targetZ: 185, scentTrail: [], active: true,
  };
}

function stepHound(st, p, f, h, df, dt) {
  const tr = h.scentTrail;
  const last = tr[tr.length - 1];
  const hs = df.houndSpeed;
  if (!last || hypot(p.x - last.x, p.z - last.z) > 0.9) {
    tr.push({ x: p.x, z: p.z, t: st.time });
    if (tr.length > 26) tr.shift();
  }

  let decoy = null;
  let nearD = 16;
  for (const d of st.decoys || []) {
    const dist = d2d(h, d);
    if (dist <= nearD) { nearD = dist; decoy = d; }
  }

  const dHP = d2d(h, p);
  const inZ = p.z < 548;
  if (decoy) {
    h.state = 'DISTRACTED';
    h.targetX = decoy.x;
    h.targetZ = decoy.z;
    h.stateTimer = 0.6;
  } else if (h.state === 'STUNNED') {
    if ((h.stateTimer -= dt) <= 0) h.state = 'SNIFFING';
  } else if (dHP <= 5.5 && inZ) {
    if (h.state !== 'BARKING') { h.state = 'BARKING'; h.stateTimer = 0.7; st.events.push('bark'); }
    if ((h.stateTimer -= dt) <= 0) {
      if (p.hidden) {
        p.hidden = p.crouching = false;
        p.hideTimer = 0;
        p._flushTimer = 1.15;
        st.callout = { text: 'HOUND FLUSHED YOU!', rewardText: 'RUN!', timer: 1.2, maxTimer: 1.2 };
      }
      f.alert = 1;
      f.targetX = p.x;
      f.targetZ = p.z;
      if (f.state === 'PATROL' || f.state === 'SUSPICIOUS') f.state = p.z >= 360 ? 'CORNERING' : 'CHASING';
      h.stateTimer = 0.9;
    }
  } else {
    h.state = p.z >= 135 && inZ && dHP <= 12 && (f.state === 'CHASING' || f.state === 'CORNERING' || p.z >= 360) ? 'FLANKING' : 'SNIFFING';
  }

  const fl = h.state === 'FLANKING';
  if (h.state === 'DISTRACTED') {
    steer(h, h.targetX, h.targetZ, hs * 0.92, dt);
  } else if (h.state !== 'STUNNED' && inZ && (p.z >= 135 || dHP <= 10)) {
    if (p.z - h.z > 26) h.z = p.z - 20;
    const pt = fl ? 0 : tr.find((n) => n.z > h.z + 0.5);
    h.targetX = fl ? clamp(p.x + (f.x >= p.x ? -2.2 : 2.2), -5.6, 5.6) : pt?.x ?? p.x;
    h.targetZ = fl ? min(548, p.z + 1.4) : pt?.z ?? p.z;
    steer(h, h.targetX, h.targetZ, hs * (h.state === 'BARKING' ? 0.85 : fl ? 1.06 : 1), dt);
  } else if (h.state !== 'STUNNED' && p.z < 135) {
    steer(h, h.targetX = cos(st.time * 0.7) * 3.2, h.targetZ = 185, hs * 0.5, dt);
  }

  h.sniffPulse = (h.sniffPulse + dt * 2.2) % 1;
  h.animPhase += dt * (h.state === 'STUNNED' ? 2 : 9);
}

function toSearch(f) {
  if (f.state !== 'SEARCHING') f.searches = (f.searches || 0) + 1;
  f.state = 'SEARCHING';
  f.stateTimer = 2.6;
}

function steer(e, tx, tz, spd, dt) {
  const dx = tx - e.x;
  const dz = tz - e.z;
  const d = hypot(dx, dz);
  if (d <= 0.08) return;
  const s = min(d, spd * dt);
  const df = (atan2(dx, dz) - e.yaw) % TAU;
  e.x = clamp(e.x + (dx / d) * s, -6.2, 6.2);
  e.z = min(548, e.z + (dz / d) * s);
  e.yaw += (df > PI ? df - TAU : df < -PI ? df + TAU : df) * clamp(dt * 9, 0, 1);
}

const { max, min, hypot, sin, cos, atan2, round, PI } = Math;
const TAU = PI * 2;
