import { COURSE_LENGTH, DIFFICULTIES, GRADE_THRESHOLDS } from './config.js';
import { BG, BDR, box, CTRL, dot, F, fmt, GLD, grad, M, MUT, txt } from './hudTactical.js';

export function renderTitleScreen(c, state, hovId, btns) {
  strokeText(c, ['GOBBLE', 'HEIST'], 44, [34, 110], 82, 900, 11, '#180E08', grad(c, 44, 34, 44, 196, [[0, '#FFF8DF'], [0.55, GLD], [1, '#E07A16']]));
  strokeText(c, ['"Dinner has other plans."'], 46, [202], 24, 800, 6, '#180E08', '#FFF5DF');

  const ribbon = `4 ZONES \u00B7 3 MODES \u00B7 4 SKILLS \u00B7 TACTICAL CHOICES \u00B7 ${state.muted ? 'SFX OFF' : 'SFX ON'}`;
  box(c, 44, 248, 512, 32, 16, 'rgba(22,13,8,0.86)', BDR, 1.2);
  txt(c, ribbon, 300, 264.5, GLD, 11.5, 800, 'center', 'middle');

  ['HARVEST', 'FEAST', 'ROAST'].forEach((id, i) => {
    const bx = 44 + i * 146;
    const sel = state.difficulty === id;
    const hov = hovId === `diff_${id}`;
    btns.push({ id: `diff_${id}`, x: bx, y: 434, w: 138, h: 46, action: `diff:${id}` });
    const bg = sel ? grad(c, bx, 434, bx, 480, [[0, '#FFE37A'], [1, '#E5940F']]) : hov ? 'rgba(56,32,16,0.94)' : BG;
    box(c, bx, 434, 138, 46, 23, bg, sel ? '#FFF6D6' : BDR, sel ? 2 : 1.2);
    txt(c, DIFFICULTIES[id].label, bx + 69, 457.5, sel ? '#1A0F08' : '#FFF8EB', 13.5, sel ? 900 : 800, 'center', 'middle');
  });

  const playHov = hovId === 'play';
  btns.push({ id: 'play', x: 44, y: 492, w: 432, h: 92, action: 'play' });
  c.save();
  c.shadowColor = playHov ? 'rgba(247,201,72,0.62)' : 'rgba(217,119,6,0.44)';
  c.shadowBlur = playHov ? 20 : 14;
  box(c, 44, 492, 432, 92, 16, grad(c, 44, 492, 44, 584, [[0, playHov ? '#FFE994' : '#FFE37A'], [1, playHov ? '#F59E0B' : '#DF820C']]), '#FFF6D6', 2.5);
  c.shadowColor = 'transparent';
  txt(c, 'PLAY ESCAPE (ENTER)', 260, 539, '#1A0F08', 23, 900, 'center', 'middle');
  c.restore();

  strokeText(c, [CTRL], 46, [598], 12, 700, 4, 'rgba(20,10,5,0.88)', MUT);
}

export function renderCaughtScreen(c, state, hovId, btns) {
  renderEndDebriefCard(c, state, hovId, btns, {
    won: false,
    title: 'CAUGHT!',
    subtitle: '"THANKSGIVING DINNER SERVED!"',
    pillText: `CAUGHT BY: ${state.caughtBy || 'FARMER & 450\u00B0F OVEN'}`,
    pillBg: 'rgba(217,45,58,0.28)',
    pillBdr: 'rgba(252,165,165,0.65)',
    pillCol: '#FFE4E6',
    titleCol: '#FF5A67',
    cardBg: 'rgba(34,12,14,0.92)',
    cardBdr: 'rgba(255,92,108,0.62)',
    cta: 'TRY AGAIN (ENTER)',
  });
}

export function renderEscapedScreen(c, state, hovId, btns) {
  renderEndDebriefCard(c, state, hovId, btns, {
    won: true,
    title: 'ESCAPED!',
    subtitle: '"DINNER IS CANCELLED!"',
    pillText: 'SANCTUARY REACHED \u00B7 TURKEY PARDONED',
    pillBg: 'rgba(16,120,76,0.32)',
    pillBdr: 'rgba(110,231,183,0.65)',
    pillCol: '#D1FAE5',
    titleCol: GLD,
    cardBg: BG,
    cardBdr: BDR,
    cta: 'PLAY AGAIN (ENTER)',
  });
}

export function renderPauseOverlay(c, state, hovId, btns) {
  c.fillStyle = 'rgba(10,6,3,0.58)';
  c.fillRect(0, 0, 1280, 720);
  box(c, 460, 176, 360, 368, 18, 'rgba(24,14,9,0.95)', BDR, 1.2, 1);
  txt(c, 'PAUSED', 640, 200, GLD, 32, 900, 'center');
  [
    ['resume', 'RESUME (P)', 260, 54, true],
    ['restart', 'RESTART (R)', 328, 50, false],
    ['mute', `SOUND ${state.muted ? 'OFF' : 'ON'} (M)`, 392, 50, false],
    ['title', 'TITLE MENU', 456, 50, false],
  ].forEach(([id, label, by, bh, pri]) => drawBtn(c, btns, id, 496, by, 288, bh, label, hovId === id, pri));
}

function renderEndDebriefCard(c, state, hovId, btns, cfg) {
  const score = max(0, floor(state.score || 0));
  const grade = score >= GRADE_THRESHOLDS.S && cfg.won ? 'S' : score >= GRADE_THRESHOLDS.A && cfg.won ? 'A' : score >= GRADE_THRESHOLDS.B ? 'B' : 'C';
  const cx = 668;
  const cy = 42;
  const cw = 574;

  box(c, cx, cy, cw, 636, 20, cfg.cardBg, cfg.cardBdr, 1.2, 1);
  txt(c, cfg.title, cx + 32, cy + 24, cfg.titleCol, 56, 900);
  txt(c, cfg.subtitle, cx + 34, cy + 88, '#FDE68A', 15.5, 800);
  box(c, cx + 32, cy + 118, 340, 28, 14, cfg.pillBg, cfg.pillBdr, 1.3);
  txt(c, cfg.pillText, cx + 46, cy + 132.5, cfg.pillCol, 11.5, 900, 'left', 'middle');
  txt(c, `${fmt(score)} PTS`, cx + 32, cy + 160, '#FFFFFF', 38, 900, 'left', 'top', M);

  const mx = cx + cw - 86;
  const my = cy + 92;
  c.save();
  c.shadowColor = 'rgba(247,201,72,0.45)';
  c.shadowBlur = 14;
  dot(c, mx, my, 50, '#1B1006', GLD, 4);
  c.shadowColor = 'transparent';
  dot(c, mx, my, 42, null, '#FFF3C4', 1.8);
  txt(c, 'GRADE', mx, my - 25, '#FDE68A', 10.5, 800, 'center', 'middle');
  txt(c, grade, mx, my + 8, GLD, 58, 900, 'center', 'middle');
  c.restore();

  const dist = min(COURSE_LENGTH, max(0, round(state.player?.z ?? 0)));
  [
    ['DISTANCE', `${dist}/${COURSE_LENGTH}m`],
    ['CLOSE SHAVES', String(state.closeShaves || 0)],
    ['KNIVES DODGED', String(state.knivesDodged || 0)],
    ['CORN COMBO', `${state.cornCollected || 0} (x${state.maxCombo || state.combo || 1})`],
  ].forEach(([lbl, val], i) => {
    const kx = cx + 32 + (i % 2) * 262;
    const ky = cy + 218 + floor(i / 2) * 112;
    box(c, kx, ky, 248, 98, 14, 'rgba(24,13,8,0.95)', 'rgba(247,201,72,0.58)', 1.4);
    txt(c, lbl, kx + 18, ky + 14, '#FDE68A', 12.5, 900);
    txt(c, val, kx + 18, ky + 40, '#FFFFFF', 38, 900, 'left', 'top', M);
  });

  txt(c, `BEST RECORD: ${fmt(max(score, state.bestScore || 0))} PTS`, cx + 32, cy + 454, MUT, 13, 800, 'left', 'middle');
  drawBtn(c, btns, 'restart', cx + 32, cy + 478, cw - 64, 72, cfg.cta, hovId === 'restart', true);
  drawBtn(c, btns, 'title', cx + 32, cy + 562, cw - 64, 48, 'TITLE MENU', hovId === 'title', false);
}

function drawBtn(c, btns, id, x, y, w, h, label, hov, primary = false) {
  btns.push({ id, x, y, w, h, action: id });
  c.save();
  if (primary) {
    c.shadowColor = 'rgba(247,201,72,0.72)';
    c.shadowBlur = hov ? 22 : 16;
    box(c, x, y, w, h, 14, grad(c, x, y, x, y + h, [[0, hov ? '#FFF4B8' : '#FFE885'], [1, hov ? '#F59E0B' : '#E08008']]), '#FFFBEB', 2.6);
    c.shadowColor = 'transparent';
    txt(c, label, x + w * 0.5, y + h * 0.51, '#140A04', 22, 900, 'center', 'middle');
  } else {
    box(c, x, y, w, h, 12, hov ? 'rgba(64,38,20,0.94)' : 'rgba(36,21,13,0.9)', hov ? GLD : BDR, 1.3);
    txt(c, label, x + w * 0.5, y + h * 0.52, '#FFF8EB', 15, 800, 'center', 'middle');
  }
  c.restore();
}

function strokeText(c, lines, x, ys, sz, wt, lw, sc, fc) {
  c.save();
  c.font = `${wt} ${sz}px ${F}`;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.strokeStyle = sc;
  lines.forEach((s, i) => c.strokeText(s, x, ys[i]));
  c.fillStyle = fc;
  lines.forEach((s, i) => c.fillText(s, x, ys[i]));
  c.restore();
}

const { max, round, floor, min } = Math;
