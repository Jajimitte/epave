// Ce qui est arrivé aux épaves : chaque histoire se voit, se lit et se dit ; rien ne bouche le passage ; rien ne reste
// collé au décor d'après. node tests/destins.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { marche } from './marche.mjs';
import { DESTINS } from '../data/destins.js';
import { JOURNAUX, SUITES_JOURNAUX } from '../data/textesAbordage.js';
import { creerAbordage, dernierMot } from '../src/abordage.js';
import { SONS } from '../data/sons.js';
import { TEXTES_VISIERE } from '../data/visiere.js';
import { destinDe } from '../src/visiereDestins.js';
import { genererEpave } from '../src/abordageGen.js';
import { creerNiveau } from '../src/visiereNiveau.js';
import { creerRegles } from '../src/visiereRegles.js';
import { creerCerveaux } from '../src/cerveaux.js';
const PORT = Number(process.env.EPAVE_PORT || 8876); let echecs = 0;
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };

const N = 4000, compte = {}, ids = Object.keys(DESTINS), somme = ids.reduce((t, k) => t + DESTINS[k].poids, 0); for (let g = 0; g < N; g++) { const d = destinDe({ graine: g }); compte[d] = (compte[d] || 0) + 1; }
ok(ids.every((k) => Math.abs(compte[k] / N - DESTINS[k].poids / somme) < 0.04), `les histoires tombent à leur juste part ${JSON.stringify(compte)}`);
ok(destinDe({ graine: 25 }) === 'froid' && destinDe({ graine: 25, habite: {} }) === 'abandon' && destinDe({ graine: 25, destin: 'feu' }) === 'feu', 'tirée de la graine ; jamais chez les vivants ; une rencontre peut l\'imposer');
const salles = Object.keys(TEXTES_VISIERE.salles).filter((t) => t !== 'S' && t !== 'd'); ok(ids.every((k) => k === 'abandon' || (DESTINS[k].arrivee.length > 1 && DESTINS[k].ecrits.length > 4 && salles.every((t) => DESTINS[k].salles[t]?.length))), 'chaque histoire a une phrase pour chaque salle, et ses inscriptions');
{ const mots = ids.flatMap((k) => DESTINS[k].dernier), q = genererEpave(25, 1), tous = q.segments.flatMap((s) => [...s.caisses, ...(s.console ? [s.console] : [])].map((c) => c.id)), D = DESTINS[destinDe(q)].dernier;
  ok(ids.every((k) => DESTINS[k].dernier.length === 2) && new Set(mots).size === mots.length && mots.every((m) => m.length > 20 && m.length < 110), `en repartant, un dernier mot pour chaque histoire (${mots.length})`);
  ok(tous.length > 3 && dernierMot(q, new Set()) === D[0] && dernierMot(q, new Set(tous.slice(0, 2))) === D[0] && dernierMot(q, new Set(tous)) === D[1], `fouiller presque tout (${tous.length} caisses) fait comprendre ce qui s'est passé`); }
ok([17, 20, 25, 11].every((g) => { const e = genererEpave(g, 1), n = creerNiveau(e, []); return n.ecrits.length && n.ecrits.every((q) => DESTINS[n.destin].ecrits.includes(q.texte)); }), 'les murs parlent de ce qui est arrivé ici');

const niveaux = ids.flatMap((k) => (DESTINS[k].bruits || []).map(([n, , v]) => [n, SONS[n] ? SONS[n].gain + 20 * Math.log10(v) : 0, Boolean(SONS[n]?.esquive)]));
ok(ids.every((k) => k === 'abandon' || DESTINS[k].bruits.length > 3) && niveaux.every(([, g, e]) => g < -19 && g > -28 && !e), `chaque histoire a ses bruits, au loin, et la musique ne baisse pas pour eux ${JSON.stringify(niveaux.map(([n, g]) => `${n} ${g.toFixed(0)}`))}`);
// La règle de l'histoire, dans la même salle : l'allure d'une carcasse, et ce qu'elle entend de quelqu'un qui marche à 2 m, une demi-seconde.
const niv = creerNiveau(genererEpave(11, 1), []), salle = Object.values(niv.zones).find((z) => z.id[0] === 'r').cases[0], juger = (id) => {
  const C = creerCerveaux({ R: creerRegles(niv), lab: niv.lab, portes: niv.portes, alea: () => 0.5, effet: DESTINS[id].effet }), m = { type: 'carcasse', zone: niv.lab(...salle), x: salle[0], z: salle[1], state: 'dort', pos: { x: salle[0] * 4 - 1, z: salle[1] * 4 }, e: { pv: 40, pvMax: 40 } }; C.adopter(m); m.ia.eveil = 0; m.ia.rode = null;
  const allure = C.vitesse(m); for (let i = 0; i < 15; i++) C.maj(1 / 30, { x: salle[0] * 4 + 1, z: salle[1] * 4, allure: 1, doux: false, lampe: false, dx: 1, dz: 0 }, [m]); return { allure, entendu: m.ia.eveil }; };
const J = Object.fromEntries(ids.map((k) => [k, juger(k)])); ok(Math.abs(J.froid.allure / J.abandon.allure - DESTINS.froid.effet.vitesse) < 0.001, `le froid ralentit (${J.froid.allure.toFixed(2)} contre ${J.abandon.allure.toFixed(2)} m/s)`);
ok(J.abandon.entendu > 0 && J.feu.entendu < J.abandon.entendu * 0.7 && J.chair.entendu > J.abandon.entendu * 1.25, `la cendre étouffe les pas, la chair les sent (${['feu', 'abandon', 'chair'].map((k) => J[k].entendu.toFixed(3)).join(' < ')})`);
// Les journaux : dans une épave gelée, les quatre pages du froid, dans l'ordre et une seule fois, puis les autres.
{ const pages = (id, lus, n = 8) => { const vus = []; for (let g = 1; vus.length < n && g < 900; g++) { const ep = genererEpave(g, 2); ep.destin = id; const ab = creerAbordage({ epave: ep, etat: {}, persistant: { c: 0 }, stats: { pvMax: 100, batteries: 100, degats: 10, defense: 0 }, lus: [...lus, ...vus], hote: { journal() {}, chiffre() {}, tir() {}, mort() {}, entree() {}, ouvert() {}, changement() {}, chute() {}, sas() {} } });
    for (const c of ep.segments.map((x) => x.console).filter(Boolean)) vus.push(...ab.main.ouvrir('console', c).journaux); } return vus; };
  for (const id of ids) { const v = pages(id, []), n = JOURNAUX.filter((j) => j.destin === id).length; ok(v.length > 7 && new Set(v.slice(0, 8)).size === 8 && v.slice(0, n).join() === JOURNAUX.filter((j) => j.destin === id).map((j) => j.id).join() && v.slice(n, 8).every((x) => !JOURNAUX.find((j) => j.id === x).destin), `${id} : ${n ? 'ses quatre pages dans l\'ordre, puis les autres' : 'les journaux de tout le monde'} (${v.slice(0, 5).join(' ')})`); }
  { const v = pages('froid', [], 26), n = JOURNAUX.length; ok(v.length > n && new Set(v.slice(0, n)).size === n && v.every((x) => JOURNAUX.some((j) => j.id === x)), `tant qu'il reste un journal inconnu, c'est lui qu'on trouve (${n} de suite, puis des anciens)`); }
  ok(JOURNAUX.every((j) => /^[a-z0-9.-]{1,40}$/.test(j.id) && j.texte.length < 260) && new Set(JOURNAUX.map((j) => j.id)).size === JOURNAUX.length && Object.keys(SUITES_JOURNAUX).every((k) => DESTINS[k]), `${JOURNAUX.length} journaux, que la sauvegarde sait garder`); }
const serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = [];
async function visiter(liste) {
  const p = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage(), R = []; p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  for (const g of liste) {
    await p.unroute('**/src/essaiCombat.js*'); await p.route('**/src/essaiCombat.js*', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace(/epaves: \[[^\]]*\]/, `epaves: [${g}]`).replace(/destins: \[[^\]]*\]/, 'destins: [null]') }); });
    await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 });
    await p.evaluate(`window.marche = ${marche}`); R.push([g, await p.evaluate(() => {
      const vis = ESSAI.visiere; vis.image = () => {}; const v = vis.essai, D = v.monde.world.userData.destin, { P, loin, n } = marche(v), dist = (x, z) => Math.min(...P.map(([a, b]) => Math.hypot(a - x, b - z)));
      const r = { id: D.id, poses: { ...D.poses, lieux: 0 }, loin, n, fouille: v.objets.filter((h) => !h.dyn && dist(h.o.position.x, h.o.position.z) > 2).map((h) => h.pose.genre), patine: v.patine.valeur };
      const app = document.querySelector('#conseil') || v.moteur.renderer.domElement.getRootNode().getElementById('conseil'), M = v.mobs.map((q) => q.state); for (const q of v.mobs) q.state = 'mort'; for (let i = 0; i < 30 * 16; i++) v.avancer1(1 / 30); r.conseil = app.textContent;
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
for (const [g, r] of tout) ok(r.conseil === DESTINS[r.id].conseil, `épave ${g} : le joueur est prévenu (« ${r.conseil} »)`);
ok(par[25].poses.glacons > 100, `le gel a ses glaçons (${par[25].poses.glacons})`); ok(par[17].poses.impacts > 50 && par[17].poses.barricades > 0 && par[17].poses.douilles > 40 && par[17].poses.casiers > 3, `la lutte a ses impacts, ses barricades et ses douilles ${JSON.stringify(par[17].poses)}`);
ok(tout.every(([, r]) => r.apres.every((x, i) => i === 3 || !x)), 'en repartant, le décor redevient propre pour le vaisseau');
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
