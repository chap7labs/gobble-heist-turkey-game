import { DIFFICULTIES, PHYSICS as P, SCORING as SC } from './config.js';
import { clamp, createRng, distPointToSegment2D as dSeg, lerp, pointInCone2D as inC, smoothstep as sm, vec3Dist2D as d2d } from './math3d.js';

export function stepKitchenHazards(st, dt) {
  const { player: p, world: w, events: ev, decoys, particles } = st;
  const df = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST;
  const { x: px, y: py, z: pz } = p;
  const tR = p.crouching ? P.crouchRadius : P.turkeyRadius;
  const tH = p.crouching ? P.crouchHeight : P.turkeyHeight;
  const shv = (o, cd, k) => {
    o._shaveCd = cd;
    st.closeShaves++;
    st.knivesDodged += k;
    awardEscapeScore(st, SC.CLOSE_SHAVE, 'CLOSE SHAVE!');
    ev.push('closeShave');
  };
  const R = st._rng ||= createRng(st.seed);

  st.hitStop = max(0, (st.hitStop || 0) - dt);
  st.shake = max(0, (st.shake || 0) - dt * 1.9);
  if (st.comboTimer > 0 && !(st.comboTimer = max(0, st.comboTimer - dt))) st.combo = 1;
  syncStreak(st);
  if (st.callout && (st.callout.timer -= dt) <= 0) st.callout = null;
  if (st.phase === 'PLAYING' && !(st.countdownSec = max(0, (st.countdownSec ?? 120) - dt))) {
    p.lives = 0;
    note(st, 'DINNER BELL!', 'TIME UP!');
    return catchT(st, 'DINNER BELL');
  }

  for (let i = decoys.length; i--;) {
    const d = decoys[i];
    if ((d.timer -= dt) <= 0) decoys.splice(i, 1);
    else if (R() < dt * 9) {
      const a = R() * 6.28;
      const rad = R() * d.radius * 0.7;
      fx(st, d.x + cos(a) * rad, d.y + 0.3 + R(), d.z + sin(a) * rad, (R() - 0.5) * 0.8, 0.8, (R() - 0.5) * 0.8, 0.9, 0.82, 0.14, 0.42, 0, 0.65, 0, 0.55);
    }
  }

  const dm = 1 - min(1, dt * 1.8);
  for (let i = particles.length; i--;) {
    const pt = particles[i];
    if ((pt.life -= dt) <= 0) { particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.rot += pt.vrot * dt;
    if (pt.kind) {
      pt.vy -= (pt.kind === 1 ? 4.2 : 7.5) * dt;
      if (pt.kind === 1) pt.vx += sin(st.time * 9 + pt.rot) * dt * 2;
    } else {
      pt.vx *= dm;
      pt.vz *= dm;
      pt.size += dt * 0.45;
    }
  }

  for (const ov of w.ovens) {
    if (ov._shaveCd > 0) ov._shaveCd -= dt;
    const { x: ox, z: oz, ry, heatRange: hr, heatHalfAngle: ha } = ov;
    const m = df.ovenCycleMul;
    const per = ov.cyclePeriod * m;
    const act = ov.activeDuration * m;
    const cyc = (st.time + ov.phase) % per;
    const ws = max(act, per - 0.9);
    const on = ov.active = cyc < act;
    const e = min(0.22, act * 0.2);
    const hi = ov.heatIntensity = on ? min(sm(0, e, cyc), sm(act, act - e, cyc)) : 0;
    const nr = abs(pz - oz) < 34;

    ov.warning = (ov.warningIntensity = cyc >= ws ? sm(ws, per, cyc) : 0) > 0.05;
    if (on && !ov._wasAct && nr) ev.push('ovenBurst');
    ov._wasAct = on;

    const hitC = (r, a) => inC(px, pz, ox, oz, sin(ry), cos(ry), r, a);
    if (hi > 0.35 && nr && R() < dt * 22) {
      const ds = 0.8 + R() * hr;
      const a = ry + (R() - 0.5) * ha * 1.5;
      const sx = sin(a);
      const sz = cos(a);
      fx(st, ox + sx * ds, 0.45 + R() * 0.9, oz + sz * ds, sx * 5.5, 1.6 + R() * 2, sz * 5.5, 0.2, 1, 0.55, 0.12, 2, 0.32, 1, 0.95);
    }
    if (hi > 0.22 && abs(pz - oz) <= hr + 2.5 && py < 2.2) {
      if (hi > 0.45 && py < 1.85 && hitC(hr, ha * 0.85) && p.dashTimer <= 0) damageTurkey(st, '450\u00B0F BRICK OVEN');
      else if (!(ov._shaveCd > 0) && hitC(hr + 1.4, ha + 0.22)) shv(ov, 1.6, 0);
    }
  }

  for (const k of w.knives) {
    if (k._shaveCd > 0) k._shaveCd -= dt;
    const cz = k.currZ = k.baseZ;
    if (k.kind === 'sweep') {
      const th = st.time * k.speed * df.knifeSpeedMul + k.phase;
      k.currX = k.baseX + sin(th) * k.amplitude;
      k.ry = k.currYaw = cos(th) >= 0 ? 0 : PI;
      k.warningAlpha = abs(cos(th)) ** 3;
      k.active = true;
    } else {
      const per = max(2.1, 4.4 / df.knifeSpeedMul);
      const cyc = (st.time + k.phase) % per;
      const ld = k.warningLead;
      const u = cyc < ld ? 0 : clamp((cyc - ld) / max(0.5, per - ld), 0, 1);
      k.active = cyc >= ld;
      k.warningAlpha = k.active ? 1 - u : sm(0, ld, cyc);
      k.currX = k.active ? lerp(k.x, -k.x, u) : k.x;
      k.ry = k.currYaw = (k.x > 0 ? -1.57 : 1.57) + u * 25.13;
      if (!k.active) k._swung = false;
      else if (!k._swung && abs(pz - cz) < 22 && (k._swung = true)) ev.push('knifeSwing');
    }
    if (k.active && abs(pz - cz) < 2.2) {
      const hl = k.length * 0.5;
      const d = dSeg(px, pz, k.currX - hl, cz, k.currX + hl, cz);
      if (py < k.y + 0.65 && py + tH > k.y - 0.45 && d < k.radius + tR * 0.6 && p.dashTimer <= 0) damageTurkey(st, 'CARVING KNIFE');
      else if (!(k._shaveCd > 0) && d < P.closeShaveDist) shv(k, 1.2, 1);
    }
  }

  if (p.onGround && py < 0.25) {
    for (const g of w.gravySpills) {
      if (abs(pz - g.z) < 2.5 && d2d(p, g) <= g.radius + tR * 0.6) p.gravyTimer = max(p.gravyTimer, P.gravySlideDuration);
    }
  }
  for (const r of w.cornRings) {
    const { x: rx, y: ry, z: rz, radius: rr } = r;
    const dz = pz - rz;
    if (!r.collected && abs(dz) <= 2.5 && (px - rx) ** 2 + (py + 0.65 - ry) ** 2 + dz * dz <= (rr + 0.65) ** 2) {
      r.collected = true;
      st.cornCollected++;
      p.stamina = min(p.maxStamina, p.stamina + 16);
      awardEscapeScore(st, SC.CORN_RING, '');
      ev.push('corn');
      for (let i = 7; i--;) fx(st, rx, ry, rz, cos(i * 0.9) * 2.8, 2.2, sin(i * 0.9) * 2.8, 0.18, 1, 0.85, 0.2, 2, 0.42, 1);
    }
  }
}

export function awardEscapeScore(st, b, l) {
  const c = max(1, st.combo || 1);
  const pts = round(b * c * (DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST).scoreMul);
  st.score = (st.score || 0) + pts;
  st.combo = min(5, c + 1);
  st.comboTimer = 3.5;
  syncStreak(st);
  if (l) note(st, l, `+${pts}`, 1.45);
  return pts;
}

export function damageTurkey(st, l) {
  const p = st.player;
  const R = st._rng ||= createRng(st.seed);
  if (!p || p.invulnTimer > 0 || st.phase !== 'PLAYING') return false;
  p.lives = max(0, p.lives - 1);
  p.invulnTimer = P.invulnDuration;
  p.hitFlash = 1;
  p.hidden = p.crouching = p.onGround = false;
  p.hideTimer = 0;
  p.vz = max(p.vz, 8.5);
  p.vy = max(p.vy, 5.2);
  st.combo = 1;
  st.comboTimer = 0;
  syncStreak(st);
  st.hitStop = 0.08;
  st.shake = max(st.shake || 0, 0.55);
  note(st, l || 'FEATHER LOST!', p.lives ? `${p.lives} LIFE${p.lives === 1 ? '' : 'S'} LEFT` : 'CAUGHT!');
  st.events.push('hit');
  for (let i = 10; i--;) {
    const a = i * 0.628 + R() * 0.4;
    const s = 2.5 + R() * 4;
    fx(st, p.x, p.y + 0.7, p.z, cos(a) * s, 2 + R() * 3, sin(a) * s, 0.25, 0.76, 0.42, 0.18, 1, 0.8, 0, 1, R() * 6, (R() - 0.5) * 9);
  }
  if (!p.lives) catchT(st, l);
  return true;
}

export function spawnEffectParticle(st, o) {
  const ps = st.particles ||= [];
  const l = o.life ?? 0.6;
  if (ps.length >= 240) ps.shift();
  ps.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.25, rot: 0, vrot: 0, r: 1, g: 1, b: 1, a: 1, kind: 2, ...o, life: l, maxLife: o.maxLife ?? l, additive: !!o.additive });
}

function catchT(st, l) {
  st.phase = 'CAUGHT';
  st.mode = 'caught';
  st.caughtBy = l || st.caughtBy || 'FARMER CLEAVER';
  st.events.push('caught');
}

function note(st, text, rewardText, timer = 1.5) {
  st.callout = { text, rewardText, timer, maxTimer: timer };
}

function fx(st, x, y, z, vx, vy, vz, size, r, g, b, kind, life, additive = 0, a = 1, rot = 0, vrot = 0) {
  spawnEffectParticle(st, { x, y, z, vx, vy, vz, size, r, g, b, a, kind, life, additive, rot, vrot });
}

function syncStreak(st) {
  const t = max(1, floor(st.combo || 1));
  st.skillStreak = { tier: t, label: STREAKS[min(3, t - 1)] };
}

const { max, min, abs, sin, cos, floor, round, PI } = Math;
const STREAKS = ['NERVOUS', 'NIMBLE', 'SLIPPERY', 'UNROASTABLE'];
