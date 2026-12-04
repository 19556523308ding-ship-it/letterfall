// Hand-in program for the LETTERFALL entry.
//
// Running `node main.ts` stages a clean copy of the game and its
// screenshots into the output directory, then asks the vendored
// make.fun library to describe that staged copy and saves the
// resulting dossier alongside it.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is wherever this file lives, so the program
// works no matter which directory Node was launched from.
const repoRoot = dirname(fileURLToPath(import.meta.url));

// Staging area: an explicit override wins, otherwise the platform
// default.
const requestedOutput = process.env.MAKEFUN_OUTPUT_DIR;
const outputRoot = requestedOutput ? resolve(requestedOutput) : '/output';

mkdirSync(outputRoot, { recursive: true });

// Replace any earlier staging of the two payload folders so stale
// files from a previous run can never leak into the dossier.
for (const folderName of ['game', 'screenshots']) {
  const stagedPath = join(outputRoot, folderName);
  rmSync(stagedPath, { recursive: true, force: true });
  cpSync(join(repoRoot, folderName), stagedPath, { recursive: true });
}

// Caps for the dossier, as documented in the vendored library's
// header. The bytes come back ready to write: store them untouched.
const dossierBytes = buildDossier(outputRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outputRoot, 'dossier.json'), dossierBytes);
