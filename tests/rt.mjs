// Essai du rayon tracteur, du quai et des épaves légendaires : node tests/rt.mjs [captures]
// Port 8813, un navigateur à la fois (jamais en parallèle d'un autre essai).
// 1. Règles sans navigateur : une épave légendaire par secteur, jamais un objectif, galaxies
//    inchangées par ailleurs ; débris toujours les mêmes ; faisceau dans la galaxie ; validation.
// 2. Nouvelle partie : le grappin de bord ramasse les débris près d'une épave, une seule fois
//    (rechargement compris).
// 3. Sans le plan : l'épave légendaire est repérée, son panneau dit pourquoi elle ne vient pas.
// 4. Plan construit à la base (payé), remorquage : pas de distorsion ni de saut, lâcher puis
//    reprendre, rechargement en route, vagues de Rejetons, prise par le faisceau.
// 5. Le vaisseau tombe juste après : l'épave est quand même à quai (fenêtre, journal, bonus,
//    silhouette, liste), une seule fois ; elle n'est plus dans sa galaxie.
// 6. Chute pendant la remorque : rien au quai, l'épave a repris sa place.
// 7. Une sauvegarde v15 avec une expédition en cours passe en v16 sans rien perdre.
// Zéro erreur de console partout. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { VERSION_SAUVEGARDE } from './version.mjs';
import { SECTEURS } from '../data/secteurs.js';
import { LEGENDES, REMORQUAGE, GRAPPIN } from '../data/tracteur.js';
import { PLANS } from '../data/plans.js';
import { genererGalaxie } from '../src/galaxie.js';
import { debrisDe, trajetPhare, validerTracteur, validerQuais, amarrer, voir } from '../src/tracteur.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8813, ADRESSE = `http://localhost:${PORT}/`;
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const PLAN = PLANS.find((p) => p.id === 'rayon-tracteur');
const LIEUX = SECTEURS.flatMap((S) => [...S.galaxies, S.repaire, ...S.secrets].filter(Boolean).map((l) => ({ ...l, sid: S.id })));

// --- 1. Règles -----------------------------------------------------------------------------------
{
  const trouvees = [];
  let bon = true, faisceaux = true;
  for (const l of LIEUX) {
    const g = genererGalaxie(l.graine, l.profondeur), g2 = genererGalaxie(l.graine, l.profondeur);
    const m = g.pois.filter((p) => p.legende);
    if (m.length !== (LEGENDES.some((d) => d.lieu === l.id) ? 1 : 0)) bon = false;
    for (const p of m) {
      trouvees.push(l.sid);
      if (p.type !== 'epave' || p.objectif || g2.pois[p.i].legende !== p.legende) bon = false;
      const f = trajetPhare(p, g.depart);
      if (Math.hypot(f.x, f.y) > g.rayon || Math.abs(Math.hypot(f.x - p.x, f.y - p.y) - REMORQUAGE.trajet) > 1) faisceaux = false;
      if (Math.hypot(g.depart.x - p.x, g.depart.y - p.y) < REMORQUAGE.trajet * 1.5) faisceaux = false;
    }
  }
  ok(bon && trouvees.sort().join() === '1,2,3,4', `règles : une épave légendaire par secteur, jamais un objectif (${trouvees})`);
  ok(faisceaux, 'règles : le faisceau attend dans la galaxie, à la bonne distance');
  const p = genererGalaxie(LIEUX[0].graine, LIEUX[0].profondeur).pois.find((q) => q.type === 'epave');
  const d = debrisDe(p);
  ok(d.length === GRAPPIN.parEpave && JSON.stringify(d) === JSON.stringify(debrisDe(p)), 'règles : débris toujours les mêmes');
  ok(validerTracteur({ tracteur: { id: 'faux', x: 1, y: 2 }, debris: '1.0;<b>;2.1' }).tracteur === null && validerTracteur({ debris: '1.0;<b>;2.1' }).debris === '1.0;2.1'
    && validerTracteur({ tracteur: { id: 'veuve', x: NaN, y: 0 } }).tracteur === null && JSON.stringify(validerQuais({ veuve: 'amarree', x: 'vue', aube: 3 })) === '{"veuve":"amarree"}', 'règles : sauvegarde abîmée nettoyée');
  const e = { ressources: { ferraille: 1 }, phare: {} };
  voir(e, 'veuve');
  ok(amarrer(e, 'veuve') && !amarrer(e, 'veuve') && e.ressources.ferraille === 81 && !voir(e, 'veuve') && e.phare.quais.veuve === 'arrivee', 'règles : une épave ne se ramène qu\'une fois');
}

const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
async function ouvrir() {
  const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1800 })); } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const partie = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const exp = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const modifier = (page, fn, arg) => page.evaluate(({ f, a }) => { window.EPAVE.partie.modifier((e) => (0, eval)(f)(e, a)); window.EPAVE.partie.sauverMaintenant(); }, { f: fn.toString(), a: arg });
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 120000 });
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 30, n), Math.round(s * 30));
async function fermer(page) {
  for (let k = 0; k < 8 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
}
async function recharger(page) {
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
}
// Expédition posée dans une galaxie donnée (comme un départ dans ce lieu).
async function partirVers(page, id) {
  const l = LIEUX.find((x) => x.id === id);
  await page.evaluate(({ g, p }) => window.EPAVE.partir(g, p), { g: l.graine, p: l.profondeur });
  await pret(page);
  await page.waitForTimeout(300);
}
async function approcher(page) {
  const t = (await exp(page)).tracteur.legende;
  await page.evaluate((q) => { const x = window.EPAVE.expedition; x.teleporter(q.x + 260, q.y); x.identifierPres(700); x.combat.essai.vider(); }, t);
  await simuler(page, 0.6);
  return t;
}
async function ouvrirLegende(page) {
  await fermer(page);
  await page.waitForTimeout(250);
  const q = (await exp(page)).tracteur.legende;
  const e = await page.evaluate((p) => window.EPAVE.expedition.versEcran(p.x, p.y), q);
  await page.mouse.click(e.x, e.y);
  await page.waitForSelector('dialog[open]', { timeout: 20000 });
  await page.waitForTimeout(200);
}

const { ctx, page } = await ouvrir();
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.waitForTimeout(400);
ok(await page.locator('.quais').isHidden(), 'Phare : aucun quai au début');

// --- 2. Débris -----------------------------------------------------------------------------------
{
  await partirVers(page, LIEUX[0].id);
  const x = await exp(page);
  const ep = x.pois.find((p) => p.type === 'epave' && !p.objectif) || x.pois.find((p) => p.type === 'epave');
  ok(x.tracteur.debris >= 3 && x.tracteur.ramasses === 0, `débris : ${x.tracteur.debris} dans la galaxie`);
  await page.evaluate((p) => { const y = window.EPAVE.expedition; y.teleporter(p.x + 300, p.y + 60); y.identifierPres(700); y.combat.essai.vider(); }, ep);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${dossier}/rt-1-debris.png` });
  for (const [dx, dy] of [[300, 60], [-300, 60], [0, 320], [0, -320]]) {
    await page.evaluate((p) => window.EPAVE.expedition.teleporter(p.x, p.y), { x: ep.x + dx, y: ep.y + dy });
    await simuler(page, 1.5);
  }
  const y = await exp(page);
  const total = Object.values(y.cargaison).reduce((a, b) => a + b, 0);
  ok(y.tracteur.ramasses === 3 && total >= 3, `débris : les trois ramassés tout seuls (cargaison ${JSON.stringify(y.cargaison)})`);
  await recharger(page);
  await pret(page);
  await simuler(page, 2);
  const z = await exp(page);
  ok(z.tracteur.ramasses === 3 && z.tracteur.debris === x.tracteur.debris - 3 && JSON.stringify(z.cargaison) === JSON.stringify(y.cargaison), 'débris : rien en double après rechargement');
}

// --- 3. Sans rayon tracteur ------------------------------------------------------------------------
await modifier(page, (e) => { e.expedition = null; });
await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
await page.waitForTimeout(300);
await fermer(page);
{
  await partirVers(page, 's1c');
  const t = await approcher(page);
  ok(t?.id === 'veuve' && (await partie(page)).phare.quais.veuve === 'vue', 'La Veuve : repérée, notée à la base');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dossier}/rt-2-veuve.png` });
  await ouvrirLegende(page);
  const txt = await page.locator('dialog[open]').textContent();
  ok(/La Veuve/.test(txt) && /rayon tracteur/.test(txt) && !(await page.locator('#remorquer, [data-id="remorquer"], [id="remorquer"]').count()), 'La Veuve : trop lourde, pas de bouton Remorquer');
  await page.screenshot({ path: `${dossier}/rt-3-trop-lourde.png` });
  await fermer(page);
}

// --- 4. Plan construit, remorquage ----------------------------------------------------------------
await modifier(page, (e) => { e.expedition = null; e.secteurs.objectifs.push('s4a-epave'); e.ressources = { ferraille: 200, minerai: 200, echantillons: 9, donnees: 20, noyaux: 3 }; });
await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
await page.waitForTimeout(700);
await fermer(page);
await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
await page.locator('[data-construire="rayon-tracteur"]').click();
await page.waitForTimeout(200);
{
  const e = await partie(page);
  ok(e.phare.plans['rayon-tracteur'] === 'construit' && e.ressources.ferraille === 200 - PLAN.cout.ferraille && e.ressources.noyaux === 3 - PLAN.cout.noyaux, 'plan : construit et payé');
  const q = page.locator('[data-emplacement="quai"]');
  ok(await q.getAttribute('data-etat') === 'rouvert' && await q.locator('.quai-liste li').count() === 4 && await q.locator('[data-legende="veuve"]').getAttribute('data-etat') === 'vue', 'quai : rouvert, quatre places, La Veuve repérée');
  await page.screenshot({ path: `${dossier}/rt-4-quai-vide.png` });
  await fermer(page);
}
await partirVers(page, 's1c');
{
  const t = await approcher(page);
  await ouvrirLegende(page);
  await page.screenshot({ path: `${dossier}/rt-5-remorquer.png` });
  await page.locator('dialog[open]').getByRole('button', { name: 'Remorquer' }).click();
  await page.waitForTimeout(200);
  let x = await exp(page);
  ok(x.tracteur.remorque?.actif && x.cible && await page.locator('.suivi-tracteur').isVisible(), 'remorque : accrochée, le pilote y va, encart affiché');
  await simuler(page, 4);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/rt-6-remorque.png` });
  await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
  x = await exp(page);
  ok(x.distorsion === 'arret' && x.vitesse > 100 && x.vitesse < 330 && x.croisiere < 0.05, `remorque : ni distorsion ni croisière (${Math.round(x.vitesse)})`);
  ok(Math.hypot(x.tracteur.legende.x - t.x, x.tracteur.legende.y - t.y) > 100, 'remorque : l\'épave suit');
  const r = await page.evaluate(() => {
    const c = document.querySelector('.suivi-crise-exp'), t = document.querySelector('.suivi-tracteur'), b = t.querySelector('button').getBoundingClientRect();
    c.hidden = false;
    const bas = c.getBoundingClientRect().bottom, haut = t.getBoundingClientRect().top;
    c.hidden = true;
    return { bas, haut, b: b.height };
  });
  ok(r.haut >= r.bas && r.b >= 44, `encart : sous celui d'une crise, bouton de ${Math.round(r.b)} px`);
  // Lâcher, puis reprendre.
  await page.locator('[data-lacher]').click();
  await page.waitForTimeout(150);
  x = await exp(page);
  const la = x.tracteur.legende;
  ok(!x.tracteur.remorque.actif && await page.locator('.suivi-tracteur').isHidden(), 'lâchée : elle reste là');
  await recharger(page);
  await pret(page);
  x = await exp(page);
  ok(x.tracteur.remorque && !x.tracteur.remorque.actif && Math.hypot(x.tracteur.legende.x - la.x, x.tracteur.legende.y - la.y) < 1, 'lâchée : même place après rechargement');
  await approcher(page);
  await ouvrirLegende(page);
  await page.locator('dialog[open]').getByRole('button', { name: 'Reprendre en remorque' }).click();
  for (let k = 0; k < 30; k++) { await simuler(page, 0.5); x = await exp(page); if (x.combat.ennemis.some((m) => m.id[0] === 't')) break; }
  ok(x.combat.ennemis.some((m) => m.id[0] === 't' && m.type === 'rejeton'), `vague : ${x.combat.ennemis.filter((m) => m.id[0] === 't').length} Rejetons suivent la remorque`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/rt-7-vague.png` });
  // Rechargement en pleine remorque.
  const vagues = x.tracteur.remorque.vagues;
  await recharger(page);
  await pret(page);
  x = await exp(page);
  ok(x.tracteur.remorque?.actif && x.tracteur.remorque.vagues === vagues, 'rechargement en route : toujours en remorque, vagues comptées');
  // Pas de saut en remorque.
  const saut = await page.evaluate(() => ({ r: window.EPAVE.expedition.sauter(0), t: window.EPAVE.expedition.tracteur.bloque('saut'), g: window.EPAVE.expedition.etat.saut }));
  ok(saut.r === false && /La Veuve/.test(saut.t) && !saut.g, `saut refusé en remorque : « ${saut.t} »`);
  // Jusqu'au faisceau, sans toucher à rien d'autre que la direction.
  const f = x.tracteur.faisceau;
  await page.waitForTimeout(300);
  await page.locator('.repere-indice').click();
  x = await exp(page);
  ok(x.cible && Math.hypot(x.cible.x - f.x, x.cible.y - f.y) < 1 && x.distorsion === 'arret', 'repère « Faisceau de la base » : le pilote y mène, sans distorsion');
  await page.evaluate(() => { window.EPAVE.expedition.combat.essai.vider(); });
  let fin = false;
  for (let k = 0; k < 60 && !fin; k++) {
    fin = await page.evaluate((q) => {
      const y = window.EPAVE.expedition;
      y.simuler(1 / 30, 30);
      if (y.etat.tracteur.remorque && Math.hypot(y.etat.x - q.x, y.etat.y - q.y) < 1300 && !window.__vu) { window.__vu = 1; return 'vue'; }
      return !y.etat.tracteur.remorque;
    }, f);
    if (fin === 'vue') { fin = false; await page.waitForTimeout(400); await page.screenshot({ path: `${dossier}/rt-8-faisceau.png` }); }
  }
  ok(fin, 'arrivée : le faisceau de la base prend l\'épave');
  await simuler(page, 1.7);
  ok((await exp(page)).proche === null || (await exp(page)).proche !== `poi${(await exp(page)).tracteur.legende.i}`, 'faisceau : plus rien à examiner pendant la prise');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/rt-9-prise.png` });
  await simuler(page, 3);
  x = await exp(page);
  const e = await partie(page);
  ok(e.phare.quais.veuve === 'arrivee' && e.ressources.ferraille === 200 - PLAN.cout.ferraille + LEGENDES[0].reserves.ferraille, 'arrivée : enregistrée tout de suite, réserves versées');
  ok(x.tracteur.legende.absente && !x.tracteur.remorque && x.combat.coque > 0, `arrivée : l'épave n'est plus là, vaisseau entier (coque ${Math.round(x.combat.coque)})`);
}

// --- 5. Chute, puis quai -----------------------------------------------------------------------------
{
  const coque = await page.evaluate(async () => (await import('./src/statsVaisseau.js')).statsVaisseau(window.EPAVE.partie.etat).coqueMax);
  await modifier(page, (e) => { e.expedition = null; });
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  await page.waitForSelector('.quai-arrivee', { timeout: 8000 }).catch(() => {});
  ok(await page.locator('.quai-arrivee [data-legende="veuve"]').count() === 1, 'quai : fenêtre d\'arrivée, même expédition perdue');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/rt-10-arrivee.png` });
  await fermer(page);
  await page.waitForTimeout(700);
  ok(await page.locator('.module[data-id="quai-veuve"]').isVisible(), 'quai : silhouette amarrée à la base');
  await page.screenshot({ path: `${dossier}/rt-11-phare.png` });
  let e = await partie(page);
  ok(e.phare.quais.veuve === 'amarree' && e.phare.journal.filter((l) => /La Veuve est à quai/.test(l.t)).length === 1, 'quai : journal de la base');
  const mods = () => page.evaluate(async () => (await import('./src/modificateurs.js')).modificateurs(window.EPAVE.partie.etat));
  ok((await mods()).butin === 10, 'quai : bonus de La Veuve (butin +10 %)');
  await recharger(page);
  await page.waitForTimeout(900);
  ok(!(await page.locator('.quai-arrivee').count()), 'quai : fenêtre une seule fois');
  await modifier(page, (x) => { x.phare.quais = { veuve: 'amarree', cathedrale: 'amarree', muette: 'arrivee', aube: 'arrivee' }; });
  await recharger(page);
  await page.waitForSelector('.quai-arrivee', { timeout: 8000 }).catch(() => {});
  ok(await page.locator('.quai-arrivee .quai-carte').count() === 2, 'quai : deux arrivées, une fenêtre');
  await page.screenshot({ path: `${dossier}/rt-12-deux.png` });
  await fermer(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/rt-13-phare-plein.png` });
  await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
  await page.waitForTimeout(300);
  await page.locator('[data-emplacement="quai"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${dossier}/rt-14-quai-plein.png` });
  await fermer(page);
  const m = await mods();
  ok(m.degatsArmes >= 15 && m.contamination <= -15 && m.butin >= 10, `quai : bonus cumulés ${JSON.stringify(m)}`);
  const apres = await page.evaluate(async () => (await import('./src/statsVaisseau.js')).statsVaisseau(window.EPAVE.partie.etat).coqueMax);
  ok(apres > coque, `quai : coque ${coque} -> ${apres}`);
  await partirVers(page, 's1c');
  const x = await exp(page);
  await page.evaluate((p) => { const y = window.EPAVE.expedition; y.teleporter(p.x + 100, p.y); y.identifierPres(700); }, x.tracteur.legende);
  await simuler(page, 0.5);
  ok((await exp(page)).tracteur.legende.absente === 'avant' && (await exp(page)).proche !== `poi${x.tracteur.legende.i}`, 'La Veuve : plus dans sa galaxie');
}

// --- 6. Chute en remorque ----------------------------------------------------------------------------
{
  await modifier(page, (e) => { e.expedition = null; e.phare.quais = { veuve: 'vue' }; });
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  await page.waitForTimeout(300);
  await fermer(page);
  await partirVers(page, 's1c');
  const t = await approcher(page);
  await ouvrirLegende(page);
  await page.locator('dialog[open]').getByRole('button', { name: 'Remorquer' }).click();
  await simuler(page, 5);
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  ok(/La Veuve est encore en remorque/.test(await page.locator('dialog[open]').textContent()), 'rentrer en remorque : prévenu');
  await page.screenshot({ path: `${dossier}/rt-15-rentrer.png` });
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('#ecran-bilan:not([hidden])').waitFor({ timeout: 20000 });
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour à la base' }).click();
  await page.waitForTimeout(500);
  await fermer(page);
  ok((await partie(page)).phare.quais.veuve === 'vue', 'rentré en remorque : rien à quai');
  await partirVers(page, 's1c');
  const u = (await exp(page)).tracteur.legende;
  ok(!u.absente && Math.hypot(u.x - t.x, u.y - t.y) < 1, 'nouvelle expédition : l\'épave a repris sa place');
}
// --- 7. Sauvegarde v15 (Vie de la base) avec une expédition en cours : tout est gardé --------------------
{
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  const avant = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('epave.partie'));
    const d = s.donnees || s.etat || s;
    s.version = 15;
    delete d.phare.quais; delete d.expedition.tracteur; delete d.expedition.debris;
    d.phare.plans = { 'rayon-tracteur': 'trouve' };
    const brut = JSON.stringify(s);
    window.EPAVE.partie.sauverMaintenant = () => {}; window.EPAVE.partie.programmer = () => {};
    sessionStorage.setItem('v15', brut);
    return { graine: d.expedition.graine, ferraille: d.ressources.ferraille, cargaison: d.expedition.cargaison };
  });
  await page.goto(`${ADRESSE}version.json`); // le jeu n'écrit plus : on pose l'ancienne sauvegarde
  await page.evaluate(() => localStorage.setItem('epave.partie', sessionStorage.getItem('v15')));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  const e = await partie(page);
  ok(e.expedition.graine === avant.graine && e.ressources.ferraille === avant.ferraille && JSON.stringify(e.expedition.cargaison) === JSON.stringify(avant.cargaison)
    && JSON.stringify(e.phare.quais) === '{}' && e.expedition.tracteur === null && e.phare.plans['rayon-tracteur'] === 'trouve', 'migration v15 : expédition, réserves et plan gardés, quai vide');
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  const v = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie')).version);
  ok(v === VERSION_SAUVEGARDE, `migration v15 : sauvegarde écrite en v${v}`);
}
ok(!page.erreurs.length, `console sans erreur ${page.erreurs.slice(0, 5).join(' | ')}`);
await ctx.close();
await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon');
process.exit(echecs ? 1 : 0);
