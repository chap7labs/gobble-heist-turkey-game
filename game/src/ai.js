// Gobble Heist: Hearth & Harvest — Farmer & Hound AI State Machines
import { DIFFICULTIES, SCORING } from './config.js';
import { clamp, pointInCone2D, vec3Dist2D } from './math3d.js';
import { awardScore, damagePlayer } from './hazards.js';

function steerToward(ent, tx, tz, spd, dt) {
  const dx = tx - ent.x, dz = tz - ent.z, d = Math.hypot(dx, dz);
  if (d > 0.08) {
    const step = Math.min(d, spd * dt);
    ent.x = clamp(ent.x + (dx / d) * step, -6.2, 6.2);
    ent.z = Math.min(548, ent.z + (dz / d) * step);
    let diff = (Math.atan2(dx, dz) - ent.yaw) % 6.2831853;
    if (diff > Math.PI) diff -= 6.2831853;
    if (diff < -Math.PI) diff += 6.2831853;
    ent.yaw += diff * clamp(dt * 9, 0, 1);
  }
}

export function createInitialFarmer(diffCfg) {
  return {
    x: -1.8, y: 0, z: -10, yaw: 0, state: 'PATROL', alert: 0, stateTimer: 0, targetX: 0, targetZ: 8,
    lanternAngle: 0, cleaverSwing: 0, animPhase: 0, visionRange: 17.5 * (diffCfg?.detectionMul ?? 1), visionHalfAngle: 0.56,
  };
}

export function createInitialHound(diffCfg) {
  void diffCfg;
  return { x: 2.2, y: 0, z: 185, yaw: Math.PI, state: 'SNIFFING', stateTimer: 0, animPhase: 0, sniffPulse: 0, targetX: 0, targetZ: 185, scentTrail: [] };
}

export function stepAI(st, dt) {
  const p = st.player, f = st.farmer, h = st.hound, diff = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST;
  const trail = h.scentTrail, last = trail[trail.length - 1];
  if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.9) { trail.push({ x: p.x, z: p.z, t: st.time }); if (trail.length > 26) trail.shift(); }

  let nearDecoy = null, nearD = Infinity;
  for (let i = 0; i < st.decoys.length; i++) {
    const d = st.decoys[i], dist = vec3Dist2D(h, d);
    if (dist <= 16 && dist < nearD) { nearD = dist; nearDecoy = d; }
  }
  const distHP = vec3Dist2D(h, p);
  if (nearDecoy) { h.state = 'DISTRACTED'; h.targetX = nearDecoy.x; h.targetZ = nearDecoy.z; h.stateTimer = 0.6; }
  else if (h.state === 'STUNNED') { if ((h.stateTimer -= dt) <= 0) h.state = 'SNIFFING'; }
  else if (distHP <= 5.5 && p.z < 548) {
    if (h.state !== 'BARKING') { h.state = 'BARKING'; h.stateTimer = 0.7; st.events.push('bark'); }
    if ((h.stateTimer -= dt) <= 0) {
      if (p.hidden) { p.hidden = p.crouching = false; p._flushTimer = 1.15; st.callout = { text: 'HOUND FLUSHED YOU!', rewardText: 'RUN!', timer: 1.2, maxTimer: 1.2 }; }
      f.alert = 1; f.targetX = p.x; f.targetZ = p.z;
      if (f.state === 'PATROL' || f.state === 'SUSPICIOUS') f.state = 'CHASING';
      h.stateTimer = 0.9;
    }
  } else h.state = 'SNIFFING';

  if (h.state === 'DISTRACTED') steerToward(h, h.targetX, h.targetZ, diff.houndSpeed * 0.92, dt);
  else if (h.state !== 'STUNNED') {
    if ((p.z >= 135 || distHP <= 10) && p.z < 548) {
      if (p.z - h.z > 26) h.z = p.z - 20;
      let gx = p.x, gz = p.z;
      for (let i = 0; i < trail.length; i++) if (trail[i].z > h.z + 0.5) { gx = trail[i].x; gz = trail[i].z; break; }
      h.targetX = gx; h.targetZ = gz;
      steerToward(h, gx, gz, diff.houndSpeed * (h.state === 'BARKING' ? 0.85 : 1), dt);
    } else if (p.z < 135) {
      h.targetX = Math.cos(st.time * 0.7) * 3.2; h.targetZ = 185;
      steerToward(h, h.targetX, h.targetZ, diff.houndSpeed * 0.5, dt);
    }
  }
  h.sniffPulse = (h.sniffPulse + dt * 2.2) % 1;
  h.animPhase += dt * (h.state === 'STUNNED' ? 2 : 9);

  for (let i = 0; i < st.decoys.length; i++) {
    const d = st.decoys[i];
    if (vec3Dist2D(f, d) <= d.radius + 0.6) {
      if (f.state !== 'BLINDED') { f.state = 'BLINDED'; f.stateTimer = 1.6; }
      if (!d._credited) { d._credited = true; awardScore(st, SCORING.DECOY_BONUS, 'CRANBERRY DECOY!'); }
      break;
    }
  }
  if (p.z - f.z > 24 && f.state !== 'BLINDED' && p.z < 540) { f.z = p.z - 14; f.x = clamp(p.x * 0.5, -4.5, 4.5); }

  if (f.state === 'BLINDED') {
    f.alert = Math.max(0, f.alert - dt * 0.8); f.yaw += dt * 3.4; f.cleaverSwing = 0;
    f.lanternAngle = Math.sin(st.time * 8) * 0.65; f.animPhase += dt * 3.5;
    if ((f.stateTimer -= dt) <= 0) f.state = 'SEARCHING';
    return;
  }

  const distFP = vec3Dist2D(f, p), houndFlush = h.state === 'BARKING' && distHP <= 7.5;
  const inCone = pointInCone2D(p.x, p.z, f.x, f.z, Math.sin(f.yaw), Math.cos(f.yaw), f.visionRange, f.visionHalfAngle);
  const canSee = p.z < 548 && (!p.hidden || houndFlush) && (inCone || (distFP < 4.5 && !p.hidden));

  if (canSee) {
    f.alert = clamp(f.alert + dt * 1.45 * diff.detectionMul, 0, 1); f.targetX = p.x; f.targetZ = p.z;
    if (f.state === 'PATROL') { f.state = 'SUSPICIOUS'; if (f.alert > 0.35) st.events.push('spotted'); }
    if (f.state !== 'LUNGE' && (f.alert >= 0.72 || distFP < 9.5)) { if (f.state !== 'CHASING') st.events.push('spotted'); f.state = 'CHASING'; }
  } else {
    f.alert = clamp(f.alert - dt * 0.3, 0, 1);
    if (f.state === 'CHASING') { f.state = 'SEARCHING'; f.stateTimer = 2.6; }
    else if (f.state === 'SEARCHING' && (f.stateTimer -= dt) <= 0) f.state = 'PATROL';
    else if (f.state === 'SUSPICIOUS' && f.alert <= 0.05) f.state = 'PATROL';
  }

  if (f.state === 'CHASING') {
    if (f.stateTimer > 0) f.stateTimer -= dt;
    if (distFP <= 2.6 && !p.hidden && f.stateTimer <= 0 && p.z < 548) { f.state = 'LUNGE'; f.stateTimer = 0.62; f.cleaverSwing = 0; st.events.push('knifeSwing'); }
  }

  let spd = diff.farmerSpeed;
  if (f.state === 'LUNGE') {
    f.stateTimer -= dt;
    const prog = 1 - clamp(f.stateTimer / 0.62, 0, 1);
    f.cleaverSwing = Math.sin(prog * Math.PI);
    spd = prog < 0.7 ? diff.farmerSpeed * 1.32 : diff.farmerSpeed * 0.35;
    steerToward(f, p.x, p.z, spd, dt);
    if (prog >= 0.36 && prog <= 0.8 && vec3Dist2D(f, p) < 1.28 && p.invulnTimer <= 0 && p.dashTimer <= 0) damagePlayer(st, 'CLEAVER STRIKE!');
    if (f.stateTimer <= 0) { f.state = 'CHASING'; f.stateTimer = 0.75; f.cleaverSwing = 0; }
  } else if (f.state === 'CHASING') { f.cleaverSwing = 0; steerToward(f, p.x, p.z, spd, dt); }
  else if (f.state === 'SUSPICIOUS' || f.state === 'SEARCHING') { f.cleaverSwing = 0; steerToward(f, f.targetX, f.targetZ, spd * 0.82, dt); }
  else { f.cleaverSwing = 0; f.targetX = Math.sin(st.time * 0.9) * 3.8; f.targetZ = Math.min(548, Math.max(f.z + 6, p.z - 8)); steerToward(f, f.targetX, f.targetZ, spd * 0.78, dt); }
  f.lanternAngle = Math.sin(st.time * 2.4) * (f.state === 'CHASING' ? 0.14 : 0.42);
  f.animPhase += dt * (spd * 0.95);
}
