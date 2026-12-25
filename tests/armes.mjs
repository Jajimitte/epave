// Roquettes, arc électrique et épave relevée (0.22) : node tests/armes.mjs [dossier-captures] [combat|histoire|jeu]
// (les trois parties sont indépendantes : elles peuvent tourner en même temps)
// 1. Sans navigateur, sur le vrai combat (src/combat.js) : départ des salves, missiles qui
//    touchent toujours, dégâts de zone, cible perdue en vol, sauts de l'arc, machines, jamais
//    les rochers, nid, recharge gardée, greffes comptées, changement de galaxie.
// 2. Vaisseau de l'histoire : la piste se précise, l'objectif le débloque, une ancienne partie
//    qui avait déjà fait l'objectif le reçoit en se chargeant.
// 3. En jeu : achat des deux armes, montage sur trois emplacements, tir, captures, zéro erreur.
// Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { genererGalaxie } from '../src/galaxie.js';
import { lieu } from '../src/secteurs.js';
import { creerCombat } from '../src/combat.js';
import { statsVaisseau } from '../src/statsVaisseau.js';
import { ARMES } from '../data/armes.js';
import { ARMES_CHANTIER } from '../data/chantier.js';

const dossier = process.argv[2] || 'captures', partieVoulue = process.argv[3];
const faire = (p) => !partieVoulue || partieVoulue === p;
mkdirSync(dossier, { recursive: true });
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const proche = (a, b, e = 0.03) => Math.abs(a - b) <= e * Math.abs(b);
const { roquettes: R, arc: A } = ARMES;

// --- 1. Combat -------------------------------------------------------------------------------
const G = genererGalaxie(1063, 1);
function banc(armes, { mods = {}, rocher = null } = {}) {
  const ev = { arcs: [], roquettes: 0, impacts: 0, nid: 0 };
  const v = { x: G.depart.x, y: G.depart.y, vx: 0, vy: 0 };
  const c = creerCombat({
    vaisseau: v, stats: () => statsVaisseau({ vaisseau: { niveaux: {} } }), armes: () => armes, contamination: () => 0, multiplicateurButin: () => 1,
    mods: () => mods, rocherProche: () => rocher, rochersDetruits: new Set(),
    tirer() {}, exploser() {}, impact: (x, y, g) => { if (g === 'roquette') ev.impacts++; }, chiffre() {}, touche() {}, minerai() {}, butin: () => null,
    nidDetruit() { ev.nid++; }, vieNid() {}, chute() {}, message() {}, boss() {},
    arc: (p, n) => ev.arcs.push(p.slice(0, n).map((q) => ({ ...q }))), roquette: () => { ev.roquettes++; },
  });
  c.charger(G, null);
  c.maj(1 / 60, { peutTirer: false, ennemisActifs: false });
  c.essai.vider();
  c.essai.invulnerable = 999;
  return { c, ev, v };
}
const pas = (b, s, o = {}) => { for (let k = 0; k < Math.round(s * 60); k++) b.c.maj(1 / 60, { peutTirer: true, ennemisActifs: true, tirActif: false, tirAuto: true, ...o }); };
// Cibles immobiles et increvables (ou presque), posées où l'on veut.
function poser(b, type, points, pv = 1e6) {
  return points.map(([dx, dy]) => {
    const [id] = b.c.essai.ajouter(type, b.v.x + dx, b.v.y + dy, 1, true);
    const e = b.c.ennemis.find((x) => x.id === id);
    Object.defineProperties(e, { x: { get: () => b.v.x + dx, set() {} }, y: { get: () => b.v.y + dy, set() {} } });
    e.pv = e.pvMax = pv;
    return e;
  });
}
const perdu = (e) => e.pvMax - e.pv;
if (faire('combat')) {
  const b = banc(['roquettes', null]);
  const [e] = poser(b, 'sentinelle', [[500, 0]]);
  pas(b, 0.02 + R.ecart * (R.salve - 1) + 0.02);
  ok(b.ev.roquettes === R.salve, `roquettes : salve de ${b.ev.roquettes} (attendu ${R.salve})`);
  pas(b, 2);
  ok(b.ev.impacts === R.salve && proche(perdu(e), R.salve * R.degats), `les ${b.ev.impacts} missiles touchent : ${perdu(e)} dégâts`);
  ok(b.ev.roquettes === R.salve, 'pas de deuxième salve avant la fin de la recharge');
  pas(b, 2.4);
  ok(b.ev.roquettes === R.salve * 2, 'deuxième salve après la recharge');
}
for (const d of faire('combat') ? [90, 300, R.portee - 20] : []) {
  let n = 0;
  for (let k = 0; k < 12; k++) {
    const b = banc(['roquettes', null]);
    poser(b, 'sentinelle', [[Math.cos(k * 0.52) * d, Math.sin(k * 0.52) * d]]);
    pas(b, 3.2); n += b.ev.impacts === R.salve && b.c.missiles.every((m) => !m.actif) ? 1 : 0;
  }
  ok(n === 12, `à ${d} unités, dans douze directions, aucun missile ne se perd (${n}/12)`);
}
if (faire('combat')) {
  const b = banc(['roquettes', null]);
  const [a, z, loin] = poser(b, 'rejeton', [[400, 0], [400, R.rayon - 20], [400, R.rayon + R.dispersion + 60]]);
  pas(b, 2.4);
  ok(perdu(a) > R.degats * 2 && perdu(z) > R.degats * 2, `zone : les deux voisins encaissent (${perdu(a).toFixed(0)} et ${perdu(z).toFixed(0)})`);
  ok(perdu(loin) === 0, 'zone : celui qui est loin n’a rien');
}
if (faire('combat')) {
  const b = banc(['roquettes', null]);
  const [a, z] = poser(b, 'rejeton', [[500, 0], [500, 400]]);
  pas(b, 0.5);
  b.c.essai.frapper(a.id, 1e9); // la cible meurt, quatre missiles en vol
  pas(b, 2);
  ok(perdu(z) > 0 && b.c.missiles.every((m) => !m.actif), `cible morte en vol : ils en prennent une autre (${perdu(z).toFixed(0)} dégâts)`);
  const s = banc(['roquettes', null]);
  const [seul] = poser(s, 'rejeton', [[500, 0]]);
  pas(s, 0.5); s.c.essai.frapper(seul.id, 1e9); pas(s, R.vie + 0.2);
  ok(s.c.missiles.every((m) => !m.actif), 'plus aucune cible : ils s’éteignent, aucun missile perdu en mémoire');
}
if (faire('combat')) {
  const b = banc([null, 'arc']);
  const l = poser(b, 'rejeton', [[300, 0], [450, 0], [600, 0], [750, 0], [900, 0]]);
  pas(b, 0.05);
  ok(b.ev.arcs.length === 1 && b.ev.arcs[0].length === A.sauts + 2, `arc : une décharge, ${b.ev.arcs[0]?.length - 1} cibles`);
  ok(l.slice(0, 4).every((e, k) => proche(perdu(e), A.degats * A.perte ** k)) && perdu(l[4]) === 0, `chaque saut perd un quart : ${l.map((e) => perdu(e).toFixed(1)).join(', ')}`);
  const seul = banc(['arc']);
  const [a, z] = poser(seul, 'rejeton', [[300, 0], [300 + A.saut + 40, 0]]);
  pas(seul, 0.05);
  ok(perdu(a) > 0 && perdu(z) === 0, 'arc : trop loin, il ne saute pas');
  const s = banc(['arc']); const [m] = poser(s, 'sentinelle', [[300, 0]]); pas(s, 0.05);
  ok(proche(perdu(m), A.degats * A.machine), `contre une machine : ${perdu(m).toFixed(1)} dégâts`);
  const f = banc(['arc'], { mods: { degatsArmes: 50 } }); const [x] = poser(f, 'rejeton', [[300, 0]]); pas(f, 0.05);
  ok(proche(perdu(x), A.degats * 1.5), 'les bonus de dégâts comptent');
}
if (faire('combat')) {
  const rocher = { id: 'x', x: G.depart.x + 200, y: G.depart.y, s: 10, h: 0 };
  const b = banc(['roquettes', 'arc'], { rocher }); pas(b, 3, { tirActif: true });
  ok(!b.ev.roquettes && !b.ev.arcs.length && !b.c.cible, 'ni roquettes ni arc sur les astéroïdes');
  const l = banc(['laser', 'roquettes', 'arc'], { rocher }); pas(l, 0.2, { tirActif: true });
  ok(l.c.laser.actif && !l.ev.roquettes && !l.ev.arcs.length, 'avec le laser : lui seul mine');
}
if (faire('combat')) {
  const g = Array.from({ length: 40 }, (_, k) => genererGalaxie(2000 + k, 1)).find((x) => x.pois.some((p) => p.type === 'nid'));
  const b = banc(['roquettes', 'arc']);
  b.c.charger(g, null); b.c.essai.invulnerable = 999;
  const p = g.pois.find((q) => q.type === 'nid'); b.v.x = p.x + 400; b.v.y = p.y;
  b.c.essai.invulnerable = 999;
  let t = 0; for (; t < 60 && !b.ev.nid; t += 1) pas(b, 1, { tirActif: true });
  ok(b.ev.nid === 1, `un nid tombe aux roquettes et à l'arc (${t} s)`);
  b.c.charger(G, null);
  ok(b.c.missiles.every((m) => !m.actif), 'nouvelle galaxie : plus un missile en vol');
}

const bilan = () => { console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.'); process.exit(echecs ? 1 : 0); };
if (partieVoulue === 'combat') bilan();

// --- 2 et 3. Dans le jeu -----------------------------------------------------------------------
const PORT = partieVoulue === 'jeu' ? 8798 : 8797;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const ctx = await navigateur.newContext({ viewport: { width: 1600, height: 900 } });
const page = await ctx.newPage();
const erreurs = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) erreurs.push(m.text()); });
page.on('pageerror', (e) => erreurs.push(e.message));
await page.goto(`http://localhost:${PORT}/`);
await page.waitForFunction(() => window.EPAVE?.pret);
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.waitForFunction(() => window.EPAVE.partie.etat);
if (faire('histoire')) {
  const piste = () => page.evaluate(async () => (await import('./src/hangarVaisseaux.js')).pisteHistoire(window.EPAVE.partie.etat, 'epave'));
  const p1 = await piste();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.secteurs.gardiens = [1, 2]; }));
  const p2 = await piste();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.secteurs.objectifs.push('s3a-epave'); }));
  const p3 = await piste();
  ok(p1 === 'Un signal mènera jusqu’à lui.' && p2.includes('Les Voix de Morrow') && p3.includes('La Chambre de Kael') && p3.includes('Morrow'), `la piste se précise : « ${p1} » puis « ${p2} » puis « ${p3} »`);

  // Partie d'avant la 0.22 qui avait déjà fouillé le navire-berceau.
  await page.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.secteurs.objectifs.push('s3x-epave'); }); window.EPAVE.partie.sauverMaintenant(); });
  ok(await page.evaluate(() => !window.EPAVE.partie.etat.vaisseau.modelesPossedes.includes('epave')), 'avant rechargement : pas encore au hangar');
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForFunction(() => window.EPAVE.partie.etat);
  const mp = await page.evaluate(() => window.EPAVE.partie.etat.vaisseau.modelesPossedes);
  ok(mp.filter((x) => x === 'epave').length === 1, `ancienne partie : l'épave relevée l'attend au hangar (${mp.join(', ')})`);

  // La vraie découverte : l'épave clé fouillée, l'objectif est compté en arrivant dans la galaxie.
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.modelesPossedes = ['canonniere']; e.secteurs.objectifs = ['s3a-epave']; }));
  await page.evaluate(async () => { const { lieu } = await import('./src/secteurs.js'); const L = lieu('s3x'); window.EPAVE.partir(L.graine, L.profondeur); });
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  const LS = lieu('s3x'), graines = genererGalaxie(LS.graine, LS.profondeur).pois.map((p) => p.graine);
  const trouve = await page.evaluate((graines) => {
    const E = window.EPAVE, o = E.expedition.chapitre.objectifs().find((x) => x.id === 's3x-epave');
    if (!o) return null;
    const ex = E.partie.etat.expedition;
    ex.epaves = { ...(ex.epaves || {}), [String(graines[o.i])]: { f: 1 } };
    E.expedition.chapitre.arrivee();
    return { fait: E.partie.etat.secteurs.objectifs.includes('s3x-epave'), l: E.partie.etat.vaisseau.modelesPossedes };
  }, graines);
  ok(trouve?.fait && trouve.l.includes('epave'), `navire-berceau fouillé : l'épave relevée est à nous (${trouve?.l.join(', ')})`);
  ok(await page.waitForFunction(() => document.body.textContent.includes('Un navire se réveille'), null, { timeout: 30000 }).then(() => true, () => false), 'l’annonce « Un navire se réveille » s’affiche');
  await page.screenshot({ path: `${dossier}/armes-navire.png` });
}
if (faire('jeu')) {
  // Achat et montage. (La partie « histoire » peut laisser la fenêtre du faisceau ouverte.)
  await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await page.evaluate(() => { const E = window.EPAVE; E.partie.modifier((e) => { e.expedition = null; e.vaisseau.modelesPossedes = ['canonniere', 'epave']; Object.assign(e.ressources, { ferraille: 400, minerai: 200, donnees: 10 }); }); });
  await page.evaluate(() => window.EPAVE.ecrans.afficher('chantier', 'vaisseaux'));
  await page.locator('[data-piloter="epave"]').click();
  await page.getByRole('tab', { name: 'Armement' }).click();
  for (const id of ['roquettes', 'arc']) await page.locator(`.ch-arme [data-arme="${id}"]`).click();
  const e1 = await page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
  ok(JSON.stringify(e1.vaisseau.armes) === '["canon","roquettes","arc"]', `trois armes sur trois emplacements : ${JSON.stringify(e1.vaisseau.armes)}`);
  const du = ['roquettes', 'arc'].map((id) => ARMES_CHANTIER.find((a) => a.id === id).prix);
  ok(e1.ressources.ferraille === 400 - du[0].ferraille - du[1].ferraille && e1.ressources.donnees === 10 - du[0].donnees - du[1].donnees, `payées une fois (reste ${e1.ressources.ferraille} ferraille, ${e1.ressources.donnees} données)`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${dossier}/armes-chantier.png` });

  // En vol, contre une meute et deux Sentinelles.
  await page.evaluate(() => window.EPAVE.partir(1063, 4));
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const E = window.EPAVE.expedition, c = E.combat, v = E.etat.v || E.sonore.v;
    c.essai.vider(); c.essai.invulnerable = 999;
    c.essai.ajouter('rejeton', v.x + 420, v.y - 160, 8, true);
    c.essai.ajouter('sentinelle', v.x + 380, v.y + 190, 2, true);
    for (const e of c.ennemis) { e.pvMax *= 12; e.pv = e.pvMax; }
  });
  // Compté à chaque image, dans la page : entre deux captures, une salve peut passer inaperçue.
  await page.evaluate(() => {
    window.missilesVus = 0;
    const voir = () => { window.missilesVus = Math.max(window.missilesVus, window.EPAVE.expedition.combat.missiles.filter((m) => m.actif).length); requestAnimationFrame(voir); };
    voir();
  });
  for (let k = 0; k < 14; k++) {
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${dossier}/armes-combat-${String(k).padStart(2, '0')}.png` });
  }
  const vus = await page.evaluate(() => window.missilesVus);
  ok(vus >= 2, `en jeu : jusqu'à ${vus} missiles en vol`);
  ok(await page.evaluate(() => window.EPAVE.expedition.combat.ennemis.some((e) => e.pv < e.pvMax)), 'en jeu : les ennemis encaissent');
}
ok(erreurs.length === 0, `console sans erreur ${erreurs.slice(0, 3).join(' | ')}`);
await navigateur.close();
await serveur.fermer?.();
bilan();
