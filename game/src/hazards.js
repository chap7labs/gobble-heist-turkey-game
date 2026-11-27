// Gobble Heist: Hearth & Harvest — Hazards, Collectibles, Particles & Scoring
import { DIFFICULTIES, PHYSICS, SCORING } from './config.js';
import { clamp, distPointToSegment2D, lerp, pointInCone2D, smoothstep, vec3Dist2D } from './math3d.js';

function srnd(s) {
  s._r = ((s._r ?? (s.seed >>> 0 || 1)) + 0x6D2B79F5) >>> 0;
  let t = Math.imul(s._r ^ (s._r >>> 15), 1 | s._r);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function spawnParticle(st, o) {
  const ps = st.particles || (st.particles = []);
  if (ps.length >= 240) ps.shift();
  const life = o.life ?? 0.6;
  ps.push({
    x: o.x ?? 0, y: o.y ?? 0, z: o.z ?? 0, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0,
    size: o.size ?? 0.25, rot: o.rot ?? 0, vrot: o.vrot ?? 0, r: o.r ?? 1, g: o.g ?? 1, b: o.b ?? 1, a: o.a ?? 1,
    kind: o.kind ?? 2, life, maxLife: o.maxLife ?? life, additive: Boolean(o.additive),
  });
}

export function awardScore(st, basePoints, label) {
  const diff = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST, combo = Math.max(1, st.combo || 1);
  const pts = Math.round(basePoints * combo * diff.scoreMul);
  st.score = (st.score || 0) + pts;
  st.combo = Math.min(5, combo + 1);
  st.comboTimer = 3.5;
  if (label) st.callout = { text: label, rewardText: `+${pts}`, timer: 1.45, maxTimer: 1.45 };
  return pts;
}

export function damagePlayer(st, label) {
  const p = st.player;
  if (!p || p.invulnTimer > 0 || st.phase !== 'PLAYING') return false;
  p.lives = Math.max(0, p.lives - 1);
  p.invulnTimer = PHYSICS.invulnDuration; p.hitFlash = 1; p.hidden = p.crouching = p.onGround = false;
  p.vz = Math.max(p.vz, 8.5); p.vy = Math.max(p.vy, 5.2);
  st.combo = 1; st.comboTimer = 0; st.hitStop = 0.08; st.shake = Math.max(st.shake || 0, 0.55);
  st.callout = { text: label || 'FEATHER LOST!', rewardText: p.lives > 0 ? `${p.lives} ${p.lives === 1 ? 'LIFE' : 'LIVES'} LEFT` : 'CAUGHT!', timer: 1.5, maxTimer: 1.5 };
  st.events.push('hit');
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628 + srnd(st) * 0.4, spd = 2.5 + srnd(st) * 4;
    spawnParticle(st, { x: p.x, y: p.y + 0.7, z: p.z, vx: Math.cos(a) * spd, vy: 2 + srnd(st) * 3, vz: Math.sin(a) * spd, size: 0.25, rot: srnd(st) * 6, vrot: (srnd(st) - 0.5) * 9, r: 0.76, g: 0.42, b: 0.18, a: 1, kind: 1, life: 0.8 });
  }
  if (p.lives <= 0) { st.phase = 'CAUGHT'; st.events.push('caught'); }
  return true;
}

export function stepHazards(st, dt) {
  const p = st.player, w = st.world, diff = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST;
  const tR = p.crouching ? PHYSICS.crouchRadius : PHYSICS.turkeyRadius, tH = p.crouching ? PHYSICS.crouchHeight : PHYSICS.turkeyHeight;
  st.hitStop = Math.max(0, (st.hitStop || 0) - dt);
  st.shake = Math.max(0, (st.shake || 0) - dt * 1.9);
  if (st.comboTimer > 0 && (st.comboTimer = Math.max(0, st.comboTimer - dt)) === 0) st.combo = 1;
  if (st.callout && (st.callout.timer -= dt) <= 0) st.callout = null;

  for (let i = st.decoys.length - 1; i >= 0; i--) {
    const d = st.decoys[i];
    if ((d.timer -= dt) <= 0) { st.decoys.splice(i, 1); continue; }
    if (srnd(st) < dt * 9) {
      const a = srnd(st) * 6.28, rad = srnd(st) * d.radius * 0.7;
      spawnParticle(st, { x: d.x + Math.cos(a) * rad, y: d.y + 0.3 + srnd(st), z: d.z + Math.sin(a) * rad, vx: (srnd(st) - 0.5) * 0.8, vy: 0.8, vz: (srnd(st) - 0.5) * 0.8, size: 0.9, r: 0.82, g: 0.14, b: 0.42, a: 0.55, kind: 0, life: 0.65 });
    }
  }
  for (let i = st.particles.length - 1; i >= 0; i--) {
    const pt = st.particles[i];
    if ((pt.life -= dt) <= 0) { st.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.rot += pt.vrot * dt;
    if (pt.kind === 0) { pt.vx *= 1 - Math.min(1, dt * 1.8); pt.vz *= 1 - Math.min(1, dt * 1.8); pt.size += dt * 0.45; }
    else if (pt.kind === 1) { pt.vy -= 4.2 * dt; pt.vx += Math.sin(st.time * 9 + pt.rot) * dt * 2; }
    else if (pt.kind === 2) pt.vy -= 7.5 * dt;
  }

  for (let i = 0; i < w.ovens.length; i++) {
    const ov = w.ovens[i];
    if (ov._shaveCd > 0) ov._shaveCd = Math.max(0, ov._shaveCd - dt);
    const period = ov.cyclePeriod * diff.ovenCycleMul, act = ov.activeDuration * diff.ovenCycleMul;
    const cyc = (st.time + ov.phase) % period, ws = Math.max(act, period - 0.9), isAct = cyc < act;
    ov.cyclePos = cyc / period;
    ov.warningIntensity = cyc >= ws ? smoothstep(ws, period, cyc) : 0;
    ov.heatIntensity = isAct ? Math.min(smoothstep(0, Math.min(0.22, act * 0.2), cyc), smoothstep(act, act - Math.min(0.22, act * 0.2), cyc)) : 0;
    const nearP = Math.abs(p.z - ov.z) < 34;
    if (isAct && !ov._wasAct && nearP) st.events.push('ovenBurst');
    ov._wasAct = isAct;

    const dx = Math.sin(ov.ry), dz = Math.cos(ov.ry);
    if (ov.heatIntensity > 0.35 && nearP && srnd(st) < dt * 22) {
      const dist = 0.8 + srnd(st) * ov.heatRange, sp = (srnd(st) - 0.5) * ov.heatHalfAngle * 1.5;
      const sx = dx * Math.cos(sp) - dz * Math.sin(sp), sz = dx * Math.sin(sp) + dz * Math.cos(sp);
      spawnParticle(st, { x: ov.x + sx * dist, y: 0.45 + srnd(st) * 0.9, z: ov.z + sz * dist, vx: sx * 5.5, vy: 1.6 + srnd(st) * 2, vz: sz * 5.5, size: 0.2, r: 1, g: 0.55, b: 0.12, a: 0.95, kind: 2, life: 0.32, additive: true });
    }
    if (Math.abs(p.z - ov.z) <= ov.heatRange + 2.5 && p.y < 2.2) {
      if (ov.heatIntensity > 0.45 && p.y < 1.85 && pointInCone2D(p.x, p.z, ov.x, ov.z, dx, dz, ov.heatRange, ov.heatHalfAngle * 0.85) && p.dashTimer <= 0) {
        damagePlayer(st, '450F OVEN JET!');
      } else if (ov._shaveCd <= 0 && ov.heatIntensity > 0.22 && pointInCone2D(p.x, p.z, ov.x, ov.z, dx, dz, ov.heatRange + 1.4, ov.heatHalfAngle + 0.22)) {
        ov._shaveCd = 1.6; st.closeShaves += 1; awardScore(st, SCORING.CLOSE_SHAVE, 'CLOSE SHAVE!'); st.events.push('closeShave');
      }
    }
  }

  for (let i = 0; i < w.knives.length; i++) {
    const k = w.knives[i];
    if (k._shaveCd > 0) k._shaveCd = Math.max(0, k._shaveCd - dt);
    if (k.kind === 'sweep') {
      const th = st.time * k.speed * diff.knifeSpeedMul + k.phase;
      k.currX = k.baseX + Math.sin(th) * k.amplitude; k.currZ = k.baseZ;
      k.ry = Math.cos(th) >= 0 ? 0 : Math.PI; k.warningAlpha = Math.pow(Math.abs(Math.cos(th)), 3); k.active = true;
    } else {
      const period = Math.max(2.1, 4.4 / diff.knifeSpeedMul), cyc = (st.time + k.phase) % period;
      if (cyc < k.warningLead) {
        k.warningAlpha = smoothstep(0, k.warningLead, cyc); k.currX = k.x; k.currZ = k.baseZ;
        k.ry = k.x > 0 ? -1.57 : 1.57; k.active = k._swung = false;
      } else {
        const u = clamp((cyc - k.warningLead) / Math.max(0.5, period - k.warningLead), 0, 1);
        k.currX = lerp(k.x, -k.x, u); k.currZ = k.baseZ; k.ry = (k.x > 0 ? -1.57 : 1.57) + u * 25.13;
        k.warningAlpha = 1 - u; k.active = true;
        if (!k._swung && Math.abs(p.z - k.currZ) < 22) { k._swung = true; st.events.push('knifeSwing'); }
      }
    }
    if (k.active && Math.abs(p.z - k.currZ) < 2.2) {
      const hl = k.length * 0.5, d = distPointToSegment2D(p.x, p.z, k.currX - hl, k.currZ, k.currX + hl, k.currZ);
      if (p.y < k.y + 0.65 && p.y + tH > k.y - 0.45 && d < k.radius + tR * 0.6 && p.dashTimer <= 0) damagePlayer(st, 'CHEF BLADE!');
      else if (k._shaveCd <= 0 && d < PHYSICS.closeShaveDist) {
        k._shaveCd = 1.2; st.closeShaves += 1; st.knivesDodged += 1;
        awardScore(st, SCORING.CLOSE_SHAVE, 'CLOSE SHAVE!'); st.events.push('closeShave');
      }
    }
  }

  for (let i = 0; i < w.gravySpills.length; i++) {
    const g = w.gravySpills[i];
    if (p.onGround && p.y < 0.25 && Math.abs(p.z - g.z) < 2.5 && vec3Dist2D(p, g) <= g.radius + tR * 0.6) p.gravyTimer = Math.max(p.gravyTimer, PHYSICS.gravySlideDuration);
  }
  for (let i = 0; i < w.cornRings.length; i++) {
    const r = w.cornRings[i];
    if (r.collected || Math.abs(p.z - r.z) > 2.5) continue;
    const dx = p.x - r.x, dy = p.y + 0.65 - r.y, dz = p.z - r.z;
    if (dx * dx + dy * dy + dz * dz <= (r.radius + 0.65) ** 2) {
      r.collected = true; st.cornCollected += 1; p.stamina = Math.min(p.maxStamina, p.stamina + 16);
      awardScore(st, SCORING.CORN_RING, ''); st.events.push('corn');
      for (let k = 0; k < 7; k++) spawnParticle(st, { x: r.x, y: r.y, z: r.z, vx: Math.cos(k * 0.9) * 2.8, vy: 2.2, vz: Math.sin(k * 0.9) * 2.8, size: 0.18, r: 1, g: 0.85, b: 0.2, a: 1, kind: 2, life: 0.42, additive: true });
    }
  }
}
