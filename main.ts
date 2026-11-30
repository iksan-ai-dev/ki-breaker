// Ki Breaker — hand-in program (Node 22, standard library only).
//
// The game itself is the static tree under game/: an index.html plus ES modules, no build
// step, no library, no network. This program's only job is to publish that tree and the
// screenshots beside it into the output directory, then write dossier.json — the summary the
// judge reads — using the kit's vendored buildDossier.
//
//   node main.ts                          writes /output (the grader's mount)
//   MAKEFUN_OUTPUT_DIR=out node main.ts   writes ./out instead, for a local check

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, copied from the kit so a local run refuses exactly what the grader would.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copies game/ and screenshots/ beside this file into the output directory. The game tree is
// required; screenshots/ is created even when empty so buildDossier reports the real problem
// rather than a missing directory.
function publish(): void {
  mkdirSync(outputRoot, { recursive: true });

  const gameSource = join(repoRoot, 'game');
  if (!existsSync(gameSource)) {
    throw new Error(`no game/ directory beside main.ts at ${repoRoot}`);
  }
  cpSync(gameSource, join(outputRoot, 'game'), { recursive: true });

  const shotsTarget = join(outputRoot, 'screenshots');
  mkdirSync(shotsTarget, { recursive: true });
  const shotsSource = join(repoRoot, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, shotsTarget, { recursive: true });
  }
}

// Writes dossier.json from what was just published. buildDossier throws DossierError with the
// first rule the entry breaks; print it and fail the run rather than shipping a stale file.
function writeDossier(): void {
  const target = join(outputRoot, 'dossier.json');
  try {
    writeFileSync(target, buildDossier(outputRoot, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    process.exitCode = 1;
  }
}

publish();
writeDossier();
