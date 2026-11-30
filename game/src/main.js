// main.js — boot, the fixed-step loop and the wiring between the modules. It builds a match,
// reads the keyboard (or the AI, or a shot scene) once per simulation step, advances the
// fighters, combat and round clock in a fixed order, and draws one frame. The accumulator
// keeps the simulation at exactly 60 steps per second whatever the display does.

import { SCREEN, FIXED_STEP, MAX_STEPS_PER_FRAME, FIGHTERS, STAGE, RULES } from './config.js';
import { Input, emptyPad, recordPress, ageBuffer, takeBuffer } from './input.js';
import { createFighter, updateFighter, startAttack, canStartAttack } from './fighter.js';
import { createCombat, updateCombat } from './combat.js';
import { createProjectiles, spawnBlast, stepProjectiles, clearProjectiles } from './projectile.js';
import { createMatch, startRound, updateMatch } from './round.js';
import { createAI, aiPad } from './ai.js';
import { drawScene } from './render.js';
import { parseShotParams, buildShotGame } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const input = new Input();
input.attach(window);

const params = parseShotParams(window.location.search);
const shotGame = params.shot ? buildShotGame(params.shot, params.seed) : null;

const game = shotGame ?? newGame('title');
let lastTime = 0;
let accumulator = 0;

function newGame(screen) {
  return {
    screen,
    mode: 'versus',
    seed: 1,
    frameCount: 0,
    fighters: [],
    combat: createCombat(),
    projectiles: createProjectiles(),
    match: createMatch('versus'),
    ai: null,
    slots: null,
    paused: false,
  };
}

function beginMatch(mode) {
  game.mode = mode;
  game.screen = 'fight';
  game.match = createMatch(mode);
  game.match.round = 1;
  game.combat = createCombat();
  game.projectiles = createProjectiles();
  game.fighters = [
    createFighter(FIGHTERS.sable, 1, 430),
    createFighter(FIGHTERS.cinder, 2, 850),
  ];
  game.slots = {
    p1: { buffer: null, bufferAge: 0 },
    p2: { buffer: null, bufferAge: 0 },
  };
  game.ai = mode === 'cpu' ? createAI('cinder', (Date.now() % 100000) + 7) : null;
  startRound(game.match);
  announce(`Round ${game.match.round}. Fight.`);
}

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

// ---------------------------------------------------------------- simulation

function step() {
  game.frameCount += 1;

  if (game.screen === 'title') {
    if (input.consumeAnyKey()) {
      // Any key starts; 2 picks the computer opponent, anything else is two players. The key
      // that dismissed the title is remembered at keydown, because poll() clears the latch
      // before this step runs.
      const key = input.takeStartKey();
      const cpu = key === 'Digit2' || key === 'Numpad2';
      beginMatch(cpu ? 'cpu' : 'versus');
      announce(cpu ? 'Fight the computer.' : 'Fight.');
    }
    return;
  }

  const [p1, p2] = game.fighters;

  // A finished match waits for Enter.
  if (game.match.phase === 'matchover') {
    if (input.down.has('Enter') || input.down.has('NumpadEnter')) {
      game.screen = 'title';
      announce('Title screen. Press 1 for two players, 2 for the computer.');
    }
    return;
  }

  // Pads for this step.
  const pad1 = input.padFor('p1');
  const pad2 = game.ai ? aiPad(game.ai, p2, p1) : input.padFor('p2');

  // Buffer attack presses so a press during recovery still comes out.
  recordPress(game.slots.p1, pad1);
  recordPress(game.slots.p2, pad2);

  const fighting = game.match.phase === 'fight';

  // Attacks are only started while the round is live.
  if (fighting) {
    tryAttack(p1, game.slots.p1, pad1, game);
    tryAttack(p2, game.slots.p2, pad2, game);
  }

  updateFighter(p1, pad1, p2);
  updateFighter(p2, pad2, p1);
  updateCombat(game.combat, p1, p2);
  stepProjectiles(game.projectiles, game.fighters, game.combat);
  updateMatch(game.match, game.fighters);
  ageBuffer(game.slots.p1);
  ageBuffer(game.slots.p2);

  // Health bars chase the real value for the lagging damage ghost.
  for (const f of game.fighters) {
    if (f.healthShown === undefined) f.healthShown = f.health;
    if (f.healthShown > f.health) f.healthShown = Math.max(f.health, f.healthShown - 0.9);
    else f.healthShown = f.health;
  }

  if (game.match.phase === 'ko' && game.match.phaseFrame === 1) {
    announce(`K.O. ${game.match.subBanner}.`);
  }
  if (game.match.phase === 'matchover' && game.match.phaseFrame === 1) {
    announce(`${game.match.banner}. Press Enter for a new match.`);
  }
}

function tryAttack(fighter, slot, pad, game) {
  if (!canStartAttack(fighter)) return;
  const buffered = takeBuffer(slot);
  let move = null;
  if (buffered) move = buffered;
  else if (pad.pressed.light) move = 'light';
  else if (pad.pressed.heavy) move = 'heavy';
  else if (pad.pressed.blast) move = 'blast';
  if (move) {
    startAttack(fighter, move);
    if (move === 'blast' && game) spawnBlast(game.projectiles, fighter);
  }
}

// ---------------------------------------------------------------- loop

function frame(now) {
  if (lastTime === 0) lastTime = now;
  let delta = (now - lastTime) / 1000;
  lastTime = now;
  if (delta > 0.25) delta = 0.25;
  accumulator += delta;

  let steps = 0;
  while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
    if (shotGame) {
      // A shot scene is a still: it never advances.
      accumulator = 0;
      break;
    }
    input.poll();
    step();
    accumulator -= FIXED_STEP;
    steps += 1;
  }
  if (steps === MAX_STEPS_PER_FRAME) accumulator = 0;

  drawScene(ctx, game);
  requestAnimationFrame(frame);
}

function resize() {
  const scale = Math.min(window.innerWidth / SCREEN.width, window.innerHeight / SCREEN.height);
  canvas.width = SCREEN.width;
  canvas.height = SCREEN.height;
  canvas.style.width = `${Math.floor(SCREEN.width * scale)}px`;
  canvas.style.height = `${Math.floor(SCREEN.height * scale)}px`;
}

window.addEventListener('resize', resize);
resize();

if (shotGame) {
  // Shot mode: draw the prepared frame immediately and keep redrawing it, so the page is
  // ready for a screenshot without any input.
  announce(shotGame.screen === 'title' ? 'Title screen.' : 'Fight in progress.');
  drawScene(ctx, game);
  requestAnimationFrame(frame);
} else {
  announce('Title screen. Press 1 for two players, 2 for the computer.');
  requestAnimationFrame(frame);
}

export { game, beginMatch, step, STAGE, RULES };
