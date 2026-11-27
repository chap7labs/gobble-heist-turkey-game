// Gobble Heist: Hearth & Harvest — Configuration & Zone Definitions
export const GAME_TITLE = 'GOBBLE HEIST';
export const GAME_SUBTITLE = 'HEARTH & HARVEST';
export const TRACK_WIDTH = 14;
export const COURSE_LENGTH = 640;

export const ZONES = Object.freeze({
  BARN: {
    id: 'BARN', name: 'Autumn Barnyard', label: 'STAGE 1 — GOLDEN BARNYARD', zStart: 0, zEnd: 180,
    zenith: [0.21, 0.56, 0.90], horizon: [0.74, 0.90, 0.99], sunDir: [0.45, 0.78, -0.43],
    sunColor: [1.0, 0.93, 0.76], ambientColor: [0.42, 0.48, 0.58], fogColor: [0.78, 0.87, 0.94],
    fogDensity: 0.0065, twilight: 0, lanternColor: '#FFB84D', ovenGlow: '#FF6A1A', groundTint: [0.78, 0.63, 0.40],
  },
  ORCHARD: {
    id: 'ORCHARD', name: 'Twilight Maple Orchard', label: 'STAGE 2 — TWILIGHT ORCHARD', zStart: 180, zEnd: 360,
    zenith: [0.09, 0.14, 0.34], horizon: [0.88, 0.50, 0.22], sunDir: [-0.30, 0.56, 0.77],
    sunColor: [1.0, 0.84, 0.52], ambientColor: [0.56, 0.46, 0.44], fogColor: [0.72, 0.48, 0.32],
    fogDensity: 0.0085, twilight: 0.72, lanternColor: '#FFB84D', ovenGlow: '#FF6A1A', groundTint: [0.60, 0.48, 0.34],
  },
  KITCHEN: {
    id: 'KITCHEN', name: '450F Hearth Kitchen', label: 'STAGE 3 — 450F HEARTH KITCHEN', zStart: 360, zEnd: 540,
    zenith: [0.22, 0.11, 0.08], horizon: [0.42, 0.20, 0.13], sunDir: [0.0, 0.38, 0.92],
    sunColor: [1.0, 0.54, 0.22], ambientColor: [0.52, 0.38, 0.30], fogColor: [0.38, 0.24, 0.18],
    fogDensity: 0.0105, twilight: 0.55, lanternColor: '#FFB84D', ovenGlow: '#FF6A1A',
    exitDoorGlow: '#8CE2FF', exitZ: 540, groundTint: [0.68, 0.50, 0.38],
  },
  CREEK: {
    id: 'CREEK', name: 'Pine Creek Sanctuary', label: 'STAGE 4 — PINE CREEK SANCTUARY', zStart: 540, zEnd: 640,
    zenith: [0.32, 0.62, 0.82], horizon: [0.94, 0.88, 0.74], sunDir: [0.32, 0.82, 0.47],
    sunColor: [1.0, 0.94, 0.78], ambientColor: [0.40, 0.55, 0.52], fogColor: [0.76, 0.92, 0.95],
    fogDensity: 0.0052, twilight: 0, lanternColor: '#FFB84D', ovenGlow: '#FF6A1A',
    creekColor: '#1E5B52', groundTint: [0.34, 0.50, 0.28],
  },
});

export const ZONE_ORDER = Object.freeze([ZONES.BARN, ZONES.ORCHARD, ZONES.KITCHEN, ZONES.CREEK]);
export function getZoneAtZ(z) {
  for (let i = 0; i < ZONE_ORDER.length; i++) if (z < ZONE_ORDER[i].zEnd || i === 3) return ZONE_ORDER[i];
  return ZONES.BARN;
}

export const DIFFICULTIES = Object.freeze({
  HARVEST: { id: 'HARVEST', label: 'HARVEST', tag: 'Crisp Morning', baseSpeed: 10.5, sprintSpeed: 16.0, farmerSpeed: 9.4, houndSpeed: 10.8, knifeSpeedMul: 0.82, ovenCycleMul: 1.18, detectionMul: 0.85, startingLives: 3, scoreMul: 1.0 },
  FEAST: { id: 'FEAST', label: 'FEAST', tag: 'Classic Chase', baseSpeed: 11.5, sprintSpeed: 17.5, farmerSpeed: 10.6, houndSpeed: 12.2, knifeSpeedMul: 1.0, ovenCycleMul: 1.0, detectionMul: 1.0, startingLives: 3, scoreMul: 1.15 },
  ROAST: { id: 'ROAST', label: 'ROAST', tag: '450F Blitz', baseSpeed: 12.4, sprintSpeed: 18.8, farmerSpeed: 11.7, houndSpeed: 13.5, knifeSpeedMul: 1.24, ovenCycleMul: 0.84, detectionMul: 1.18, startingLives: 2, scoreMul: 1.35 },
});

export const PHYSICS = Object.freeze({
  gravity: 34.0, jumpVelocity: 13.4, flutterGravityScale: 0.42, maxStamina: 100, sprintDrain: 32, sprintRecover: 22,
  dashImpulse: 18.5, dashCost: 26, dashCooldown: 0.65, crouchSpeedMul: 0.62, crouchHideRadius: 1.55,
  turkeyRadius: 0.56, crouchRadius: 0.46, turkeyHeight: 1.35, crouchHeight: 0.72,
  trackHalfWidth: TRACK_WIDTH * 0.5 - 0.55, gravySlideDuration: 1.15, invulnDuration: 1.45,
  closeShaveDist: 1.65, closeShaveCooldown: 0.55, rampBoostVy: 8.5, loftHeight: 2.35,
});

export const SCORING = Object.freeze({
  CLOSE_SHAVE: 450, CORN_RING: 150, DECOY_BONUS: 250, ESCAPE_BASE: 2500,
  DISTANCE_PER_M: 4, LIFE_BONUS: 400, TIME_PAR_SEC: 90, TIME_BONUS_PER_SEC: 25,
});

export const GRADE_THRESHOLDS = Object.freeze({ S: 5500, A: 4000, B: 2600, C: 0 });
