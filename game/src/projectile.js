// projectile.js — ki blast projectiles for the two-player fighter.
// Blasts are plain objects in a flat list; each frame they travel, grow, and
// test against the opponent's hurtbox. No classes, no allocation tricks.

import { SCREEN } from './config.js';

export const SPEED = 8.6;
export const RADIUS_START = 12;
export const RADIUS_END = 30;
export const LIFE = 78;
export const DAMAGE = 9;
export const CHIP = 3;
export const HITSTUN = 18;
export const BLOCKSTUN = 12;
export const KNOCKBACK = 5.2;

const TRAIL_MAX = 7;

// Chest height and muzzle offset, with fallbacks if a fighter def is thin.
function chestY(fighter) {
  const h = fighter.height ?? 96;
  return fighter.y - h * 0.62;
}

function muzzleOffset(fighter) {
  const half = fighter.halfWidth ?? 26;
  return half + 10;
}

export function createProjectiles() {
  return { list: [], nextId: 1 };
}

// Fire one blast from the fighter's front hand, travelling the way it faces.
export function spawnBlast(projectiles, fighter) {
  const dir = (fighter.facing ?? 1) >= 0 ? 1 : -1;
  const blast = {
    id: projectiles.nextId++,
    owner: fighter.player,
    x: fighter.x + dir * muzzleOffset(fighter),
    y: chestY(fighter),
    vx: dir * SPEED,
    dir,
    age: 0,
    life: LIFE,
    radius: RADIUS_START,
    hue: fighter.def?.colors?.accent ?? 190,
    dead: false,
    trail: [],
  };
  projectiles.list.push(blast);
  return blast;
}

// Advance every blast one frame and resolve collisions against the fighters.
export function stepProjectiles(projectiles, fighters, combat) {
  const survivors = [];

  for (const blast of projectiles.list) {
    if (blast.dead) continue;

    blast.age += 1;
    blast.x += blast.vx;
    blast.radius =
      RADIUS_START + (RADIUS_END - RADIUS_START) * Math.min(1, blast.age / blast.life);

    blast.trail.push({ x: blast.x, y: blast.y, r: blast.radius });
    if (blast.trail.length > TRAIL_MAX) blast.trail.shift();

    // Retire on lifetime or once fully past the screen edges.
    const offScreen =
      blast.x + blast.radius < 0 || blast.x - blast.radius > SCREEN.width;
    if (blast.age > blast.life || offScreen) {
      blast.dead = true;
      continue;
    }

    for (const fighter of fighters) {
      if (!fighter || fighter.player === blast.owner) continue;
      if (fighter.dead || fighter.hp <= 0) continue;

      const half = fighter.halfWidth ?? 26;
      const h = fighter.height ?? 96;
      const top = fighter.y - h;
      const bottom = fighter.y;

      // Circle vs axis-aligned hurtbox: closest point on the box to the blast.
      const nearestX = Math.max(fighter.x - half, Math.min(blast.x, fighter.x + half));
      const nearestY = Math.max(top, Math.min(blast.y, bottom));
      const dx = blast.x - nearestX;
      const dy = blast.y - nearestY;
      if (dx * dx + dy * dy > blast.radius * blast.radius) continue;

      // Blocking only counts when the guard faces the incoming blast.
      const towardBlast = blast.x >= fighter.x ? 1 : -1;
      const blocking = !!fighter.blocking && (fighter.facing ?? 1) === towardBlast;

      if (blocking) {
        fighter.hp = Math.max(0, (fighter.hp ?? 0) - CHIP);
        fighter.flash = Math.max(fighter.flash ?? 0, 4);
        fighter.blockstun = BLOCKSTUN;
        fighter.vx = (fighter.vx ?? 0) + blast.dir * KNOCKBACK * 0.45;
        combat.sparks.push({
          kind: 'block',
          x: blast.x,
          y: blast.y,
          hue: 205,
          life: 12,
          radius: blast.radius * 0.8,
        });
      } else {
        fighter.hp = Math.max(0, (fighter.hp ?? 0) - DAMAGE);
        fighter.flash = Math.max(fighter.flash ?? 0, 6);
        fighter.hitstun = HITSTUN;
        fighter.blockstun = 0;
        fighter.vx = (fighter.vx ?? 0) + blast.dir * KNOCKBACK;
        combat.sparks.push({
          kind: 'hit',
          x: blast.x,
          y: blast.y,
          hue: blast.hue,
          life: 16,
          radius: blast.radius,
        });
        combat.shake = Math.max(combat.shake ?? 0, 7);
        combat.hitstop = Math.max(combat.hitstop ?? 0, 5);
        combat.lastHit = {
          attacker: blast.owner,
          defender: fighter.player,
          damage: DAMAGE,
          x: blast.x,
          y: blast.y,
        };
      }

      blast.dead = true;
      break;
    }

    if (!blast.dead) survivors.push(blast);
  }

  projectiles.list = survivors;
  return survivors;
}

export function clearProjectiles(projectiles) {
  projectiles.list.length = 0;
}
