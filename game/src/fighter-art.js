// fighter-art.js — the fighter's body drawn from shapes. A skeleton is built for the current
// animation state, then painted in two passes: a flat silhouette with a coloured glow so the
// body separates from the stage at thumbnail size, and a detail pass in three value levels
// (pale front limbs, mid torso, dark back limbs). Sable is tall and narrow with a swept crest
// and a trailing coat; Cinder is short and wide with slab shoulders and a low brow.

import { STAGE } from './config.js';
import { movePhase } from './moves.js';

// ---------------------------------------------------------------- skeleton

// Joint positions for the fighter's current state, local to the feet: +x forward, +y down.
export function buildSkeleton(f) {
  const def = f.def;
  const H = def.height;
  const hipH = H * def.hipY;
  const shH = H * def.shoulderY;
  const headR = def.headR;

  const t = f.anim;
  const bob = Math.sin(t * 0.09) * 2.4;
  const walk = Math.sin(t * 0.36);
  const crouch = f.state === 'crouch' ? 1 : 0;

  let hipY = -hipH + crouch * H * 0.17 + bob * 0.4;
  let shY = -shH + crouch * H * 0.21 + bob;
  let lean = 0;
  let lying = false;

  // Resting guard: a wide, planted stance so the silhouette has mass.
  let handF = { x: 50, y: shY + 44 };
  let handB = { x: 10, y: shY + 58 };
  let elbowF = { x: 38, y: shY + 22 };
  let elbowB = { x: 16, y: shY + 34 };
  let footF = { x: 56, y: 0 };
  let footB = { x: -58, y: 0 };
  let kneeF = { x: 44, y: hipY * 0.54 };
  let kneeB = { x: -44, y: hipY * 0.54 };

  if (f.state === 'walk') {
    footF = { x: 56 + walk * 30, y: -Math.max(0, walk) * 16 };
    footB = { x: -58 - walk * 30, y: -Math.max(0, -walk) * 16 };
    kneeF = { x: 44 + walk * 16, y: hipY * 0.54 };
    kneeB = { x: -44 - walk * 16, y: hipY * 0.54 };
    handF = { x: 44 - walk * 14, y: shY + 44 };
    handB = { x: 6 + walk * 14, y: shY + 58 };
    lean = 3;
  }

  if (f.state === 'jump') {
    footF = { x: 62, y: -46 };
    footB = { x: -34, y: -72 };
    kneeF = { x: 52, y: hipY * 0.6 };
    kneeB = { x: -28, y: hipY * 0.44 };
    handF = { x: 52, y: shY + 6 };
    handB = { x: -30, y: shY - 10 };
    lean = 4;
  }

  if (f.state === 'block') {
    handF = { x: 58, y: shY + 6 };
    handB = { x: 44, y: shY + 30 };
    elbowF = { x: 46, y: shY + 28 };
    elbowB = { x: 30, y: shY + 38 };
    footF = { x: 30, y: 0 };
    footB = { x: -64, y: 0 };
    kneeF = { x: 26, y: hipY * 0.54 };
    kneeB = { x: -46, y: hipY * 0.54 };
    lean = -9;
  }

  if (f.state === 'hitstun') {
    lean = -20;
    handF = { x: 4, y: shY - 22 };
    handB = { x: -34, y: shY + 2 };
    elbowF = { x: 20, y: shY + 4 };
    elbowB = { x: -8, y: shY + 18 };
    footF = { x: 10, y: 0 };
    footB = { x: -66, y: 0 };
    kneeF = { x: 6, y: hipY * 0.54 };
    kneeB = { x: -50, y: hipY * 0.54 };
  }

  if (f.state === 'knockdown') {
    // Sprawled on the back, laid out horizontally: head back, chest on the floor, legs
    // thrown forward. Drawn directly in the lying pose so nothing has to be rotated.
    lying = true;
    const ground = -def.width * 0.34;
    hipY = ground;
    shY = ground - 6;
    lean = 0;
    handF = { x: -252, y: ground - 6 };
    handB = { x: -244, y: ground - 62 };
    elbowF = { x: -196, y: ground - 14 };
    elbowB = { x: -190, y: ground - 54 };
    footF = { x: 92, y: ground - 26 };
    footB = { x: 84, y: ground - 74 };
    kneeF = { x: 34, y: ground - 52 };
    kneeB = { x: 28, y: ground - 18 };
  }

  if (f.state === 'attack' && f.move) {
    const phase = movePhase(f);
    const wind = phase === 'startup' ? f.moveFrame / Math.max(1, f.move.startup) : 1;
    const ext = phase === 'active'
      ? 1
      : phase === 'recovery'
        ? Math.max(0, 1 - (f.moveFrame - f.move.startup - f.move.active) / Math.max(1, f.move.recovery))
        : 0;
    const reach = f.move.reach;

    if (f.move.name === 'light' || f.move.name === 'heavy') {
      // Straight punch: chambered at the hip, then fired to full extension at chest height.
      const armLen = reach * 0.84;
      const chamber = phase === 'startup' ? wind : 0;
      const punchX = 22 - chamber * 24 + ext * armLen;
      const punchY = shY + 34 - ext * 8;
      handF = { x: punchX, y: punchY };
      elbowF = { x: 18 + (punchX - 18) * 0.5, y: punchY + 10 + ext * 2 };
      handB = { x: 10 - ext * 24, y: shY + 58 };
      elbowB = { x: 16 - ext * 12, y: shY + 36 };
      lean = phase === 'startup' ? -7 : 12 * ext;
      footF = { x: 46 + ext * 26, y: 0 };
      footB = { x: -56 - ext * 20, y: 0 };
      kneeF = { x: 38 + ext * 18, y: hipY * 0.54 };
      kneeB = { x: -40 - ext * 12, y: hipY * 0.54 };
    } else {
      // Kick: chamber the knee high, then snap the shin out level with the hip.
      const legLen = reach * 0.9;
      const chamber = phase === 'startup' ? Math.min(1, wind) : 0;
      const e = phase === 'startup' ? 0 : ext;
      const kneeX = 40 + e * legLen * 0.44 + chamber * 20;
      const kneeY = hipY - 46 - e * 34 + chamber * 10;
      const footX = 34 + e * legLen + chamber * 2;
      const footY = hipY + 4 + e * 4 - chamber * 44;
      footF = { x: footX, y: footY };
      kneeF = { x: kneeX, y: kneeY };
      footB = { x: -44, y: 0 };
      kneeB = { x: -34, y: hipY * 0.54 };
      lean = -16 * e - chamber * 5;
      handF = { x: 10, y: shY + 32 };
      handB = { x: -44, y: shY + 14 };
      elbowF = { x: 24, y: shY + 22 };
      elbowB = { x: -22, y: shY + 20 };
    }
    if (f.airborne) {
      handF.y -= 14;
      footF.y -= 14;
      kneeF.y -= 14;
    }
  }

  const shoulder = { x: lean, y: shY };
  const hip = { x: lean * 0.35, y: hipY };
  const head = lying
    ? { x: -H * 0.52, y: shY - headR * 0.9 }
    : { x: lean * 1.15 + 4, y: -H + headR * 1.06 + bob * 0.5 + crouch * H * 0.21 };

  return {
    H,
    headR,
    shoulder,
    hip,
    head,
    lean,
    armFront: { a: { x: shoulder.x + 10, y: shoulder.y + 10 }, b: elbowF, c: handF },
    armBack: { a: { x: shoulder.x - 10, y: shoulder.y + 12 }, b: elbowB, c: handB },
    legFront: { a: { x: hip.x + 10, y: hip.y }, b: kneeF, c: footF },
    legBack: { a: { x: hip.x - 10, y: hip.y }, b: kneeB, c: footB },
  };
}

// ---------------------------------------------------------------- painting

export function drawFighterBody(ctx, f, opts = {}) {
  const def = f.def;
  const c = def.colors;
  const sk = buildSkeleton(f);
  const flash = f.flash > 0 && f.flash % 4 < 2;

  if (!opts.noShadow) {
    const shadowW = f.state === 'knockdown' ? sk.H * 1.15 : def.width * 1.7;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(f.x, STAGE.groundY + 10, shadowW * 0.55, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.dir, 1);


  // Pass 1: a dark outline silhouette, inflated, so the body keeps a hard edge against the
  // stage even when the frame is shrunk to a thumbnail. Pass 1b adds a thin accent rim inside it.
  const rim = flash ? '#ffffff' : c.accent;
  paintBody(ctx, sk, def, { back: '#05030c', mid: '#05030c', front: '#05030c', line: '#05030c' }, true, 16);
  paintBody(ctx, sk, def, { back: rim, mid: rim, front: rim, line: rim }, true, 6);

  // Pass 2: the detailed body on top of its own glow.
  const pal = flash
    ? { back: '#ffd2d2', mid: '#ffffff', front: '#ffffff', line: '#ff9d9d' }
    : { back: c.dark, mid: c.main, front: c.light, line: c.trim };
  paintBody(ctx, sk, def, pal, false);

  if (f.blocking && f.state === 'block') drawGuard(ctx, sk);
  ctx.restore();
  return sk;
}

function paintBody(ctx, sk, def, pal, silhouette, grow = 0) {
  drawLimb(ctx, sk.legBack, def.width * 0.34, pal.back, pal.line, silhouette, grow);
  drawLimb(ctx, sk.armBack, def.width * 0.27, pal.back, pal.line, silhouette, grow);
  drawTorso(ctx, sk, def, pal, silhouette, grow);
  if (def.id === 'cinder') drawShoulders(ctx, sk, def, pal, silhouette, grow);
  drawLimb(ctx, sk.legFront, def.width * 0.36, pal.front, pal.line, silhouette, grow);
  drawHead(ctx, sk, def, pal, silhouette, grow);
  drawLimb(ctx, sk.armFront, def.width * 0.29, pal.front, pal.line, silhouette, grow);
  if (def.id === 'sable') drawCoatTail(ctx, sk, def, pal, silhouette, grow);
}

function drawLimb(ctx, limb, width, fill, line, silhouette, grow = 0) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!silhouette) {
    ctx.strokeStyle = line;
    ctx.lineWidth = width + 10;
    ctx.beginPath();
    ctx.moveTo(limb.a.x, limb.a.y);
    ctx.lineTo(limb.b.x, limb.b.y);
    ctx.lineTo(limb.c.x, limb.c.y);
    ctx.stroke();
  }
  ctx.strokeStyle = fill;
  ctx.lineWidth = width + (silhouette ? grow : 0);
  ctx.beginPath();
  ctx.moveTo(limb.a.x, limb.a.y);
  ctx.lineTo(limb.b.x, limb.b.y);
  ctx.lineTo(limb.c.x, limb.c.y);
  ctx.stroke();
  // Fist or foot.
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(limb.c.x, limb.c.y, width * 0.7 + (silhouette ? grow * 0.5 : 0), 0, Math.PI * 2);
  ctx.fill();
  if (!silhouette) {
    ctx.strokeStyle = line;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawTorso(ctx, sk, def, pal, silhouette, grow = 0) {
  const s = sk.shoulder;
  const h = sk.hip;
  const w = def.width;
  const narrow = def.id === 'sable' ? 0.46 : 0.58;

  ctx.beginPath();
  ctx.moveTo(s.x - w * narrow, s.y - 6);
  ctx.quadraticCurveTo(s.x - w * (narrow + 0.16), (s.y + h.y) / 2, h.x - w * 0.44, h.y + 6);
  ctx.lineTo(h.x + w * 0.44, h.y + 6);
  ctx.quadraticCurveTo(s.x + w * (narrow + 0.18), (s.y + h.y) / 2, s.x + w * narrow, s.y - 6);
  ctx.closePath();

  if (silhouette) {
    ctx.fillStyle = pal.mid;
    ctx.fill();
    return;
  }

  const body = ctx.createLinearGradient(s.x - w * 0.6, s.y, s.x + w * 0.6, h.y);
  body.addColorStop(0, pal.mid);
  body.addColorStop(1, pal.back);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = pal.line;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Chest stripe in the pale tone: a bright band that reads at small size.
  ctx.fillStyle = pal.front;
  ctx.beginPath();
  ctx.moveTo(s.x - w * narrow * 0.78, s.y + 16);
  ctx.lineTo(s.x + w * narrow * 0.78, s.y + 16);
  ctx.lineTo(s.x + w * 0.24, s.y + 34);
  ctx.lineTo(s.x - w * 0.24, s.y + 34);
  ctx.closePath();
  ctx.fill();

  // Belt.
  ctx.fillStyle = pal.line;
  ctx.fillRect(h.x - w * 0.48, h.y - 8, w * 0.96, 15);
  ctx.fillStyle = pal.front;
  ctx.fillRect(h.x - w * 0.14, h.y - 8, w * 0.28, 15);
}

function drawShoulders(ctx, sk, def, pal, silhouette, grow = 0) {
  // Cinder's slab shoulder pads: the widest part of the silhouette.
  const s = sk.shoulder;
  const w = def.width;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s.x + side * w * 0.3, s.y - 10);
    ctx.lineTo(s.x + side * w * 0.86, s.y - 2);
    ctx.lineTo(s.x + side * w * 0.72, s.y + 40);
    ctx.lineTo(s.x + side * w * 0.24, s.y + 30);
    ctx.closePath();
    ctx.fillStyle = pal.back;
    ctx.fill();
    if (!silhouette) {
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
  }
}

function drawCoatTail(ctx, sk, def, pal, silhouette, grow = 0) {
  // Sable's trailing coat: a long wedge off the back hip that reads as motion.
  const h = sk.hip;
  const w = def.width;
  ctx.beginPath();
  ctx.moveTo(h.x - w * 0.34, h.y - 10);
  ctx.lineTo(h.x - w * 0.7, h.y + 40);
  ctx.quadraticCurveTo(h.x - w * 1.25, h.y + 76, h.x - w * 1.05, h.y + 118);
  ctx.lineTo(h.x - w * 0.2, h.y + 46);
  ctx.closePath();
  ctx.fillStyle = pal.back;
  ctx.fill();
  if (!silhouette) {
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 6;
    ctx.stroke();
  }
}

function drawHead(ctx, sk, def, pal, silhouette, grow = 0) {
  const { x, y } = sk.head;
  const r = sk.headR;

  if (def.id === 'sable') {
    // Narrow head with a swept crest: a shark-fin profile.
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y + r * 0.35);
    ctx.quadraticCurveTo(x - r * 0.95, y - r * 1.0, x + r * 0.2, y - r * 0.95);
    ctx.lineTo(x + r * 1.7, y - r * 1.9);
    ctx.lineTo(x + r * 1.1, y - r * 0.3);
    ctx.quadraticCurveTo(x + r * 1.05, y + r * 0.95, x + r * 0.1, y + r * 0.98);
    ctx.quadraticCurveTo(x - r * 0.75, y + r * 0.98, x - r * 0.9, y + r * 0.35);
    ctx.closePath();
    ctx.fillStyle = pal.mid;
    ctx.fill();
    if (silhouette) return;
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 6;
    ctx.stroke();
    // Visor.
    ctx.fillStyle = pal.line;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.02, y - r * 0.34);
    ctx.lineTo(x + r * 1.0, y - r * 0.48);
    ctx.lineTo(x + r * 0.96, y + r * 0.0);
    ctx.lineTo(x + r * 0.02, y + r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f6ffff';
    ctx.fillRect(x + r * 0.2, y - r * 0.24, r * 0.6, r * 0.16);
  } else {
    // Wide head sunk between the shoulders, with a heavy brow.
    ctx.beginPath();
    ctx.moveTo(x - r * 1.1, y + r * 0.18);
    ctx.quadraticCurveTo(x - r * 1.15, y - r * 1.0, x + r * 0.1, y - r * 1.0);
    ctx.quadraticCurveTo(x + r * 1.2, y - r * 1.0, x + r * 1.15, y + r * 0.12);
    ctx.quadraticCurveTo(x + r * 1.1, y + r * 1.05, x, y + r * 1.05);
    ctx.quadraticCurveTo(x - r * 1.05, y + r * 1.05, x - r * 1.1, y + r * 0.18);
    ctx.closePath();
    ctx.fillStyle = pal.mid;
    ctx.fill();
    if (silhouette) return;
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 6;
    ctx.stroke();
    // Brow slab.
    ctx.fillStyle = pal.back;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.05, y - r * 0.52);
    ctx.lineTo(x + r * 1.1, y - r * 0.6);
    ctx.lineTo(x + r * 1.0, y - r * 0.02);
    ctx.lineTo(x - r * 1.0, y - r * 0.02);
    ctx.closePath();
    ctx.fill();
    // Eyes.
    ctx.fillStyle = '#fff6e2';
    ctx.fillRect(x - r * 0.66, y + r * 0.12, r * 0.46, r * 0.22);
    ctx.fillRect(x + r * 0.2, y + r * 0.12, r * 0.46, r * 0.22);
    // Jaw plate.
    ctx.fillStyle = pal.front;
    ctx.fillRect(x - r * 0.7, y + r * 0.62, r * 1.4, r * 0.26);
  }
}

function drawGuard(ctx, sk) {
  ctx.save();
  ctx.strokeStyle = 'rgba(210,250,255,0.95)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(sk.shoulder.x + 46, sk.shoulder.y + 26, 72, -Math.PI * 0.52, Math.PI * 0.52);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

// The arc a connecting limb leaves behind, drawn in the fighter's accent colour.
export function drawAttackTrail(ctx, f, sk) {
  if (!f.move) return;
  const limb = f.move.name === 'blast' ? sk.legFront : sk.armFront;
  const tip = limb.c;
  const mid = limb.b;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.dir, 1);
  const grad = ctx.createLinearGradient(mid.x - 50, mid.y, tip.x, tip.y);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, f.def.colors.accent);
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = grad;
  ctx.lineWidth = f.move.name === 'blast' ? 34 : 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mid.x - 36, mid.y + 8);
  ctx.quadraticCurveTo((mid.x + tip.x) / 2, (mid.y + tip.y) / 2 - 16, tip.x, tip.y);
  ctx.stroke();
  ctx.restore();
}
