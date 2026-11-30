// moves.js — the move table and the geometry it implies. Turns a fighter plus a move name
// into frame data, and turns a fighter's current state into a hitbox (only while the move is
// in its active frames) and a hurtbox (always). Reach and recovery live in config.js; this
// file is what makes them mean something on screen.

import { MOVE_DATA, BODY, RULES } from './config.js';

// Vertical band of each move's hitbox, as fractions of the fighter's standing height measured
// up from the feet: `bottom` is where the box starts, `band` how tall it is.
const HITBOX_BAND = {
  light: { bottom: 0.50, band: 0.20 },
  heavy: { bottom: 0.44, band: 0.26 },
  blast: { bottom: 0.26, band: 0.24 },
};

// A jumping attack swings the same box down and forward, where the opponent's body is.
const AIR_BAND = { bottom: 0.02, band: 0.34 };

export function moveData(fighterId, moveName) {
  const table = MOVE_DATA[fighterId];
  if (!table) return null;
  return table[moveName] ?? null;
}

export function moveTotal(move) {
  return move.startup + move.active + move.recovery;
}

// Which part of the move is running: 'startup', 'active', 'recovery', or null when not attacking.
export function movePhase(fighter) {
  if (!fighter.move) return null;
  const move = fighter.move;
  if (fighter.moveFrame < move.startup) return 'startup';
  if (fighter.moveFrame < move.startup + move.active) return 'active';
  if (fighter.moveFrame < moveTotal(move)) return 'recovery';
  return null;
}

export function moveProgress(fighter) {
  if (!fighter.move) return 0;
  return Math.min(1, fighter.moveFrame / moveTotal(fighter.move));
}

// The body's current height, which crouching and knockdown change.
export function bodyHeight(fighter) {
  const base = fighter.def.height;
  if (fighter.state === 'knockdown') return base * RULES.knockdownScale;
  if (fighter.state === 'crouch') return base * RULES.crouchScale;
  return base;
}

export function bodyWidth(fighter) {
  if (fighter.state === 'knockdown') return fighter.def.height * 0.78;
  return fighter.def.width;
}

// The hurtbox: a box around the body from the feet up, always present.
export function hurtbox(fighter) {
  const w = bodyWidth(fighter);
  const h = bodyHeight(fighter);
  return { x: fighter.x - w / 2, y: fighter.y - h, w, h };
}

// The pushbox: a narrow box at the feet so fighters cannot walk through each other.
export function pushbox(fighter) {
  const w = fighter.def.width * 0.62;
  const h = Math.min(70, bodyHeight(fighter) * 0.4);
  return { x: fighter.x - w / 2, y: fighter.y - h, w, h };
}

// The hitbox, or null when the move is not in its active frames.
export function hitbox(fighter) {
  if (movePhase(fighter) !== 'active') return null;
  const move = fighter.move;
  const def = fighter.def;
  const band = fighter.airborne ? AIR_BAND : HITBOX_BAND[move.name] ?? HITBOX_BAND.light;
  const h = def.height * band.band;
  const bottom = fighter.y - def.height * band.bottom;
  const w = move.reach;
  const x = fighter.dir > 0 ? fighter.x + def.width * 0.18 : fighter.x - def.width * 0.18 - w;
  return { x, y: bottom - h, w, h };
}

// Where the hit lands, for the spark: the leading edge of the hitbox at mid height.
export function contactPoint(fighter, box) {
  const x = fighter.dir > 0 ? box.x + box.w : box.x;
  return { x, y: box.y + box.h * 0.5 };
}

// Reach in pixels from the fighter's centre, as the title screen's move list states it.
export function reachOf(fighterId, moveName) {
  const move = moveData(fighterId, moveName);
  return move ? move.reach : 0;
}

export function framesOf(fighterId, moveName) {
  const move = moveData(fighterId, moveName);
  if (!move) return '';
  return `${move.startup}/${move.active}/${move.recovery}`;
}

// A short line per move for the title screen: what it costs and what it reaches.
export function moveSummary(fighterId) {
  const def = BODY[fighterId];
  return ['light', 'heavy', 'blast'].map((name) => {
    const move = moveData(fighterId, name);
    return {
      name: name.toUpperCase(),
      reach: move.reach,
      damage: move.damage,
      frames: `${move.startup}/${move.active}/${move.recovery}`,
      height: def.height,
    };
  });
}
