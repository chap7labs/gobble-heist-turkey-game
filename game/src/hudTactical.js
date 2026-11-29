import { COURSE_LENGTH, DIFFICULTIES, PHYSICS, ZONES } from './config.js';

export function renderTacticalHud(c, state, hovId, btns) {
  const { player: p = {}, farmer: f = {}, hound: hd = {}, anchors: A = {} } = state;
  const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.FEAST;
  const combo = max(1, floor(state.combo || 1));
  const maxL = diff.startingLives || 3;
  const lives = clamp(floor(p.lives ?? state.lives ?? maxL), 0, maxL);
  const stF = clamp(p.stamina ?? state.stamina ?? 100, 0, PHYSICS.maxStamina) / PHYSICS.maxStamina;
  const pz = p.z ?? 0;
  const z = clamp(pz, 0, COURSE_LENGTH);
  const zs = [0, ZONES.ORCHARD.zStart, ZONES.KITCHEN.zStart, ZONES.CREEK.zStart];
  const T = (...a) => txt(c, ...a);
  const B = (...a) => box(c, ...a);
  const P = (x, y, w, h, r, fl, sk, lbl, col, sz, wt = 800, lw = 1, fam = F) => {
    B(x, y, w, h, r, fl, sk, lw);
    T(lbl, x + w * 0.5, y + h * 0.5 + 0.5, col, sz, wt, 'center', 'middle', fam);
  };
  const danger = /CORN|CHAS|LUNG/.test(f.state);
  if (danger) {
    const v = c.createRadialGradient(640, 360, 310, 640, 360, 760);
    for (const [o, a] of [[0, 0], [0.65, 0.06], [1, 0.3]]) v.addColorStop(o, `rgba(180,20,30,${a})`);
    c.fillStyle = v;
    c.fillRect(0, 0, 1280, 720);
  }

  B(18, 12, 276, 166, 14, BG, BDR, 1.2, 1);
  T('SCORE', 34, 18, MUT, 10, 800);
  T(fmt(state.score), 34, 29, WH, 26, 900);
  P(226, 20, 52, 24, 12, combo > 1 ? 'rgba(247,201,72,0.24)' : `${PS}0.16)`, combo > 1 ? GLD : BDR, `x${combo}`, combo > 1 ? GLD : MUT, 13);

  for (let i = 0; i < maxL; i++) drawFeather(c, 44 + i * 24, 66, i < lives);
  T('STAMINA', 122, 60, MUT, 9.5, 800, 'left', 'middle');
  B(122, 68, 156, 7, 3.5, `${PW}0.14)`);
  if (stF > 0.01) B(122, 68, max(7, 156 * stF), 7, 3.5, grad(c, 122, 68, 278, 68, [[0, stF < 0.25 ? '#FF6B4A' : '#FFB020'], [1, GLD]]));

  const sIdx = pz < zs[1] ? 1 : pz < zs[2] ? 2 : pz < zs[3] ? 3 : 4;
  c.fillStyle = `${PS}0.16)`;
  c.fillRect(34, 82, 244, 1);
  T(`STAGE ${sIdx}/4 \u00B7 ${STAGES[sIdx - 1]}`, 34, 87, '#FDE047', 14.5, 900);

  let nextSet = false;
  GOALS.forEach((lbl, i) => {
    const done = i < 3 ? pz >= zs[i + 1] : pz >= 626 || state.phase === 'ESCAPED';
    const isNext = !done && !nextSet;
    if (isNext) nextSet = true;
    T(`${done ? '[\u2713]' : '[ ]'} ${lbl}`, 34, 108 + i * 15, done ? '#6EE7B7' : isNext ? CR : `${PS}0.58)`, 11.5, done || isNext ? 800 : 600);
  });

  B(330, 12, 606, 76, 14, BG, BDR, 1.2, 1);
  c.fillStyle = `${PW}0.16)`;
  c.fillRect(368, 23.5, 348, 3);
  c.fillStyle = grad(c, 368, 25, 716, 25, [[0, GLD], [0.68, '#FF8A3D'], [1, '#38BDF8']]);
  c.fillRect(368, 23.5, 348 * clamp(z / COURSE_LENGTH, 0, 1), 3);

  for (let i = 0; i < 4; i++) {
    const nx = 368 + 348 * (i / 3);
    const reached = z >= zs[i];
    const act = reached && z < (i < 3 ? zs[i + 1] : COURSE_LENGTH + 10);
    c.save();
    if (act) { c.shadowColor = GLD; c.shadowBlur = 10; }
    dot(c, nx, 25, act ? 5.5 : 4.2, act ? GLD : reached ? '#F59E0B' : '#574335', act ? '#FFFBEB' : `${PW}0.28)`, 1.2);
    c.restore();
    T(STAGES[i], nx, 35, act ? WH : reached ? MUT : `${PS}0.58)`, 11, 800, 'center');
  }

  const remSec = max(0, ceil(state.countdownSec ?? (120 - (state.time || 0))));
  P(742, 17, 180, 26, 10, 'rgba(180,32,42,0.34)', '#F59E0B', `DINNER IN ${floor(remSec / 60)}:${String(remSec % 60).padStart(2, '0')}`, '#FFE8A3', 12, 900, 1.3, M);

  let tx = 346;
  const cTier = clamp(combo, 1, 4);
  TIERS.forEach(([lbl, tw], i) => {
    const act = i + 1 === cTier;
    const prev = i + 1 < cTier;
    const fill = act ? grad(c, tx, 55, tx, 77, [[0, '#FFE47A'], [1, '#E5940F']]) : prev ? 'rgba(247,201,72,0.18)' : `${PW}0.06)`;
    P(tx, 55, tw, 22, 11, fill, act ? '#FFF6D6' : prev ? BDR : `${PW}0.12)`, lbl, act ? '#1A0F08' : prev ? GLD : `${PS}0.68)`, 10.5, act ? 900 : 800, act ? 1.5 : 1);
    tx += tw + 8;
  });

  B(968, 12, 294, 102, 14, BG, BDR, 1.2, 1);
  const fState = f.intelLabel || F_MAP[f.state] || f.state || 'PATROL';
  const fCol = danger ? '#FF6B78' : f.state === 'SEARCHING' ? '#FBBF24' : '#6EE7B7';
  const gapM = max(0, round(hypot((f.x || 0) - (p.x || 0), (f.z || 0) - pz)));
  const searches = f.searchCount ?? f.searches ?? state.searchCount ?? 0;
  const hState = hd.intelLabel || H_MAP[hd.state] || hd.state || 'SNIFFING';

  T(`FARMER: ${fState}`, 984, 20, fCol, 12.5, 900);
  T(`SEARCHES: ${searches} \u00B7 GAP ${gapM}m`, 984, 39, CR, 11.5, 700, 'left', 'top', M);
  T(`HOUND: ${hState}`, 984, 56, MUT, 11.5, 800);

  const mHov = hovId === 'mute', m = !!state.muted;
  btns.push({ id: 'mute', x: 984, y: 76, w: 262, h: 28, action: 'mute' });
  B(984, 76, 262, 28, 14, `rgba(${m ? (mHov ? '153,27,27,0.96' : '127,29,29,0.92') : (mHov ? '10,104,78,0.96' : '6,78,59,0.92')})`, m ? '#FCA5A5' : '#34D399', 1.8);
  drawSpeaker(c, 1018, 90, !m);
  T(m ? 'SOUND OFF [M]' : 'SOUND ON [M]', 1126, 90.5, m ? '#FEE2E2' : '#ECFDF5', 14, 900, 'center', 'middle', F);

  for (const [key, sw, sh, fill, bdr, lbl, col, sz, fam] of PLAQUES) {
    const anc = A[key];
    if (anc?.visible && anc.x - sw * 0.5 > 8 && anc.x + sw * 0.5 < 1272) P(anc.x - sw * 0.5, anc.y - sh * 0.5, sw, sh, 6, fill, bdr, lbl, col, sz, 900, 2, fam);
  }

  const co = state.callout;
  if (co && (co.timer ?? 1) > 0) {
    c.save();
    c.globalAlpha = clamp((co.timer ?? 1) / 0.35, 0, 1);
    B(968, 122, 294, 38, 12, '#0D182C', GLD, 1.6);
    T(String(co.text || 'CLOSE SHAVE!'), 984, 141.5, WH, 13, 900, 'left', 'middle');
    if (co.rewardText) T(String(co.rewardText), 1246, 141.5, GLD, 15, 900, 'right', 'middle', M);
    c.restore();
  }

  const sp = state.tacticalSplit;
  if (sp?.active) {
    const activeHov = hovId || state.demoHoverId;
    B(888, 560, 374, 144, 14, 'rgba(20,12,8,0.92)', GLD, 1.2, 1);
    T('KITCHEN SPLIT', 904, 571, '#FDE047', 12.5, 900);
    P(1096, 567, 150, 22, 11, 'rgba(217,119,6,0.34)', '#FBBF24', `LIVE SLOW-MO \u00B7 ${(sp.timer ?? 2.5).toFixed(1)}s`, '#FEF08A', 10.5, 900, 1.4, M);
    [
      ['choice_1', 598, '[1] OVEN VENT SPRINT', 'Shortcut \u00B7 -40% stam \u00B7 +400'],
      ['choice_2', 648, '[2] HAY BARREL HIDE', 'Break sight \u00B7 Reset farmer search'],
    ].forEach(([id, cy, lbl, sub]) => {
      const hov = activeHov === id;
      btns.push({ id, x: 904, y: cy, w: 342, h: 44, action: id });
      c.save();
      if (hov) { c.shadowColor = '#FDE047'; c.shadowBlur = 12; }
      B(904, cy, 342, 44, 10, hov ? HOV_BG : 'rgba(38,22,13,0.92)', hov ? '#FDE047' : BDR, hov ? 2.2 : 1.2);
      c.restore();
      T(lbl, 916, cy + 14, CR, 12, 900, 'left', 'middle');
      T(sub, 916, cy + 31, MUT, 10.5, 700, 'left', 'middle');
      if (hov) drawCursor(c, 1226, cy + 25);
    });
  }

  B(18, 676, 728, 28, 14, 'rgba(22,13,8,0.86)', BDR, 1.1);
  T(CTRL, 34, 690.5, WH, 12, 900, 'left', 'middle');
}

export function box(c, x, y, w, h, r, fill, stroke, lw = 1, pan = 0) {
  const d = min(r, w * 0.5, h * 0.5);
  c.save();
  if (pan) { c.shadowColor = 'rgba(8,4,2,0.58)'; c.shadowBlur = 16; c.shadowOffsetY = 5; }
  c.beginPath();
  c.moveTo(x + d, y);
  c.arcTo(x + w, y, x + w, y + h, d);
  c.arcTo(x + w, y + h, x, y + h, d);
  c.arcTo(x, y + h, x, y, d);
  c.arcTo(x, y, x + w, y, d);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
  if (pan) {
    c.shadowColor = 'transparent';
    c.beginPath();
    c.moveTo(x + r, y + 1);
    c.lineTo(x + w - r, y + 1);
    c.strokeStyle = 'rgba(255,236,194,0.16)';
    c.stroke();
  }
  c.restore();
}

export function dot(c, x, y, r, fill, stroke, lw = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
}

export function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

export function txt(c, s, x, y, col, sz, wt = 700, al = 'left', bl = 'top', fam = F) {
  c.fillStyle = col;
  c.font = `${wt} ${sz}px ${fam}`;
  c.textAlign = al;
  c.textBaseline = bl;
  c.fillText(s, x, y);
}

function drawFeather(c, cx, cy, active) {
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.35);
  c.beginPath();
  c.moveTo(0, -10);
  c.bezierCurveTo(6, -6, 7, 3, 0, 9);
  c.bezierCurveTo(-7, 3, -6, -6, 0, -10);
  c.closePath();
  c.fillStyle = active ? grad(c, 0, -10, 0, 9, [[0, '#FFE27A'], [0.55, '#F59E0B'], [1, '#C2410C']]) : 'rgba(120,90,64,0.28)';
  c.fill();
  c.strokeStyle = active ? 'rgba(255,244,200,0.75)' : `${PS}0.35)`;
  c.lineWidth = 1;
  c.stroke();
  c.beginPath();
  c.moveTo(0, -7);
  c.lineTo(0, 11);
  c.strokeStyle = active ? '#FFF8DF' : `${PS}0.45)`;
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
}

function drawSpeaker(c, cx, cy, on) {
  c.save();
  c.translate(cx, cy);
  c.fillStyle = on ? '#ECFDF5' : '#FEE2E2';
  c.beginPath();
  for (const [x, y] of [[-9, -3.5], [-4, -3.5], [2, -8], [2, 8], [-4, 3.5], [-9, 3.5]]) c.lineTo(x, y);
  c.closePath();
  c.fill();
  c.strokeStyle = on ? '#6EE7B7' : '#FECACA';
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  if (on) {
    for (const r of [5.5, 9.5]) {
      c.beginPath();
      c.arc(2, 0, r, -0.75, 0.75);
      c.stroke();
    }
  } else {
    c.beginPath();
    c.moveTo(5.5, -4);
    c.lineTo(12.5, 4);
    c.moveTo(12.5, -4);
    c.lineTo(5.5, 4);
    c.stroke();
  }
  c.restore();
}

function drawCursor(c, x, y) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  for (const [px, py] of [[0, 0], [0, 17], [4.5, 13], [8, 20], [10.5, 18.8], [7, 12], [12.5, 12]]) c.lineTo(px, py);
  c.closePath();
  c.fillStyle = '#111827';
  c.strokeStyle = WH;
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.stroke();
  c.fill();
  c.restore();
}

const { max, min, round, floor, ceil, hypot, PI } = Math;
export const F = 'Inter,"Segoe UI",system-ui,sans-serif';
export const M = '"JetBrains Mono","Cascadia Mono",ui-monospace,monospace';
export const GLD = '#F7C948';
export const MUT = '#F5E6C8';
const WH = '#FFFFFF';
const CR = '#FFF8EB';
export const BG = 'rgba(24,14,9,0.78)';
const HOV_BG = 'rgba(72,42,22,0.96)';
export const BDR = 'rgba(236,178,72,0.44)';
export const CTRL = 'WASD Move \u00B7 SPACE Jump/Glide \u00B7 SHIFT Dash \u00B7 E Hide \u00B7 F Smoke \u00B7 1/2 or Click Split \u00B7 M Sound';
const PS = 'rgba(245,230,200,';
const PW = 'rgba(255,255,255,';
const STAGES = ['BARN', 'ORCHARD', 'KITCHEN', 'CREEK'];
const GOALS = ['Escape Barn', 'Glide Orchard', 'Dodge 450\u00B0F Oven & Knife', 'Reach Creek'];
const TIERS = [['NERVOUS x1', 126], ['NIMBLE x2', 118], ['SLIPPERY x3', 134], ['UNROASTABLE x4', 174]];
const F_MAP = { CHASING: 'CORNERING', LUNGE: 'CORNERING', SUSPICIOUS: 'ALERT' };
const H_MAP = { BARKING: 'FLANKING', DISTRACTED: 'DECOYED' };
const PLAQUES = [
  ['kitchenMenu', 168, 30, 'rgba(22,26,22,0.92)', '#8B5A2B', 'MENU: ROAST TURKEY', '#FFF8E7', 11, F],
  ['ovenSign', 64, 26, '#1F1510', '#F59E0B', '450\u00B0F', '#FBBF24', 12, M],
  ['knifeTag', 78, 26, '#991B1B', '#FBBF24', 'KNIFE!', WH, 13.5, F],
  ['escapeSign', 100, 28, '#0B4F36', '#34D399', 'ESCAPE ->', WH, 12, F],
  ['sanctuarySign', 152, 28, '#5C3419', '#D99B52', 'SANCTUARY BRIDGE', '#FFF3D6', 11.5, F],
];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const fmt = (n) => max(0, floor(n || 0)).toLocaleString('en-US');
