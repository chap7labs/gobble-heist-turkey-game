// Gobble Heist: Hearth & Harvest — Turkey Physics, Wing-Glide, Feather Dash, Hide & Smoke
import { COURSE_LENGTH, DIFFICULTIES, PHYSICS, getZoneAtZ } from './config.js';
import { clamp, lerp, pointInCone2D } from './math3d.js';
import { spawnParticle } from './hazards.js';

function angDiff(a, b) {
  let d = (b - a) % 6.2831853;
  return d > Math.PI ? d - 6.2831853 : d < -Math.PI ? d + 6.2831853 : d;
}

export function createInitialPlayer(diffCfg) {
  const lives = diffCfg?.startingLives ?? 3;
  return {
    x: 0, y: 0, z: 4, vx: 0, vy: 0, vz: 0, yaw: 0, onGround: true, coyoteTimer: 0, jumpBuffer: 0,
    gliding: false, crouching: false, hidden: false, hidingSpotId: null, dashTimer: 0, dashCooldown: 0,
    smokeCooldown: 0, stamina: PHYSICS.maxStamina, maxStamina: PHYSICS.maxStamina, lives, maxLives: lives,
    invulnTimer: 0, gravyTimer: 0, animPhase: 0, wingSpread: 0, hitFlash: 0,
  };
}

export function stepPlayerPhysics(st, input, dt) {
  const p = st.player, w = st.world, diff = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST, inp = input || {};
  p.dashCooldown = Math.max(0, p.dashCooldown - dt); p.smokeCooldown = Math.max(0, p.smokeCooldown - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt); p.gravyTimer = Math.max(0, p.gravyTimer - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt * 2.8); p.dashTimer = Math.max(0, p.dashTimer - dt);
  if (p._flushTimer > 0) p._flushTimer = Math.max(0, p._flushTimer - dt);
  p.coyoteTimer = p.onGround ? 0.12 : Math.max(0, p.coyoteTimer - dt);
  p.jumpBuffer = inp.jumpPressed ? 0.12 : Math.max(0, p.jumpBuffer - dt);

  let mx = inp.moveX || 0, mz = inp.moveZ || 0;
  const mLen = Math.hypot(mx, mz);
  if (mLen > 1) { mx /= mLen; mz /= mLen; }

  if (inp.smokePressed && p.smokeCooldown <= 0) {
    p.smokeCooldown = 6.5;
    st.decoys.push({ x: p.x, y: p.y + 0.5, z: p.z, radius: 4.5, timer: 4.5, maxTimer: 4.5, _credited: false });
    st.events.push('smoke');
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236, spd = 1.6 + (i % 3) * 0.9;
      spawnParticle(st, { x: p.x, y: p.y + 0.5, z: p.z, vx: Math.cos(a) * spd, vy: 1.1 + (i % 3) * 0.4, vz: Math.sin(a) * spd, size: 0.85, r: 0.85, g: 0.14, b: 0.42, a: 0.82, kind: 0, life: 0.82 });
    }
    for (let i = 0; i < 6; i++) spawnParticle(st, { x: p.x, y: p.y + 0.4, z: p.z, vx: Math.cos(i * 1.05) * 3.4, vy: 2.6, vz: Math.sin(i * 1.05) * 3.4, size: 0.18, r: 1, g: 0.84, b: 0.22, a: 1, kind: 2, life: 0.48, additive: true });
  }

  let spot = null, bestD = Infinity;
  if (inp.hideHeld && p.dashTimer <= 0) {
    for (let i = 0; i < w.hidingSpots.length; i++) {
      const s = w.hidingSpots[i];
      if (Math.abs(s.z - p.z) > 4) continue;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d <= s.radius + PHYSICS.crouchHideRadius && d < bestD) { bestD = d; spot = s; }
    }
  }
  if (inp.hideHeld && p.dashTimer <= 0) {
    p.crouching = true;
    if (spot && p.y < 1.2 && !(p._flushTimer > 0)) {
      if (!p.hidden) st.events.push('hide');
      p.hidden = true; p.hidingSpotId = spot.id;
      p.x = lerp(p.x, spot.x, clamp(dt * 9, 0, 1)); p.z = lerp(p.z, spot.z, clamp(dt * 9, 0, 1));
    } else { p.hidden = false; p.hidingSpotId = null; }
  } else { p.crouching = p.hidden = false; p.hidingSpotId = null; }

  if (inp.dashPressed && p.dashCooldown <= 0 && p.stamina >= PHYSICS.dashCost) {
    const dx = mLen > 0.1 ? mx / mLen : Math.sin(p.yaw), dz = mLen > 0.1 ? mz / mLen : Math.cos(p.yaw), n = Math.hypot(dx, dz) || 1;
    p.dashTimer = 0.24; p.dashCooldown = PHYSICS.dashCooldown; p.stamina -= PHYSICS.dashCost;
    p.vx = (dx / n) * PHYSICS.dashImpulse; p.vz = (dz / n) * PHYSICS.dashImpulse; p.hidden = p.crouching = false;
    st.events.push('dash');
    for (let i = 0; i < 6; i++) spawnParticle(st, { x: p.x, y: p.y + 0.6, z: p.z, vx: -p.vx * 0.2 + ((i % 3) - 1) * 1.4, vy: 1.2, vz: -p.vz * 0.2 + ((i % 2) - 0.5) * 1.4, size: 0.2, rot: i, vrot: 6, r: i % 2 ? 0.86 : 0.64, g: i % 2 ? 0.56 : 0.32, b: 0.16, a: 1, kind: 1, life: 0.6 });
  }

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && p.dashTimer <= 0) {
    p.vy = PHYSICS.jumpVelocity; p.onGround = p.hidden = p.crouching = false; p.coyoteTimer = p.jumpBuffer = 0;
    st.events.push('jump');
  }

  const sprinting = Boolean(inp.sprint) && mLen > 0.1 && !p.crouching && p.stamina > 0 && p.dashTimer <= 0;
  if (sprinting) p.stamina = Math.max(0, p.stamina - PHYSICS.sprintDrain * dt);
  const spd = (sprinting ? diff.sprintSpeed : diff.baseSpeed) * (p.crouching ? PHYSICS.crouchSpeedMul : 1) * (p.gravyTimer > 0 ? 1.12 : 1);
  if (p.dashTimer <= 0) {
    const accel = p.gravyTimer > 0 ? clamp(dt * 3.4, 0, 1) : clamp((p.onGround ? 14 : 7.5) * dt, 0, 1);
    p.vx = lerp(p.vx, p.hidden ? 0 : mx * spd, accel); p.vz = lerp(p.vz, p.hidden ? 0 : mz * spd, accel);
  } else { p.vx *= 1 - dt * 1.1; p.vz *= 1 - dt * 1.1; }

  const hSpd = Math.hypot(p.vx, p.vz);
  if (hSpd > 0.45 && !p.hidden) p.yaw += angDiff(p.yaw, Math.atan2(p.vx, p.vz)) * clamp(dt * 12, 0, 1);

  if (!p.onGround && inp.jumpHeld && p.vy < 1.5 && p.stamina > 0 && p.dashTimer <= 0) {
    if (!p.gliding) st.events.push('glide');
    p.gliding = true; p.stamina = Math.max(0, p.stamina - 18 * dt);
    p.wingSpread = lerp(p.wingSpread, 1, clamp(dt * 12, 0, 1));
    let thermal = false;
    for (let i = 0; i < w.ovens.length; i++) {
      const ov = w.ovens[i];
      if (ov.heatIntensity > 0.25 && Math.abs(p.z - ov.z) <= ov.heatRange + 1.5 && p.y > 0.25 && p.y < 5 &&
          pointInCone2D(p.x, p.z, ov.x, ov.z, Math.sin(ov.ry), Math.cos(ov.ry), ov.heatRange + 0.8, ov.heatHalfAngle + 0.16)) { thermal = true; break; }
    }
    p.vy = thermal ? Math.min(4.6, p.vy + 22 * dt) : Math.max(-3.6, p.vy - PHYSICS.gravity * PHYSICS.flutterGravityScale * dt);
    const gt = Math.floor(st.time * 16);
    if (gt !== p._gt) { p._gt = gt; spawnParticle(st, { x: p.x + Math.cos(p.yaw) * 0.45, y: p.y + 0.55, z: p.z - Math.sin(p.yaw) * 0.45, vx: -p.vx * 0.1, vy: 0.4, vz: -p.vz * 0.1, size: 0.16, rot: gt, vrot: 4, r: 0.72, g: 0.4, b: 0.16, a: 0.9, kind: 1, life: 0.55 }); }
  } else {
    p.gliding = false; p.wingSpread = lerp(p.wingSpread, p.dashTimer > 0 ? 0.75 : 0, clamp(dt * 10, 0, 1)); p.vy -= PHYSICS.gravity * dt;
  }
  if (!sprinting && !p.gliding && p.dashTimer <= 0) p.stamina = Math.min(p.maxStamina, p.stamina + PHYSICS.sprintRecover * dt);

  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
  const tR = p.crouching ? PHYSICS.crouchRadius : PHYSICS.turkeyRadius, tH = p.crouching ? PHYSICS.crouchHeight : PHYSICS.turkeyHeight;
  let floorY = 0;

  for (let i = 0; i < w.ramps.length; i++) {
    const r = w.ramps[i];
    if (Math.abs(p.x - r.x) <= r.width * 0.5 + 0.2 && Math.abs(p.z - r.z) <= r.length * 0.5 + 0.3) {
      const top = clamp((p.z - (r.z - r.length * 0.5)) / r.length, 0, 1) * r.height;
      if (p.y >= top - 0.7) floorY = Math.max(floorY, top);
    }
  }
  for (let i = 0; i < w.obstacles.length; i++) {
    const o = w.obstacles[i];
    if (Math.abs(p.z - o.z) > (o.length || o.radius * 2) * 0.6 + 2) continue;
    if (o.isLoftBeam) {
      if (Math.abs(p.x - o.x) <= o.width * 0.5 + tR * 0.4 && Math.abs(p.z - o.z) <= o.length * 0.5 + tR * 0.4) {
        const topY = o.y + o.height * 0.5, botY = o.y - o.height * 0.5;
        if (p.y >= topY - 0.6 && p.vy <= 0.6) floorY = Math.max(floorY, topY);
        else if (p.y + tH > botY && p.y < botY) { p.y = botY - tH; if (p.vy > 0) p.vy = 0; }
      }
      continue;
    }
    const oTop = o.y + o.height;
    if (p.y >= oTop - 0.35) { if (Math.hypot(p.x - o.x, p.z - o.z) <= o.radius + tR * 0.4) floorY = Math.max(floorY, oTop); continue; }
    if (o.type === 'kitchenCounter') {
      const hx = o.width * 0.5 + tR, hz = o.length * 0.5 + tR, dx = p.x - o.x, dz = p.z - o.z;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
        if (ox < oz) { p.x += dx >= 0 ? ox : -ox; p.vx = 0; } else { p.z += dz >= 0 ? oz : -oz; p.vz = 0; }
      }
    } else {
      const dx = p.x - o.x, dz = p.z - o.z, minD = o.radius + tR, d = Math.hypot(dx, dz);
      if (d < minD) { p.x = o.x + (d > 1e-4 ? dx / d : 1) * minD; p.z = o.z + (d > 1e-4 ? dz / d : 0) * minD; }
    }
  }

  if (p.y <= floorY) { p.y = floorY; if (p.vy < 0) p.vy = 0; p.onGround = true; p.gliding = false; } else p.onGround = false;
  p.x = clamp(p.x, -PHYSICS.trackHalfWidth, PHYSICS.trackHalfWidth);
  p.z = clamp(p.z, 0, COURSE_LENGTH);
  p.animPhase += dt * (p.onGround ? 2.4 + hSpd * 0.85 : 5.5);
  st.zone = getZoneAtZ(p.z);
  if (p.z >= 624 && st.phase === 'PLAYING') { st.phase = 'ESCAPED'; st.events.push('escaped'); }
}
