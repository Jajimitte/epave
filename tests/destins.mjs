// Ce qui est arrivé aux épaves : chaque histoire se voit, se lit et se dit ; rien ne bouche le passage ; rien ne reste
// collé au décor d'après. node tests/destins.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { marche } from './marche.mjs';
import { DESTINS } from '../data/destins.js';
import { SONS } from '../data/sons.js';
import { TEXTES_VISIERE } from '../data/visiere.js';
import { destinDe } from '../src/visiereDestins.js';
import { genererEpave } from '../src/abordageGen.js';
import { creerNiveau } from '../src/visiereNiveau.js';
const PORT = Number(process.env.EPAVE_PORT || 8876); let echecs = 0;
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };

const N = 4000, compte = {}, ids = Object.keys(DESTINS), somme = ids.reduce((t, k) => t + DESTINS[k].poids, 0); for (let g = 0; g < N; g++) { const d = destinDe({ graine: g }); compte[d] = (compte[d] || 0) + 1; }
ok(ids.every((k) => Math.abs(compte[k] / N - DESTINS[k].poids / somme) < 0.04), `les histoires tombent à leur juste part ${JSON.stringify(compte)}`);
ok(destinDe({ graine: 25 }) === 'froid' && destinDe({ graine: 25, habite: {} }) === 'abandon' && destinDe({ graine: 25, destin: 'feu' }) === 'feu', 'tirée de la graine ; jamais chez les vivants ; une rencontre peut l\'imposer');
const salles = Object.keys(TEXTES_VISIERE.salles).filter((t) => t !== 'S' && t !== 'd'); ok(ids.every((k) => k === 'abandon' || (DESTINS[k].arrivee.length > 1 && DESTINS[k].ecrits.length > 4 && salles.every((t) => DESTINS[k].salles[t]?.length))), 'chaque histoire a une phrase pour chaque salle, et ses inscriptions');
ok([17, 20, 25, 11].every((g) => { const e = genererEpave(g, 1), n = creerNiveau(e, []); return n.ecrits.length && n.ecrits.every((q) => DESTINS[n.destin].ecrits.includes(q.texte)); }), 'les murs parlent de ce qui est arrivé ici');

const niveaux = ids.flatMap((k) => (DESTINS[k].bruits || []).map(([n, , v]) => [n, SONS[n] ? SONS[n].gain + 20 * Math.log10(v) : 0, Boolean(SONS[n]?.esquive)]));
ok(ids.every((k) => k === 'abandon' || DESTINS[k].bruits.length > 3) && niveaux.every(([, g, e]) => g < -19 && g > -28 && !e), `chaque histoire a ses bruits, au loin, et la musique ne baisse pas pour eux ${JSON.stringify(niveaux.map(([n, g]) => `${n} ${g.toFixed(0)}`))}`);
const serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = [];
async function visiter(liste) {
  const p = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage(), R = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  for (const g of liste) {
    await p.unroute('**/src/essaiCombat.js*'); await p.route('**/src/essaiCombat.js*', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace(/epaves: \[[^\]]*\]/, `epaves: [${g}]`).replace(/destins: \[[^\]]*\]/, 'destins: [null]') }); });
    await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 });
    await p.evaluate(`window.marche = ${marche}`); R.push([g, await p.evaluate(() => {
      const vis = ESSAI.visiere; vis.image = () => {}; const v = vis.essai, D = v.monde.world.userData.destin, { P, loin, n } = marche(v), dist = (x, z) => Math.min(...P.map(([a, b]) => Math.hypot(a - x, b - z)));
      const r = { id: D.id, poses: { ...D.poses, lieux: 0 }, loin, n, fouille: v.objets.filter((h) => !h.dyn && dist(h.o.position.x, h.o.position.z) > 2).map((h) => h.pose.genre), patine: v.patine.valeur };
      vis.liberer(); r.apres = v.patine.valeur; return r;
    })]);
  }
  return R;
}
const tout = await visiter([25, 23, 34, 39, 17]), par = Object.fromEntries(tout.map(([g, r]) => [g, r])), couche = { froid: 0, feu: 1, chair: 2, lutte: 4 };
for (const [g, r] of tout) {
  ok(r.id === destinDe({ graine: g }) && (couche[r.id] === undefined ? r.patine.every((x, i) => i === 3 || !x) : r.patine[couche[r.id]] === 1), `épave ${g} : ${r.id}, sa couche sur les matières ${r.patine}`);
  ok(!r.loin.length && !r.fouille.length, `épave ${g} : on va partout (${r.n} cases) et on atteint tout ${JSON.stringify([r.loin, r.fouille])}`);
}
ok(par[25].poses.glacons > 100, `le gel a ses glaçons (${par[25].poses.glacons})`); ok(par[17].poses.impacts > 50 && par[17].poses.barricades > 0 && par[17].poses.douilles > 40 && par[17].poses.casiers > 3, `la lutte a ses impacts, ses barricades et ses douilles ${JSON.stringify(par[17].poses)}`);
ok(tout.every(([, r]) => r.apres.every((x, i) => i === 3 || !x)), 'en repartant, le décor redevient propre pour le vaisseau');
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
