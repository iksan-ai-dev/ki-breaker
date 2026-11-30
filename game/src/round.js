// round.js — the match clock and the round flow: the intro countdown, the 60-second timer,
// the K.O. and TIME UP endings, round wins, and best-of-three. It also owns the text of the
// banners the renderer draws, so the rule and its announcement cannot drift apart.

import { RULES } from './config.js';

export function createMatch(mode) {
  return {
    mode, // 'versus' | 'cpu'
    round: 1,
    wins: { p1: 0, p2: 0 },
    phase: 'intro', // intro | fight | ko | timeup | matchover
    phaseFrame: 0,
    timer: RULES.roundSeconds,
    banner: '',
    subBanner: '',
    roundWinner: null, // 1 | 2 | 0 (draw) | null
    matchWinner: null,
    fightFlash: 0,
  };
}

export function startRound(match) {
  match.phase = 'intro';
  match.phaseFrame = 0;
  match.timer = RULES.roundSeconds;
  match.roundWinner = null;
  match.banner = `ROUND ${match.round}`;
  match.subBanner = '';
  match.fightFlash = 0;
}

// Advances the clock. `fighters` is [p1, p2]; the timer only runs while both are live.
export function updateMatch(match, fighters) {
  match.phaseFrame += 1;
  if (match.fightFlash > 0) match.fightFlash -= 1;

  if (match.phase === 'intro') {
    const elapsed = match.phaseFrame;
    if (elapsed < 60) {
      match.banner = `ROUND ${match.round}`;
      match.subBanner = '';
    } else if (elapsed < RULES.introFrames) {
      const count = 3 - Math.floor((elapsed - 60) / 40);
      match.banner = String(Math.max(1, count));
      match.subBanner = 'GET READY';
    } else {
      match.phase = 'fight';
      match.phaseFrame = 0;
      match.banner = 'FIGHT!';
      match.subBanner = '';
      match.fightFlash = RULES.fightFlashFrames;
    }
    return;
  }

  if (match.phase === 'fight') {
    const frozen = fighters.some((f) => f.hitstop > 0);
    if (!frozen) match.timer = Math.max(0, match.timer - 1 / 60);
    if (match.fightFlash > 0) match.banner = 'FIGHT!';
    else match.banner = '';

    const dead = fighters.filter((f) => f.health <= 0);
    if (dead.length > 0) {
      const winner = dead.length === 2 ? 0 : dead[0] === fighters[0] ? 2 : 1;
      endRound(match, winner, 'ko');
      return;
    }
    if (match.timer <= 0) {
      const [a, b] = fighters;
      const winner = a.health === b.health ? 0 : a.health > b.health ? 1 : 2;
      endRound(match, winner, 'timeup');
    }
    return;
  }

  if (match.phase === 'ko' || match.phase === 'timeup') {
    const hold = match.phase === 'ko' ? RULES.koHoldFrames : RULES.timeUpHoldFrames;
    // The winner settles into an idle stance while the banner holds.
    if (match.phaseFrame === 1) {
      for (const f of fighters) {
        if (!f.ko && f.state === 'attack') {
          f.move = null;
          f.moveFrame = 0;
          f.state = f.airborne ? 'jump' : 'idle';
          f.stateFrame = 0;
        }
      }
    }
    if (match.phaseFrame >= hold) {
      if (match.wins.p1 >= RULES.roundsToWin || match.wins.p2 >= RULES.roundsToWin) {
        match.phase = 'matchover';
        match.phaseFrame = 0;
        match.matchWinner = match.wins.p1 > match.wins.p2 ? 1 : 2;
        match.banner = winnerName(match, match.matchWinner);
        match.subBanner = 'PRESS ENTER FOR A NEW MATCH';
      } else {
        match.round += 1;
        startRound(match);
      }
    }
  }
}

function endRound(match, winner, how) {
  match.phase = how;
  match.phaseFrame = 0;
  match.roundWinner = winner;
  if (winner === 1) match.wins.p1 += 1;
  if (winner === 2) match.wins.p2 += 1;
  if (how === 'ko') {
    match.banner = 'K.O.';
    match.subBanner = winner === 0 ? 'DOUBLE DOWN' : `${nameOf(match, winner)} TAKES THE ROUND`;
  } else {
    match.banner = 'TIME UP';
    match.subBanner = winner === 0 ? 'DRAW ROUND' : `${nameOf(match, winner)} TAKES THE ROUND`;
  }
}

export function nameOf(match, side) {
  if (side === 1) return 'SABLE';
  if (side === 2) return match.mode === 'cpu' ? 'CINDER' : 'CINDER';
  return '';
}

export function winnerName(match, side) {
  if (side === 1) return 'PLAYER 1 WINS';
  if (side === 2) return match.mode === 'cpu' ? 'COMPUTER WINS' : 'PLAYER 2 WINS';
  return 'DRAW';
}

export function timerText(match) {
  const seconds = Math.ceil(match.timer);
  return String(Math.max(0, seconds)).padStart(2, '0');
}

// The banner the renderer should show right now, and how loud it is (0..1).
export function bannerState(match) {
  if (match.phase === 'matchover') {
    return { text: match.banner, sub: match.subBanner, size: 'big', tone: 'win' };
  }
  if (match.phase === 'ko') {
    return { text: match.banner, sub: match.subBanner, size: 'big', tone: 'ko' };
  }
  if (match.phase === 'timeup') {
    return { text: match.banner, sub: match.subBanner, size: 'big', tone: 'time' };
  }
  if (match.phase === 'intro') {
    return { text: match.banner, sub: match.subBanner, size: 'big', tone: 'intro' };
  }
  if (match.fightFlash > 0) {
    return { text: match.banner, sub: '', size: 'big', tone: 'fight' };
  }
  return { text: '', sub: '', size: 'none', tone: 'none' };
}
