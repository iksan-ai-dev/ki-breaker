// input.js — keyboard state for two players on one keyboard. Holds the key maps, the raw
// key-down set, per-player buffered attack presses (so a press made during recovery still
// comes out), and a virtual pad the AI or a screenshot scene can drive instead of a keyboard.
//
// A key tap can begin and end between two simulation steps, so a press is latched the moment
// the key goes down and only cleared once a step has actually read it. That is what makes
// fast inputs come out when you mean them.

import { RULES } from './config.js';

// Each action lists every key that triggers it. Player 1 uses the left-hand cluster,
// player 2 the right-hand cluster; numpad and arrows are accepted where they are natural.
export const KEY_MAPS = {
  p1: {
    left: ['KeyA'],
    right: ['KeyD'],
    jump: ['KeyW'],
    crouch: ['KeyS'],
    block: ['KeyR'],
    light: ['KeyF'],
    heavy: ['KeyG'],
    blast: ['KeyH'],
  },
  p2: {
    left: ['ArrowLeft', 'Numpad4'],
    right: ['ArrowRight', 'Numpad6'],
    jump: ['ArrowUp', 'Numpad8'],
    crouch: ['ArrowDown', 'Numpad5'],
    block: ['KeyP', 'Numpad0'],
    light: ['KeyJ', 'Numpad1'],
    heavy: ['KeyK', 'Numpad2'],
    blast: ['KeyL', 'Numpad3'],
  },
};

export const ATTACKS = ['light', 'heavy', 'blast'];
// Pad field -> key-map action name. The pad calls the jump direction `up`; the key map calls it
// `jump`, because that is what the key does.
const DIRECTIONS = [
  ['left', 'left'],
  ['right', 'right'],
  ['up', 'jump'],
  ['down', 'crouch'],
  ['block', 'block'],
];

// A pad is the shape both the keyboard and the AI produce: held directions plus this frame's
// attack presses.
export function emptyPad() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    block: false,
    pressed: { light: false, heavy: false, blast: false },
  };
}

export class Input {
  constructor() {
    this.down = new Set();
    this.latched = new Set(); // keys that went down and have not been read by a step yet
    this.held = { p1: emptyPad(), p2: emptyPad() };
    this.fresh = { p1: emptyPad(), p2: emptyPad() };
    this.virtual = { p1: null, p2: null }; // set by the AI; overrides the keyboard
    this.anyKey = false;
    this.startKey = null;
    this._bound = false;
  }

  attach(target) {
    if (this._bound) return;
    this._bound = true;
    target.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.down.add(event.code);
      this.latched.add(event.code);
      this.anyKey = true;
      this.startKey = event.code;
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    });
    target.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    target.addEventListener('blur', () => {
      this.down.clear();
      this.latched.clear();
    });
  }

  // Reads the keyboard into each player's pad. A key counts as pressed when it is down now or
  // went down since the previous poll, so a tap shorter than one step is never lost.
  poll() {
    for (const who of ['p1', 'p2']) {
      const map = KEY_MAPS[who];
      const pad = emptyPad();
      const isDown = (action) => map[action].some((code) => this.down.has(code));
      const isFresh = (action) => map[action].some((code) => this.latched.has(code));
      for (const [field, action] of DIRECTIONS) pad[field] = isDown(action);
      for (const attack of ATTACKS) pad.pressed[attack] = isDown(attack) || isFresh(attack);
      this.held[who] = pad;
      this.fresh[who] = pad;
    }
    this.latched.clear();
  }

  // What a fighter should act on this frame: the virtual pad when one is set, else the keyboard.
  padFor(who) {
    const virtual = this.virtual[who];
    if (virtual) return virtual;
    return this.fresh[who];
  }

  setVirtual(who, pad) {
    this.virtual[who] = pad;
  }

  clearVirtual() {
    this.virtual.p1 = null;
    this.virtual.p2 = null;
  }

  consumeAnyKey() {
    const seen = this.anyKey;
    this.anyKey = false;
    return seen;
  }

  // True when the key went down since the last poll (used by the title screen's mode choice).
  wasPressed(code) {
    return this.latched.has(code) || this.down.has(code);
  }

  // The key that most recently started a game, so the title screen can read the mode from the
  // very press that dismissed it (poll clears the latch before step() sees it).
  takeStartKey() {
    const key = this.startKey;
    this.startKey = null;
    return key;
  }
}

// A pad built from a plain description, used by the AI and by screenshot scenes:
// { left, right, up, down, block, light, heavy, kick } with booleans.
export function padFrom(spec) {
  const pad = emptyPad();
  if (!spec) return pad;
  for (const [field] of DIRECTIONS) pad[field] = !!spec[field];
  for (const attack of ATTACKS) pad.pressed[attack] = !!spec[attack];
  return pad;
}

// Records an attack press into a player's buffer so it survives a few frames of recovery.
export function recordPress(slot, pad) {
  for (const attack of ATTACKS) {
    if (pad.pressed[attack]) {
      slot.buffer = attack;
      slot.bufferAge = 0;
      return;
    }
  }
}

export function ageBuffer(slot) {
  if (slot.buffer === null) return;
  slot.bufferAge += 1;
  if (slot.bufferAge > RULES.bufferFrames) slot.buffer = null;
}

export function takeBuffer(slot) {
  const move = slot.buffer;
  slot.buffer = null;
  slot.bufferAge = 0;
  return move;
}
