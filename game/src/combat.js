// combat.js — what happens when a hitbox meets a hurtbox. Resolves clean hits and blocks,
// applies damage, chip damage, hitstun, blockstun, knockback, hitstop, sparks and screen
// shake, and keeps the two bodies from overlapping. It owns the effects list the renderer
// draws.

import { FEEL, PHYSICS, STAGE, RULES } from './config.js';
import { hitbox, hurtbox, pushbox, contactPoint, bodyHeight } from './moves.js';
import { clamp } from './fighter.js';

export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createCombat() {
  return {
    sparks: [],
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    lastHit: null,
    hitCount: 0,
    hitstop: 0,
  };
}

// One simulation step of combat: attacks land, bodies separate, effects age.
export function updateCombat(combat, a, b) {
  resolveAttack(combat, a, b);
  resolveAttack(combat, b, a);
  separate(a, b);
  ageSparks(combat);
  decayShake(combat);
}

function resolveAttack(combat, attacker, defender) {
  if (attacker.state !== 'attack' || !attacker.move || attacker.hasHit) return;
  const box = hitbox(attacker);
  if (!box) return;
  const target = hurtbox(defender);
  if (!overlap(box, target)) return;

  attacker.hasHit = true;
  const move = attacker.move;
  const point = contactPoint(attacker, box);
  const blocked = defender.blocking && !defender.airborne && defender.hitstun === 0;

  if (blocked) {
    const chip = Math.max(1, Math.round(move.damage * FEEL.chipRatio));
    defender.health = Math.max(0, defender.health - chip);
    defender.blockstun = move.blockstun;
    defender.state = 'block';
    defender.stateFrame = 0;
    defender.vx = attacker.dir * move.pushback * 0.75;
    attacker.vx = -attacker.dir * move.selfPush * 0.5;
    defender.hitstop = FEEL.blockstop;
    attacker.hitstop = FEEL.blockstop;
    defender.flash = 4;
    pushSpark(combat, point, 'block', move);
    combat.shake = Math.max(combat.shake, 2);
    combat.lastHit = { kind: 'block', move: move.name, damage: chip };
  } else {
    const damage = move.damage;
    defender.health = Math.max(0, defender.health - damage);
    defender.hitstun = move.hitstun;
    defender.blocking = false;
    defender.crouching = false;
    defender.state = 'hitstun';
    defender.stateFrame = 0;
    defender.flash = 8;
    defender.vx = attacker.dir * move.knockback;
    if (defender.airborne) defender.vy = Math.min(defender.vy, -2.5);
    attacker.vx = -attacker.dir * move.selfPush;
    defender.hitstop = move.hitstop;
    attacker.hitstop = move.hitstop;
    pushSpark(combat, point, 'hit', move);
    combat.shake = Math.max(combat.shake, FEEL.shake[move.name] ?? 3);
    combat.lastHit = { kind: 'hit', move: move.name, damage };
    combat.hitCount += 1;

    if (defender.health <= 0) {
      knockDown(defender, attacker);
      combat.shake = Math.max(combat.shake, 14);
      attacker.hitstop = FEEL.koHitstop;
      defender.hitstop = FEEL.koHitstop;
      pushSpark(combat, point, 'ko', move);
    }
  }
}

// A heavy hit that ends the round: the loser goes down and stays down.
export function knockDown(fighter, attacker) {
  fighter.ko = true;
  fighter.state = 'knockdown';
  fighter.stateFrame = 0;
  fighter.move = null;
  fighter.moveFrame = 0;
  fighter.hitstun = 0;
  fighter.blockstun = 0;
  fighter.blocking = false;
  fighter.crouching = false;
  fighter.airborne = false;
  fighter.vy = 0;
  fighter.vx = attacker ? attacker.dir * 5.5 : 0;
  fighter.lastHitBy = attacker ? attacker.side : null;
}

// Fighters cannot stand inside each other: push the boxes apart along x.
function separate(a, b) {
  const pa = pushbox(a);
  const pb = pushbox(b);
  if (!overlap(pa, pb)) return;
  const aCenter = pa.x + pa.w / 2;
  const bCenter = pb.x + pb.w / 2;
  const overlapX = Math.min(pa.x + pa.w, pb.x + pb.w) - Math.max(pa.x, pb.x);
  const push = overlapX / 2 + 0.1;
  if (aCenter < bCenter) {
    a.x = clamp(a.x - push * PHYSICS.bodyPush, STAGE.leftWall, STAGE.rightWall);
    b.x = clamp(b.x + push * PHYSICS.bodyPush, STAGE.leftWall, STAGE.rightWall);
  } else {
    a.x = clamp(a.x + push * PHYSICS.bodyPush, STAGE.leftWall, STAGE.rightWall);
    b.x = clamp(b.x - push * PHYSICS.bodyPush, STAGE.leftWall, STAGE.rightWall);
  }
}

function pushSpark(combat, point, kind, move) {
  const strength = kind === 'ko' ? 2.2 : kind === 'block' ? 0.8 : move.name === 'light' ? 1 : 1.5;
  combat.sparks.push({
    x: point.x,
    y: point.y,
    kind,
    age: 0,
    life: FEEL.sparkFrames + (kind === 'ko' ? 10 : 0),
    strength,
    seed: (combat.hitCount * 37 + Math.round(point.x) * 7 + Math.round(point.y) * 13) % 97,
  });
  if (combat.sparks.length > 24) combat.sparks.shift();
}

function ageSparks(combat) {
  for (const spark of combat.sparks) spark.age += 1;
  combat.sparks = combat.sparks.filter((spark) => spark.age < spark.life);
}

function decayShake(combat) {
  combat.shake *= FEEL.shakeDecay;
  if (combat.shake < 0.4) combat.shake = 0;
  if (combat.shake > 0) {
    const t = combat.shake;
    combat.shakeX = Math.sin(combat.shake * 12.9 + combat.hitCount) * t;
    combat.shakeY = Math.cos(combat.shake * 7.3 + combat.hitCount * 2) * t * 0.6;
  } else {
    combat.shakeX = 0;
    combat.shakeY = 0;
  }
}

// Damage a fighter takes from a source that is not a move (used by the timer's draw rule).
export function applyDirectDamage(fighter, amount) {
  fighter.health = Math.max(0, fighter.health - amount);
  fighter.flash = 6;
  if (fighter.health <= 0) knockDown(fighter, null);
}

export { hurtbox, bodyHeight, RULES };
