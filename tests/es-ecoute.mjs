// Écoute de l'étape ES : node tests/es-ecoute.mjs [dossier] [secondes] [--wav] [--part=1/4] (un morceau de l'essai,
// à lancer à côté des autres avec un dossier et un EPAVE_PORT différents)
// Rend hors temps réel (OfflineAudioContext, mêmes moteurs que le jeu) chaque situation
// musicale, un enchaînement de situations, puis, si src/sons.js existe, chaque bruitage joué
// à son rythme de jeu (le canon en tir automatique continu, les pas d'une marche...).
// Analyse chaque extrait (tests/esoutils.mjs : crêtes, craquements, saturation, sonie, aigus
// agressifs, notes nues, trous de silence) et écrit ecoute.json et ecoute.md dans le
// dossier ; avec --wav, aussi les fichiers WAV (16 bits, 44,1 kHz, stéréo). Rien n'est écrit
// dans le dépôt (le dossier par défaut, captures/, est ignoré par git).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { rendre, wav } from './e12outils.mjs';
import { analyser, alertes } from './esoutils.mjs';

const args = process.argv.slice(2);
const libres = args.filter((a) => !a.startsWith('--'));
const dossier = libres[0] || 'captures/ecoute';
const secondes = Number(libres[1]) || 30;
const avecWav = args.includes('--wav');
const [part, parts] = (args.find((a) => a.startsWith('--part='))?.slice(7) || '1/1').split('/').map(Number);
let rang = 0; const mien = () => rang++ % parts === part - 1;
mkdirSync(dossier, { recursive: true });
const PORT = Number(process.env.EPAVE_PORT) || 8799;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const page = await (await navigateur.newContext()).newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(`http://localhost:${PORT}/tests/vide.html`);

const resultats = [];
function noter(genre, nom, b64, ms) {
  const pcm = Buffer.from(b64, 'base64');
  const a = analyser(pcm);
  const l = alertes(a, { musique: genre === 'musique' });
  resultats.push({ genre, nom, ...a, alertes: l, rendu: Math.round(ms) });
  if (avecWav) writeFileSync(join(dossier, `${genre}-${nom}.wav`), wav(pcm));
  console.log(`${genre.padEnd(8)} ${nom.padEnd(20)} crête ${String(a.creteDb).padStart(6)} · RMS ${String(a.rmsDb).padStart(6)} · facteur ${String(a.crete).padStart(5)} · aigus ${String(a.aigus).padStart(5)} % · clics ${a.clics}${l.length ? `  ⚠ ${l.join(', ')}` : ''}`);
}

// --- Musique -------------------------------------------------------------------------------
const situations = ['phare', 'exploration', 'abordage', 'combat', 'boss', 'crise'];
for (const s of situations) {
  if (!mien()) continue;
  const r = await rendre(page, [[s, 0]], secondes, 2026);
  noter('musique', s, r.b64, r.ms);
}
if (mien()) {
  const r = await rendre(page, [['exploration', 0], ['saut', 6]], 14, 2026);
  noter('musique', 'saut', r.b64, r.ms);
  const e = await rendre(page, [['phare', 0], ['exploration', 14], ['combat', 32], ['exploration', 50], ['boss', 62], ['exploration', 80], ['saut', 92], ['exploration', 95]], 108, 2026);
  noter('musique', 'enchainement', e.b64, e.ms);
}

// --- Bruitages (src/sons.js, étape ES) -------------------------------------------------------
const sons = await page.evaluate(async () => {
  try { const m = await import('/tests/es-page.js'); return Object.keys(m.SCENARIOS_ECOUTE); } catch { return null; }
});
if (!sons) console.log('bruitages : aucun (src/sons.js absent : le jeu n\'a que sa musique)');
else {
  for (const nom of sons) {
    if (!mien()) continue;
    const r = await page.evaluate(async ({ nom, secondes }) => {
      const { rendreEcoute } = await import('/tests/es-page.js');
      return rendreEcoute(nom, secondes);
    }, { nom, secondes });
    noter('bruitage', nom, r.b64, r.ms);
  }
}

writeFileSync(join(dossier, 'ecoute.json'), JSON.stringify(resultats, null, 1));
const lignes = ['| Extrait | Crête (dBFS) | RMS (dBFS) | Facteur de crête (dB) | Aigus 2,5–7 kHz | Clics | Ce qui accroche |', '|---|---|---|---|---|---|---|'];
for (const r of resultats) lignes.push(`| ${r.genre} · ${r.nom} | ${r.creteDb} | ${r.rmsDb} | ${r.crete} | ${r.aigus} % | ${r.clics} | ${r.alertes.join(', ') || '—'} |`);
writeFileSync(join(dossier, 'ecoute.md'), `${lignes.join('\n')}\n`);
if (erreurs.length) console.log('ERREURS', erreurs.slice(0, 5));
await navigateur.close();
serveur.close();
