// main.ts — hand-in entry point for the make.fun game submission.
// Runs under Node 22 with type stripping: `node main.ts`. No build step, no deps.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// Where the packaged entry lands. The harness sets MAKEFUN_OUTPUT_DIR; locally
// we fall back to /output so the same command works either way.
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Limits the platform enforces on a submission. The dossier builder validates
// everything we publish against exactly this shape.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: {
    max: 4,
    max_bytes: 262144,
  },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Directory holding this script, so relative copies work no matter what the
// current working directory is when the harness invokes us.
const here = fileURLToPath(new URL('.', import.meta.url));

// Stage the playable build: game/ is required, screenshots/ is optional.
function publish(): void {
  mkdirSync(outputRoot, { recursive: true });

  const gameSrc = join(here, 'game');
  if (!existsSync(gameSrc)) {
    throw new Error(`publish: required game directory is missing at ${gameSrc}`);
  }
  cpSync(gameSrc, join(outputRoot, 'game'), { recursive: true });

  const shotsSrc = join(here, 'screenshots');
  const shotsDst = join(outputRoot, 'screenshots');
  mkdirSync(shotsDst, { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDst, { recursive: true });
  }
}

// Ask the vendor helper to walk what we just published and emit the manifest
// the platform reads. Validation failures are expected user errors, so they get
// a readable line and a non-zero exit instead of a stack trace.
function writeDossier(): void {
  try {
    const dossier = buildDossier(outputRoot, CAPS);
    writeFileSync(join(outputRoot, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier rejected: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

publish();
writeDossier();
