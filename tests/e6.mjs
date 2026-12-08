// Essai de l'étape E6 « greffes » : node tests/e6.mjs [dossier-captures]
// 1. Données et tirage (Node) : 24 greffes, quatre catégories, raretés, synergies ; tirage à
//    graine (3 greffes distinctes, jamais une greffe tenue), raretés selon la profondeur et
//    l'origine, bonus aux combos ; sommes des modificateurs, statsVaisseau, validation.
// 2. Effets réels mesurés sur le combat (Node, src/combat.js avec un hôte d'essai) : dégâts
//    des armes, percuteur, premier sang, élan, dernier souffle, laser, explosion à la mort et
//    son combo, épines, onde du bouclier, sangsue, recycleur après un minage, ossature, dégâts
//    reçus, essaim vaincu signalé une seule fois.
// 3. En jeu (Chromium, 1366 x 768 et 1920 x 1080) : choix après un essaim vaincu, un nid
//    détruit et une épave fouillée ; cartes, combo signalé, touches 1 à 3, clics frénétiques,
//    Échap puis réouverture ; console (icônes, infobulle, combos) ; effets en jeu (coque,
//    vitesse) ; rechargement (greffes et choix en attente gardés) ; perte au retour et à la
//    chute, rappel au bilan ; Labo ; migration d'une sauvegarde version 12 ; fluidité.
// Captures : choix, console. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { GREFFES, SYNERGIES, CATEGORIES, TIRAGE } from '../data/greffes.js';
import { tirer, synergies, comboAvec, modsGreffes, effetsGreffes, validerGreffes } from '../src/greffes.js';
import { modificateurs } from '../src/modificateurs.js';
import { statsVaisseau } from '../src/statsVaisseau.js';
import { creerCombat } from '../src/combat.js';
import { genererGalaxie } from '../src/galaxie.js';
import { ENNEMIS, DEFENSE } from '../data/ennemis.js';
import { ARMES } from '../data/armes.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const proche = (a, b, tol = 0.02) => Math.abs(a - b) <= Math.abs(b) * tol + 1e-6;
const s2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '-');

// --- 1. Données et tirage ------------------------------------------------------------------
{
  ok(GREFFES.length === 24 && new Set(GREFFES.map((g) => g.id)).size === 24, `24 greffes aux identifiants uniques`);
  ok(CATEGORIES.every((c) => GREFFES.filter((g) => g.categorie === c.id).length === 6), `quatre catégories de 6 (${CATEGORIES.map((c) => c.nom).join(', ')})`);
  const n = (r) => GREFFES.filter((g) => g.rarete === r).length;
  ok(n('commune') === 12 && n('rare') === 8 && n('etrange') === 4, `raretés : ${n('commune')} communes, ${n('rare')} rares, ${n('etrange')} étranges`);
  ok(GREFFES.every((g) => g.nom && g.effet && g.recit && g.icone && (g.mods || g.effets)), `chaque greffe a un nom, un effet chiffré, un récit et une icône`);
  ok(SYNERGIES.length >= 6 && SYNERGIES.every((s) => s.greffes.length === 2 && s.greffes.every((id) => GREFFES.some((g) => g.id === id)) && (s.mods || s.effets)), `${SYNERGIES.length} synergies valides`);

  const a = tirer(42, [], 1, 'essaim'), b = tirer(42, [], 1, 'essaim');
  ok(a.length === 3 && new Set(a).size === 3 && a.join() === b.join(), `tirage : 3 greffes distinctes, même graine = même tirage (${a.join(', ')})`);
  const tenues = GREFFES.slice(0, 22).map((g) => g.id);
  const reste = tirer(7, tenues, 1, 'nid');
  ok(reste.length === 2 && reste.every((id) => !tenues.includes(id)), `tirage : jamais une greffe tenue (2 restantes : ${reste.join(', ')})`);
  ok(tirer(7, GREFFES.map((g) => g.id)).length === 0, `tirage : toutes tenues, rien à proposer`);
  const part = (prof, origine) => {
    const c = { commune: 0, rare: 0, etrange: 0 };
    for (let i = 1; i <= 3000; i++) for (const id of tirer(i * 7919, [], prof, origine)) c[GREFFES.find((g) => g.id === id).rarete]++;
    const t = c.commune + c.rare + c.etrange;
    return { commune: c.commune / t, rare: c.rare / t, etrange: c.etrange / t };
  };
  const p1 = part(1, 'essaim'), p15 = part(15, 'essaim'), pb = part(1, 'boss');
  ok(p1.commune > p1.rare && p1.rare > p1.etrange && p1.etrange > 0.02, `raretés au palier 1 : ${s2(p1.commune)} / ${s2(p1.rare)} / ${s2(p1.etrange)}`);
  ok(p15.rare + p15.etrange > p1.rare + p1.etrange + 0.08, `plus de rares en profondeur : ${s2(p15.rare + p15.etrange)} au palier 15 contre ${s2(p1.rare + p1.etrange)}`);
  ok(pb.rare + pb.etrange > p1.rare + p1.etrange + 0.08, `plus de rares après un boss : ${s2(pb.rare + pb.etrange)}`);
  let avec = 0, sans = 0;
  for (let i = 1; i <= 3000; i++) { if (tirer(i * 31, ['charge-volatile']).includes('percuteur')) avec++; if (tirer(i * 31, ['filtres']).includes('percuteur')) sans++; }
  ok(avec > sans * 1.4, `bonus aux combos : le percuteur sort ${avec} fois avec la charge volatile, ${sans} sans`);

  const l = ['charge-volatile', 'percuteur', 'canons-chauffes'];
  const m = modsGreffes(l), f = effetsGreffes(l);
  ok(synergies(l).map((s) => s.id).join() === 'reaction', `synergie active : Réaction en chaîne`);
  ok(f.explosionDegats === 22 && f.explosionRayon === 270 && f.critique === 15 && m.degatsArmes === 15, `effets cumulés avec le combo : explosion ${f.explosionDegats} dégâts sur ${f.explosionRayon}, critique ${f.critique} %`);
  ok(modsGreffes(l) === m && effetsGreffes(l) === f, `totaux gardés tant que la liste ne change pas (rien recréé à chaque image)`);
  ok(comboAvec('percuteur', ['charge-volatile'])?.id === 'reaction' && !comboAvec('percuteur', ['filtres']), `comboAvec signale le combo possible`);
  const etat = { vaisseau: { niveaux: {} }, expedition: { greffes: ['blindage', 'pacte', 'bobines', 'oeil-du-vide'] } };
  const mm = modificateurs(etat);
  ok(mm.coqueMax === 5 && mm.butin === 45 && mm.bouclierMax === -20, `source « greffes » des modificateurs : coque +${mm.coqueMax}, butin +${mm.butin}, bouclier ${mm.bouclierMax}`);
  const s0 = statsVaisseau({ vaisseau: { niveaux: {} } }), sg = statsVaisseau(etat);
  ok(sg.coqueMax === Math.round(s0.coqueMax * 1.05) && sg.bouclierMax === Math.round(s0.bouclierMax * 0.8) && proche(sg.bouclierRecharge, s0.bouclierRecharge * 1.35), `statsVaisseau : coque ${s0.coqueMax} -> ${sg.coqueMax}, bouclier ${s0.bouclierMax} -> ${sg.bouclierMax}, recharge ${s2(s0.bouclierRecharge)} -> ${s2(sg.bouclierRecharge)}`);
  ok(statsVaisseau({ vaisseau: { niveaux: {} } }).coqueMax === s0.coqueMax, `sans expédition (Phare, Chantier) : aucune greffe ne compte`);
  const v = validerGreffes({ greffes: ['blindage', 'blindage', 'inconnue', 3], greffesEtat: { n: '4', attente: [{ o: 'nid', c: ['blindage', 'tuyeres', 'x'] }, { c: [] }], epaves: ['12', 'abc'] } });
  ok(v.greffes.join() === 'blindage' && v.greffesEtat.n === 4 && v.greffesEtat.attente.length === 1 && v.greffesEtat.attente[0].c.join() === 'tuyeres' && v.greffesEtat.epaves.join() === '12', `validation : doublons, inconnues et choix vides retirés`);
}

// --- 2. Effets réels mesurés (combat avec un hôte d'essai) ----------------------------------
const G = genererGalaxie(1063, 1);
function banc(greffes = [], { armes = ['canon', null], mods = {}, rocher = null } = {}) {
  const etat = { vaisseau: { niveaux: {} }, expedition: { greffes } };
  const ev = { touches: [], impacts: [], minerai: 0, groupes: 0 };
  const v = { x: G.depart.x, y: G.depart.y, vx: 0, vy: 0 };
  const detruits = new Set();
  const total = () => ({ ...modificateurs(etat) });
  const c = creerCombat({
    vaisseau: v, stats: () => statsVaisseau(etat), armes: () => armes, contamination: () => 0, multiplicateurButin: () => 1,
    mods: () => { const t = total(); for (const [k, x] of Object.entries(mods)) t[k] = (t[k] || 0) + x; return t; },
    effets: () => effetsGreffes(etat.expedition.greffes),
    rocherProche: () => (rocher && !detruits.has(rocher.id) ? rocher : null), rochersDetruits: detruits,
    tirer() {}, exploser() {}, impact: (x, y, genre) => ev.impacts.push(genre), chiffre() {}, touche: (t) => ev.touches.push(t),
    minerai: (n) => { ev.minerai += n; }, butin: () => null, nidDetruit() {}, vieNid() {}, chute() {}, message() {}, boss() {},
    groupeVaincu: () => { ev.groupes++; },
  });
  c.charger(G, null);
  c.essai.vider();
  return { c, ev, v, etat };
}
const pas = (b, s, o = {}) => { for (let k = 0; k < Math.round(s * 60); k++) b.c.maj(1 / 60, { peutTirer: true, ennemisActifs: true, tirActif: false, tirAuto: true, ...o }); };
const ennemi = (b, id) => b.c.ennemis.find((e) => e.id === id);
// Dégâts encaissés en s secondes par un ennemi très résistant, à 300 du vaisseau.
function degatsEn(greffes, s = 6, o = {}) {
  const b = banc(greffes, o);
  b.c.essai.invulnerable = 999;
  const [id] = b.c.essai.ajouter('sentinelle', b.v.x + 300, b.v.y, 1, true);
  const e = ennemi(b, id); e.pv = e.pvMax = 1e6; e.x = b.v.x + 300; e.y = b.v.y; e.hx = e.x; e.hy = e.y;
  if (o.vite) { b.v.vx = 1e4; } // élan : le vaisseau file (la position ne bouge pas dans le banc)
  if (o.coque) { b.c.essai.invulnerable = 0; b.c.essai.blesser(b.c.max().bouclier + b.c.max().coque * (1 - o.coque)); b.c.essai.invulnerable = 999; }
  pas(b, s);
  return 1e6 - e.pv;
}
{
  const ref = degatsEn([]);
  ok(ref > 50, `banc : le canon seul inflige ${Math.round(ref)} dégâts en 6 s`);
  ok(proche(degatsEn(['canons-chauffes']) / ref, 1.15), `Canons chauffés : dégâts x ${s2(degatsEn(['canons-chauffes']) / ref)} (attendu 1,15)`);
  ok(proche(degatsEn(['dent-de-reine']) / ref, 1.35), `Dent de reine : dégâts x ${s2(degatsEn(['dent-de-reine']) / ref)} (attendu 1,35)`);
  const alea = Math.random; let k = 0; Math.random = () => ((k++ * 0.6180339887) % 1);
  const rc = degatsEn(['percuteur'], 30) / degatsEn([], 30);
  Math.random = alea;
  ok(rc > 1.08 && rc < 1.25, `Percuteur : 15 % de traits doubles, dégâts x ${s2(rc)}`);
  ok(proche(degatsEn(['moteur-hurlant'], 6, { vite: true }) / degatsEn([], 6, { vite: true }), 1.25), `Moteur hurlant : lancé, dégâts x ${s2(degatsEn(['moteur-hurlant'], 6, { vite: true }) / degatsEn([], 6, { vite: true }))}`);
  ok(proche(degatsEn(['moteur-hurlant']) / ref, 1), `Moteur hurlant : à l'arrêt, aucun bonus`);
  ok(proche(degatsEn(['dernier-souffle'], 6, { coque: 0.2 }) / degatsEn([], 6, { coque: 0.2 }), 1.4), `Dernier souffle : coque à 20 %, dégâts x ${s2(degatsEn(['dernier-souffle'], 6, { coque: 0.2 }) / degatsEn([], 6, { coque: 0.2 }))}`);
  ok(proche(degatsEn(['sangsue', 'dernier-souffle'], 6, { coque: 0.2 }) / degatsEn([], 6, { coque: 0.2 }), 1.6), `Combo Soif : dernier souffle porté à x 1,6`);
  const lref = degatsEn([], 6, { armes: ['laser', null] });
  ok(proche(degatsEn(['lentille-fendue'], 6, { armes: ['laser', null] }) / lref, 1.4), `Lentille fendue : laser x ${s2(degatsEn(['lentille-fendue'], 6, { armes: ['laser', null] }) / lref)}`);

  // Premier sang : le premier trait sur un ennemi intact.
  for (const [l, attendu] of [[[], ARMES.canon.degats], [['premier-sang'], ARMES.canon.degats * 1.6]]) {
    const b = banc(l);
    b.c.essai.invulnerable = 999;
    const [id] = b.c.essai.ajouter('sentinelle', b.v.x + 300, b.v.y, 1, true);
    const e = ennemi(b, id); e.pv = e.pvMax = 1000;
    let n = 0; while (e.pv === 1000 && n++ < 600) pas(b, 1 / 60);
    ok(proche(1000 - e.pv, attendu), `${l.length ? 'Premier sang' : 'Sans greffe'} : premier trait ${s2(1000 - e.pv)} (attendu ${s2(attendu)})`);
  }

  // Explosion à la mort, puis le combo Réaction en chaîne (plus fort, plus large).
  for (const [l, degats, loin] of [[['charge-volatile'], 12, false], [['charge-volatile', 'percuteur'], 22, true]]) {
    const b = banc(l, { armes: [null, null] });
    const [a] = b.c.essai.ajouter('rejeton', b.v.x + 400, b.v.y, 1, false);
    const [p] = b.c.essai.ajouter('sentinelle', b.v.x + 400, b.v.y, 1, false);
    const [q] = b.c.essai.ajouter('sentinelle', b.v.x + 400, b.v.y, 1, false);
    const P = ennemi(b, p), Q = ennemi(b, q), A = ennemi(b, a);
    A.x = b.v.x + 400; A.y = b.v.y; P.x = A.x + 100; P.y = A.y; Q.x = A.x + 230; Q.y = A.y;
    const pvP = P.pv, pvQ = Q.pv;
    b.c.essai.frapper(a, 999);
    pas(b, 1 / 60, { ennemisActifs: false });
    ok(proche(pvP - P.pv, degats) && b.ev.impacts.includes('explosion'), `${l.length > 1 ? 'Combo Réaction en chaîne' : 'Charge volatile'} : le voisin à 100 perd ${s2(pvP - P.pv)} (attendu ${degats})`);
    ok((pvQ - Q.pv > 0) === loin, `${l.length > 1 ? 'Combo' : 'Charge volatile'} : l'ennemi à 230 est ${loin ? 'touché' : 'hors de portée'} (${s2(pvQ - Q.pv)})`);
  }

  // Épines : un Rejeton qui mord se blesse.
  {
    const b = banc(['coque-herissee'], { armes: [null, null] });
    const [r] = b.c.essai.ajouter('rejeton', b.v.x + 30, b.v.y, 1, true);
    const R = ennemi(b, r); R.x = b.v.x + 20; R.y = b.v.y;
    let n = 0; while (!b.ev.touches.length && n++ < 300) pas(b, 1 / 60);
    pas(b, 1 / 60);
    ok(b.ev.touches.length && proche(R.pvMax - R.pv, 10), `Coque hérissée : le Rejeton qui mord perd ${s2(R.pvMax - R.pv)}`);
  }
  // Dégâts reçus, onde du bouclier, sangsue.
  {
    const b = banc(['plaques'], { armes: [null, null] });
    const B = b.c.bouclier; b.c.essai.blesser(50);
    ok(proche(B - b.c.bouclier, 44), `Plaques sous-cutanées : un coup de 50 n'enlève que ${s2(B - b.c.bouclier)}`);
  }
  {
    const b = banc(['onde-de-rupture'], { armes: [null, null] });
    const [p] = b.c.essai.ajouter('sentinelle', b.v.x + 200, b.v.y, 1, false);
    const P = ennemi(b, p); P.x = b.v.x + 200; P.y = b.v.y;
    const pv = P.pv;
    b.c.essai.blesser(b.c.bouclier + 5);
    pas(b, 1 / 60, { ennemisActifs: false });
    ok(proche(pv - P.pv, 20) && b.ev.impacts.includes('onde'), `Onde de rupture : bouclier à zéro, l'ennemi à 200 perd ${s2(pv - P.pv)}`);
  }
  {
    const b = banc(['sangsue'], { armes: [null, null] });
    b.c.essai.blesser(30);
    const avant = b.c.bouclier;
    const [r] = b.c.essai.ajouter('rejeton', b.v.x + 500, b.v.y, 1, false);
    b.c.essai.frapper(r, 999);
    ok(proche(b.c.bouclier - avant, 4), `Sangsue : un ennemi tué rend ${s2(b.c.bouclier - avant)} de bouclier`);
  }
  // Recycleur de choc : astéroïde détruit, bouclier rendu et recharge rapide sans délai.
  for (const l of [[], ['recycleur']]) {
    const rocher = { id: '1,1,1', x: G.depart.x + 200, y: G.depart.y, s: 6 };
    const b = banc(l, { armes: ['laser', null], rocher });
    b.c.essai.blesser(40);
    let n = 0, av = b.c.bouclier; while (!b.ev.minerai && n++ < 1200) { av = b.c.bouclier; pas(b, 1 / 60, { tirActif: true, ennemisActifs: false }); }
    const juste = b.c.bouclier;
    pas(b, 1, { tirActif: false, ennemisActifs: false });
    const apres = b.c.bouclier;
    const R = statsVaisseau({ vaisseau: { niveaux: {} } }).bouclierRecharge;
    if (!l.length) ok(b.ev.minerai > 0 && juste - av <= R / 60 + 1e-6, `sans greffe : astéroïde miné, le bouclier ne gagne rien de plus`);
    else {
      ok(b.ev.minerai > 0 && juste - av >= 6 && juste - av <= 6 + (R * 3) / 60 + 1e-6, `Recycleur de choc : +${s2(juste - av)} de bouclier dès l'astéroïde détruit`);
      ok(proche(apres - juste, R * 3, 0.06) && b.c.essai.tMinage > 0, `Recycleur de choc : recharge x 3 sans délai (${s2(apres - juste)} en 1 s, normale ${s2(R)} par seconde)`);
    }
  }
  // Ossature vivante : la coque se répare au calme.
  {
    const b = banc(['ossature-vivante'], { armes: [null, null] });
    b.c.essai.blesser(b.c.bouclier + 30);
    const c0 = b.c.coque;
    pas(b, 4, { ennemisActifs: false });
    const c4 = b.c.coque;
    pas(b, 4, { ennemisActifs: false });
    ok(c4 === c0 && proche(b.c.coque - c0, 3, 0.1), `Ossature vivante : rien avant ${5} s, puis +${s2(b.c.coque - c0)} de coque`);
  }
  // Essaim vaincu : signalé une seule fois, au dernier Rejeton.
  {
    const b = banc([], { armes: [null, null] });
    const ids = b.c.essai.ajouter('rejeton', b.v.x + 900, b.v.y, 3, false);
    b.c.essai.frapper(ids[0], 99); b.c.essai.frapper(ids[1], 99);
    const avant = b.ev.groupes;
    b.c.essai.frapper(ids[2], 99);
    ok(avant === 0 && b.ev.groupes === 1, `essaim vaincu signalé une fois, au dernier Rejeton`);
  }
  // Coque maximale qui monte en vol : le gain s'ajoute.
  {
    const b = banc([], { armes: [null, null] });
    pas(b, 1 / 60);
    const c0 = b.c.coque;
    b.etat.expedition.greffes = ['blindage'];
    pas(b, 1 / 60);
    ok(proche(b.c.coque - c0, c0 * 0.2, 0.05), `Blindage pris en vol : coque ${c0} -> ${Math.round(b.c.coque)}`);
  }
}

// --- 3. En jeu ---------------------------------------------------------------------------
const PORT = 8786;
const ADRESSE = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const VITRINE = 1063;

async function ouvrir({ largeur, hauteur }) {
  const ctx = await navigateur.newContext({ greffes: true, viewport: { width: largeur, height: hauteur } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100 })); } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
async function partir(page, nouvelle = true) {
  if (nouvelle) await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
async function reprendre(page) {
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
}
const ex = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat.expedition)));
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 60, n), Math.round(s * 60));
const choix = (page) => page.locator('dialog.fenetre-greffes[open]');
// Textes des greffes de moins de 16 px (règle de DESIGN.md), visibles seulement.
const petits = (page) => page.evaluate(() => [...document.querySelectorAll('.greffes-barre *, dialog.fenetre-greffes[open] *, .bilan-greffes *')]
  .filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length && e.getBoundingClientRect().width > 2)
  .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 15.9).map((e) => `${e.className || e.tagName} ${getComputedStyle(e).fontSize}`));
const plein = (page) => page.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);
const debordeDialogue = (page) => page.evaluate(() => { const d = document.querySelector('dialog.fenetre-greffes'); return d ? d.scrollHeight > d.clientHeight + 1 : false; });
async function attendreChoix(page, s = 4) {
  for (let k = 0; k < s * 10 && !(await choix(page).count()); k++) { await simuler(page, 0.1); await page.waitForTimeout(20); }
  return (await choix(page).count()) > 0;
}
const poser = (page, greffes, attente = []) => page.evaluate(({ greffes, attente }) => {
  const e = window.EPAVE.partie.etat.expedition;
  e.greffes = greffes; e.greffesEtat = { n: 5, attente, epaves: e.greffesEtat?.epaves || [] };
  window.EPAVE.expedition.greffes.arrivee();
  window.EPAVE.expedition.combat.essai.reparer();
}, { greffes, attente });

for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  const nom = `${largeur}`;
  const { ctx, page } = await ouvrir({ largeur, hauteur });
  await partir(page);
  ok((await ex(page)).greffes.length === 0 && !(await page.locator('.greffes-barre').isVisible()), `${nom} : départ sans greffe, barre cachée`);

  // Essaim vaincu : un choix de 3 greffes s'ouvre.
  const ids = await page.evaluate(() => { const x = window.EPAVE.expedition, e = x.etat; return x.combat.essai.ajouter('rejeton', e.x + 900, e.y, 3, false); });
  await page.evaluate((ids) => { for (const id of ids) window.EPAVE.expedition.combat.essai.frapper(id, 999); }, ids);
  ok(await attendreChoix(page), `${nom} : essaim vaincu : l'écran de choix s'ouvre`);
  ok((await choix(page).locator('.greffe-carte').count()) === 3 && (await choix(page).textContent()).includes('Essaim vaincu'), `${nom} : 3 cartes, origine « Essaim vaincu »`);
  ok(!(await debordeDialogue(page)) && !(await plein(page)), `${nom} : choix sans défilement`);
  const offre = (await ex(page)).greffesEtat.attente[0].c;
  // Échap : le choix reste en attente, bouton dans la barre, puis réouverture.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await simuler(page, 0.2);
  ok(!(await choix(page).count()) && await page.locator('.greffes-attente').isVisible(), `${nom} : Échap : le choix attend (bouton « Greffe à choisir »)`);
  await simuler(page, 3);
  ok(!(await choix(page).count()), `${nom} : il ne se rouvre pas tout seul`);
  await page.locator('.greffes-attente').click();
  ok((await choix(page).count()) === 1 && (await choix(page).locator('.greffe-carte').evaluateAll((l) => l.map((c) => c.dataset.id))).join() === offre.join(), `${nom} : rouvert depuis la barre, mêmes greffes`);
  // Clics frénétiques : une seule greffe prise.
  const c0 = choix(page).locator('.greffe-carte').nth(0);
  await Promise.all([c0.click({ force: true }).catch(() => {}), c0.click({ force: true }).catch(() => {}), page.keyboard.press('2').catch(() => {}), page.keyboard.press('3').catch(() => {})]);
  await page.waitForTimeout(300);
  let e = await ex(page);
  ok(e.greffes.length === 1 && offre.includes(e.greffes[0]) && !e.greffesEtat.attente.length, `${nom} : clics frénétiques : une seule greffe prise (${e.greffes[0]})`);
  ok((await page.locator('.greffes-case').count()) === 1 && !(await page.locator('.greffes-attente').isVisible()), `${nom} : la greffe apparaît dans la console`);

  // Combo signalé dans le choix, pris au clavier, visible dans la console.
  await poser(page, ['charge-volatile', 'blindage', 'filtres', 'bobines', 'dent-de-reine'], [{ o: 'nid', c: ['percuteur', 'coque-herissee', 'oeil-du-vide'] }]);
  ok(await attendreChoix(page), `${nom} : choix en attente rouvert à l'arrivée`);
  const combos = await choix(page).locator('.greffe-carte.avec-combo').evaluateAll((l) => l.map((c) => c.dataset.id));
  ok(combos.join() === 'percuteur,coque-herissee' && (await choix(page).textContent()).includes('Combo avec Charge volatile'), `${nom} : combos possibles signalés (${combos.join(', ')})`);
  ok((await choix(page).locator('.greffe-carte[data-id="oeil-du-vide"] .greffe-carte-chiffres').textContent()).includes('→'), `${nom} : aperçu chiffré (radar, scanner, bouclier)`);
  ok(!(await petits(page)).length, `${nom} : choix, textes de 16 px au moins ${JSON.stringify(await petits(page))}`);
  await page.screenshot({ path: `${dossier}/e6-${nom}-choix.png` });
  await page.keyboard.press('1');
  await page.waitForTimeout(300);
  await simuler(page, 0.5);
  e = await ex(page);
  ok(e.greffes.at(-1) === 'percuteur', `${nom} : touche 1 : Percuteur nerveux greffé`);
  const pills = await page.locator('.greffes-combo').allTextContents();
  ok(pills.includes('Réaction en chaîne') && pills.includes('Sang-froid') && (await page.locator('.greffes-case.combo').count()) === 4, `${nom} : console : combos ${pills.join(', ')}, 4 icônes liées`);
  ok((await page.locator('.exp-journal').textContent()).includes('Combo : Réaction en chaîne'), `${nom} : combo annoncé`);
  await page.locator('.greffes-case[data-id="percuteur"]').hover();
  await page.waitForTimeout(150);
  const bulle = await page.locator('.greffes-bulle').textContent();
  ok(await page.locator('.greffes-bulle').isVisible() && bulle.includes('Percuteur nerveux') && bulle.includes('Réaction en chaîne'), `${nom} : infobulle (nom, effet, combo)`);
  const rb = await page.locator('.greffes-barre').boundingBox(), rc = await page.locator('.console-cmd').boundingBox();
  ok(rb && rb.y + rb.height <= rc.y + 1 && rb.x >= rc.x - 1, `${nom} : barre posée sur la grille de commandes, rien ne chevauche`);
  ok(!(await petits(page)).length, `${nom} : console et infobulle, textes de 16 px au moins ${JSON.stringify(await petits(page))}`);
  await page.screenshot({ path: `${dossier}/e6-${nom}-console.png` });
  await page.mouse.move(10, 10);

  // Effets réels en jeu : coque (blindage +20 %), vitesse (tuyères +12 %).
  const cbt = await page.evaluate(() => window.EPAVE.expedition.combat.max());
  ok(cbt.coque === 120 && (await page.locator('.exp-console').textContent()).includes('120'), `${nom} : coque maximale 120 avec le blindage, affichée`);
  const vitesse = async () => {
    await page.evaluate(() => { const x = window.EPAVE.expedition, e = x.etat; x.teleporter(e.x, e.y); });
    await page.keyboard.down('d');
    await simuler(page, 1.5);
    const vv = (await page.evaluate(() => window.EPAVE.expedition.etat)).vitesse;
    await page.keyboard.up('d');
    await simuler(page, 1);
    return vv;
  };
  const v0 = await vitesse();
  // Un vrai choix (les statistiques du vaisseau sont relues après la greffe prise).
  await poser(page, (await ex(page)).greffes, [{ o: 'essai', c: ['tuyeres'] }]);
  await attendreChoix(page);
  await choix(page).locator('.greffe-carte').first().click();
  await page.waitForTimeout(200);
  const v1 = await vitesse();
  ok(proche(v1 / v0, 1.12, 0.03), `${nom} : vitesse mesurée en vol ${Math.round(v0)} -> ${Math.round(v1)} (x ${s2(v1 / v0)}, attendu 1,12)`);

  // Nid détruit : le vaisseau attaque un nid (invulnérable), un choix « Nid détruit » suit.
  const nid = await page.evaluate(() => {
    const x = window.EPAVE.expedition, e = x.etat;
    const n = e.pois.filter((p) => p.type === 'nid').sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    x.teleporter(n.x + 380, n.y); x.combat.essai.invulnerable = 9999;
    x.combat.attaquerNid(n.i); x.basculerTir();
    return n.i;
  });
  let fini = false;
  for (let k = 0; k < 80 && !fini; k++) { await simuler(page, 0.5); fini = await page.evaluate((i) => window.EPAVE.expedition.combat.nidDetruitId(i), nid); }
  ok(fini, `${nom} : nid détruit au canon`);
  ok(await attendreChoix(page) && (await choix(page).textContent()).includes('Nid détruit'), `${nom} : nid détruit : choix « Nid détruit »`);
  await choix(page).locator('.greffe-carte').nth(1).click();
  await page.waitForTimeout(200);
  // Le choix de l'essaim des vagues a pu suivre : on le laisse en attente.
  await page.keyboard.press('Escape').catch(() => {});
  await page.evaluate(() => { window.EPAVE.expedition.combat.essai.invulnerable = 0; window.EPAVE.expedition.combat.essai.vider(); window.EPAVE.expedition.basculerTir(); });

  // Épave fouillée (E5 : ex.epaves[graine].f) : un choix « Épave fouillée » au retour à bord.
  const n0 = (await ex(page)).greffesEtat.attente.length;
  await page.evaluate(() => { const e = window.EPAVE.partie.etat.expedition; e.epaves = { ...(e.epaves || {}), 424242: { c: 0, v: '', o: '', m: '', f: 1 } }; window.EPAVE.expedition.greffes.arrivee(); });
  e = await ex(page);
  ok(e.greffesEtat.attente.length === n0 + 1 && e.greffesEtat.attente.at(-1).o === 'epave' && e.greffesEtat.epaves.includes('424242'), `${nom} : épave fouillée : un choix « Épave fouillée » en attente`);
  await page.evaluate(() => window.EPAVE.expedition.greffes.arrivee());
  ok((await ex(page)).greffesEtat.attente.length === n0 + 1, `${nom} : une épave ne donne son choix qu'une fois`);

  // Rechargement : greffes et choix en attente gardés tels quels.
  const avant = await ex(page);
  await page.keyboard.press('Escape').catch(() => {});
  await reprendre(page);
  const apres = await ex(page);
  ok(apres.greffes.join() === avant.greffes.join() && JSON.stringify(apres.greffesEtat.attente) === JSON.stringify(avant.greffesEtat.attente), `${nom} : rechargement : ${apres.greffes.length} greffes et ${apres.greffesEtat.attente.length} choix en attente gardés`);
  ok(await attendreChoix(page), `${nom} : rechargement : le choix en attente se rouvre`);
  ok((await choix(page).locator('.greffe-carte').evaluateAll((l) => l.map((c) => c.dataset.id))).join() === avant.greffesEtat.attente[0].c.join(), `${nom} : rechargement : mêmes greffes proposées (pas de nouveau tirage)`);
  while (await choix(page).count()) { await choix(page).locator('.greffe-carte').first().click(); await page.waitForTimeout(250); await simuler(page, 1); }
  ok((await page.locator('.greffes-case').count()) === (await ex(page)).greffes.length, `${nom} : console à jour après le rechargement (${(await ex(page)).greffes.length} icônes)`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);

  // Fluidité : 30 ennemis et 10 greffes (explosions comprises), coût d'une image de logique.
  const cout = await page.evaluate(() => {
    const x = window.EPAVE.expedition, e = x.etat;
    x.combat.essai.invulnerable = 9999;
    x.combat.essai.ajouter('rejeton', e.x + 500, e.y, 15, true); x.combat.essai.ajouter('sentinelle', e.x - 500, e.y, 15, true);
    const t0 = performance.now(); x.simuler(1 / 60, 240); return (performance.now() - t0) / 240;
  });
  ok(cout < 1.5, `${nom} : logique d'une image avec 30 ennemis et ${(await ex(page)).greffes.length} greffes : ${s2(cout)} ms`);
  // Images par seconde (rendu logiciel des essais) : barre des greffes cachée puis affichée.
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
  while (await choix(page).count()) { await choix(page).locator('.greffe-carte').first().click(); await page.waitForTimeout(200); }
  const cdp = await ctx.newCDPSession(page);
  const ips = () => page.evaluate(() => new Promise((fin) => { const l = []; let p = performance.now(); const d = p; const f = (n) => { l.push(n - p); p = n; if (n - d < 3000) requestAnimationFrame(f); else { l.shift(); fin(1000 / (l.reduce((a, b) => a + b, 0) / l.length)); } }; requestAnimationFrame(f); }));
  for (const cpu of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    // Deux mesures de chaque, en alternance, et la meilleure de chaque (rendu logiciel bruité).
    let sans = 0, avec = 0;
    for (let k = 0; k < 2; k++) {
      await page.evaluate(() => { document.querySelector('.greffes-barre').style.display = 'none'; });
      sans = Math.max(sans, await ips());
      await page.evaluate(() => { document.querySelector('.greffes-barre').style.display = ''; });
      avec = Math.max(avec, await ips());
    }
    console.log(`MESURE ${nom} CPU x${cpu} : ${s2(avec)} i/s avec la barre des greffes, ${s2(sans)} sans (rendu logiciel)`);
    ok(avec >= sans * 0.9, `${nom} : CPU x${cpu} : la barre des greffes ne coûte rien de visible (${s2(avec)} contre ${s2(sans)} i/s)`);
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.evaluate(() => { window.EPAVE.expedition.combat.essai.vider(); window.EPAVE.expedition.combat.essai.invulnerable = 0; });
  while (await choix(page).count()) { await choix(page).locator('.greffe-carte').first().click(); await page.waitForTimeout(200); }

  // Retour au Phare : greffes perdues, rappelées au bilan ; la sortie suivante part sans.
  const tenues = (await ex(page)).greffes;
  await page.getByRole('button', { name: 'Rentrer au Phare' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer au Phare' }).click();
  await page.waitForSelector('#ecran-bilan:not([hidden])');
  const bilan = await page.locator('#ecran-bilan').textContent();
  ok(bilan.includes(`Greffes perdues (${tenues.length})`) && bilan.includes('Percuteur nerveux') && bilan.includes('Réaction en chaîne'), `${nom} : bilan : ${tenues.length} greffes perdues rappelées, combos compris`);
  ok(!(await plein(page)), `${nom} : bilan sans défilement`);
  ok(!(await petits(page)).length, `${nom} : bilan, textes de 16 px au moins ${JSON.stringify(await petits(page))}`);
  await page.screenshot({ path: `${dossier}/e6-${nom}-bilan.png` });
  ok(await page.evaluate(() => window.EPAVE.partie.etat.expedition === null), `${nom} : retour : l'expédition et ses greffes sont effacées`);
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour au Phare' }).click();
  // Labo : il annonce la conservation d'une greffe.
  await page.locator('.module[data-id="labo"]').click().catch(() => {});
  await page.waitForTimeout(300);
  const labo = await page.locator('dialog[open]').textContent().catch(() => '');
  ok(/garder une greffe au retour/.test(labo), `${nom} : le Labo annonce qu'il permettra de garder une greffe`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await partir(page, false);
  ok((await ex(page)).greffes.length === 0 && !(await page.locator('.greffes-barre').isVisible()), `${nom} : nouvelle sortie sans greffe`);

  // Chute : greffes perdues, rappelées au bilan.
  await poser(page, ['sangsue', 'dernier-souffle']);
  await page.evaluate(() => { const c = window.EPAVE.expedition.combat; c.essai.invulnerable = 0; c.essai.blesser(9999); });
  await page.waitForSelector('.combat-chute.visible', { timeout: 8000 }).catch(() => {});
  await page.locator('.combat-chute').getByRole('button', { name: 'Retour au Phare' }).click();
  await page.waitForSelector('#ecran-bilan:not([hidden])');
  const bilanChute = await page.locator('#ecran-bilan').textContent();
  ok(bilanChute.includes('Vaisseau perdu') && bilanChute.includes('Greffes perdues (2)') && bilanChute.includes('Soif'), `${nom} : chute : greffes perdues rappelées au bilan (combo Soif)`);
  ok(await page.evaluate(() => window.EPAVE.partie.etat.expedition === null), `${nom} : chute : plus de greffes`);
  ok(!page.erreurs.length, `${nom} : fin, console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// Migration : une sauvegarde version 12 avec une expédition en cours passe en version 13.
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await partir(page);
  await page.evaluate(() => {
    window.EPAVE.partie.sauverMaintenant();
    const d = JSON.parse(localStorage.getItem('epave.partie'));
    d.version = 12; delete d.expedition.greffes; delete d.expedition.greffesEtat;
    localStorage.setItem('epave.partie', JSON.stringify(d));
    localStorage.removeItem('epave.partie.secours');
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  const e = await page.evaluate(() => ({ v: window.EPAVE.partie.etat.version, g: window.EPAVE.partie.etat.expedition?.greffes, a: window.EPAVE.partie.etat.expedition?.greffesEtat }));
  ok(e.v === 13 && Array.isArray(e.g) && e.g.length === 0 && e.a?.attente.length === 0, `migration 12 -> 13 : expédition gardée, sans greffe`);
  ok(!page.erreurs.length, `migration : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon.');
process.exit(echecs ? 1 : 0);
