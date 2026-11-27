// Gobble Heist: Hearth & Harvest — Entry Bootstrap, Fixed-Step Loop & Shot Runner
import { DIFFICULTIES, SCORING, ZONES } from './config.js';
import { generateWorld } from './worldGen.js';
import { createInitialPlayer, stepPlayerPhysics } from './physics.js';
import { createInitialFarmer, createInitialHound, stepAI } from './ai.js';
import { stepHazards } from './hazards.js';
import { createWebGLRenderer } from './webglRenderer.js';
import { createHudRenderer } from './hud.js';
import { createAudioEngine } from './audio.js';
import { createInputManager } from './input.js';
import { applyShotPreset } from './shots.js';

const BEST_KEY = 'gobble_heist_best_v1';
const glCanvas = document.getElementById('gl-canvas');
const hudCanvas = document.getElementById('hud-canvas');
if (hudCanvas) hudCanvas.style.pointerEvents = 'auto';

// Acquire WebGL2 context with preserveDrawingBuffer: true before renderer.init() for deterministic captures
glCanvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });

const renderer = createWebGLRenderer(glCanvas);
const hud = createHudRenderer(hudCanvas);
const audio = createAudioEngine();
const input = createInputManager(hudCanvas);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(v) {
  try { window.localStorage.setItem(BEST_KEY, String(Math.floor(v))); } catch { /* ignore */ }
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedRaw = Number.parseInt(params.get('seed') || '1', 10);
const seed = Number.isInteger(seedRaw) ? seedRaw : 1;

function createGameState(difficulty = 'FEAST', phase = 'TITLE', bestScore = readBest()) {
  const diffCfg = DIFFICULTIES[difficulty] || DIFFICULTIES.FEAST;
  const farmer = createInitialFarmer(diffCfg);
  const hound = createInitialHound(diffCfg);
  farmer.active = true;
  farmer.lanternLit = true;
  hound.active = true;
  return {
    seed,
    _r: (seed >>> 0) || 1,
    difficulty,
    phase,
    mode: phase.toLowerCase(),
    time: 0,
    score: 0,
    combo: 1,
    maxCombo: 1,
    comboTimer: 0,
    closeShaves: 0,
    knivesDodged: 0,
    cornCollected: 0,
    bestScore,
    muted: audio.isMuted(),
    hitStop: 0,
    shake: 0,
    callout: null,
    cameraOverride: null,
    zone: ZONES.BARN,
    world: generateWorld(seed),
    player: createInitialPlayer(diffCfg),
    farmer,
    hound,
    decoys: [],
    particles: [],
    events: [],
    _escapeScored: false,
  };
}

let state = createGameState('FEAST', 'TITLE');

function syncSizes() {
  const stage = glCanvas.parentElement || document.body;
  const cw = stage.clientWidth || window.innerWidth || 1280;
  const ch = stage.clientHeight || window.innerHeight || 720;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.resize(Math.round(cw * dpr), Math.round(ch * dpr));
  const hw = Math.round(cw * dpr), hh = Math.round(ch * dpr);
  if (hudCanvas.width !== hw || hudCanvas.height !== hh) {
    hudCanvas.width = hw;
    hudCanvas.height = hh;
  }
}

function resetRun(phase = 'PLAYING') {
  const diff = state.difficulty;
  const best = state.bestScore;
  state = createGameState(diff, phase, best);
  window.__GOBBLE_STATE__ = state;
}

function syncVisualFlags() {
  const p = state.player, f = state.farmer, h = state.hound;
  p.stridePhase = p.animPhase;
  f.stridePhase = f.animPhase;
  h.stridePhase = h.animPhase;
  h.sniffing = h.state === 'SNIFFING';
  state.maxCombo = Math.max(state.maxCombo || 1, state.combo || 1);
  for (const k of state.world.knives) k.warning = (k.warningAlpha || 0) > 0.05;
  for (const ov of state.world.ovens) ov.warning = (ov.warningIntensity || 0) > 0.05;
}

function finalizeRunIfEnded() {
  if (state.phase === 'ESCAPED' && !state._escapeScored) {
    state._escapeScored = true;
    const diff = DIFFICULTIES[state.difficulty] || DIFFICULTIES.FEAST;
    const p = state.player;
    const timeBonus = Math.max(0, Math.round((SCORING.TIME_PAR_SEC - state.time) * SCORING.TIME_BONUS_PER_SEC));
    const bonus = Math.round((SCORING.ESCAPE_BASE + Math.round(p.z * SCORING.DISTANCE_PER_M) + p.lives * SCORING.LIFE_BONUS + timeBonus) * diff.scoreMul);
    state.score += bonus;
  }
  if ((state.phase === 'ESCAPED' || state.phase === 'CAUGHT') && state.score > state.bestScore) {
    state.bestScore = Math.floor(state.score);
    saveBest(state.bestScore);
  }
}

function handleUiAction(id) {
  if (!id) return;
  if (id.startsWith('diff_')) {
    const d = id.slice(5);
    if (DIFFICULTIES[d]) {
      state.difficulty = d;
      state.player = createInitialPlayer(DIFFICULTIES[d]);
    }
    return;
  }
  if (id === 'play' || id === 'restart') {
    resetRun('PLAYING');
    audio.playEvent('gobble');
  } else if (id === 'title') {
    resetRun('TITLE');
  } else if (id === 'resume' && state.phase === 'PAUSED') {
    state.phase = 'PLAYING';
  } else if (id === 'mute') {
    audio.setMuted(!audio.isMuted());
    state.muted = audio.isMuted();
  }
}

function renderFrame() {
  renderer.render(state);
  const btns = hud.render(state, input.getHoveredButtonId());
  input.setButtons(btns);
  state.mode = state.phase.toLowerCase();
  window.__GOBBLE_STATE__ = state;
}

function stepInteractive(dt) {
  const snap = input.poll();
  if (snap.clickedButtonId || snap.jumpPressed || snap.confirmPressed) audio.unlock();
  if (snap.mutePressed) handleUiAction('mute');
  if (snap.clickedButtonId) handleUiAction(snap.clickedButtonId);

  if (state.phase === 'TITLE') {
    state.time += dt;
    if (snap.confirmPressed && !snap.restartPressed) handleUiAction('play');
    return;
  }
  if (state.phase === 'PAUSED') {
    if (snap.pausePressed) handleUiAction('resume');
    else if (snap.restartPressed) handleUiAction('restart');
    return;
  }
  if (state.phase === 'ESCAPED' || state.phase === 'CAUGHT') {
    state.time += dt;
    if (snap.confirmPressed || snap.restartPressed) handleUiAction('restart');
    return;
  }

  // PLAYING
  if (snap.pausePressed) {
    state.phase = 'PAUSED';
    return;
  }
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
  } else {
    state.time += dt;
    const physIn = {
      moveX: snap.steer,
      moveZ: (snap.forward ? 1 : 0) - (snap.back ? 0.7 : 0),
      sprint: snap.forward && (input.isKeyDown('ShiftLeft') || input.isKeyDown('ShiftRight')),
      jumpPressed: snap.jumpPressed,
      jumpHeld: snap.jumpHeld,
      dashPressed: snap.dashPressed,
      hideHeld: input.isKeyDown('KeyE') || snap.crouch,
      smokePressed: snap.gobblePressed,
    };
    stepPlayerPhysics(state, physIn, dt);
    stepAI(state, dt);
    stepHazards(state, dt);
    syncVisualFlags();
    finalizeRunIfEnded();
  }

  while (state.events.length) audio.playEvent(state.events.shift());
  audio.updateChasePulse(state, dt);
}

window.__GOBBLE_DEBUG__ = {
  forceEscape() {
    state.player.z = 626;
    state.phase = 'ESCAPED';
    finalizeRunIfEnded();
    renderFrame();
  },
  forceCaught() {
    state.player.lives = 0;
    state.phase = 'CAUGHT';
    finalizeRunIfEnded();
    renderFrame();
  },
  startPlay() {
    resetRun('PLAYING');
    renderFrame();
  },
};

async function boot() {
  await renderer.init();
  syncSizes();
  window.addEventListener('resize', syncSizes);

  if (shotName) {
    applyShotPreset(state, shotName);
    syncVisualFlags();
    renderFrame();
    requestAnimationFrame(() => {
      syncSizes();
      renderFrame();
      window.__GOBBLE_READY__ = true;
      window.__GOBBLE_STATE__ = state;
    });
    return;
  }

  window.__GOBBLE_READY__ = true;
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    stepInteractive(dt);
    renderFrame();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

boot();
