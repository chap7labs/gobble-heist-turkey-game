import { COURSE_LENGTH, DIFFICULTIES, PHYSICS as P, getZoneAtZ } from './config.js';
import { clamp, lerp, pointInCone2D as inC } from './math3d.js';
import { spawnEffectParticle } from './kitchenHazards.js';

export function stepTurkeyMovementAndGlide(st, input, dt) {
  const { player: p, world: w, events: ev = [] } = st;
  const df = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST;
  const inp = input || {};
  const lp = (a, b, k) => lerp(a, b, clamp(dt * k, 0, 1));
  const clr = () => { p.hidden = p.crouching = false; p.hideTimer = 0; };
  const fx = (dx, dy, dz, vx, vy, vz, sz, r, g, b, kind, life, add = 0, a = 1, rot = 0, vr = 0) =>
    spawnEffectParticle(st, { x: p.x + dx, y: p.y + dy, z: p.z + dz, vx, vy, vz, size: sz, r, g, b, kind, life, additive: add, a, rot, vrot: vr });

  for (const k of TIMERS) p[k] = max(0, (p[k] || 0) - dt);
  p.hitFlash = max(0, p.hitFlash - dt * 2.8);
  p.coyoteTimer = p.onGround ? 0.12 : max(0, p.coyoteTimer - dt);
  p.jumpBuffer = inp.jumpPressed ? 0.12 : max(0, p.jumpBuffer - dt);

  let mx = inp.moveX || 0;
  let mz = inp.moveZ || 0;
  const mLen = hypot(mx, mz);
  if (mLen > 1) { mx /= mLen; mz /= mLen; }

  if (inp.smokePressed && p.smokeCooldown <= 0) {
    p.smokeCooldown = 6.5;
    ev.push('smoke');
    (st.decoys ||= []).push({ x: p.x, y: p.y + 0.5, z: p.z, radius: 4.5, timer: 4.5, maxTimer: 4.5, _credited: false });
    for (let i = 18; i--;) {
      const m = i < 12;
      const a = i * (m ? 0.5236 : 1.05);
      const s = m ? 1.6 + (i % 3) * 0.9 : 3.4;
      fx(0, m ? 0.5 : 0.4, 0, cos(a) * s, m ? 1.1 + (i % 3) * 0.4 : 2.6, sin(a) * s, m ? 0.85 : 0.18, m ? 0.85 : 1, m ? 0.14 : 0.84, m ? 0.42 : 0.22, m ? 0 : 2, m ? 0.82 : 0.48, !m, m ? 0.82 : 1);
    }
  }
  if (inp.jumpPressed || inp.dashPressed) p.hideTimer = 0;

  if (p.dashTimer > 0 || (!p.hideTimer && !inp.hideHeld)) {
    clr();
    p.hidingSpotId = null;
  } else if (p.hideTimer > 0) {
    p.crouching = true;
    p.hidden = !(p._flushTimer > 0);
  } else {
    let spot = null;
    let bestD = Infinity;
    for (const s of w.hidingSpots) {
      if (abs(s.z - p.z) > 4) continue;
      const d = hypot(p.x - s.x, p.z - s.z);
      if (d <= s.radius + P.crouchHideRadius && d < bestD) { bestD = d; spot = s; }
    }
    p.crouching = true;
    if (spot && p.y < 1.2 && !(p._flushTimer > 0)) {
      if (!p.hidden) ev.push('hide');
      p.hidden = true;
      p.hidingSpotId = spot.id;
      p.x = lp(p.x, spot.x, 9);
      p.z = lp(p.z, spot.z, 9);
    } else {
      p.hidden = false;
      p.hidingSpotId = null;
    }
  }

  if (inp.dashPressed && p.dashCooldown <= 0 && p.stamina >= P.dashCost) {
    const dx = mLen > 0.1 ? mx / mLen : sin(p.yaw);
    const dz = mLen > 0.1 ? mz / mLen : cos(p.yaw);
    p.dashTimer = 0.24;
    p.dashCooldown = P.dashCooldown;
    p.stamina -= P.dashCost;
    p.vx = dx * P.dashImpulse;
    p.vz = dz * P.dashImpulse;
    clr();
    ev.push('dash');
    for (let i = 6; i--;) fx(0, 0.6, 0, -p.vx * 0.2 + ((i % 3) - 1) * 1.4, 1.2, -p.vz * 0.2 + ((i % 2) - 0.5) * 1.4, 0.2, i % 2 ? 0.86 : 0.64, i % 2 ? 0.56 : 0.32, 0.16, 1, 0.6, 0, 1, i, 6);
  }

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && p.dashTimer <= 0) {
    p.vy = p.ventSprintTimer > 0 ? P.jumpVelocity * 1.18 : P.jumpVelocity;
    p.onGround = false;
    clr();
    p.coyoteTimer = p.jumpBuffer = 0;
    ev.push('jump');
  }

  const spr = inp.sprint && mLen > 0.1 && !p.crouching && p.stamina > 0 && p.dashTimer <= 0;
  if (spr) p.stamina = max(0, p.stamina - P.sprintDrain * dt);
  const spd = (spr ? df.sprintSpeed : df.baseSpeed) * (p.crouching ? P.crouchSpeedMul : 1) * (p.gravyTimer > 0 ? 1.12 : 1) * (p.ventSprintTimer > 0 ? 1.45 : 1);

  if (p.dashTimer <= 0) {
    const ak = p.gravyTimer > 0 ? 3.4 : p.onGround ? 14 : 7.5;
    p.vx = lp(p.vx, p.hidden ? 0 : mx * spd, ak);
    p.vz = lp(p.vz, p.hidden ? 0 : mz * spd, ak);
  } else {
    const d = 1 - dt * 1.1;
    p.vx *= d;
    p.vz *= d;
  }

  const hSpd = hypot(p.vx, p.vz);
  if (hSpd > 0.45 && !p.hidden) {
    const dy = (atan2(p.vx, p.vz) - p.yaw) % TAU;
    p.yaw = lp(p.yaw, p.yaw + (dy > PI ? dy - TAU : dy < -PI ? dy + TAU : dy), 12);
  }

  if (!p.onGround && (inp.jumpHeld || p.ventSprintTimer > 0) && p.vy < 1.8 && p.stamina > 0 && p.dashTimer <= 0) {
    if (!p.gliding) ev.push('glide');
    p.gliding = true;
    if (p.ventSprintTimer <= 0) p.stamina = max(0, p.stamina - 18 * dt);
    p.wingSpread = lp(p.wingSpread, 1, 12);
    const thm = p.ventSprintTimer > 0 || (p.y > 0.25 && p.y < 5 && w.ovens.some((o) =>
      o.heatIntensity > 0.25 && abs(p.z - o.z) <= o.heatRange + 1.5 && inC(p.x, p.z, o.x, o.z, sin(o.ry), cos(o.ry), o.heatRange + 0.8, o.heatHalfAngle + 0.16),
    ));
    p.vy = thm ? min(4.6, p.vy + 22 * dt) : max(-3.6, p.vy - P.gravity * P.flutterGravityScale * dt);
    const gt = floor(st.time * 16);
    const v = p.ventSprintTimer > 0;
    if (gt !== p._gt) {
      p._gt = gt;
      fx(cos(p.yaw) * 0.45, 0.55, -sin(p.yaw) * 0.45, -p.vx * 0.1, 0.4, -p.vz * 0.1, 0.16, v ? 1 : 0.72, v ? 0.56 : 0.4, 0.16, v ? 2 : 1, 0.55, v, 0.9, gt, 4);
    }
  } else {
    p.gliding = false;
    p.wingSpread = lp(p.wingSpread, p.dashTimer > 0 ? 0.75 : 0, 10);
    p.vy -= P.gravity * dt;
  }

  if (!spr && !p.gliding && p.dashTimer <= 0) p.stamina = min(p.maxStamina, p.stamina + P.sprintRecover * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;

  const tR = p.crouching ? P.crouchRadius : P.turkeyRadius;
  const tH = p.crouching ? P.crouchHeight : P.turkeyHeight;
  let fy = 0;
  for (const r of w.ramps) {
    if (abs(p.x - r.x) <= r.width / 2 + 0.2 && abs(p.z - r.z) <= r.length / 2 + 0.3) {
      const top = clamp((p.z - (r.z - r.length / 2)) / r.length, 0, 1) * r.height;
      if (p.y >= top - 0.7) fy = max(fy, top);
    }
  }
  for (const o of w.obstacles) {
    const dx = p.x - o.x;
    const dz = p.z - o.z;
    const { width: ow, length: ol, height: oh, radius: or } = o;
    if (abs(dz) > (ol || or * 2) * 0.6 + 2) continue;
    if (o.isLoftBeam) {
      if (abs(dx) <= ow / 2 + tR * 0.4 && abs(dz) <= ol / 2 + tR * 0.4) {
        const topY = o.y + oh / 2;
        const botY = o.y - oh / 2;
        if (p.y >= topY - 0.6 && p.vy <= 0.6) fy = max(fy, topY);
        else if (p.y + tH > botY && p.y < botY) { p.y = botY - tH; if (p.vy > 0) p.vy = 0; }
      }
      continue;
    }
    const oTop = o.y + oh;
    const d = hypot(dx, dz);
    if (p.y >= oTop - 0.35) { if (d <= or + tR * 0.4) fy = max(fy, oTop); continue; }
    if (o.type === 'kitchenCounter') {
      const rx = ow / 2 + tR - abs(dx);
      const rz = ol / 2 + tR - abs(dz);
      if (rx > 0 && rz > 0) {
        if (rx < rz) { p.x += dx >= 0 ? rx : -rx; p.vx = 0; }
        else { p.z += dz >= 0 ? rz : -rz; p.vz = 0; }
      }
    } else if (d < or + tR) {
      const m = or + tR;
      const inv = d > 1e-4 ? 1 / d : 0;
      p.x = o.x + (inv ? dx * inv : 1) * m;
      p.z = o.z + dz * inv * m;
    }
  }

  if ((p.onGround = p.y <= fy)) { p.y = fy; if (p.vy < 0) p.vy = 0; p.gliding = false; }
  p.x = clamp(p.x, -P.trackHalfWidth, P.trackHalfWidth);
  p.z = clamp(p.z, 0, COURSE_LENGTH);
  p.animPhase += dt * (p.onGround ? 2.4 + hSpd * 0.85 : 5.5);
  st.zone = getZoneAtZ(p.z);
  if (p.z >= 624 && st.phase === 'PLAYING') { st.phase = 'ESCAPED'; st.mode = 'escaped'; ev.push('escaped'); }
}

export function createInitialTurkey(dc) {
  const lv = dc?.startingLives ?? 3;
  const o = { z: 4, onGround: true, hidingSpotId: null, stamina: P.maxStamina, maxStamina: P.maxStamina, lives: lv, maxLives: lv, gliding: false, crouching: false, hidden: false };
  for (const k of ZEROS) o[k] = 0;
  return o;
}

const { max, min, abs, hypot, sin, cos, atan2, floor, PI } = Math;
const TAU = PI * 2;
const TIMERS = ['dashCooldown', 'smokeCooldown', 'invulnTimer', 'gravyTimer', 'dashTimer', 'ventSprintTimer', 'hideTimer', '_flushTimer'];
const ZEROS = [...TIMERS.slice(0, 7), 'x', 'y', 'vx', 'vy', 'vz', 'yaw', 'coyoteTimer', 'jumpBuffer', 'animPhase', 'wingSpread', 'hitFlash'];
