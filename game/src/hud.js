// Gobble Heist: Hearth & Harvest - 1280x720 Canvas 2D Vector HUD & Overlays
import { COURSE_LENGTH, DIFFICULTIES, GRADE_THRESHOLDS, PHYSICS, ZONES } from './config.js';

const { max, min, round, floor, hypot, atan2, cos, sin, PI } = Math, TAU = PI * 2;
const W = 1280, H = 720, F = 'Inter,"Segoe UI",system-ui,sans-serif', M = '"JetBrains Mono","Cascadia Mono",ui-monospace,monospace';
const GLD = '#F7C948', PB = 'rgba(236,178,72,', PG = 'rgba(247,201,72,', PS = 'rgba(214,194,164,', PW = 'rgba(255,255,255,';
const MUT = '#F5E6C8', SL = 'rgba(245,230,200,0.88)', BG = 'rgba(24,14,9,0.86)', BDR = 'rgba(236,178,72,0.42)';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), fmt = (n) => max(0, floor(n || 0)).toLocaleString('en-US');

export function createHudRenderer(canvas) {
  const c = canvas.getContext('2d');

  function rr(x, y, w, h, r) {
    const d = min(r, w * 0.5, h * 0.5);
    c.beginPath(); c.moveTo(x + d, y);
    c.arcTo(x + w, y, x + w, y + h, d); c.arcTo(x + w, y + h, x, y + h, d);
    c.arcTo(x, y + h, x, y, d); c.arcTo(x, y, x + w, y, d); c.closePath();
  }

  function box(x, y, w, h, r, fill, stroke, lw = 1) {
    rr(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
  }

  function dot(x, y, r, fill, stroke, lw = 1) {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
  }

  function poly(pts, fill, stroke, lw = 1) {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
  }

  function grad(x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    for (const [o, col] of stops) g.addColorStop(o, col);
    return g;
  }

  function txt(s, x, y, col, sz, wt = 700, fam = F, al = 'left', bl = 'top') {
    c.fillStyle = col; c.font = `${wt} ${sz}px ${fam}`; c.textAlign = al; c.textBaseline = bl; c.fillText(s, x, y);
  }

  function panel(x, y, w, h, r = 14, bg = BG, bdr = BDR) {
    c.save(); c.shadowColor = 'rgba(8,4,2,0.58)'; c.shadowBlur = 16; c.shadowOffsetY = 5;
    box(x, y, w, h, r, bg, bdr, 1.2); c.shadowColor = 'transparent';
    c.beginPath(); c.moveTo(x + r, y + 1); c.lineTo(x + w - r, y + 1);
    c.strokeStyle = 'rgba(255,236,194,0.16)'; c.stroke(); c.restore();
  }

  function drawFeather(cx, cy, active) {
    c.save(); c.translate(cx, cy); c.rotate(-0.35);
    c.beginPath(); c.moveTo(0, -10); c.bezierCurveTo(6, -6, 7, 3, 0, 9); c.bezierCurveTo(-7, 3, -6, -6, 0, -10); c.closePath();
    c.fillStyle = active ? grad(0, -10, 0, 9, [[0, '#FFE27A'], [0.55, '#F59E0B'], [1, '#C2410C']]) : 'rgba(120,90,64,0.28)';
    c.fill(); c.strokeStyle = active ? 'rgba(255,244,200,0.75)' : `${PS}0.35)`; c.lineWidth = 1; c.stroke();
    c.beginPath(); c.moveTo(0, -7); c.lineTo(0, 11); c.strokeStyle = active ? '#FFF8DF' : `${PS}0.45)`; c.lineWidth = 1.2; c.stroke();
    c.restore();
  }

  function drawBtn(btns, id, action, x, y, w, h, label, hov, primary = false, sub = '') {
    btns.push({ id, x, y, w, h, action }); c.save();
    if (primary) {
      c.shadowColor = hov ? `${PG}0.58)` : 'rgba(217,119,6,0.38)'; c.shadowBlur = hov ? 18 : 11;
      box(x, y, w, h, 14, grad(x, y, x, y + h, [[0, hov ? '#FFE78A' : GLD], [1, hov ? '#F59E0B' : '#D97706']]), '#FFF3C4', 1.8);
      c.shadowColor = 'transparent';
      txt(label, x + w * 0.5, y + h * (sub ? 0.4 : 0.52), '#180E06', sub ? 17 : 18, 900, F, 'center', 'middle');
      if (sub) txt(sub, x + w * 0.5, y + h * 0.72, 'rgba(24,14,6,0.75)', 11, 700, F, 'center', 'middle');
    } else {
      box(x, y, w, h, 12, hov ? 'rgba(64,38,20,0.94)' : 'rgba(36,21,13,0.9)', hov ? GLD : BDR, 1.3);
      txt(label, x + w * 0.5, y + h * 0.52, '#FFF8EB', 15, 800, F, 'center', 'middle');
    }
    c.restore();
  }

  function drawPlayHud(state) {
    const p = state.player || {}, f = state.farmer || {}, A = state.anchors || {};
    const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.FEAST, combo = max(1, floor(state.combo || 1));
    const maxL = diff.startingLives || 3, lives = clamp(floor(p.lives ?? state.lives ?? maxL), 0, maxL);
    const stF = clamp(p.stamina ?? state.stamina ?? 100, 0, PHYSICS.maxStamina) / PHYSICS.maxStamina, pz = p.z ?? 0, z = clamp(pz, 0, COURSE_LENGTH);

    panel(22, 18, 274, 86);
    txt('SCORE', 38, 26, MUT, 10.5, 800); txt(fmt(state.score), 38, 40, '#FFFFFF', 28, 900);
    box(232, 28, 48, 24, 12, combo > 1 ? `${PG}0.24)` : `${PS}0.16)`, combo > 1 ? GLD : BDR);
    txt(`x${combo}`, 256, 40.5, combo > 1 ? GLD : MUT, 13, 800, F, 'center', 'middle');
    for (let i = 0; i < maxL; i++) drawFeather(48 + i * 24, 84, i < lives);
    txt('STAMINA', 124, 76, MUT, 10, 800, F, 'left', 'middle');
    box(124, 85, 154, 7, 3.5, `${PW}0.14)`, null);
    if (stF > 0.01) box(124, 85, max(7, 154 * stF), 7, 3.5, grad(124, 85, 278, 85, [[0, stF < 0.25 ? '#FF6B4A' : '#FFB020'], [1, GLD]]), null);

    panel(336, 18, 608, 70);
    const nodes = [['BARN', 0], ['ORCHARD', ZONES.ORCHARD.zStart], ['KITCHEN', ZONES.KITCHEN.zStart], ['CREEK', ZONES.CREEK.zStart]];
    const rx0 = 376, rx1 = 716, ryR = 37;
    c.fillStyle = `${PW}0.16)`; c.fillRect(rx0, ryR - 1.5, rx1 - rx0, 3);
    c.fillStyle = grad(rx0, ryR, rx1, ryR, [[0, GLD], [0.68, '#FF8A3D'], [1, '#38BDF8']]);
    c.fillRect(rx0, ryR - 1.5, (rx1 - rx0) * clamp(z / COURSE_LENGTH, 0, 1), 3);

    for (let i = 0; i < 4; i++) {
      const nx = rx0 + (rx1 - rx0) * (i / 3), nz = nodes[i][1], reached = z >= nz, act = z >= nz && z < (i < 3 ? nodes[i + 1][1] : COURSE_LENGTH + 10);
      c.save(); if (act) { c.shadowColor = GLD; c.shadowBlur = 10; }
      dot(nx, ryR, act ? 6 : 4.5, act ? GLD : reached ? '#F59E0B' : '#574335', act ? '#FFFBEB' : `${PW}0.28)`, 1.2);
      c.restore();
      txt(nodes[i][0], nx, 51, act ? '#FFFFFF' : reached ? MUT : `${PS}0.62)`, 13, 800, F, 'center');
    }

    const cz = state.zone || (pz < ZONES.ORCHARD.zStart ? ZONES.BARN : pz < ZONES.KITCHEN.zStart ? ZONES.ORCHARD : pz < ZONES.CREEK.zStart ? ZONES.KITCHEN : ZONES.CREEK);
    txt(pz < ZONES.KITCHEN.exitZ && cz.id === 'KITCHEN' ? `${max(0, round(ZONES.KITCHEN.exitZ - pz))}m TO EXIT` : `${max(0, round(COURSE_LENGTH - pz))}m TO SANCTUARY`, 928, 35, '#FFF8EB', 13, 800, M, 'right', 'middle');

    let aL = 'PATROL', aBg = 'rgba(40,199,111,0.2)', aBdr = '#28C76F', aTxt = '#6EE7B7';
    if (p.hidden) { aL = 'HIDDEN'; aBg = 'rgba(56,189,248,0.22)'; aBdr = '#38BDF8'; aTxt = '#BAE6FD'; }
    else if (f.state === 'CHASING' || f.state === 'LUNGE') { aL = 'CHASING!'; aBg = '#D92D3A'; aBdr = '#FCA5A5'; aTxt = '#FFFFFF'; }
    else if (f.state === 'SEARCHING' || f.state === 'SUSPICIOUS') { aL = f.state; aBg = 'rgba(245,158,11,0.25)'; aBdr = '#FFB020'; aTxt = '#FDE68A'; }
    box(816, 48, 112, 24, 12, aBg, aBdr, 1.4); dot(830, 60, 3.5, aTxt);
    txt(aL, 878, 60.5, aTxt, 11, 800, F, 'center', 'middle');

    if (A.kitchenMenu?.visible) {
      const m = A.kitchenMenu; box(m.x - 84, m.y - 16, 168, 30, 5, 'rgba(22,26,22,0.92)', '#8B5A2B', 3);
      txt('MENU: ROAST TURKEY', m.x, m.y - 1, '#FFF8E7', 11, 800, F, 'center', 'middle');
    }
    if (A.ovenSign?.visible) {
      const o = A.ovenSign; box(o.x - 32, o.y - 14, 64, 26, 6, '#1F1510', '#F59E0B', 2);
      txt('450\u00B0F', o.x, o.y - 1, '#FBBF24', 12, 900, M, 'center', 'middle');
    }
    if (A.escapeSign?.visible) {
      const e = A.escapeSign; box(e.x - 50, e.y - 14, 100, 28, 6, '#0B4F36', '#34D399', 2);
      txt('ESCAPE ->', e.x, e.y, '#FFFFFF', 12, 900, F, 'center', 'middle');
    }
    if (A.sanctuarySign?.visible) {
      const s = A.sanctuarySign; box(s.x - 76, s.y - 14, 152, 28, 6, '#5C3419', '#D99B52', 2);
      txt('SANCTUARY BRIDGE', s.x, s.y, '#FFF3D6', 11.5, 800, F, 'center', 'middle');
    }
    if (A.farmerSpeech?.visible && (f.state === 'CHASING' || f.state === 'LUNGE')) {
      const fs = A.farmerSpeech, bx = clamp(fs.x - 74, 24, W - 172), by = clamp(fs.y - 44, 96, H - 120);
      c.save(); c.shadowColor = 'rgba(12,6,2,0.4)'; c.shadowBlur = 10;
      box(bx, by, 148, 34, 12, '#FFFFFF', '#241409', 2.4); c.shadowColor = 'transparent';
      poly([[fs.x - 8, by + 33], [fs.x + 8, by + 33], [fs.x, by + 44]], '#FFFFFF', '#241409', 2.2);
      c.fillStyle = '#FFFFFF'; c.fillRect(fs.x - 7, by + 30, 14, 5);
      txt(state.zone?.id === 'KITCHEN' ? '"INTO THE OVEN!"' : '"GET BACK HERE!"', bx + 74, by + 17.5, '#1A0E06', 12.5, 900, F, 'center', 'middle'); c.restore();
    }

    if (state.callout && (state.callout.timer ?? 1) > 0) {
      const co = state.callout, tp = A.turkeyPop, fs = A.farmerSpeech;
      let cx = 22, cy = 118;
      if (tp?.visible) {
        const goLeft = fs?.visible && fs.x > tp.x;
        cx = clamp(goLeft ? tp.x - 270 : tp.x + 42, 24, W - 266);
        cy = clamp(tp.y - 84, 108, H - 104);
      }
      c.save(); c.globalAlpha = clamp((co.timer ?? 1) / 0.35, 0, 1);
      box(cx, cy, 242, 40, 11, '#0D182C', '#476599', 1.5);
      txt(String(co.text || 'NICE!'), cx + 14, cy + 20.5, '#FFFFFF', 13, 800, F, 'left', 'middle');
      if (co.rewardText) txt(String(co.rewardText), cx + 228, cy + 20.5, GLD, 15, 900, M, 'right', 'middle');
      c.restore();
    }

    panel(430, 666, 420, 34, 17);
    [['SPACE GLIDE', !!p.gliding], ['SHIFT DASH', (p.dashTimer || 0) > 0], ['E HIDE', !!p.hidden], ['F SMOKE', (state.decoys?.length || 0) > 0]].forEach(([lbl, act], i) => {
      const sx = 442 + i * 102;
      if (act) box(sx, 671, 92, 24, 12, `${PG}0.24)`, GLD, 1.2);
      txt(lbl, sx + 46, 683.5, act ? GLD : MUT, 10.5, 800, F, 'center', 'middle');
      if (i < 3) txt('\u2022', sx + 97, 683, `${PS}0.55)`, 11, 700, F, 'center', 'middle');
    });
  }

  function drawTitleOverlay(state, hovId, btns) {
    c.save(); c.textAlign = 'left'; c.textBaseline = 'top'; c.font = `900 74px ${F}`;
    c.lineWidth = 10; c.strokeStyle = '#180E08'; c.lineJoin = 'round';
    c.strokeText('GOBBLE', 46, 40); c.strokeText('HEIST', 46, 108);
    c.fillStyle = grad(46, 40, 46, 182, [[0, '#FFF8DF'], [0.55, GLD], [1, '#E07A16']]);
    c.fillText('GOBBLE', 46, 40); c.fillText('HEIST', 46, 108);
    c.font = `800 22px ${F}`; c.lineWidth = 6; c.strokeStyle = '#180E08';
    c.strokeText('"Dinner has other plans."', 48, 192);
    c.fillStyle = '#FFF5DF'; c.fillText('"Dinner has other plans."', 48, 192); c.restore();

    ['HARVEST', 'FEAST', 'ROAST'].forEach((id, i) => {
      const cfg = DIFFICULTIES[id], bx = 46 + i * 136, by = 458, sel = state.difficulty === id, hov = hovId === `diff_${id}`;
      btns.push({ id: `diff_${id}`, x: bx, y: by, w: 128, h: 42, action: `diff:${id}` });
      box(bx, by, 128, 42, 21, sel ? grad(bx, by, bx, by + 42, [[0, '#FFE37A'], [1, '#E5940F']]) : hov ? 'rgba(56,32,16,0.92)' : BG, sel ? '#FFF6D6' : BDR, sel ? 2 : 1.2);
      txt(cfg.label, bx + 64, by + 21.5, sel ? '#1A0F08' : '#FFF8EB', 13, sel ? 900 : 800, F, 'center', 'middle');
    });
    const ph = hovId === 'play';
    btns.push({ id: 'play', x: 46, y: 510, w: 416, h: 88, action: 'play' });
    c.save(); c.shadowColor = ph ? `${PG}0.62)` : 'rgba(217,119,6,0.44)'; c.shadowBlur = ph ? 20 : 14;
    box(46, 510, 416, 88, 15, grad(46, 510, 46, 598, [[0, ph ? '#FFE994' : '#FFE37A'], [1, ph ? '#F59E0B' : '#DF820C']]), '#FFF6D6', 2.5);
    c.shadowColor = 'transparent';
    txt('PLAY ESCAPE (ENTER)', 254, 555, '#1A0F08', 21, 900, F, 'center', 'middle'); c.restore();
    c.save(); c.font = `700 12px ${F}`; c.textAlign = 'left'; c.textBaseline = 'top';
    c.lineWidth = 4; c.strokeStyle = 'rgba(20,10,5,0.85)';
    const hint = 'WASD Move  \u2022  SPACE Jump/Glide  \u2022  SHIFT Dash  \u2022  F Smoke';
    c.strokeText(hint, 48, 608); c.fillStyle = MUT; c.fillText(hint, 48, 608); c.restore();
  }

  function drawEndOverlay(state, hovId, btns) {
    const won = state.phase === 'ESCAPED', p = state.player || {}, score = max(0, floor(state.score || 0));
    const grade = score >= GRADE_THRESHOLDS.S && won ? 'S' : score >= GRADE_THRESHOLDS.A && won ? 'A' : score >= GRADE_THRESHOLDS.B ? 'B' : 'C';
    const cx = 678, cy = 54, cw = 560, ch = 612, mx = cx + cw - 86, my = cy + 88;
    panel(cx, cy, cw, ch, 20, BG, won ? BDR : 'rgba(255,92,108,0.52)');
    txt(won ? 'ESCAPED!' : 'CAUGHT!', cx + 32, cy + 28, won ? GLD : '#FF5A67', 52, 900);
    txt(won ? '"DINNER IS CANCELLED!"' : '"BACK TO THE ROASTING PAN!"', cx + 34, cy + 88, '#FDE68A', 16, 800);
    txt(`${fmt(score)} PTS`, cx + 32, cy + 124, '#FFFFFF', 36, 900, M);

    c.save();
    c.shadowColor = `${PG}0.45)`; c.shadowBlur = 14;
    dot(mx, my, 50, '#1B1006', GLD, 4); c.shadowColor = 'transparent';
    dot(mx, my, 42, null, '#FFF3C4', 1.8);
    txt('GRADE', mx, my - 25, '#FDE68A', 10.5, 800, F, 'center', 'middle');
    txt(grade, mx, my + 8, GLD, 58, 900, F, 'center', 'middle');
    c.restore();

    const dist = min(COURSE_LENGTH, max(0, round(p.z ?? 0)));
    [['DISTANCE', `${dist}m / ${COURSE_LENGTH}m`], ['CLOSE SHAVES', String(state.closeShaves || 0)], ['KNIVES DODGED', String(state.knivesDodged || 0)], ['CORN COMBO', `${state.cornCollected || 0} (x${state.maxCombo || state.combo || 1})`]].forEach(([lbl, val], i) => {
      const kx = cx + 32 + (i % 2) * 256, ky = cy + 190 + floor(i / 2) * 116;
      box(kx, ky, 240, 100, 14, 'rgba(38,22,13,0.88)', BDR, 1.2);
      txt(lbl, kx + 18, ky + 18, MUT, 12, 800); txt(val, kx + 18, ky + 46, '#FFFFFF', 30, 800, M);
    });

    txt(`BEST RECORD: ${fmt(max(score, state.bestScore || 0))} PTS`, cx + 32, cy + 436, MUT, 13, 800, F, 'left', 'middle');
    drawBtn(btns, 'restart', 'restart', cx + 32, cy + 462, cw - 64, 66, 'PLAY AGAIN (ENTER)', hovId === 'restart', true);
    drawBtn(btns, 'title', 'title', cx + 32, cy + 540, cw - 64, 46, 'TITLE MENU', hovId === 'title', false);
  }

  function drawPauseOverlay(state, hovId, btns) {
    c.fillStyle = 'rgba(10,6,3,0.58)'; c.fillRect(0, 0, W, H);
    const mx = 460, my = 200, mw = 360, mh = 320;
    panel(mx, my, mw, mh, 18, 'rgba(24,14,9,0.95)', BDR);
    txt('PAUSED', mx + mw * 0.5, my + 28, GLD, 32, 900, F, 'center');
    drawBtn(btns, 'resume', 'resume', mx + 36, my + 92, mw - 72, 54, 'RESUME (P)', hovId === 'resume', true);
    drawBtn(btns, 'restart', 'restart', mx + 36, my + 162, mw - 72, 50, 'RESTART (R)', hovId === 'restart', false);
    drawBtn(btns, 'mute', 'mute', mx + 36, my + 228, mw - 72, 50, `SOUND ${state.muted ? 'OFF' : 'ON'} (M)`, hovId === 'mute', false);
  }

  return {
    render(state, hoveredButtonId = null) {
      c.setTransform((canvas.width || W) / W, 0, 0, (canvas.height || H) / H, 0, 0);
      c.clearRect(0, 0, W, H);
      const btns = [];
      if (state.phase === 'PLAYING' || state.phase === 'PAUSED') drawPlayHud(state);
      if (state.phase === 'TITLE') drawTitleOverlay(state, hoveredButtonId, btns);
      else if (state.phase === 'ESCAPED' || state.phase === 'CAUGHT') drawEndOverlay(state, hoveredButtonId, btns);
      else if (state.phase === 'PAUSED') drawPauseOverlay(state, hoveredButtonId, btns);
      return btns;
    },
  };
}
