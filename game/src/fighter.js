// fighter.js — one fighter's state machine and physics. States: idle, walk, jump, crouch,
// attack (startup / active / recovery, tracked by moveFrame), block, hitstun and knockdown.
// The fighter never decides anything on its own: it is handed a pad each frame and either
// acts on it or is locked out by the state it is already in.

import { PHYSICS, STAGE, RULES } from './config.js';
import { moveData, moveTotal, movePhase, hurtbox, pushbox, hitbox, bodyHeight } from './moves.js';

export function createFighter(def, side, x) {
  return {
    def,
    side, // 1 = player 1, 2 = player 2
    dir: side === 1 ? 1 : -1, // facing: +1 looks right
    x,
    y: STAGE.groundY, // y is the feet
    vx: 0,
    vy: 0,
    health: def.maxHealth,
    state: 'idle',
    stateFrame: 0,
    move: null,
    moveFrame: 0,
    hitstun: 0,
    blockstun: 0,
    hitstop: 0,
    airborne: false,
    crouching: false,
    blocking: false,
    hasHit: false,
    attackFromAir: false,
    flash: 0,
    ko: false,
    anim: 0, // free-running counter for idle breathing and walk cycles
    lastHitBy: null,
  };
}

export function isActionable(fighter) {
  if (fighter.ko) return false;
  if (fighter.hitstop > 0) return false;
  if (fighter.hitstun > 0) return false;
  if (fighter.blockstun > 0) return false;
  if (fighter.state === 'knockdown') return false;
  if (fighter.state === 'attack') return false;
  return true;
}

export function canStartAttack(fighter) {
  if (fighter.ko) return false;
  if (fighter.hitstop > 0) return false;
  if (fighter.hitstun > 0) return false;
  if (fighter.blockstun > 0) return false;
  if (fighter.state === 'knockdown') return false;
  if (fighter.state === 'attack') return false;
  return true;
}

// Called once per simulation step, before physics. `pad` is this frame's input.
export function updateFighter(fighter, pad, opponent) {
  fighter.anim += 1;
  if (fighter.flash > 0) fighter.flash -= 1;

  // Hitstop freezes the fighter completely: no physics, no state change, no animation.
  if (fighter.hitstop > 0) {
    fighter.hitstop -= 1;
    return;
  }

  if (fighter.ko) {
    applyPhysics(fighter);
    return;
  }

  if (fighter.hitstun > 0) {
    fighter.hitstun -= 1;
    fighter.blocking = false;
    fighter.crouching = false;
    // Knockback slides, then bites: the push reads as a shove, not a skate.
    fighter.vx *= fighter.hitstun > 6 ? 0.9 : 0.62;
    applyPhysics(fighter);
    if (fighter.hitstun === 0 && !fighter.airborne) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
    }
    return;
  }

  if (fighter.blockstun > 0) {
    fighter.blockstun -= 1;
    fighter.blocking = pad.block;
    fighter.vx *= fighter.blockstun > 4 ? 0.88 : 0.6;
    applyPhysics(fighter);
    if (fighter.blockstun === 0) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
    }
    return;
  }

  if (fighter.state === 'knockdown') {
    fighter.stateFrame += 1;
    applyPhysics(fighter);
    return;
  }

  if (fighter.state === 'attack') {
    advanceAttack(fighter, pad);
    applyPhysics(fighter);
    return;
  }

  // Free: read the pad.
  faceOpponent(fighter, opponent);
  fighter.blocking = pad.block && !fighter.airborne;
  fighter.crouching = pad.down && !fighter.airborne;

  if (fighter.blocking) {
    fighter.state = 'block';
    fighter.stateFrame += 1;
    fighter.vx *= PHYSICS.groundFriction;
    applyPhysics(fighter);
    return;
  }

  if (fighter.airborne) {
    // Air control: drift, no walking.
    if (pad.left) fighter.vx -= PHYSICS.airDrift;
    if (pad.right) fighter.vx += PHYSICS.airDrift;
    fighter.vx = clamp(fighter.vx, -PHYSICS.walkSpeed, PHYSICS.walkSpeed);
    fighter.state = 'jump';
    applyPhysics(fighter);
    return;
  }

  if (fighter.crouching) {
    fighter.state = 'crouch';
    fighter.stateFrame += 1;
    fighter.vx *= PHYSICS.groundFriction;
    applyPhysics(fighter);
    return;
  }

  if (pad.up) {
    fighter.vy = PHYSICS.jumpVelocity;
    fighter.airborne = true;
    fighter.state = 'jump';
    fighter.stateFrame = 0;
    fighter.vx = (pad.left ? -1 : pad.right ? 1 : 0) * PHYSICS.walkSpeed * 0.9;
    applyPhysics(fighter);
    return;
  }

  if (pad.left || pad.right) {
    const forward = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    const speed = forward === fighter.dir ? PHYSICS.walkSpeed : PHYSICS.backSpeed;
    fighter.vx = forward * speed;
    fighter.state = 'walk';
    fighter.stateFrame += 1;
    applyPhysics(fighter);
    return;
  }

  fighter.vx *= PHYSICS.groundFriction;
  fighter.state = 'idle';
  fighter.stateFrame += 1;
  applyPhysics(fighter);
}

// Starts a move. Returns true when the attack actually began.
export function startAttack(fighter, moveName) {
  if (!canStartAttack(fighter)) return false;
  const move = moveData(fighter.def.id, moveName);
  if (!move) return false;
  fighter.state = 'attack';
  fighter.stateFrame = 0;
  fighter.move = { ...move, name: moveName };
  fighter.moveFrame = 0;
  fighter.hasHit = false;
  fighter.attackFromAir = fighter.airborne;
  fighter.blocking = false;
  fighter.crouching = false;
  if (!fighter.airborne) fighter.vx *= 0.2;
  return true;
}

function advanceAttack(fighter, pad) {
  fighter.moveFrame += 1;
  const phase = movePhase(fighter);
  if (phase === null) {
    fighter.move = null;
    fighter.moveFrame = 0;
    fighter.state = fighter.airborne ? 'jump' : 'idle';
    fighter.stateFrame = 0;
    return;
  }
  // A little forward drive on the active frames of a grounded move.
  if (phase === 'active' && !fighter.airborne) {
    fighter.vx = fighter.dir * fighter.move.selfPush;
  } else if (!fighter.airborne) {
    fighter.vx *= 0.7;
  }
}

function faceOpponent(fighter, opponent) {
  if (!opponent) return;
  if (opponent.x > fighter.x + 4) fighter.dir = 1;
  else if (opponent.x < fighter.x - 4) fighter.dir = -1;
}

export function applyPhysics(fighter) {
  if (fighter.airborne) {
    fighter.vy += PHYSICS.gravity;
    if (fighter.vy > PHYSICS.maxFallSpeed) fighter.vy = PHYSICS.maxFallSpeed;
    fighter.y += fighter.vy;
    fighter.x += fighter.vx;
    if (fighter.y >= STAGE.groundY) {
      fighter.y = STAGE.groundY;
      fighter.vy = 0;
      fighter.airborne = false;
      if (fighter.state === 'jump') {
        fighter.state = 'idle';
        fighter.stateFrame = 0;
      }
      if (fighter.state === 'attack' && fighter.attackFromAir) {
        // Landing cancels the rest of an air attack.
        fighter.move = null;
        fighter.moveFrame = 0;
        fighter.state = 'idle';
        fighter.stateFrame = 0;
      }
    }
  } else {
    fighter.x += fighter.vx;
    fighter.y = STAGE.groundY;
  }
  fighter.x = clamp(fighter.x, STAGE.leftWall, STAGE.rightWall);
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export { hurtbox, pushbox, hitbox, bodyHeight, moveTotal, movePhase };
