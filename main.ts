// Neon Orchard Grand Prix — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight: fail loudly here, where the maker can read it, rather than
// handing the grader an entry with no page or the wrong screenshot count.
const problems: string[] = [];
if (!existsSync(join(here, 'game', 'index.html'))) problems.push('game/index.html is missing');
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n)).sort()
  : [];
if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (want 3 or 4)`);
for (const name of shots) {
  const bytes = statSync(join(here, 'screenshots', name)).size;
  if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
}
if (problems.length) {
  console.error('Neon Orchard Grand Prix: not handed in:\n  ' + problems.join('\n  '));
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
  console.log(
    `Neon Orchard Grand Prix handed in: ${gameFiles} game entries, ` +
    `${shots.length} screenshots (${shots.join(', ')}), dossier.json ${dossier.length} bytes`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Neon Orchard Grand Prix: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
