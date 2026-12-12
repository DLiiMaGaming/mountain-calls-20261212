// Hand-in program (Node 22, standard library only): copies game/ and the
// screenshots to /output and writes dossier.json with make.fun's vendored
// game library, unchanged. Screenshots are real browser renders of game/;
// beside each .jpg sits a .jpg.b64 text twin so a text-only repository push
// preserves the exact bytes — when the .jpg itself is absent, this program
// decodes the twin byte for byte. Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

const shotsIn = join(here, 'screenshots');
const shotsOut = join(out, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
for (const name of readdirSync(shotsIn)) {
  if (name.endsWith('.jpg') || name.endsWith('.png')) {
    cpSync(join(shotsIn, name), join(shotsOut, name));
  } else if (name.endsWith('.b64')) {
    const target = name.slice(0, -'.b64'.length);
    if (!existsSync(join(shotsOut, target))) {
      const encoded = readFileSync(join(shotsIn, name), 'utf8').replace(/\s+/g, '');
      writeFileSync(join(shotsOut, target), Buffer.from(encoded, 'base64'));
    }
  }
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log('dossier.json written');
