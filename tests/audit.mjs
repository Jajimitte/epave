// Partie complète « comme un vrai joueur » (Audit, 7 déc.) : node tests/audit.mjs [dossier] [graine...]
// Pour chaque graine : nouvelle partie, Phare, Chantier, achat du laser, « Préparer
// l'expédition », départ, minage au laser, combat contre un essaim, une Sentinelle et un nid
// (ennemis tirés de la galaxie, pas ajoutés à la main), sauts par les trois types de sortie
// jusqu'au repaire du gardien du secteur 1 (palier 5, gardien abattu), retour, bilan et faisceau,
// amélioration d'un module, départ du secteur 2 choisi à la Cartographie, puis une chute volontaire. Les longs trajets sont raccourcis
// (téléportation à quelques milliers de km), mais les derniers mètres, les panneaux, les tirs
// et les sauts passent par les vrais boutons. Compte les échecs, note les remarques, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures';
const graines = process.argv.slice(3).map(Number).filter(Boolean);
if (!graines.length) graines.push(1063, 271828, 8675309);
mkdirSync(dossier, { recursive: true });
const PORT = 8783;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; return cond; };
const note = (msg) => console.log(`NOTE ${msg}`);
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);

const ex = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const cbt = (page) => page.evaluate(() => window.EPAVE.expedition.etat.combat);
const partieEtat = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const ecran = (page) => page.evaluate(() => window.EPAVE.ecrans.actuel);
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 30, n), Math.round(s * 30));
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
const ouvert = (page) => page.evaluate(() => Boolean(document.querySelector('dialog[open]')));
const teleporter = (page, x, y) => page.evaluate(({ x, y }) => window.EPAVE.expedition.teleporter(x, y), { x, y });

// Clic sur la carte à la position d'un point du monde (comme le joueur).
async function cliquerMonde(page, x, y) {
  // versEcran suit la caméra de la dernière image dessinée : juste après teleporter(), il faut
  // laisser passer deux images, sinon le point tombe hors de l'écran (machine lente).
  const p = await page.evaluate(({ x, y }) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(window.EPAVE.expedition.versEcran(x, y))))), { x, y });
  await page.mouse.click(p.x, p.y);
}
// Attend une condition sur l'état de l'expédition en jouant en temps réel (au plus ms).
async function attendre(page, fn, arg, ms = 20000) {
  return page.waitForFunction(fn, arg, { timeout: ms, polling: 200 }).then(() => true, () => false);
}

// La même attente, comptée en secondes de jeu : sans carte graphique, une minute réelle ne fait que quelques secondes de vol.
async function jouer(page, fn, arg, secondes) {
  for (let t = 0; t < secondes; t += 1) { if (await page.evaluate(fn, arg)) return true; await page.evaluate(() => window.EPAVE.expedition.simuler(1 / 30, 30)); await page.waitForTimeout(40); }
  return page.evaluate(fn, arg);
}

// Cherche dans la galaxie (en survolant les amas) un ennemi du type voulu, au repos.
async function chercherEnnemi(page, type) {
  const e0 = await ex(page);
  const pois = e0.pois.filter((p) => p.type === (type === 'sentinelle' ? 'epave' : 'planete') || type === 'rejeton')
    .sort((a, b) => Math.hypot(a.x - e0.x, a.y - e0.y) - Math.hypot(b.x - e0.x, b.y - e0.y)).slice(0, 60);
  for (const p of pois) {
    await teleporter(page, p.x + 2500, p.y + 2500);
    await simuler(page, 0.6);
    const c = await cbt(page);
    const e = c.ennemis.find((q) => q.type === type && q.etat === 'repos');
    if (e) return e;
  }
  return null;
}

async function nouvellePartieJusquAuDepart(page, nom) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  ok(await ecran(page) === 'phare', `${nom} : nouvelle partie, on arrive à la base`);
  const e = await partieEtat(page);
  note(`${nom} : réserves au départ ${JSON.stringify(e.ressources)}`);
  // Chantier : par le module de la base.
  await page.locator('#ecran-phare .module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  ok(await ecran(page) === 'chantier', `${nom} : le module Chantier ouvre le Chantier`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dossier}/${nom}-chantier.png` });
  await page.locator('#ch-onglet-armement').click();
  const bLaser = page.locator('.ch-arme[data-id="laser"] button[data-arme="laser"]');
  ok(await bLaser.count() === 1, `${nom} : le laser minier est en vente`);
  await bLaser.click();
  const e2 = await partieEtat(page);
  ok(e2.vaisseau.armesPossedees.includes('laser'), `${nom} : laser acheté dès le début (reste ${e2.ressources.ferraille} ferraille)`);
  ok(e2.vaisseau.armes[1] === 'laser', `${nom} : laser monté d'office sur l'emplacement 2 (${JSON.stringify(e2.vaisseau.armes)})`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/${nom}-chantier-armement.png` });
  await page.locator('#ecran-chantier .ch-retour').click();
  ok(await ecran(page) === 'phare', `${nom} : retour à la base`);
  await page.screenshot({ path: `${dossier}/${nom}-phare.png` });
  await page.locator('.bouton-partir').click();
  ok(await ecran(page) === 'preparation', `${nom} : « Partir en expédition » ouvre « Préparer l'expédition »`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/${nom}-preparation.png` });
  const recap = await page.locator('.prep-recap-armes').textContent();
  ok(/Canon à rafales/.test(recap) && /Laser minier/.test(recap), `${nom} : préparation : canon + laser (${recap})`);
  await page.locator('.prep-partir').click();
  await pret(page);
  ok(await ecran(page) === 'expedition', `${nom} : départ en expédition`);
}

async function miner(page, nom) {
  // Un champ de rochers près du départ.
  const champ = await page.evaluate(() => {
    const x = window.EPAVE.expedition; const e = x.etat;
    for (let r = 0; r < 30000; r += 400) for (let a = 0; a < 6.28; a += 0.4) {
      const px = e.x + Math.cos(a) * r, py = e.y + Math.sin(a) * r;
      if (x.rendu.rocherProche(px, py, 300, 8)) return { x: px, y: py };
    }
    return null;
  });
  if (!ok(champ, `${nom} : un astéroïde trouvé près du départ`)) return;
  await teleporter(page, champ.x - 250, champ.y);
  await page.waitForTimeout(300);
  const avant = (await ex(page)).cargaison.minerai;
  await page.keyboard.press('KeyG');
  await attendre(page, (m) => window.EPAVE.expedition.etat.cargaison.minerai > m, avant, 25000);
  const apres = (await ex(page)).cargaison.minerai;
  ok(apres > avant, `${nom} : le laser mine (${avant} -> ${apres} minerai)`);
  await page.screenshot({ path: `${dossier}/${nom}-minage.png` });
  await page.keyboard.press('KeyG');
}

async function combattre(page, nom, type) {
  const e = await chercherEnnemi(page, type);
  if (!ok(e, `${nom} : ${type} trouvé dans la galaxie`)) return null;
  const avant = await cbt(page);
  // Le joueur vole vers l'ennemi (clic sur la carte) et laisse le tir automatique travailler.
  await teleporter(page, e.x + 1000, e.y);
  await page.waitForTimeout(200);
  await cliquerMonde(page, e.x + 250, e.y);
  const fini = await jouer(page, (id) => {
    const c = window.EPAVE.expedition.etat.combat;
    return !c.ennemis.some((q) => q.id.startsWith(id.split('.').slice(0, 2).join('.')) && q.etat !== 'repos') && c.morts > 0
      && !c.ennemis.some((q) => q.id === id);
  }, e.id, 60);
  const c = await cbt(page);
  await page.screenshot({ path: `${dossier}/${nom}-combat-${type}.png` });
  ok(fini && !c.tombe, `${nom} : ${type} battu au palier ${(await ex(page)).profondeur} (coque ${Math.round(avant.coque)} -> ${Math.round(c.coque)}, bouclier ${Math.round(c.bouclier)})`);
  return c;
}

async function attaquerNid(page, nom) {
  const e0 = await ex(page);
  const nid = e0.pois.filter((p) => p.type === 'nid').sort((a, b) => Math.hypot(a.x - e0.x, a.y - e0.y) - Math.hypot(b.x - e0.x, b.y - e0.y))[0];
  if (!ok(nid, `${nom} : un nid dans la galaxie`)) return;
  await teleporter(page, nid.x + 1000, nid.y); // bien en vue : plus loin, il sort de l'écran et le clic tombe à côté
  await page.evaluate(() => window.EPAVE.expedition.identifierPres(2000));
  await page.waitForTimeout(200);
  const avant = await cbt(page);
  // Un repère du radar ne doit pas couvrir un nid qu'on voit : il prendrait le clic (un autre nid, plus loin, était attaqué à la place).
  const sous = await page.evaluate(({ x, y }) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const s = window.EPAVE.expedition.versEcran(x, y); ok(document.elementFromPoint(s.x, s.y)?.closest('.exp-repere')?.textContent || ''); }))), { x: nid.x, y: nid.y });
  ok(!sous, `${nom} : aucun repère ne couvre le nid visible (${sous || 'rien'})`);
  await cliquerMonde(page, nid.x, nid.y);
  const panneau = await jouer(page, () => Boolean(document.querySelector('dialog[open] [data-id], dialog[open] .panneau')), null, 20);
  ok(panneau, `${nom} : le panneau du nid s'ouvre à l'arrivée`);
  const bAttaque = page.getByRole('button', { name: 'Attaquer le nid' });
  if (await bAttaque.count()) await bAttaque.click(); else await page.keyboard.press('Escape');
  // Reculer un peu : on tire de loin.
  const d = await jouer(page, (i) => window.EPAVE.expedition.combat.etatNid(i)?.detruit, nid.i, 60);
  const c = await cbt(page);
  await page.screenshot({ path: `${dossier}/${nom}-nid.png` });
  ok(d && !c.tombe, `${nom} : nid détruit (coque ${Math.round(avant.coque)} -> ${Math.round(c.coque)}, ${c.morts} ennemis tués en tout)`);
  // Les Rejetons des vagues finissent par être abattus.
  await jouer(page, () => !window.EPAVE.expedition.etat.combat.ennemis.some((q) => q.etat === 'agressif'), null, 20);
}

// Saut par une sortie du type voulu (ou n'importe laquelle) : le joueur y va, le panneau
// s'ouvre, « Sauter », « Confirmer ».
async function sauter(page, nom, type, filtre = () => true) {
  const e0 = await ex(page);
  const s = e0.sorties.filter((x) => (!type || x.type === type) && filtre(x)).sort((a, b) => Math.hypot(a.x - e0.x, a.y - e0.y) - Math.hypot(b.x - e0.x, b.y - e0.y))[0];
  if (!s) return null;
  await teleporter(page, s.x + 900, s.y);
  await page.evaluate(() => window.EPAVE.expedition.identifierPres(1200));
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
  await cliquerMonde(page, s.x, s.y);
  const panneau = await attendre(page, () => Boolean(document.querySelector('dialog[open] [data-id="sauter"]')), null, 20000);
  if (!ok(panneau, `${nom} : le panneau de la sortie (${s.type}) s'ouvre`)) { await page.keyboard.press('Escape'); return null; }
  const desactive = await page.locator('dialog[open] [data-id="sauter"]').isDisabled();
  if (desactive) {
    const manque = await page.locator('dialog[open] .saut-manque').textContent().catch(() => '');
    note(`${nom} : saut ${s.type} impossible : ${manque}`);
    await page.keyboard.press('Escape');
    return { refuse: true, type: s.type };
  }
  await page.locator('dialog[open] [data-id="sauter"]').click();
  await page.locator('dialog[open] [data-id="confirmer"]').click();
  const debut = Date.now();
  // Mesure des à-coups pendant le saut (temps entre deux images).
  const ecarts = await page.evaluate(() => new Promise((fin) => {
    const l = []; let p = performance.now();
    const f = (t) => { l.push(t - p); p = t; if (window.EPAVE.expedition.etat?.saut || l.length < 5) requestAnimationFrame(f); else fin(l); };
    requestAnimationFrame(f);
  }));
  const e1 = await ex(page);
  const pire = Math.max(...ecarts.slice(1));
  ok(e1.profondeur === s.destination.profondeur && e1.graine === s.destination.graine, `${nom} : saut ${s.type} vers la profondeur ${e1.profondeur} (${((Date.now() - debut) / 1000).toFixed(1)} s, pire image ${pire.toFixed(0)} ms)`);
  const c = await cbt(page);
  ok(c.ennemis.every((q) => !q.id.startsWith('r9')) && c.projectiles === 0, `${nom} : aucun ennemi ni projectile de l'ancienne galaxie (${c.ennemis.length} ennemis)`);
  return { type: s.type, pire, profondeur: e1.profondeur };
}

// --- Sauvegarde d'E2f.3 (version 4, expédition en cours) jusqu'à la dernière version --------
{
  const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(() => window.EPAVE.partir(4242));
  await pret(page);
  // Un peu de jeu : déplacement, brouillard, minerai, rochers détruits, contamination.
  await page.evaluate(() => { const x = window.EPAVE.expedition; x.teleporter(x.etat.x + 3000, x.etat.y - 1200); x.simuler(1 / 30, 30); });
  // Sauvegarde telle qu'E2f.3 l'écrivait : version 4, sans vaisseau, départ, descente, combat ni parcours.
  const v4 = await page.evaluate(() => {
    window.EPAVE.partie.sauverMaintenant();
    const d = JSON.parse(localStorage.getItem('epave.partie'));
    d.version = 4;
    d.ressources = { ferraille: 31, minerai: 17, echantillons: 5, donnees: 3, noyaux: 1 };
    delete d.vaisseau; delete d.depart; delete d.descente;
    const e = d.expedition;
    for (const k of ['galaxies', 'plusProfond', 'departProfondeur', 'combat', 'visites', 'note']) delete e[k];
    e.rochers = '12,-40,3;12,-40,4;13,-41,0';
    e.cargaison = { ferraille: 6, minerai: 9, echantillons: 2, donnees: 1, noyaux: 0 };
    e.carburant = 2; e.contamination = 37.5; e.dureeMs = 754321;
    return d;
  });
  // Posée au début du chargement suivant (en quittant la page, le jeu réécrit sa sauvegarde).
  await ctx.addInitScript((d) => {
    if (sessionStorage.getItem('v4-posee')) return;
    sessionStorage.setItem('v4-posee', '1');
    localStorage.setItem('epave.partie', d);
    localStorage.removeItem('epave.partie.secours');
  }, JSON.stringify(v4));
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  const p = await partieEtat(page);
  const e = p.expedition;
  const memes = ['graine', 'profondeur', 'brouillard', 'pois', 'sorties', 'rochers', 'carburant', 'commenceLe']
    .filter((k) => JSON.stringify(e[k]) !== JSON.stringify(v4.expedition[k]));
  ok(p.version === (await page.evaluate(async () => (await import('./src/sauvegarde.js')).VERSION_SAUVEGARDE)), `E2f.3 : sauvegarde v4 migrée jusqu'à la version ${p.version}`);
  ok(!memes.length && Math.abs(e.x - v4.expedition.x) < 1 && Math.abs(e.y - v4.expedition.y) < 1 && e.dureeMs >= 754321 && e.contamination >= 37.5 && e.contamination < 39,
    `E2f.3 : expédition en cours intacte (graine, position, brouillard, points, rochers, carburant, contamination, durée)${memes.length ? ` ; différents : ${memes.join(', ')}` : ''}`);
  ok(JSON.stringify(e.cargaison) === JSON.stringify(v4.expedition.cargaison) && JSON.stringify(p.ressources) === JSON.stringify(v4.ressources), `E2f.3 : cargaison et réserves intactes (${JSON.stringify(p.ressources)})`);
  ok(JSON.stringify(p.vaisseau) === JSON.stringify({ niveaux: { coque: 1, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1, tourelles: 1 }, armes: ['canon', null], armesPossedees: ['canon'], modele: 'canonniere', modelesPossedes: ['canonniere'] })
    && p.depart === 1 && p.descente.record === 1 && e.galaxies === 1 && e.departProfondeur === 1, `E2f.3 : champs ajoutés depuis (vaisseau, départ, descente, parcours) ${JSON.stringify(p.vaisseau.armes)}`);
  const c = await cbt(page);
  ok(c.coque === 100 && c.bouclier === 50 && !erreurs.length, `E2f.3 : l'expédition reprend, coque et bouclier pleins (${erreurs.join(' | ')})`);
  await ctx.close();
}

for (const graine of graines) {
  const nom = `g${graine}`;
  console.log(`\n=== Partie ${nom} ===`);
  const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 } });
  // Graine fixée : Math.random rejoué depuis la graine (nouvelleGraine).
  await ctx.addInitScript((g) => {
    let s = g >>> 0;
    Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1800 }));
  }, graine);
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) erreurs.push(m.text()); });
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.EPAVE?.pret);

  await nouvellePartieJusquAuDepart(page, nom);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${dossier}/${nom}-depart.png` });
  await miner(page, nom);
  await combattre(page, nom, 'rejeton');
  await combattre(page, nom, 'sentinelle');
  await attaquerNid(page, nom);

  // Sauts jusqu'au repaire du gardien du secteur 1 (palier 5) : un de chaque type quand c'est
  // possible. EC : chaque galaxie du chapitre a ses sorties nommées ; on prend celles qui
  // avancent (palier plus bas, sans dépasser le 5).
  const faits = [];
  const voulus = ['troudenoir', 'faille', 'porte'];
  const avance = (e) => (s) => s.destination.profondeur > e.profondeur && s.destination.profondeur <= 5;
  for (let k = 0; k < 8 && (await ex(page)).profondeur < 5; k++) {
    const e = await ex(page);
    // EC : le repaire reste fermé tant que les indices ne révèlent pas le gardien ; les objectifs
    // sont joués dans ec.mjs, ici on les marque faits d'un coup.
    if (e.sorties.some((s) => s.vers === 's1g')) {
      note(`${nom} : repaire du gardien en vue, objectifs du secteur 1 marqués faits (joués dans ec.mjs)`);
      await page.evaluate(async () => {
        const { SECTEURS } = await import('./data/secteurs.js');
        const ids = SECTEURS[0].galaxies.flatMap((g) => g.objectifs.map((o) => o.id));
        window.EPAVE.partie.modifier((p) => { p.secteurs.objectifs = [...new Set([...p.secteurs.objectifs, ...ids])]; });
      });
    }
    const types = e.sorties.filter(avance(e)).map((s) => s.type);
    const type = voulus.find((t) => types.includes(t) && !faits.some((f) => f.type === t)) || types[0] || null;
    if (!type) { note(`${nom} : au palier ${e.profondeur}, aucune sortie ne mène au palier 5 sans le dépasser`); break; }
    if (type === 'porte' && (e.cargaison.donnees || 0) < 2) {
      note(`${nom} : porte ancienne vue au palier ${e.profondeur}, mais ${e.cargaison.donnees || 0} donnée(s) : on donne 2 données (sondage de planètes non joué)`);
      await page.evaluate(() => window.EPAVE.expedition.ajouter({ donnees: 2 }));
    }
    if (e.carburant < 1) { note(`${nom} : soute vide au palier ${e.profondeur}, on ajoute 1 carburant`); await page.evaluate(() => window.EPAVE.expedition.ajouter({ carburant: 1 })); }
    const r = await sauter(page, nom, type, avance(e));
    if (r && !r.refuse) faits.push(r);
    await page.waitForTimeout(600);
  }
  const typesFaits = [...new Set(faits.map((f) => f.type))];
  ok(typesFaits.length >= 2, `${nom} : sauts par ${typesFaits.join(', ')} (${faits.length} sauts)`);
  let e = await ex(page);
  ok(e.profondeur === 5, `${nom} : palier ${e.profondeur} atteint`);
  // E9 : la balise se pose en abattant le gardien (abattu ici d'un coup : son combat est essayé dans e9.mjs).
  await page.evaluate(() => { const B = window.EPAVE.expedition.combat.boss; for (const b of B.liste) if (b.type !== 'nidmere') B.essai.abattre(b.i); });
  await page.waitForTimeout(400);
  const pe = await partieEtat(page);
  ok(pe.secteurs.gardiens.includes(1), `${nom} : gardien du secteur 1 abattu (${JSON.stringify(pe.secteurs.gardiens)})`);
  await page.screenshot({ path: `${dossier}/${nom}-palier5.png` });
  // Combat au palier 5.
  await combattre(page, `${nom}-p5`, 'rejeton');

  // L'onglet du secteur ouvre la Cartographie des secteurs.
  await page.locator('.onglet-descente').click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/${nom}-descente.png` });
  await page.keyboard.press('Escape');

  // Retour et bilan.
  const cargo = (await ex(page)).cargaison;
  await page.locator('.cmd-bouton[data-id="rentrer"]').click();
  await page.getByRole('button', { name: 'Rentrer à la base', exact: true }).last().click();
  ok(await ecran(page) === 'bilan', `${nom} : bilan après « Rentrer à la base »`);
  const texteBilan = (await page.locator('#ecran-bilan').textContent()).replace(/\s+/g, ' ');
  ok(/Galaxies traversées/i.test(texteBilan), `${nom} : bilan : ${texteBilan.slice(0, 260)}`);
  await page.screenshot({ path: `${dossier}/${nom}-bilan.png` });
  await page.locator('#ecran-bilan .bouton-principal').click();
  // EC : le gardien abattu rallume un faisceau de la base, annoncé par une fenêtre.
  const faisceau = await page.locator('dialog[open].fenetre-faisceau').waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
  ok(faisceau, `${nom} : à la base, la fenêtre « faisceau rallumé »`);
  if (faisceau) await page.locator('dialog[open].fenetre-faisceau').getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(300);
  // Vie de la base : les survivants retrouvés pendant le chapitre arrivent après le faisceau.
  if (await page.locator('dialog.fenetre-sauvetage[open]').waitFor({ timeout: 2500 }).then(() => true).catch(() => false)) {
    note(`${nom} : sauvetage à la base (${await page.locator('dialog.fenetre-sauvetage[open] .pv-sauvetage').getAttribute('data-survivants')})`);
    await page.locator('dialog.fenetre-sauvetage[open]').getByRole('button', { name: /installer à la base/i }).click();
    await page.waitForTimeout(300);
  }
  const r = (await partieEtat(page)).ressources;
  note(`${nom} : cargaison rapportée ${JSON.stringify(cargo)} ; réserves ${JSON.stringify(r)}`);

  // Amélioration d'un module (le moins cher que l'on peut payer).
  await page.locator('#ecran-phare .module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  const achetables = await page.locator('#ch-panneau-modules .ch-acheter.bouton-principal').count();
  // DESIGN : « le premier niveau se paie après une ou deux sorties » (la ferraille vient surtout
  // des planètes sondées, que cette partie ne sonde pas) : sinon, une remarque, pas un échec.
  if (!achetables) note(`${nom} : aucun module encore payable après une sortie (${JSON.stringify((await partieEtat(page)).ressources)})`);
  if (achetables) {
    const id = await page.locator('#ch-panneau-modules .ch-acheter.bouton-principal').first().getAttribute('data-achat');
    await page.locator('#ch-panneau-modules .ch-acheter.bouton-principal').first().click();
    ok((await partieEtat(page)).vaisseau.niveaux[id] === 2, `${nom} : ${id} passe au niveau 2`);
  }
  await page.locator('#ecran-chantier .ch-retour').click();

  // Départ depuis le secteur 2, rouvert par le gardien, choisi à la Cartographie (depuis la préparation).
  await page.locator('.bouton-partir').click();
  await page.locator('#ecran-preparation .prep-depart button').click();
  await page.waitForTimeout(300);
  ok(await ouvert(page), `${nom} : la Cartographie s'ouvre depuis la préparation (écran ${await ecran(page)})`);
  await page.locator('dialog[open] .secteur-onglet[data-secteur="2"]').click();
  await page.locator('dialog[open] [data-lieu="s2a"] .noeud-bouton').click();
  await page.locator('dialog[open] [data-id="partir-ici"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/${nom}-cartographie.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  if (await ecran(page) !== 'preparation') { note(`${nom} : après la Cartographie, on est sur ${await ecran(page)}, pas sur la préparation`); await page.locator('.bouton-partir').click(); }
  const dep = await page.locator('.prep-depart-valeur').textContent();
  const s2a = await page.evaluate(async () => (await import('./data/secteurs.js')).SECTEURS[1].galaxies[0]);
  ok(dep === s2a.nom, `${nom} : la préparation montre le départ choisi (${dep})`);
  await page.locator('.prep-partir').click();
  await pret(page);
  e = await ex(page);
  ok(e.graine === s2a.graine, `${nom} : départ depuis ${s2a.nom}, secteur 2 (profondeur ${e.profondeur})`);

  // Chute volontaire : tir automatique coupé, on se jette dans un essaim.
  await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('epave.options')); });
  const ennemi = await chercherEnnemi(page, 'rejeton');
  if (ennemi) {
    await page.getByRole('button', { name: 'Options' }).click().catch(() => {});
    await page.locator('#opt-tir-auto').click();
    await page.keyboard.press('Escape');
    await page.evaluate(() => { const p = window.EPAVE.partie.etat.vaisseau; p.armes = [null, null]; });
    await teleporter(page, ennemi.x + 300, ennemi.y);
    const tombe = await attendre(page, () => window.EPAVE.expedition.etat.combat.ecranChute, null, 120000);
    ok(tombe, `${nom} : chute volontaire, écran « Vaisseau perdu »`);
    await page.screenshot({ path: `${dossier}/${nom}-chute.png` });
    if (tombe) {
      await page.locator('.chute-cadre .bouton-principal, .combat-chute .bouton-principal').first().click().catch(() => {});
      await page.waitForTimeout(300);
      const tb = (await page.locator('#ecran-bilan').textContent()).replace(/\s+/g, ' ');
      ok(await ecran(page) === 'bilan' && /perdu/i.test(tb), `${nom} : bilan de chute : ${tb.slice(0, 220)}`);
      await page.screenshot({ path: `${dossier}/${nom}-bilan-chute.png` });
    }
  } else note(`${nom} : pas d'essaim trouvé au palier 5 pour la chute`);
  ok(!erreurs.length, `${nom} : zéro erreur console (${erreurs.slice(0, 3).join(' | ')})`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est bon.');
process.exit(echecs ? 1 : 0);
