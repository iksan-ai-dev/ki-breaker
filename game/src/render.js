// render.js — every pixel of the game, drawn with the canvas 2D API: the night-city stage,
// both fighters as animated shape skeletons, the health bars with names and round pips, the
// round timer, the banners, the hit sparks and the screen shake. No images, no fonts, no audio.

import { SCREEN, STAGE, PALETTE, FIGHTERS, RULES } from './config.js';
import { movePhase } from './moves.js';
import { bannerState, timerText } from './round.js';
import { drawFighterBody, drawAttackTrail } from './fighter-art.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const FONT_HEAVY = '"Arial Black", "Trebuchet MS", system-ui, sans-serif';

// ---------------------------------------------------------------- entry point

export function drawScene(ctx, game) {
  ctx.save();
  ctx.clearRect(0, 0, SCREEN.width, SCREEN.height);
  if (game.screen === 'title') {
    drawStage(ctx, game);
    drawTitle(ctx, game);
    ctx.restore();
    return;
  }

  const shake = game.combat ? game.combat.shake : 0;
  const sx = shake > 0 ? Math.sin(game.frameCount * 1.7) * shake : 0;
  const sy = shake > 0 ? Math.cos(game.frameCount * 2.3) * shake * 0.6 : 0;

  ctx.save();
  ctx.translate(sx, sy);
  drawStage(ctx, game);
  drawFighters(ctx, game);
  drawProjectiles(ctx, game.projectiles);
  drawSparks(ctx, game.combat);
  ctx.restore();

  drawHud(ctx, game);
  drawBanners(ctx, game);
  if (game.match.phase === 'matchover') drawMatchOver(ctx, game);
}

// ---------------------------------------------------------------- stage

export function drawStage(ctx, game) {
  const { width, height } = SCREEN;
  const sky = ctx.createLinearGradient(0, 0, 0, STAGE.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, STAGE.groundY);

  // Low sun behind the spire.
  const sunX = 640;
  const sunY = 392;
  const glow = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 360);
  glow.addColorStop(0, 'rgba(255,180,92,0.5)');
  glow.addColorStop(0.5, 'rgba(255,120,90,0.16)');
  glow.addColorStop(1, 'rgba(255,120,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 40, width, 580);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 112, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
  ctx.fill();

  drawFarCity(ctx);
  drawSpire(ctx);
  drawMidPillars(ctx);
  drawGround(ctx);

  // Vignette so the fighters read against the backdrop.
  const vig = ctx.createRadialGradient(width / 2, height * 0.62, 300, width / 2, height * 0.62, 880);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

function drawFarCity(ctx) {
  ctx.fillStyle = PALETTE.farCity;
  const towers = [
    [0, 340, 96, 300], [76, 292, 76, 350], [140, 366, 66, 274], [196, 318, 108, 324],
    [292, 376, 86, 264], [366, 336, 66, 304], [866, 346, 76, 294], [928, 296, 96, 344],
    [1012, 366, 66, 274], [1066, 326, 86, 314], [1140, 356, 76, 284], [1204, 306, 86, 334],
  ];
  for (const [x, y, w, h] of towers) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,190,120,0.22)';
  for (const [x, y, w, h] of towers) {
    for (let wy = y + 16; wy < y + h - 12; wy += 24) {
      for (let wx = x + 10; wx < x + w - 10; wx += 20) {
        if ((wx + wy) % 7 < 3) ctx.fillRect(wx, wy, 6, 9);
      }
    }
  }
}

function drawSpire(ctx) {
  const cx = 640;
  ctx.fillStyle = PALETTE.midCity;
  ctx.beginPath();
  ctx.moveTo(cx - 110, STAGE.groundY);
  ctx.lineTo(cx - 72, 286);
  ctx.lineTo(cx - 24, 156);
  ctx.lineTo(cx, 92);
  ctx.lineTo(cx + 24, 156);
  ctx.lineTo(cx + 72, 286);
  ctx.lineTo(cx + 110, STAGE.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,110,222,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(160,110,222,0.4)';
  for (let i = 0; i < 7; i += 1) {
    const y = 216 + i * 56;
    const w = 30 + i * 10;
    ctx.fillRect(cx - w, y, w * 2, 4);
  }
  ctx.fillStyle = 'rgba(255,190,120,0.85)';
  ctx.beginPath();
  ctx.arc(cx, 106, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawMidPillars(ctx) {
  for (const side of [0, 1]) {
    const x = side === 0 ? 44 : SCREEN.width - 44;
    const w = 104;
    ctx.fillStyle = PALETTE.pillar;
    ctx.fillRect(side === 0 ? x - w : x, 110, w, STAGE.groundY - 110);
    ctx.fillStyle = PALETTE.pillarEdge;
    ctx.fillRect(side === 0 ? x - w : x, 110, 9, STAGE.groundY - 110);
    ctx.fillRect(side === 0 ? x - 11 : x + 2, 110, 9, STAGE.groundY - 110);
    ctx.fillStyle = 'rgba(122,75,208,0.45)';
    for (let y = 170; y < STAGE.groundY - 40; y += 68) {
      ctx.fillRect(side === 0 ? x - w + 20 : x + 20, y, w - 40, 10);
    }
  }
}

function drawGround(ctx) {
  const { width } = SCREEN;
  const g = ctx.createLinearGradient(0, STAGE.groundY, 0, SCREEN.height);
  g.addColorStop(0, PALETTE.groundTop);
  g.addColorStop(0.3, PALETTE.ground);
  g.addColorStop(1, '#0a0616');
  ctx.fillStyle = g;
  ctx.fillRect(0, STAGE.groundY, width, SCREEN.height - STAGE.groundY);

  ctx.strokeStyle = 'rgba(160,110,222,0.16)';
  ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i += 1) {
    ctx.beginPath();
    ctx.moveTo(640 + i * 40, STAGE.groundY);
    ctx.lineTo(640 + i * 200, SCREEN.height);
    ctx.stroke();
  }
  for (let i = 1; i <= 3; i += 1) {
    const y = STAGE.groundY + i * i * 9;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = PALETTE.groundLine;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.groundY);
  ctx.lineTo(width, STAGE.groundY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.groundY - 3);
  ctx.lineTo(width, STAGE.groundY - 3);
  ctx.stroke();
}

// ---------------------------------------------------------------- fighters

export function drawFighters(ctx, game) {
  const [a, b] = game.fighters;
  // The attacker draws last so a connecting limb is never hidden behind the body it hits.
  const order = [a, b].sort((x, y) => rank(x) - rank(y));
  for (const f of order) drawFighter(ctx, f);
}

function rank(f) {
  if (f.state === 'attack') return 2;
  if (f.state === 'knockdown') return 0;
  return 1;
}

function drawFighter(ctx, f) {
  const sk = drawFighterBody(ctx, f);
  if (f.state === 'attack' && movePhase(f) === 'active') drawAttackTrail(ctx, f, sk);
}

// ---------------------------------------------------------------- projectiles

// A ki blast: a hot core, a coloured shell and a fading trail, so it reads at a glance even
// when the sheet is shrunk to a thumbnail.
export function drawProjectiles(ctx, projectiles) {
  if (!projectiles || !projectiles.list) return;
  for (const b of projectiles.list) {
    ctx.save();
    for (let i = 0; i < b.trail.length; i += 1) {
      const t = b.trail[i];
      const k = (i + 1) / b.trail.length;
      ctx.globalAlpha = 0.10 + 0.22 * k;
      ctx.fillStyle = b.hue;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * (0.35 + 0.5 * k), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.radius * 1.7);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, b.hue);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- sparks

export function drawSparks(ctx, combat) {
  if (!combat) return;
  for (const spark of combat.sparks) {
    const t = spark.age / spark.life;
    const grow = Math.min(1, t * 4);
    const fade = 1 - t;
    const scale = spark.strength * (0.6 + grow * 0.7);
    const hot = spark.kind === 'block' ? PALETTE.sparkBlock : PALETTE.sparkHot;
    const warm = spark.kind === 'block' ? '#5fb8ff' : PALETTE.sparkWarm;

    ctx.save();
    ctx.translate(spark.x, spark.y);
    ctx.globalAlpha = Math.max(0, fade);

    const rays = spark.kind === 'ko' ? 14 : 10;
    for (let i = 0; i < rays; i += 1) {
      const ang = (i / rays) * Math.PI * 2 + spark.seed * 0.11;
      const len = (24 + ((i * 13 + spark.seed) % 20)) * scale * (0.6 + grow);
      ctx.strokeStyle = i % 2 === 0 ? hot : warm;
      ctx.lineWidth = 5 * scale * (1 - t * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 9 * scale, Math.sin(ang) * 9 * scale);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
      ctx.stroke();
    }

    const coreR = (14 + 9 * grow) * scale;
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, hot);
    g.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = warm;
    ctx.globalAlpha = Math.max(0, fade * 0.85);
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, (16 + 40 * grow) * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- hud

function drawHud(ctx, game) {
  const [a, b] = game.fighters;
  const barW = 452;
  const barH = 40;
  const top = 34;
  const leftX = 46;
  const rightX = SCREEN.width - 46 - barW;

  drawHealthBar(ctx, leftX, top, barW, barH, a, 'left', game);
  drawHealthBar(ctx, rightX, top, barW, barH, b, 'right', game);

  const cx = SCREEN.width / 2;
  ctx.fillStyle = 'rgba(10,6,18,0.92)';
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 68, top - 14, 136, 96, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = game.match.timer <= 10 ? '#ff6b6b' : PALETTE.text;
  ctx.font = `bold 62px ${FONT_HEAVY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(timerText(game.match), cx, top + 30);

  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`ROUND ${game.match.round}`, cx, top + 68);
}

function drawHealthBar(ctx, x, y, w, h, fighter, side, game) {
  const shown = fighter.healthShown ?? fighter.health;
  const ratio = Math.max(0, Math.min(1, fighter.health / fighter.def.maxHealth));
  const shownRatio = Math.max(0, Math.min(1, shown / fighter.def.maxHealth));
  const right = side === 'right';

  ctx.fillStyle = 'rgba(10,6,18,0.9)';
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#241533';
  ctx.fillRect(x, y, w, h);

  const fillFrom = (r) => (right ? x + w * (1 - r) : x);
  const fillW = (r) => w * r;

  if (shownRatio > ratio) {
    ctx.fillStyle = '#ff5c7a';
    ctx.fillRect(fillFrom(shownRatio), y, fillW(shownRatio), h);
  }

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (ratio > 0.5) {
    grad.addColorStop(0, '#9dffbc');
    grad.addColorStop(1, '#28b96a');
  } else if (ratio > 0.25) {
    grad.addColorStop(0, '#ffe07a');
    grad.addColorStop(1, '#e8a12a');
  } else {
    grad.addColorStop(0, '#ff8a8a');
    grad.addColorStop(1, '#d32f2f');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(fillFrom(ratio), y, fillW(ratio), h);

  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(fillFrom(ratio), y + 4, fillW(ratio), 9);

  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) {
    const tx = x + (w * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx, y + h);
    ctx.stroke();
  }

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = right ? 'right' : 'left';
  const nameX = right ? x + w : x;
  ctx.font = `bold 30px ${FONT_HEAVY}`;
  ctx.fillStyle = fighter.def.colors.main;
  ctx.fillText(fighter.def.name, nameX, y + h + 34);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(fighter.def.title, nameX, y + h + 56);

  const pips = RULES.roundsToWin;
  const won = fighter.side === 1 ? game.match.wins.p1 : game.match.wins.p2;
  for (let i = 0; i < pips; i += 1) {
    const px = right ? nameX - 14 - i * 30 : nameX + 14 + i * 30;
    ctx.beginPath();
    ctx.arc(px, y + h + 50, 10, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? fighter.def.colors.main : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  if (ratio <= 0.25 && fighter.health > 0) {
    ctx.globalAlpha = 0.22 + Math.sin(game.frameCount * 0.25) * 0.18;
    ctx.fillStyle = '#ff2d55';
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ---------------------------------------------------------------- banners

function drawBanners(ctx, game) {
  const state = bannerState(game.match);
  if (state.text === '') return;
  const cx = SCREEN.width / 2;
  const cy = 232;

  const tone = {
    intro: '#ffd166',
    fight: '#ffe066',
    ko: '#ff4d5e',
    time: '#7ad7ff',
    win: '#ffe066',
    none: '#ffffff',
  }[state.tone] ?? '#ffffff';

  const pulse = 1 + Math.sin(game.frameCount * 0.2) * 0.02;
  const big = state.text.length > 9 ? 104 : 156;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `bold ${big}px ${FONT_HEAVY}`;
  const textW = ctx.measureText(state.text).width;
  ctx.font = `bold 38px ${FONT_HEAVY}`;
  const subW = state.sub ? ctx.measureText(state.sub).width : 0;
  const bandW = Math.min(SCREEN.width - 60, Math.max(textW, subW) + 160);
  const bandH = big * 1.5 + (state.sub ? 76 : 0);

  // Backing band sized to the words, so the fighters beside it stay clear.
  ctx.fillStyle = 'rgba(8,4,14,0.84)';
  ctx.fillRect(-bandW / 2, -big * 0.78, bandW, bandH);
  ctx.strokeStyle = tone;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 4;
  ctx.strokeRect(-bandW / 2, -big * 0.78, bandW, bandH);
  ctx.globalAlpha = 1;

  ctx.font = `bold ${big}px ${FONT_HEAVY}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#12061c';
  ctx.strokeText(state.text, 0, 0);
  ctx.lineWidth = 8;
  ctx.strokeStyle = tone;
  ctx.strokeText(state.text, 0, 0);
  ctx.fillStyle = '#fffaf0';
  ctx.fillText(state.text, 0, 0);

  if (state.sub) {
    ctx.font = `bold 34px ${FONT_HEAVY}`;
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#12061c';
    ctx.strokeText(state.sub, 0, big * 0.72 + 26);
    ctx.fillStyle = tone;
    ctx.fillText(state.sub, 0, big * 0.72 + 26);
  }
  ctx.restore();
}

function drawMatchOver(ctx, game) {
  const m = game.match;
  const cx = SCREEN.width / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 40px ${FONT_HEAVY}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${m.wins.p1}  —  ${m.wins.p2}`, cx, 520);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('PRESS ENTER TO PLAY AGAIN', cx, 566);
  ctx.restore();
}

// ---------------------------------------------------------------- title

function drawTitle(ctx, game) {
  const cx = SCREEN.width / 2;

  ctx.fillStyle = 'rgba(8,4,16,0.68)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `bold 124px ${FONT_HEAVY}`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 20;
  ctx.strokeStyle = '#0b0413';
  ctx.strokeText('KI BREAKER', cx, 104);
  const grad = ctx.createLinearGradient(cx - 430, 50, cx + 430, 160);
  grad.addColorStop(0, '#3fe3d6');
  grad.addColorStop(0.5, '#ffe066');
  grad.addColorStop(1, '#ff8a3d');
  ctx.fillStyle = grad;
  ctx.fillText('KI BREAKER', cx, 104);

  ctx.font = `bold 25px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('TWO FIGHTERS · ONE KEYBOARD · KI BLASTS · BEST OF THREE', cx, 178);

  drawFighterCard(ctx, 54, 214, 486, 330, FIGHTERS.sable, 'PLAYER 1', [
    ['WALK', 'A  /  D'],
    ['JUMP · CROUCH', 'W  /  S'],
    ['BLOCK', 'R'],
    ['PUNCH', 'F light · G heavy'],
    ['KI BLAST', 'H'],
  ]);
  drawFighterCard(ctx, SCREEN.width - 54 - 486, 214, 486, 330, FIGHTERS.cinder, 'PLAYER 2', [
    ['WALK', '←  /  →'],
    ['JUMP · CROUCH', '↑  /  ↓'],
    ['BLOCK', 'P'],
    ['PUNCH', 'J light · K heavy'],
    ['KI BLAST', 'L'],
  ]);

  const blink = Math.sin(game.frameCount * 0.12) > -0.3;
  ctx.font = `bold 42px ${FONT_HEAVY}`;
  ctx.fillStyle = blink ? '#ffe066' : '#8a7aa8';
  ctx.fillText('PRESS  1  FOR TWO PLAYERS', cx, 600);
  ctx.fillStyle = blink ? '#3fe3d6' : '#7a6a98';
  ctx.fillText('PRESS  2  TO FIGHT THE COMPUTER', cx, 654);

  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('hold BLOCK to guard — a blocked heavy still chips · jump attacks beat crouch-block', cx, 702);
}

function drawFighterCard(ctx, x, y, w, h, def, label, rows) {
  ctx.save();
  ctx.fillStyle = 'rgba(14,8,24,0.9)';
  ctx.strokeStyle = def.colors.main;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();

  // Portrait: the fighter drawn small, facing the centre.
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x + 14, y + 14, 172, h - 28, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(x + 14, y + 14, 172, h - 28);
  const fake = {
    def,
    x: x + 104,
    y: y + h - 24,
    dir: def.id === 'sable' ? 1 : -1,
    state: 'idle',
    anim: 40,
    airborne: false,
    move: null,
    moveFrame: 0,
    blocking: false,
    flash: 0,
  };
  drawFighterPortrait(ctx, fake);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 21px ${FONT_HEAVY}`;
  ctx.fillStyle = def.colors.main;
  ctx.fillText(label, x + 206, y + 38);

  ctx.font = `bold 38px ${FONT_HEAVY}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(def.name, x + 206, y + 78);

  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(def.blurb, x + 206, y + 108);

  let rowY = y + 150;
  for (const [key, val] of rows) {
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(key, x + 206, rowY);
    ctx.font = `bold 19px ${FONT_HEAVY}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(val, x + 340, rowY);
    rowY += 34;
  }
  ctx.restore();
}

function drawFighterPortrait(ctx, f) {
  const scale = 0.72;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(scale, scale);
  // Draw at the origin: drawFighterBody positions on f.x/f.y, so give it a local stand-in.
  const local = { ...f, x: 0, y: 0 };
  drawFighterBody(ctx, local, { noShadow: true });
  ctx.restore();
}
