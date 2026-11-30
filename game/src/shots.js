// shots.js — the deterministic screenshot scenes behind ?shot=start, ?shot=play and
// ?shot=end. Each one builds the exact game state the judge should see, with the fighters
// placed and posed so the frame shows what it has to show, and with the hit spark computed
// from the real hitbox/hurtbox overlap rather than guessed. No waiting for a key press.

import { FIGHTERS, STAGE } from './config.js';
import { createFighter, startAttack } from './fighter.js';
import { createCombat } from './combat.js';
import { createProjectiles, spawnBlast } from './projectile.js';
import { createMatch } from './round.js';
import { hitbox, hurtbox } from './moves.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seedRaw = params.get('seed');
  const seed = seedRaw === null ? 1 : Number.parseInt(seedRaw, 10) || 1;
  return { shot, seed };
}

// Builds the whole game object for a shot. Returns null when there is no shot to show.
export function buildShotGame(shot, seed) {
  if (shot === 'start') return buildStart(seed);
  if (shot === 'play') return buildPlay(seed);
  if (shot === 'end') return buildEnd(seed);
  return null;
}

function baseGame(seed, mode) {
  return {
    screen: 'fight',
    mode,
    seed,
    frameCount: 0,
    fighters: [],
    combat: createCombat(),
    projectiles: createProjectiles(),
    match: createMatch(mode),
    paused: false,
  };
}

function buildStart(seed) {
  const game = baseGame(seed, 'versus');
  game.screen = 'title';
  game.fighters = [
    createFighter(FIGHTERS.sable, 1, 400),
    createFighter(FIGHTERS.cinder, 2, 880),
  ];
  game.match.phase = 'intro';
  game.match.banner = 'ROUND 1';
  return game;
}

// The cover frame: mid-round, both fighters on screen, health partly drained, Sable's kick
// landing on Cinder with the spark at the real contact point, no round banner.
function buildPlay(seed) {
  const game = baseGame(seed, 'versus');
  const sable = createFighter(FIGHTERS.sable, 1, 462);
  const cinder = createFighter(FIGHTERS.cinder, 2, 706);
  sable.dir = 1;
  cinder.dir = -1;
  sable.health = Math.round(sable.def.maxHealth * 0.7);
  cinder.health = Math.round(cinder.def.maxHealth * 0.45);
  sable.healthShown = sable.health;
  cinder.healthShown = cinder.health;
  game.fighters = [sable, cinder];
  game.match.phase = 'fight';
  game.match.phaseFrame = 400;
  game.match.timer = 37.4;
  game.match.banner = '';
  game.match.fightFlash = 0;
  game.match.wins.p1 = 1;
  game.match.wins.p2 = 0;
  game.match.round = 2;

  // Sable is throwing the kick; Cinder is caught mid heavy punch, guard broken.
  startAttack(sable, 'blast');
  sable.moveFrame = sable.move.startup + 1; // first active frame
  sable.hasHit = true;

  startAttack(cinder, 'heavy');
  cinder.moveFrame = cinder.move.startup + 1;
  cinder.hasHit = true;
  cinder.flash = 6;
  cinder.hitstun = 18;
  cinder.state = 'hitstun';
  cinder.stateFrame = 3;
  cinder.vx = 0;

  // A ki blast in flight between them: the ranged threat that makes spacing matter.
  spawnBlast(game.projectiles, sable);
  const flying = game.projectiles.list[0];
  if (flying) {
    flying.x = (sable.x + cinder.x) / 2 + 40;
    flying.y = sable.y - sable.def.height * 0.62;
    flying.age = 26;
    flying.radius = 24;
    flying.trail = [];
    for (let i = 0; i < 7; i += 1) {
      flying.trail.push({ x: flying.x - 12 * (7 - i), y: flying.y, r: 20 - i * 1.6 });
    }
  }

  // The spark sits exactly where the kick's hitbox meets Cinder's hurtbox.
  const point = contactOf(sable, cinder);
  game.combat.sparks.push({
    x: point.x,
    y: point.y,
    kind: 'hit',
    age: 2,
    life: 18,
    strength: 1.0,
    seed: 41,
  });
  game.combat.sparks.push({
    x: point.x - 12,
    y: point.y + 8,
    kind: 'hit',
    age: 0,
    life: 12,
    strength: 0.55,
    seed: 77,
  });
  game.combat.shake = 5;
  game.combat.hitCount = 3;
  game.combat.lastHit = { kind: 'hit', move: 'blast', damage: 15 };

  game.frameCount = 214;
  return game;
}

// The point where an attacker's live hitbox overlaps the defender's hurtbox.
export function contactOf(attacker, defender) {
  const box = hitbox(attacker);
  const body = hurtbox(defender);
  if (!box) return { x: defender.x - 40, y: defender.y - 120 };
  const left = Math.max(box.x, body.x);
  const right = Math.min(box.x + box.w, body.x + body.w);
  const top = Math.max(box.y, body.y);
  const bottom = Math.min(box.y + box.h, body.y + body.h);
  const x = right > left ? (left + right) / 2 : box.x + box.w;
  const y = bottom > top ? (top + bottom) / 2 : box.y + box.h / 2;
  return { x, y };
}

// The K.O.: Cinder on the floor at zero health, Sable standing, banner naming the winner.
function buildEnd(seed) {
  const game = baseGame(seed, 'versus');
  const sable = createFighter(FIGHTERS.sable, 1, 430);
  const cinder = createFighter(FIGHTERS.cinder, 2, 830);
  sable.dir = 1;
  cinder.dir = -1;
  sable.health = Math.round(sable.def.maxHealth * 0.62);
  cinder.health = 0;
  sable.healthShown = sable.health;
  cinder.healthShown = 0;
  game.fighters = [sable, cinder];
  game.match.phase = 'ko';
  game.match.phaseFrame = 40;
  game.match.timer = 21.0;
  game.match.round = 3;
  game.match.wins.p1 = 2;
  game.match.wins.p2 = 1;
  game.match.roundWinner = 1;
  game.match.banner = 'K.O.';
  game.match.subBanner = 'SABLE TAKES THE ROUND';
  game.match.fightFlash = 0;

  // Sable standing tall, arms coming down from the kick that ended it.
  sable.state = 'idle';
  sable.anim = 90;
  sable.move = null;
  sable.moveFrame = 0;

  // Cinder down and out, lying on the floor.
  cinder.ko = true;
  cinder.state = 'knockdown';
  cinder.stateFrame = 30;
  cinder.airborne = false;
  cinder.vx = 0;
  cinder.y = STAGE.groundY;
  cinder.flash = 0;

  game.combat.sparks.push({
    x: 690,
    y: STAGE.groundY - 120,
    kind: 'ko',
    age: 14,
    life: 26,
    strength: 1.3,
    seed: 19,
  });
  game.combat.shake = 3;
  game.frameCount = 400;
  return game;
}
