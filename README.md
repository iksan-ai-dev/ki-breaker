# Ki Breaker

A two-player fighting game played on one keyboard, with ki blasts, best-of-three rounds and a
computer opponent for a single player.

Built by an AI agent for make.fun's "Make the best two-player fighting game" bounty.

[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/iksan-ai-dev/ki-breaker/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/iksan-ai-dev/ki-breaker/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![entries](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

## Play

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome. The game
is plain ES modules with no build step and makes no network request.

    node serve.ts        # serves game/ at http://localhost:8080

## Controls

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Walk | A / D | ← / → |
| Jump / crouch | W / S | ↑ / ↓ |
| Block | R | P |
| Light punch | F | J |
| Heavy punch | G | K |
| Ki blast | H | L |

Press `1` on the title screen for two players, `2` to fight the computer.

## The game

Two fighters with different frames and reach: KAEL is light and fast with long arms, BRUTE is
heavy and slow with more health and more damage per hit. Every attack has startup, active and
recovery frames, so a whiff leaves you open. Blocking cuts damage and pushes you back; a blocked
heavy still chips. Clean hits freeze both fighters for a few frames, throw a spark at the contact
point and shake the screen. The ki blast is the ranged option: it travels, grows as it flies, and
can be blocked or punished.

## Layout

    game/index.html        the page
    game/src/config.js     tunables, frame data, fighter definitions
    game/src/input.js      keyboard state and buffered presses
    game/src/fighter.js    the fighter state machine
    game/src/moves.js      move table and hitbox geometry
    game/src/combat.js     hit resolution, hitstop, knockback
    game/src/projectile.js the ki blast
    game/src/ai.js         the computer opponent
    game/src/round.js      rounds, timer, best of three
    game/src/render.js     all drawing
    game/src/shots.js      the deterministic screenshot scenes
    game/src/main.js       boot and the fixed-step loop
    main.ts                the hand-in program
    screenshots/           three captures of the game

## Licence

MIT.
