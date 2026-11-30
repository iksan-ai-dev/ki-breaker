// projectile.js — the ki blast: a ball of energy a fighter throws that travels forward,
// grows as it flies and bursts on the opponent. It is the ranged move that makes spacing
// matter: you can punish a whiffed blast, or block it and lose ground.

import { SCREEN, RULES } from './config.js';

const SPEED = 8.6;
const RADIUS_START = 12;
const RADIUS_END = 30;
const LIFE = 78;
const DAMAGE = 9;
const CHIP = 3;
const HITSTUN = 18;
const BLOCKSTUN = 12;
const KNOCKBACK = 5.2;

export function createProjectiles() {
  return { list: [], nextId: 1 };
}

// Spawns a blast from `fighter`, aimed along its facing direction at chest height.
export function spawnBlast(projectiles, fighter) {
  const dir = fighter.dir;
  projectiles.list.push({
    id: projectiles.nextId++,
    owner: fighter.player,
    x: fighter.x + dir * (fighter.def.width * 0.55),
    y: fighter.y - fighter.def.height * 0.62,
    vx: dir * SPEED,
    dir,
    age: 0,
    life: LIFE,
    radius: RADIUS_START,
    hue: fighter.def.colors.accent,
    dead: false,
    trail: [],
  });
}

// Advances every blast, retires the old ones, and returns the blasts still flying.
export function stepProjectiles(projectiles, fighters, combat) {
  const alive = [];
  for (const b of projectiles.list) {
    b.age += 1;
    b.x += b.vx;
    b.radius = RADIUS_START + (RADIUS_END - RADIUS_START) * (b.age / b.life);
    b.trail.push({ x: b.x, y: b.y, r: b.radius });
    if (b.trail.length > 7) b.trail.shift();

    if (b.age > b.life || b.x < -80 || b.x > SCREEN.width + 80) continue;

    // Hit the opponent when the ball's circle overlaps their hurtbox.
    for (const f of fighters) {
      if (f.player === b.owner || f.ko) continue;
      const halfW = f.def.width * 0.5;
      const top = f.y - f.def.height;
      const bottom = f.y;
      const nearX = b.x > f.x - halfW - b.radius && b.x < f.x + halfW + b.radius;
      const nearY = b.y > top - b.radius && b.y < bottom + b.radius;
      if (!nearX || !nearY) continue;

      const blocking = f.state === 'block' && Math.sign(b.vx) === f.dir * -1;
      const damage = blocking ? CHIP : DAMAGE;
      f.health = Math.max(0, f.health - damage);
      f.flash = 6;
      if (blocking) {
        f.stateFrame = 0;
        f.blockstun = BLOCKSTUN;
        combat.sparks.push({
          x: b.x, y: b.y, kind: 'block', age: 0, life: 18, strength: 1.5, seed: b.id * 7,
        });
      } else {
        f.hitstun = HITSTUN;
        f.vx = Math.sign(b.vx) * KNOCKBACK;
        combat.sparks.push({
          x: b.x, y: b.y, kind: 'hit', age: 0, life: 22, strength: 2.0, seed: b.id * 11,
        });
        combat.shake = Math.max(combat.shake, 5);
        combat.hitstop = Math.max(combat.hitstop, 4);
      }
      combat.lastHit = { kind: blocking ? 'block' : 'hit', move: 'blast', damage };
      b.dead = true;
      break;
    }
    if (!b.dead) alive.push(b);
  }
  projectiles.list = alive;
  return alive;
}

export function clearProjectiles(projectiles) {
  projectiles.list = [];
}

export const BLAST_RULES = { SPEED, DAMAGE, CHIP, LIFE, RADIUS_START, RADIUS_END, RULES };
