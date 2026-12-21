// Essai du prototype vue visière : node tests/visiere.mjs [dossier] [page]
// page : chemin servi depuis la racine du dépôt (par défaut prototypes/visiere/).
// Joue l'entrée dans l'Opale jusqu'à l'embuscade de la soute (temps figé, carte tactique,
// exécution d'un plan avec la fusée), puis photographie chaque salle en 1600 x 900.
// Compte les erreurs de console (les polices Google injoignables hors ligne sont ignorées).
// Three.js : comme les autres essais, EPAVE_THREE peut pointer vers le paquet three@0.160.0.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const args = process.argv.slice(2);
const dossier = args[0] || 'captures/visiere';
const page0 = args[1] || 'prototypes/visiere/';
mkdirSync(dossier, { recursive: true });
const PORT = 8797;
const serveur = await demarrerServeur(PORT);
const ADRESSE = `http://localhost:${PORT}/${page0}`;
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; return c; };
const bruit = (t) => /fonts\.(googleapis|gstatic)|GL Driver Message|GPU stall|software WebGL|ERR_TUNNEL|ERR_CONNECTION/.test(t);

const nav = await lancerNavigateur();
const erreurs = [];
async function ouvrir() {
  const ctx = await nav.newContext({ viewport: { width: 1600, height: 900 } });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !bruit(m.text())) erreurs.push(m.text()); });
  p.on('pageerror', (e) => erreurs.push('pageerror: ' + e.message));
  p.on('requestfailed', (r) => { if (!bruit(r.url())) erreurs.push('requête: ' + r.url()); });
  await p.goto(ADRESSE);
  await p.waitForFunction(() => !document.getElementById('go').disabled, null, { timeout: 60000 });
  await p.click('#skip');
  await p.waitForTimeout(400);
  return p;
}
const photo = (p, nom) => p.screenshot({ path: `${dossier}/${nom}.png` });
const S = (p, f) => p.evaluate(f);
// Un pas ou un quart de tour, attendu jusqu'au bout (le WebGL logiciel est lent).
async function pas(p, touche) {
  await p.waitForFunction(() => window.__S.mt >= 1 && Math.abs(window.__S.yaw - window.__S.yawT) < 0.02, null, { timeout: 30000 });
  await p.keyboard.press(touche);
  await p.waitForTimeout(100);
  await p.waitForFunction(() => window.__S.mt >= 1 && Math.abs(window.__S.yaw - window.__S.yawT) < 0.02, null, { timeout: 30000 });
  await p.waitForTimeout(200);
}

// 1. Partie : entrée, coursive, embuscade dans la soute.
{
  const p = await ouvrir();
  await photo(p, '0-intro');
  await p.click('#go');
  await p.waitForTimeout(1800);
  await photo(p, '1-sas');
  for (let i = 0; i < 3; i++) await pas(p, 'ArrowUp');
  const c = await S(p, () => [__S.x, __S.z]);
  ok(c[0] === 3 && c[1] === 6, `trois pas vers le nord : case ${c}`);
  await pas(p, 'ArrowLeft');
  await photo(p, '2-coursive-porte-soute');
  await p.keyboard.press('ArrowUp');
  await p.waitForSelector('#cbtbar.on', { timeout: 30000 });
  await p.waitForTimeout(300);
  await photo(p, '3-entree-embuscade');
  await p.waitForSelector('#cbt.on', { timeout: 15000 });
  await p.waitForTimeout(700);
  ok(await S(p, () => __S.paused), 'embuscade : le temps est figé');
  const txt = await p.textContent('#cpanel');
  ok(/Embuscade/.test(txt) && /tour 1/.test(txt), 'panneau tactique : Embuscade · tour 1');
  await photo(p, '4-carte-tactique');
  // Plan : fusée éclairante, puis exécuter.
  const v0 = await S(p, () => __S.visor);
  await p.click('#cpanel [data-a="fusee"]');
  await p.waitForTimeout(300);
  ok(/Fusée éclairante/.test(await p.textContent('#cpanel .plan')), 'fusée ajoutée au plan');
  await photo(p, '5-plan-fusee');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(250);
  await photo(p, '6-execution-fusee');
  await p.waitForSelector('#cbt.on', { timeout: 30000 });
  await p.waitForTimeout(500);
  const v1 = await S(p, () => __S.visor);
  ok(v1 === v0, `fusée : aucune créature aveuglée n'a frappé (visière ${v0} → ${v1})`);
  await photo(p, '7-tour-2');
  // Tour 2 : on ne fait rien, elles frappent : la visière se fissure.
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.getElementById('cbt').classList.contains('on') || !window.__S.paused && !document.getElementById('cbt').classList.contains('on') && window.__S.visor < 100, null, { timeout: 30000 });
  // on attend la fin du tour (carte tactique revenue, ou combat fini) pour photographier la visière
  await p.waitForFunction(() => document.getElementById('cbt').classList.contains('on') || window.__S.dead, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(800);
  const v2 = await S(p, () => __S.visor);
  ok(v2 < v1, `tour 2 sans réponse : la visière encaisse (${v1} → ${v2})`);
  // photo seulement : la carte tactique est masquée le temps de la capture
  await p.addStyleTag({ content: '#cbt{opacity:0!important} #app.frozen #hud{opacity:1!important}' });
  await p.waitForTimeout(400);
  await photo(p, '8-visiere-fissuree');
  await p.context().close();
}

// 2. Une photo par salle (téléportation sans déclencher d'embuscade).
{
  const p = await ouvrir();
  await p.click('#go');
  await p.waitForTimeout(1200);
  const salles = [
    ['salle-soute', 1, 7, 3], ['salle-infirmerie', 7, 4, 0], ['salle-machinerie', 7, 7, 1],
    ['salle-pont', 3, 1, 0], ['salle-quartiers', 1, 4, 0], ['salle-coursive', 3, 4, 2],
  ];
  for (const [nom, x, z, dir] of salles) {
    await p.evaluate(([x, z, dir]) => {
      const s = window.__S; s.x = x; s.z = z; s.dir = dir; s.yaw = s.yawT = -dir * Math.PI / 2;
      s.pos.set(x * 4, 0, z * 4); s.from.copy(s.pos); s.to.copy(s.pos); s.mt = 1; s.path = [];
    }, [x, z, dir]);
    await p.waitForTimeout(1500);
    await photo(p, nom);
  }
  // Images par seconde (indicatif : WebGL logiciel par défaut).
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }));
  console.log(`info images par seconde (indicatif) : ${fps.toFixed(1)}`);
  await p.context().close();
}

ok(erreurs.length === 0, `zéro erreur de console${erreurs.length ? ' : ' + erreurs.slice(0, 5).join(' | ') : ''}`);
await nav.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
