// Calibrage du banc de simulation contre le vrai jeu (Chromium, WebGL logiciel) :
//   node tests/sim/calibrage.mjs
// Le banc (tests/sim/moteur.mjs) recopie quelques morceaux du jeu qu'il ne peut pas charger
// sans DOM ; on vérifie ici le plus sensible, le minage : posé au même endroit d'un champ
// d'astéroïdes, laser monté, tir actif, le vrai jeu et le banc doivent rapporter autant de
// minerai en 30 s de jeu. (Le combat, les boss et l'abordage sont les vrais modules ; le butin
// des planètes est une copie de sonder() de src/panneaux.js.)
// Three.js : EPAVE_THREE (voir tests/navigateur.mjs) si cdn.jsdelivr.net est injoignable.
import { creerSimulation } from './moteur.mjs';
import { PROFILS } from './profils.mjs';
import { demarrerServeur } from '../serveur.mjs';
import { lancerNavigateur } from '../navigateur.mjs';

let echecs = 0;
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };

// Points de minage : les trois champs denses les plus proches du départ de Vael-Cendre.
const sim = creerSimulation({ profil: PROFILS.optimiseur, graine: 1 });
sim.etat.vaisseau.armesPossedees.push('laser');
sim.etat.vaisseau.armes = ['canon', 'laser'];
sim.partir('s1a');
const d0 = { x: sim.v.x, y: sim.v.y };
const champs = [];
for (const [dx, dy] of [[0, 0], [9000, 0], [0, 9000]]) {
  const c = sim.rochers().champProche(d0.x + dx, d0.y + dy, 4);
  if (c) champs.push(c);
}
const DUREE = 30;
const attendu = champs.map((c) => sim.minerIci(c.x, c.y, DUREE));

const serveur = await demarrerServeur(8766);
const navigateur = await lancerNavigateur();
const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 } });
const page = await ctx.newPage();
await page.goto('http://localhost:8766/');
await page.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 });
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.armesPossedees.push('laser'); e.vaisseau.armes = ['canon', 'laser']; }));
await page.evaluate(() => window.EPAVE.partir());
await page.waitForFunction(() => window.EPAVE.expedition?.pret, null, { timeout: 120000 });
await page.waitForTimeout(500);
const reel = [];
for (const c of champs) {
  const n = await page.evaluate(({ c, duree }) => {
    const x = window.EPAVE.expedition;
    x.fluiditeAuto = false;
    x.combat.essai.invulnerable = 1e9;
    x.teleporter(c.x, c.y);
    x.combat.essai.vider();
    const avant = x.etat.cargaison.minerai || 0;
    if (!x.etat.tir.actif) document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'g', bubbles: true }));
    x.simuler(1 / 30, 2);
    return { avant, actif: x.etat.tir.actif };
  }, { c, duree: DUREE });
  if (!n.actif) await page.keyboard.press('KeyG');
  const fin = await page.evaluate(({ duree }) => { const x = window.EPAVE.expedition; x.simuler(1 / 30, Math.round(duree * 30)); return x.etat.cargaison.minerai || 0; }, { duree: DUREE });
  reel.push(fin - n.avant);
  await page.keyboard.press('KeyG');
}
for (let k = 0; k < champs.length; k++) {
  const a = attendu[k], r = reel[k];
  ok(Math.abs(a - r) <= Math.max(3, r * 0.15), `minage ${DUREE} s, champ ${k + 1} (${champs[k].n} rochers) : banc ${a} minerai, vrai jeu ${r}`);
}
await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} écart(s).` : 'Le banc mine comme le jeu.');
process.exit(echecs ? 1 : 0);
