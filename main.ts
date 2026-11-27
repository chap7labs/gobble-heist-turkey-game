import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function syncDirectory(srcDir: string, dstDir: string): void {
  rmSync(dstDir, { recursive: true, force: true });
  if (!existsSync(srcDir)) {
    throw new Error(`Missing required source directory: ${srcDir}`);
  }
  mkdirSync(dstDir, { recursive: true });
  cpSync(srcDir, dstDir, { recursive: true, force: true });
}

function run(): void {
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

  if (outDir === resolve(repoDir)) {
    throw new Error('MAKEFUN_OUTPUT_DIR must not point to the repository root.');
  }

  const dossierPath = join(outDir, 'dossier.json');
  mkdirSync(outDir, { recursive: true });
  rmSync(dossierPath, { force: true });

  syncDirectory(join(repoDir, 'game'), join(outDir, 'game'));
  syncDirectory(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));

  const dossierBytes = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(dossierPath, dossierBytes);
}

run();
