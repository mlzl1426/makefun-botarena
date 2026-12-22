// BotArena entry program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into /output (or
// MAKEFUN_OUTPUT_DIR locally) and writes dossier.json via buildDossier.
// Deterministic: same inputs, same bytes, every run.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const FILES = [
  'game/index.html',
  'game/src/app.js',
  'game/src/bot-interface.js',
  'game/src/builtin-bots.js',
  'game/src/duel-engine.js',
  'game/src/duel-log.js',
  'game/src/league.js',
  'screenshots/1-arena.png',
  'screenshots/2-replay.png',
  'screenshots/3-leaderboard.png',
  'screenshots/4-version-compare.png',
];
mkdirSync(out, { recursive: true });
for (const rel of FILES) {
  const src = join(here, rel);
  if (!existsSync(src)) throw new Error(`missing entry file: ${rel}`);
  mkdirSync(join(out, rel, '..'), { recursive: true });
  cpSync(src, join(out, rel));
}
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log(`botarena: wrote ${FILES.length} files + dossier.json to ${out}`);
