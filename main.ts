// Lantern Cartographer — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (game/index.html plus its ES
// modules; no library, no build step, no network request). This program
// copies game/ and screenshots/ from beside itself into /output — or into
// MAKEFUN_OUTPUT_DIR outside the grader — and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, held to the gate's
// caps: 160 KiB of dossier text, at most 4 screenshots of 256 KiB each,
// at most 993 entries and 48 MiB under game/, paths at most 1000 bytes.
//
// Serve locally with any static server rooted at game/, e.g.
//   python3 -m http.server 8080 --directory game
// Check the hand-in locally with:
//   mkdir -p /tmp/maze-out && MAKEFUN_OUTPUT_DIR=/tmp/maze-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryIntoOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoDir, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, gateCaps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

copyEntryIntoOutput();
writeDossier();
