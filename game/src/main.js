import { DIFFICULTIES, SCORING, ZONES } from './config.js';
import { generateEscapeCourse } from './worldGen.js';
import { createInitialTurkey, stepTurkeyMovementAndGlide } from './physics.js';
import { createFarmerHunter, createScentHound, stepFarmerSearchAndCornerAI } from './farmerSearchAI.js';
import { stepKitchenHazards } from './kitchenHazards.js';
import { evaluateTacticalSplit, resolveTacticalChoice } from './decisionSystem.js';
import { createWebGLRenderer } from './webglRenderer.js';
import { renderTacticalHud } from './hudTactical.js';
import { renderTitleScreen, renderCaughtScreen, renderEscapedScreen, renderPauseOverlay } from './hudScreens.js';
import { createAudioEngine } from './audio.js';
import { createInputManager } from './input.js';
import { loadPlayableCheckpointState } from './scenarioStates.js';

export function transitionGamePhase(st, nextPhase) {
  st.phase = nextPhase;
  st.mode = nextPhase.toLowerCase();
  return st.phase;
}

export function startGobbleHeistGame() {
  const glC = document.getElementById('gl-canvas');
  const hud = document.getElementById('hud-canvas');
  if (hud) hud.style.pointerEvents = 'auto';
  glC.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });

  const ren = createWebGLRenderer(glC);
  const ctx = hud.getContext('2d');
  const aud = createAudioEngine();
  const inp = createInputManager(hud);
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('checkpoint') || q.get('shot');
  const sr = Number.parseInt(q.get('seed') || '1', 10);
  const seed = Number.isInteger(sr) ? sr : 1;

  let st = createGameState('FEAST', 'TITLE', bestStore(), seed, aud.isMuted());

  const reset = (ph = 'PLAYING') => {
    st = createGameState(st.difficulty, ph, st.bestScore, seed, aud.isMuted());
    window.__GOBBLE_STATE__ = st;
  };

  function act(id) {
    if (!id) return;
    if (id.startsWith('diff_')) {
      const dc = DIFFICULTIES[id.slice(5)];
      if (dc) { st.difficulty = dc.id; st.player = createInitialTurkey(dc); }
    } else if (id === 'play' || id === 'restart') {
      reset('PLAYING');
      aud.playEvent('gobble');
    } else if (id === 'title') reset('TITLE');
    else if (id === 'resume' && st.phase === 'PAUSED') transitionGamePhase(st, 'PLAYING');
    else if (id === 'mute') { aud.setMuted(!aud.isMuted()); st.muted = aud.isMuted(); }
    else if (id.startsWith('choice_') && st.phase === 'PLAYING') resolveTacticalChoice(st, +id[7]);
  }

  function step(dt) {
    const s = inp.poll();
    if (s.clickedButtonId || s.jumpPressed || s.confirmPressed) aud.unlock();
    if (s.mutePressed) act('mute');
    if (s.clickedButtonId) act(s.clickedButtonId);

    const ph = st.phase;
    if (ph === 'PAUSED') {
      if (s.pausePressed) act('resume');
      else if (s.restartPressed) act('restart');
      return;
    }
    if (ph !== 'PLAYING') {
      st.time += dt;
      if ((s.confirmPressed && (ph !== 'TITLE' || !s.restartPressed)) || (ph !== 'TITLE' && s.restartPressed)) {
        act(ph === 'TITLE' ? 'play' : 'restart');
      }
      return;
    }
    if (s.pausePressed) { transitionGamePhase(st, 'PAUSED'); return; }
    if (s.choice1Pressed) act('choice_1');
    if (s.choice2Pressed) act('choice_2');

    if (st.hitStop > 0) st.hitStop = Math.max(0, st.hitStop - dt);
    else {
      const simDt = st.tacticalSplit?.active ? dt * 0.35 : dt;
      st.time += dt;
      stepTurkeyMovementAndGlide(st, {
        moveX: s.steer,
        moveZ: s.forward - s.back * 0.7,
        sprint: s.forward && (inp.isKeyDown('ShiftLeft') || inp.isKeyDown('ShiftRight')),
        jumpPressed: s.jumpPressed,
        jumpHeld: s.jumpHeld,
        dashPressed: s.dashPressed,
        hideHeld: inp.isKeyDown('KeyE') || s.crouch,
        smokePressed: s.gobblePressed,
      }, simDt);
      evaluateTacticalSplit(st, dt);
      stepFarmerSearchAndCornerAI(st, simDt);
      stepKitchenHazards(st, simDt);
      syncAndEnd(st);
    }

    while (st.events.length) aud.playEvent(st.events.shift());
    aud.updateChasePulse(st, dt);
  }

  function draw() {
    ren.render(st);
    const btns = [];
    const hov = inp.getHoveredButtonId();
    ctx.setTransform((hud.width || 1280) / 1280, 0, 0, (hud.height || 720) / 720, 0, 0);
    ctx.clearRect(0, 0, 1280, 720);
    if (st.phase === 'PLAYING' || st.phase === 'PAUSED') renderTacticalHud(ctx, st, hov, btns);
    OVERLAYS[st.phase]?.(ctx, st, hov, btns);
    inp.setButtons(btns);
    st.mode = st.phase.toLowerCase();
    window.__GOBBLE_STATE__ = st;
  }

  function syncSizes() {
    const el = glC.parentElement || document.body;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round((el.clientWidth || window.innerWidth || 1280) * dpr);
    const ph = Math.round((el.clientHeight || window.innerHeight || 720) * dpr);
    ren.resize(pw, ph);
    if (hud.width !== pw || hud.height !== ph) { hud.width = pw; hud.height = ph; }
  }

  window.__GOBBLE_DEBUG__ = {
    forceEscape() { st.player.z = 626; transitionGamePhase(st, 'ESCAPED'); syncAndEnd(st); draw(); },
    forceCaught() { st.player.lives = 0; transitionGamePhase(st, 'CAUGHT'); syncAndEnd(st); draw(); },
    startPlay() { reset('PLAYING'); draw(); },
  };

  (async () => {
    await ren.init();
    syncSizes();
    window.addEventListener('resize', syncSizes);

    if (shot) {
      loadPlayableCheckpointState(st, shot);
      syncAndEnd(st);
      draw();
      requestAnimationFrame(() => { syncSizes(); draw(); window.__GOBBLE_READY__ = true; });
      return;
    }

    window.__GOBBLE_READY__ = true;
    let last = performance.now();
    const loop = (now) => {
      step(Math.min((now - last) / 1000, 0.05));
      last = now;
      draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  })();
}

export function createGameState(difficulty = 'FEAST', phase = 'TITLE', bestScore = bestStore(), seed = 1, muted = false) {
  const dc = DIFFICULTIES[difficulty] || DIFFICULTIES.FEAST;
  return {
    seed, _r: (seed >>> 0) || 1, difficulty, phase, mode: phase.toLowerCase(),
    time: 0, countdownSec: 120, score: 0, combo: 1, maxCombo: 1, comboTimer: 0,
    closeShaves: 0, knivesDodged: 0, cornCollected: 0, bestScore, muted,
    hitStop: 0, shake: 0, callout: null, tacticalSplit: { active: false },
    cameraOverride: null, zone: ZONES.BARN, world: generateEscapeCourse(seed),
    player: createInitialTurkey(dc), farmer: createFarmerHunter(dc), hound: createScentHound(dc),
    decoys: [], particles: [], events: [], _escapeScored: false,
  };
}

function syncAndEnd(st) {
  const { player: p, farmer: f, hound: h, world: w } = st;
  p.stridePhase = p.animPhase;
  f.stridePhase = f.animPhase;
  h.stridePhase = h.animPhase;
  h.sniffing = h.state === 'SNIFFING';
  st.maxCombo = Math.max(st.maxCombo || 1, st.combo || 1);
  for (const k of w.knives || []) k.warning = (k.warningAlpha || 0) > 0.05;
  for (const ov of w.ovens || []) ov.warning = (ov.warningIntensity || 0) > 0.05;

  if (st.phase === 'ESCAPED' && !st._escapeScored) {
    st._escapeScored = true;
    const dc = DIFFICULTIES[st.difficulty] || DIFFICULTIES.FEAST;
    const tb = Math.max(0, Math.round((SCORING.TIME_PAR_SEC - st.time) * SCORING.TIME_BONUS_PER_SEC));
    st.score += Math.round((SCORING.ESCAPE_BASE + Math.round(p.z * SCORING.DISTANCE_PER_M) + p.lives * SCORING.LIFE_BONUS + tb) * dc.scoreMul);
  }
  if ((st.phase === 'ESCAPED' || st.phase === 'CAUGHT') && st.score > st.bestScore) {
    st.bestScore = Math.floor(st.score);
    bestStore(st.bestScore);
  }
}

function bestStore(v) {
  try {
    if (v === undefined) return Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
    window.localStorage.setItem(BEST_KEY, String(Math.floor(v)));
  } catch { return 0; }
  return v;
}

const BEST_KEY = 'gobble_heist_best_v1';
const OVERLAYS = { TITLE: renderTitleScreen, CAUGHT: renderCaughtScreen, ESCAPED: renderEscapedScreen, PAUSED: renderPauseOverlay };

startGobbleHeistGame();
