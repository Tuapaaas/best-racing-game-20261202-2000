// Cinder Coast Grand Prix — the hand-in program (Node 22, standard library only).
//
// This program takes the entry that sits beside it — game/ (the playable static
// files) and screenshots/ (four renders of the game) — and hands it in: it copies
// both trees into the output directory and writes /output/dossier.json with the
// vendored make.fun library, so the judge can read the game from the dossier.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output directory itself is never removed: when it already holds files from
// an earlier run, only its contents are emptied first, entry by entry.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the gate scores against: the dossier text cap shapes the bytes, the
// rest refuse anything the scorer would refuse, so a local run fails the same
// way the grader would.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Empty a directory's contents without removing the directory itself: the
 * grader mounts /output, so deleting the mount point would fail. Each entry
 * (file, directory or link) is removed on its own.
 */
function emptyContents(dir: string): void {
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/** Copy one tree beside this file into the output directory, when it exists. */
function copyTree(name: 'game' | 'screenshots'): void {
  const from = join(repoRoot, name);
  if (!existsSync(from) || !lstatSync(from).isDirectory()) return;
  cpSync(from, join(outputDir, name), { recursive: true });
}

/** How many files a copied tree holds, for the run's summary line. */
function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) total += countFiles(join(dir, entry.name));
    else if (entry.isFile()) total += 1;
  }
  return total;
}

mkdirSync(outputDir, { recursive: true });
emptyContents(outputDir);
copyTree('game');
copyTree('screenshots');
console.log(`Cinder Coast Grand Prix: copied ${countFiles(join(outputDir, 'game'))} game files and ${countFiles(join(outputDir, 'screenshots'))} screenshots to ${outputDir}`);

try {
  const dossier = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Cinder Coast Grand Prix: wrote ${outputDir}/dossier.json (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written in ${outputDir}: ${err.message}`);
  process.exitCode = 1;
}
