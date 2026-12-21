// Essai de B4 (créatures Blender) : node tests/b4.mjs [dossier-captures]
// Ouvre prototypes/creatures/ : les trois .glb se chargent, chaque créature a ses pièces
// nommées et au plus ~15 000 sommets, la lampe suit la souris et désigne la créature visée,
// les boutons de cadrage marchent, aucune erreur dans la console. Captures PC et téléphone.
import { mkdirSync, statSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8794;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

for (const nom of ['rejeton', 'carcasse', 'sentinelle']) {
  const o = statSync(new URL(`../assets/modeles/${nom}.glb`, import.meta.url)).size;
  ok(o <= 4 * 1024 * 1024, `${nom}.glb : ${(o / 1048576).toFixed(2)} Mo (4 Mo au plus)`);
}

const erreurs = [];
const ctx = await navigateur.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
page.on('pageerror', (e) => erreurs.push(String(e)));
page.on('requestfailed', (r) => erreurs.push('requête : ' + r.url()));
await page.goto(`http://localhost:${PORT}/prototypes/creatures/`);
await page.waitForFunction(() => window.EPAVE_PRET, null, { timeout: 90000 });
const pret = await page.evaluate(() => window.EPAVE_PRET);
for (const [nom, attendu] of [['rejeton', 19], ['carcasse', 19], ['sentinelle', 12]]) {
  const c = pret[nom];
  ok(c && c.sommets <= 15500, `${nom} : ${c?.sommets} sommets dans three.js`);
  ok(c && c.pieces >= attendu, `${nom} : ${c?.pieces} nœuds nommés (au moins ${attendu} pièces)`);
}
await attendre(1500);
// la lampe vise la Carcasse (au centre, au fond) : l'étiquette doit la nommer
let nomVise = '';
for (const [x, y] of [[660, 330], [650, 360], [640, 300], [670, 390], [630, 420]]) {
  await page.mouse.move(x, y); await attendre(600);
  nomVise = await page.evaluate(() => document.getElementById('cible').classList.contains('vue') ? document.getElementById('cibleNom').textContent : '');
  if (nomVise) break;
}
ok(nomVise !== '', `la lampe désigne une créature (${nomVise || 'aucune'})`);
await page.screenshot({ path: `${dossier}/b4-pc.png` });
for (const v of ['rejeton', 'carcasse', 'sentinelle']) {
  await page.click(`nav button[data-vue="${v}"]`);
  await page.mouse.move(640, 380); await attendre(2600);
  await page.screenshot({ path: `${dossier}/b4-${v}.png` });
  ok(await page.getAttribute(`nav button[data-vue="${v}"]`, 'aria-pressed') === 'true', `cadrage ${v}`);
}
const tel = await navigateur.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
const p2 = await tel.newPage();
p2.on('console', (m) => { if (m.type() === 'error') erreurs.push('téléphone : ' + m.text()); });
p2.on('pageerror', (e) => erreurs.push('téléphone : ' + e));
await p2.goto(`http://localhost:${PORT}/prototypes/creatures/`);
await p2.waitForFunction(() => window.EPAVE_PRET, null, { timeout: 90000 });
await attendre(1500);
const taille = await p2.evaluate(() => Math.min(...[...document.querySelectorAll('nav button')].map((b) => b.getBoundingClientRect().height)));
ok(taille >= 44, `boutons de 44 px au moins sur téléphone (${taille})`);
await p2.screenshot({ path: `${dossier}/b4-telephone.png` });
ok(erreurs.length === 0, `zéro erreur dans la console${erreurs.length ? ' : ' + erreurs.join(' | ') : ''}`);
await navigateur.close(); serveur.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
