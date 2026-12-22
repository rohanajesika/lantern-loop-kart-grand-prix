// Lantern Loop Grand Prix hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — index.html plus ES
// modules, no library and no network request, playable offline in desktop
// Chrome. This program copies game/ and screenshots/ from beside itself
// into /output and writes /output/dossier.json with the kit's vendored
// buildDossier, exactly the layout the gate scorer reads.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's caps for this competition: at most 4 screenshots of
// 256 KiB, at most 993 entries and 48 MiB under game/, paths of at
// most 1000 bytes, and dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  const to = join(outDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree("game");
copyTree("screenshots");

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error("Check game/ and screenshots/ against the caps in RULES.txt, then run again.");
    process.exitCode = 1;
  } else {
    throw err;
  }
}
