// ai.js — the computer opponent. It measures the distance to its opponent, watches what the
// opponent is doing, and commits to a short plan: close in, back off, block, jump in, or throw
// one of the three attacks. It has a reaction delay and it finishes what it starts, so a
// patient player can read it and punish the recovery.

import { MOVE_DATA } from './config.js';
import { emptyPad, ATTACKS } from './input.js';

const REACTION_FRAMES = 8; // frames it takes to answer something it sees

export function createAI(fighterId, seed) {
  return {
    fighterId,
    rng: makeRng(seed),
    plan: { kind: 'wait', frames: 10 },
    reaction: 0,
    seenFrame: -1,
    lastFoeState: 'idle',
  };
}

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

// Produces this frame's pad for the AI's fighter.
export function aiPad(ai, self, foe) {
  const pad = emptyPad();
  if (self.ko || foe.ko) return pad;

  const distance = Math.abs(foe.x - self.x);
  const toward = foe.x >= self.x ? 'right' : 'left';
  const away = toward === 'right' ? 'left' : 'right';
  const moves = MOVE_DATA[ai.fighterId];

  // Notice the opponent committing to something, with a delay.
  const foeAttacking = foe.state === 'attack';
  if (foeAttacking && ai.seenFrame !== foe.moveFrame) {
    ai.seenFrame = foe.moveFrame;
    if (ai.reaction <= 0) ai.reaction = REACTION_FRAMES;
  }
  if (ai.reaction > 0) ai.reaction -= 1;

  const foeStartup = foeAttacking && foe.moveFrame < foe.move.startup;
  const foeRecovery = foeAttacking && foe.moveFrame >= foe.move.startup + foe.move.active;
  const foeDown = foe.state === 'knockdown';
  const foeCrouching = foe.state === 'crouch';

  // A new plan only when the old one has run out, so the AI commits.
  if (ai.plan.frames <= 0) {
    ai.plan = choosePlan(ai, distance, moves, {
      foeStartup,
      foeRecovery,
      foeDown,
      foeCrouching,
      foeAttacking,
      threatened: foeStartup && distance < moves.blast.reach + 30 && ai.reaction <= 0,
    });
  }
  ai.plan.frames -= 1;

  switch (ai.plan.kind) {
    case 'approach':
      if (distance > ai.plan.stopAt) pad[toward] = true;
      else ai.plan.frames = 0;
      break;
    case 'retreat':
      pad[away] = true;
      break;
    case 'block':
      pad.block = true;
      break;
    case 'crouch':
      pad.down = true;
      break;
    case 'jumpIn':
      if (!self.airborne && ai.plan.frames > 12) pad.up = true;
      pad[toward] = true;
      if (self.airborne && distance < moves.heavy.reach + 40 && ai.plan.frames < 16) {
        pad.pressed[ai.plan.move] = true;
      }
      break;
    case 'attack': {
      const move = moves[ai.plan.move];
      if (distance > move.reach * 0.92) {
        pad[toward] = true;
      } else if (distance < move.reach * 0.22 && ai.plan.move !== 'light') {
        // Too close for the long move: step back and swing.
        pad[away] = true;
      } else {
        pad.pressed[ai.plan.move] = true;
        ai.plan.frames = 0;
      }
      break;
    }
    default:
      break;
  }
  return pad;
}

function choosePlan(ai, distance, moves, ctx) {
  const r = ai.rng();
  const blast = moves.blast;
  const heavy = moves.heavy;
  const light = moves.light;

  // Punish a whiffed move.
  if (ctx.foeRecovery && distance < blast.reach + 16) {
    const pick = distance < light.reach ? (r < 0.5 ? 'light' : 'heavy') : r < 0.6 ? 'blast' : 'heavy';
    return { kind: 'attack', move: pick, frames: 16 };
  }
  // Guard against an incoming attack.
  if (ctx.threatened) {
    if (r < 0.62) return { kind: 'block', frames: 16 + Math.floor(r * 12) };
    if (r < 0.8) return { kind: 'retreat', frames: 12 };
    return { kind: 'attack', move: 'light', frames: 10 };
  }
  // Free hit while they are down: walk in and wait for them to rise.
  if (ctx.foeDown) {
    return { kind: 'approach', stopAt: heavy.reach * 0.7, frames: 24 };
  }

  // Out of range: close the distance, sometimes with a jump-in.
  if (distance > blast.reach + 24) {
    if (r < 0.18) return { kind: 'jumpIn', move: r < 0.09 ? 'heavy' : 'blast', frames: 30 };
    if (r < 0.28) return { kind: 'block', frames: 10 };
    return { kind: 'approach', stopAt: heavy.reach * 0.78, frames: 20 + Math.floor(r * 14) };
  }

  // In range: mix the three attacks with guard and spacing.
  if (r < 0.12) return { kind: 'block', frames: 12 + Math.floor(r * 30) };
  if (r < 0.2) return { kind: 'retreat', frames: 10 };
  if (r < 0.28) return { kind: 'crouch', frames: 10 };
  if (distance < light.reach * 0.85 && r < 0.6) return { kind: 'attack', move: 'light', frames: 12 };
  if (distance < heavy.reach * 0.9 && r < 0.8) return { kind: 'attack', move: 'heavy', frames: 16 };
  if (distance < blast.reach * 0.92) return { kind: 'attack', move: 'blast', frames: 20 };
  if (ctx.foeCrouching && r < 0.5) return { kind: 'attack', move: 'heavy', frames: 14 };
  return { kind: 'approach', stopAt: heavy.reach * 0.7, frames: 14 };
}

// A pad built from a plain description, for scripted scenes.
export function scriptedPad(spec) {
  const pad = emptyPad();
  for (const key of ['left', 'right', 'up', 'down', 'block']) pad[key] = !!spec[key];
  for (const attack of ATTACKS) pad.pressed[attack] = !!spec[attack];
  return pad;
}
