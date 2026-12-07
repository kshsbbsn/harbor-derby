// Harbor Derby — the hand-in program for this entry.
//
// It copies game/ and screenshots/ from beside this file into the output
// directory and writes /output/dossier.json with the vendored make.fun
// library. The game itself lives in game/src; this file only hands it in.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it twice with /output as the target, in a container with
// no network, and both runs must write the same bytes.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: game/ at most 993 entries and
// 48 MiB, index.html at most 1 MiB, screenshots at most 4 files of 256 KiB,
// and the dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: buildDossier refused this entry:');
    for (const line of listProblems(out)) console.error(`  ${line}`);
    console.error(`  (buildDossier stopped at: ${err.message})`);
    process.exit(1);
  }
  throw err;
}

const shotNames = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.'));
const gameCount = countEntries(join(out, 'game'));
const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
console.log(
  `Harbor Derby handed in: ${gameCount} game entries, ${shotNames.length} screenshots, dossier.json ${dossierBytes} bytes.`,
);

// ---- local problem list (what buildDossier would refuse, all at once) ----

function countEntries(dir: string): number {
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    n++;
    if (e.isDirectory()) n += countEntries(join(dir, e.name));
  }
  return n;
}

function listProblems(root: string): string[] {
  const problems: string[] = [];
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  const fmt = (n: number) => n.toLocaleString('en-US');

  // game/: plain files and directories only, within the entry and byte caps.
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const walk = (dir: string, rel: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      entries++;
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > 1000) {
        problems.push(`game/${path}: path is over 1000 bytes`);
      }
      const full = join(dir, e.name);
      const st = lstatSync(full);
      if (e.isDirectory()) walk(full, path);
      else if (e.isFile()) {
        bytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        problems.push(`game/${path}: not a plain file or directory`);
      }
    }
  };
  if (!existsSync(gameDir)) problems.push('game/ is missing');
  else walk(gameDir, '');
  if (entries > 993) problems.push(`game/ has ${fmt(entries)} entries (max 993)`);
  if (bytes > 50331648) problems.push(`game/ is ${fmt(bytes)} bytes (max 48 MiB)`);
  if (indexBytes === -1) problems.push('game/index.html is missing');
  else if (indexBytes > 1048576) problems.push(`game/index.html is ${fmt(indexBytes)} bytes (max 1 MiB)`);

  // screenshots/: 3 or 4 PNG/JPEG files, each within the size cap.
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length < 3) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
    if (shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (max 4)`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: bad file name`);
      }
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) problems.push(`screenshots/${name} is ${fmt(size)} bytes (max 256 KiB)`);
    }
  }
  return problems;
}
