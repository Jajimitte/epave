// Enregistrements de la musique (E12) : node tests/e12enregistrer.mjs [dossier] [secondes] [graine]
// Rend hors temps réel (OfflineAudioContext, même moteur que le jeu) un extrait de chaque
// situation, plus un enchaînement Phare > exploration > combat > exploration > saut, en
// fichiers WAV (16 bits, 44,1 kHz, stéréo) ; si ffmpeg est installé, aussi en MP3, avec la
// sonie intégrée (LUFS) et la crête mesurées. Rien n'est écrit dans le dépôt.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { rendre, wav } from './e12outils.mjs';

const dossier = process.argv[2] || 'enregistrements';
const secondes = Number(process.argv[3]) || 40;
const graine = Number(process.argv[4]) || 2026;
mkdirSync(dossier, { recursive: true });
const PORT = Number(process.env.EPAVE_PORT) || 8797;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const page = await (await navigateur.newContext()).newPage();
page.on('pageerror', (e) => console.log('ERREUR', e.message));
await page.goto(`http://localhost:${PORT}/tests/vide.html`);

function sonie(fichier) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', fichier, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  return String(r.stderr || '');
}

const extraits = [
  ['phare', [['phare', 0]]],
  ['exploration', [['exploration', 0]]],
  ['abordage', [['abordage', 0]]],
  ['combat', [['combat', 0]]],
  ['boss', [['boss', 0]]],
  ['crise', [['crise', 0]]],
  ['saut', [['exploration', 0], ['saut', 6]], 14],
  ['enchainement', [['phare', 0], ['exploration', 16], ['combat', 40], ['exploration', 62], ['saut', 80], ['exploration', 83]], 96],
];
for (const [nom, suite, duree = secondes] of extraits) {
  const r = await rendre(page, suite, duree, graine);
  const f = join(dossier, `e12-${nom}.wav`);
  writeFileSync(f, wav(Buffer.from(r.b64, 'base64')));
  const s = sonie(f);
  const lufs = /I:\s+(-?[\d.]+) LUFS/.exec(s.split('Summary:').pop() || '')?.[1];
  const tp = /Peak:\s+(-?[\d.]+) dBFS/.exec(s.split('Summary:').pop() || '')?.[1];
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-b:a', '160k', f.replace(/\.wav$/, '.mp3')]); } catch { /* sans ffmpeg : WAV seulement */ }
  console.log(`${nom.padEnd(13)} ${duree} s rendus en ${(r.ms / 1000).toFixed(1)} s (×${(duree * 1000 / r.ms).toFixed(0)} temps réel) · crête ${(20 * Math.log10(r.crete)).toFixed(1)} dBFS · sonie ${lufs ?? '?'} LUFS · crête vraie ${tp ?? '?'} dBFS`);
}
await navigateur.close();
serveur.close();
