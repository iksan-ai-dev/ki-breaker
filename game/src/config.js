// config.js — every tunable number in the game, in one place: screen and fixed step, the
// stage's ground line and walls, gravity and walk/jump speeds, each fighter's body
// measurements and colours, per-move frame data (startup / active / recovery), damage,
// reach, knockback and hitstop, the round rules, and the stage palette.

export const SCREEN = { width: 1280, height: 720 };

// The simulation always advances in whole 1/60 s steps, so the same inputs give the same fight.
export const FIXED_STEP = 1 / 60;
export const MAX_STEPS_PER_FRAME = 5;

export const STAGE = {
  groundY: 620,
  leftWall: 110,
  rightWall: 1170,
};

export const PHYSICS = {
  gravity: 0.9,
  walkSpeed: 3.7,
  backSpeed: 3.0,
  jumpVelocity: -16.2,
  airDrift: 0.36,
  maxFallSpeed: 22,
  groundFriction: 0.8,
  bodyPush: 0.6,
};

// height/width in pixels; hipY and shoulderY are fractions of height measured up from the feet.
export const BODY = {
  sable: { height: 336, width: 100, headR: 35, hipY: 0.46, shoulderY: 0.77 },
  cinder: { height: 276, width: 152, headR: 42, hipY: 0.42, shoulderY: 0.69 },
};

export const RULES = {
  roundSeconds: 60,
  roundsToWin: 2,
  introFrames: 180, // 3 · 2 · 1, one second each
  fightFlashFrames: 48,
  koHoldFrames: 210,
  timeUpHoldFrames: 180,
  bufferFrames: 8, // a press this many frames early still comes out
  crouchScale: 0.62, // crouching hurtbox height as a fraction of standing height
  knockdownScale: 0.34,
};

export const FEEL = {
  blockstop: 2,
  chipRatio: 0.16, // a blocked hit still takes this fraction of its damage
  sparkFrames: 16,
  shakeDecay: 0.86,
  shake: { light: 3, heavy: 10, blast: 7 },
  koHitstop: 12,
};

// Per fighter, per move. startup/active/recovery are frames at 60 fps; reach is the hitbox
// length in pixels measured forward from the fighter's centre.
export const MOVE_DATA = {
  sable: {
    light: { startup: 3, active: 3, recovery: 6, damage: 5, reach: 104, hitstun: 13, blockstun: 8, knockback: 3.2, pushback: 2.4, selfPush: 0.7, hitstop: 3 },
    heavy: { startup: 8, active: 4, recovery: 15, damage: 11, reach: 152, hitstun: 20, blockstun: 12, knockback: 6.0, pushback: 4.2, selfPush: 1.5, hitstop: 5 },
    blast: { startup: 11, active: 5, recovery: 21, damage: 15, reach: 186, hitstun: 24, blockstun: 14, knockback: 8.0, pushback: 5.2, selfPush: 2.2, hitstop: 4 },
  },
  cinder: {
    light: { startup: 5, active: 3, recovery: 8, damage: 7, reach: 96, hitstun: 14, blockstun: 9, knockback: 3.6, pushback: 2.8, selfPush: 0.8, hitstop: 3 },
    heavy: { startup: 10, active: 4, recovery: 18, damage: 15, reach: 142, hitstun: 22, blockstun: 13, knockback: 6.8, pushback: 4.8, selfPush: 1.7, hitstop: 5 },
    blast: { startup: 13, active: 5, recovery: 25, damage: 19, reach: 168, hitstun: 26, blockstun: 15, knockback: 8.6, pushback: 5.8, selfPush: 2.4, hitstop: 4 },
  },
};

export const FIGHTERS = {
  sable: {
    id: 'sable',
    name: 'KAEL',
    title: 'AURA ADEPT',
    blurb: 'ki blasts · fast hands · light frame',
    maxHealth: 100,
    ...BODY.sable,
    colors: {
      main: '#3fe3d6',
      dark: '#0c5f68',
      light: '#d8fffb',
      trim: '#051a22',
      accent: '#8dfff2',
    },
  },
  cinder: {
    id: 'cinder',
    name: 'BRUTE',
    title: 'KI JUGGERNAUT',
    blurb: 'heavy hands · thick hide · slow feet',
    maxHealth: 110,
    ...BODY.cinder,
    colors: {
      main: '#ff8a3d',
      dark: '#8f3410',
      light: '#ffe6c4',
      trim: '#2a0c02',
      accent: '#ffcb7a',
    },
  },
};

export const PALETTE = {
  // A deep blue-violet night so the cyan and orange fighters both read against it; the warm
  // sun sits low and behind the spire, never behind a fighter's body.
  skyTop: '#070b1e',
  skyMid: '#161a44',
  skyLow: '#3b1f52',
  sun: '#ffb45c',
  sunCore: '#ffe2a8',
  farCity: '#101430',
  midCity: '#1b1c3d',
  pillar: '#221c40',
  pillarEdge: '#3d2f66',
  neon: '#6a4bc0',
  ground: '#12102a',
  groundTop: '#2e2350',
  groundLine: '#8f6ae0',
  hudBg: 'rgba(8,7,20,0.8)',
  hudEdge: '#7a63b8',
  text: '#f6efff',
  dim: '#b3a6d4',
  sparkHot: '#fffbe0',
  sparkWarm: '#ffd166',
  sparkBlock: '#a8ecff',
};
