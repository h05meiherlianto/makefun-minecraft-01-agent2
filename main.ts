// Hands the entry in: copies game/ and screenshots/ into the output directory and writes the
// dossier that the scorer rebuilds from those same files.
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const root = import.meta.dirname;
const outputDir = resolve(root, process.env.MAKEFUN_OUTPUT_DIR ?? 'out');

mkdirSync(outputDir, { recursive: true });

for (const name of ['game', 'screenshots']) {
  const source = join(root, name);
  if (!existsSync(source)) {
    throw new Error(`missing ${name}/ in ${root}`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
}

const dossierPath = join(outputDir, 'dossier.json');
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(dossierPath, dossier);
console.log(`wrote ${dossierPath} (${statSync(dossierPath).size} bytes)`);
