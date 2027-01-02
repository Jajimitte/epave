// Essai de la base vivant « comme un vrai joueur » : node tests/pv.mjs [dossier-captures]
// Port 8796, un navigateur à la fois (jamais en parallèle d'un autre essai).
// 1. Sauvetage : un survivant retrouvé en expédition (la mineuse de Sel-4, à Orra Brisée)
//    monte à bord, rentre à la base avec le vaisseau, la fenêtre de sauvetage le présente.
// 2. Installation : « Installer à la base » ; il occupe son emplacement, le module affiche
//    son nom et son service, le journal de la base garde l'arrivée et l'installation.
// 3. Services utilisables : troc de Maren (refusé puis fait), remise d'Orvel au Chantier,
//    stimpak de Hesse (une fois par retour), relevés d'Aron (scanner), journaux d'Ilse.
// 4. Plan construit : un plan retrouvé apparaît à la base, la construction refusée dit ce qui
//    manque, puis rouvre la serre (récolte au retour, une seule fois) ; le rayon tracteur
//    rouvre le quai (la suite dans tests/rt.mjs).
// 5. Faisceaux : éteint, vacillant quand le gardien est repéré, allumé quand il tombe (avec la
//    fenêtre d'EC « La base rallume un faisceau ») ; secteur 4 jamais allumé.
// 6. Migration d'une vraie sauvegarde de main (v14, tests/donnees/sauvegarde-main-v14.json :
//    expédition et abordage en cours) : copie brute avant migration, tout gardé, abordage
//    repris, migration idempotente (rechargements), survivants et plan au retour.
// 7. Migration d'une très ancienne sauvegarde (E2f.3, v4, tests/donnees/sauvegarde-e2f3-v4.json)
//    et d'une sauvegarde v1 (E1).
// Zéro erreur de console partout. Compte les échecs, ne s'arrête pas.
import { mkdirSync, readFileSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { VERSION_SAUVEGARDE } from './version.mjs';
import { SURVIVANTS, TROC } from '../data/survivants.js';
import { PLANS } from '../data/plans.js';
import { EMPLACEMENTS_PHARE } from '../data/phareVivant.js';
import { MODULES_VAISSEAU } from '../data/chantier.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = Number(process.env.EPAVE_PORT || 8796);
const ADRESSE = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const SAUVEGARDE_MAIN = readFileSync(new URL('./donnees/sauvegarde-main-v14.json', import.meta.url), 'utf8');
const SAUVEGARDE_V4 = readFileSync(new URL('./donnees/sauvegarde-e2f3-v4.json', import.meta.url), 'utf8');

async function ouvrir({ largeur = 1366, hauteur = 768 } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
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
const modifier = (page, fn, arg) => page.evaluate(({ f, a }) => { window.EPAVE.partie.modifier((e) => (0, eval)(f)(e, a)); window.EPAVE.partie.sauverMaintenant(); }, { f: fn.toString(), a: arg });
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 120000 });
async function fermerFenetres(page) {
  for (let k = 0; k < 8 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
}
async function rentrer(page) {
  await fermerFenetres(page);
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('#ecran-bilan:not([hidden])').waitFor({ timeout: 20000 });
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour à la base' }).click();
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'phare');
  await page.waitForTimeout(500);
}
async function ouvrirPoi(page, p) {
  await fermerFenetres(page);
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 170, p.y); x.identifierPres(600); x.combat.essai.vider(); }, p);
  await page.waitForTimeout(250);
  const e = await page.evaluate((p) => window.EPAVE.expedition.versEcran(p.x, p.y), p);
  await page.mouse.click(e.x, e.y);
  await page.waitForSelector('dialog[open]', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(150);
}
// Recharge la page et reprend la partie (la base s'ouvre ; ses fenêtres d'arrivée suivent).
async function continuer(page) {
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(700);
}
// Pose une sauvegarde brute dans le stockage (page vide, pour que le jeu ne la réécrive pas).
async function poser(page, brut) {
  await page.goto(`${ADRESSE}tests/vide.html`);
  await page.evaluate((b) => { localStorage.clear(); localStorage.setItem('epave.partie', b); }, brut);
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
}
// Installe, par la fenêtre de sauvetage, tous les survivants qui arrivent ; renvoie leur nombre
// (page.fenetresSauvetage : le nombre de fenêtres de sauvetage vues).
async function installerArrivees(page) {
  let n = 0;
  page.fenetresSauvetage = 0;
  for (let k = 0; k < 12; k++) {
    await page.waitForSelector('dialog[open]', { timeout: 2500 }).catch(() => {});
    const d = page.locator('dialog[open]');
    if (!(await d.count())) break;
    if (await page.locator('dialog.fenetre-sauvetage[open]').count()) {
      const ids = await page.locator('dialog.fenetre-sauvetage[open] .pv-sauvetage').getAttribute('data-survivants');
      await page.locator('dialog.fenetre-sauvetage[open]').getByRole('button', { name: /installer à la base/i }).click();
      n += ids.split(' ').length;
      page.fenetresSauvetage++;
    } else await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  return n;
}
const etatModule = (page, id) => page.locator(`.module[data-id="${id}"] .module-etat`).textContent();

// --- 1 et 2. Sauvetage et installation (Maren, Orra Brisée) ---------------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(300);
  ok(await page.locator('[data-id="phare-vivant"]').count() === 1 && /0\/12/.test(await page.locator('[data-id="phare-vivant"]').textContent()), 'Phare : bouton « La base 0/12 » sous les réserves');
  ok(await page.locator('.pv-voyants .pv-voyant').count() === 4, 'Phare : quatre voyants de faisceaux sous la lanterne');
  // Départ d'Orra Brisée (visitée), comme choisi à la Cartographie.
  await modifier(page, (e) => { e.secteurs.visites.push('s1b'); e.secteurs.depart = 's1b'; });
  await page.evaluate(() => window.EPAVE.partir());
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; window.EPAVE.expedition.combat.essai.invulnerable = 1e9; });
  const p = await page.evaluate(() => window.EPAVE.expedition.etat.pois.find((x) => x.objectif === 's1b-survivant'));
  ok(Boolean(p), 'sauvetage : la mineuse de Sel-4 attend sur une planète d\'Orra Brisée');
  await ouvrirPoi(page, p);
  const b = page.locator('dialog[open] button[data-id="objectif"]');
  ok(await b.count() === 1, 'sauvetage : panneau du survivant, « Ramener à bord »');
  await b.click();
  await page.waitForTimeout(400);
  let e = await partie(page);
  const journalExp = await page.evaluate(() => document.body.textContent);
  ok(e.secteurs.objectifs.includes('s1b-survivant') && !e.phare.survivants.maren, 'sauvetage : objectif fait, Maren à bord (pas encore à la base)');
  ok(/Maren est à bord/.test(journalExp), 'sauvetage : « Maren est à bord » dans le journal de l\'expédition');
  await page.waitForTimeout(5600);
  await page.screenshot({ path: `${dossier}/pv-a-bord.png` });
  await rentrer(page);
  await page.waitForSelector('dialog.fenetre-sauvetage[open]', { timeout: 8000 }).catch(() => {});
  const txt = await page.locator('dialog.fenetre-sauvetage[open]').textContent().catch(() => '');
  ok(/Maren/.test(txt) && /Mineuse de Sel-4/.test(txt) && /Troc/.test(txt), 'sauvetage : au retour, fenêtre « Sauvetage » de Maren (histoire, service)');
  await page.screenshot({ path: `${dossier}/pv-sauvetage.png` });
  e = await partie(page);
  ok(e.phare.survivants.maren === 'attend' && e.phare.journal.some((l) => /Maren compte ses pas/.test(l.t)), 'sauvetage : Maren arrive à la base (journal : arrivée)');
  // 2. Installation.
  await page.locator('dialog.fenetre-sauvetage[open]').getByRole('button', { name: 'Installer à la base' }).click();
  await page.waitForTimeout(500);
  e = await partie(page);
  ok(e.phare.survivants.maren === 'installe', 'installation : Maren installée');
  ok(/Maren · Troc/.test(await etatModule(page, 'marche')), `installation : le Marché affiche « Maren · Troc » (${await etatModule(page, 'marche')})`);
  ok(e.phare.journal.some((l) => /Maren s'installe \(comptoir du marché\)\. Troc : ouvert\./.test(l.t)), 'installation : ligne du journal de la base');
  ok(/1\/12/.test(await page.locator('[data-id="phare-vivant"]').textContent()), 'installation : « La base 1/12 »');
  await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
  await page.waitForSelector('dialog.fenetre-phare-vivant[open]');
  ok(await page.locator('[data-emplacement="comptoir"]').getAttribute('data-etat') === 'occupe'
    && await page.locator('[data-emplacement="archives"]').getAttribute('data-etat') === 'vide'
    && /Archiviste de la base/.test(await page.locator('[data-emplacement="archives"]').textContent()), 'emplacements : comptoir occupé ; les archives vides disent ce qu\'elles attendent');
  const nbEmpl = await page.locator('dialog[open] li.pv-emplacement').count();
  ok(nbEmpl === EMPLACEMENTS_PHARE.length && EMPLACEMENTS_PHARE.length === 12, `emplacements : nombre fixe (${nbEmpl} sur 12)`);
  ok(await page.locator('[data-emplacement="quai"]').getAttribute('data-etat') === 'ferme', 'emplacements : le quai attend son plan');
  ok(await page.evaluate(() => { const l = [...document.querySelectorAll('dialog[open] .pv-loin')]; return l.length > 0 && l.every((x) => !x.querySelector('.pv-indice')) && !/Vesper|Morrow/.test(document.querySelector('dialog[open]').textContent); }), 'fenêtre de la base : les secteurs coupés ne sont ni nommés ni racontés');
  await page.screenshot({ path: `${dossier}/pv-phare-1366.png` });
  await fermerFenetres(page);
  await continuer(page);
  ok(!(await page.locator('dialog.fenetre-sauvetage[open]').count()) && (await partie(page)).phare.survivants.maren === 'installe', 'rechargement : Maren reste installée, pas de nouvelle fenêtre');

  // --- 3. Services utilisables ------------------------------------------------------------------
  await modifier(page, (e) => { e.ressources.ferraille = 15; e.ressources.minerai = 0; });
  await page.locator('.module[data-id="marche"]').click();
  await page.waitForSelector('.base-panneau .pv-service[data-service="troc"]');
  ok(await page.locator('.base-panneau [data-troc]').count() === TROC.length, 'troc : les échanges de Maren dans la fenêtre du Marché');
  await page.locator('.base-panneau [data-troc="ferraille-minerai"]').click();
  await page.waitForTimeout(200);
  let r = (await partie(page)).ressources;
  ok(r.ferraille === 15 && r.minerai === 0 && /Il manque 5 ferraille/.test(await page.locator('.base-panneau .pv-refus').textContent()), 'troc refusé : ce qui manque est dit, rien n\'est retiré');
  await modifier(page, (e) => { e.ressources.ferraille = 45; });
  await page.locator('.base-panneau [data-troc="ferraille-minerai"]').click();
  await page.waitForTimeout(200);
  r = (await partie(page)).ressources;
  ok(r.ferraille === 25 && r.minerai === 10, `troc : 20 ferraille contre 10 minerai (${r.ferraille}, ${r.minerai})`);
  await page.screenshot({ path: `${dossier}/pv-troc.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // Les quatre autres survivants (objectifs faits plus tôt) : ils arrivent au prochain passage.
  const scanAvant = await page.evaluate(async () => (await import('./src/statsVaisseau.js')).statsVaisseau(window.EPAVE.partie.etat).scannerPortee);
  await modifier(page, (e) => { e.secteurs.objectifs.push('s1a-epave', 's1c-debris', 's2a-epave', 's2b-survivant'); e.journaux = ['j02', 'j07', 'froid2', 'froid1', 'chair1']; });
  await continuer(page);
  await page.waitForSelector('dialog.fenetre-sauvetage[open]', { timeout: 5000 }).catch(() => {});
  await page.screenshot({ path: `${dossier}/pv-sauvetage-plusieurs.png` });
  const n = await installerArrivees(page);
  e = await partie(page);
  ok(n === 4 && page.fenetresSauvetage === 1 && ['ilse', 'maren', 'aron', 'hesse', 'orvel'].every((id) => e.phare.survivants[id] === 'installe'), `installation : quatre survivants dans une seule fenêtre de sauvetage, tous installés (${n})`);
  await page.screenshot({ path: `${dossier}/pv-installes.png` });
  // Orvel : remise au Chantier.
  await modifier(page, (e) => { e.ressources.ferraille = 500; e.ressources.minerai = 500; e.ressources.donnees = 50; });
  await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'chantier');
  await page.waitForTimeout(400);
  const base = MODULES_VAISSEAU.find((m) => m.id === 'coque').niveaux[1].cout;
  const attendu = Object.fromEntries(Object.entries(base).map(([k, q]) => [k, Math.ceil(q * 0.85)]));
  const avant = (await partie(page)).ressources;
  await page.locator('[data-achat="coque"]').click();
  await page.waitForTimeout(300);
  const apres = (await partie(page)).ressources;
  ok(Object.entries(attendu).every(([k, q]) => avant[k] - apres[k] === q) && await page.locator('[data-remise]').count() > 0,
    `mécanique : niveau de coque payé avec la remise d'Orvel (${JSON.stringify(attendu)} au lieu de ${JSON.stringify(base)})`);
  await page.screenshot({ path: `${dossier}/pv-chantier-remise.png` });
  await page.locator('#ecran-chantier .ch-retour').click();
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'phare');
  // Hesse : un stimpak par retour.
  await modifier(page, (e) => { e.ressources.echantillons = 10; e.consommables.stimpak = 1; });
  // L'Infirmerie n'est pas bâtie : Hesse travaille au pied du phare, son service reste accessible.
  await page.locator('.module[data-id="phare"]').click({ position: { x: 20, y: 60 } });
  await page.waitForSelector('.base-panneau .pv-service[data-service="soins"]');
  await page.locator('.base-panneau [data-soins]').click();
  await page.waitForTimeout(200);
  e = await partie(page);
  ok(e.consommables.stimpak === 2 && e.ressources.echantillons === 7, 'soins : Hesse prépare un stimpak (3 échantillons)');
  await page.locator('.base-panneau [data-soins]').click();
  await page.waitForTimeout(200);
  e = await partie(page);
  ok(e.consommables.stimpak === 2 && /déjà/.test(await page.locator('.base-panneau .pv-service').textContent()), 'soins : une seule fois par retour');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // Aron : relevés (scanner +15 %).
  const scanApres = await page.evaluate(async () => (await import('./src/statsVaisseau.js')).statsVaisseau(window.EPAVE.partie.etat).scannerPortee);
  ok(scanApres === Math.round(scanAvant * 1.15), `relevés : le scanner porte 15 % plus loin (${scanAvant} -> ${scanApres})`);
  ok(/Aron · Relevés/.test(await etatModule(page, 'cartographie')), 'relevés : la Cartographie affiche « Aron · Relevés »');
  // Ilse : journaux de bord aux Archives.
  await page.locator('.module[data-id="archives"]').click();
  await page.waitForSelector('.base-panneau .pv-service[data-service="archives"]');
  const arch = await page.locator('.base-panneau .pv-service').textContent();
  ok(/Note du médecin/.test(arch) && /Fréquence d'urgence/.test(arch), 'archives : Ilse classe les journaux de bord trouvés');
  ok(/Ceux qui ont gelé \(2\/4\).*jour 2.*jour 5.*Ceux qui sont restés \(1\/4\)/s.test(arch), 'archives : les pages d\'une même histoire ensemble, dans l\'ordre du récit');
  await page.screenshot({ path: `${dossier}/pv-archives.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok(!page.erreurs.length, `sauvetage, installation, services : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 4. Plans : retrouvé, refusé, construit, récolte ; rayon tracteur « bientôt » ---------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(300);
  await modifier(page, (e) => { e.secteurs.objectifs.push('s1b-epave'); e.ressources = { ferraille: 10, minerai: 10, echantillons: 0, donnees: 0, noyaux: 0 }; });
  await continuer(page);
  let e = await partie(page);
  ok(e.phare.plans.serre === 'trouve' && e.phare.journal.some((l) => /Plan retrouvé : Serre hydroponique/.test(l.t)), 'plan : retrouvé dans la barge Kessel, il apparaît à la base (journal)');
  ok(await page.locator('[data-id="phare-vivant"] .pv-bouton-point:not([hidden])').count() === 1, 'plan : le bouton de la base signale qu\'il attend');
  await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
  await page.waitForSelector('dialog.fenetre-phare-vivant[open]');
  const serre = page.locator('[data-emplacement="serre"]');
  ok(await serre.getAttribute('data-etat') === 'plan', 'plan : l\'emplacement de la serre attend sa construction');
  await serre.locator('[data-construire]').click();
  await page.waitForTimeout(200);
  e = await partie(page);
  ok(e.phare.plans.serre === 'trouve' && e.ressources.ferraille === 10 && /Il manque 30 ferraille, 15 minerai et 6 échantillons/.test(await serre.textContent()), 'plan refusé : ce qui manque est dit, rien n\'est retiré');
  const P = PLANS.find((x) => x.id === 'serre');
  await page.evaluate((c) => { window.EPAVE.partie.modifier((e) => { e.ressources = { ...e.ressources, ferraille: c.ferraille + 5, minerai: c.minerai, echantillons: c.echantillons }; }); }, P.cout);
  await page.locator('[data-emplacement="serre"] [data-construire]').click();
  await page.waitForTimeout(300);
  e = await partie(page);
  ok(e.phare.plans.serre === 'construit' && e.ressources.ferraille === 5 && e.ressources.minerai === 0 && e.ressources.echantillons === 0, 'plan construit : coût payé, serre rouverte');
  ok(await page.locator('[data-emplacement="serre"]').getAttribute('data-etat') === 'rouvert' && e.phare.journal.some((l) => l.t === P.journal), 'plan construit : emplacement rouvert, ligne du journal');
  await page.screenshot({ path: `${dossier}/pv-plan-construit.png` });
  await fermerFenetres(page);
  // Récolte : au retour suivant seulement, une fois.
  await continuer(page);
  ok((await partie(page)).ressources.echantillons === 0, 'serre : pas de récolte sans nouveau retour');
  await modifier(page, (e) => { e.expeditions += 1; });
  await continuer(page);
  ok((await partie(page)).ressources.echantillons === 4, 'serre : 4 échantillons au retour');
  await continuer(page);
  ok((await partie(page)).ressources.echantillons === 4, 'serre : une seule récolte par retour');
  // Rayon tracteur (constructible depuis RT, essai complet dans tests/rt.mjs) : le quai rouvre.
  await modifier(page, (e) => { e.secteurs.objectifs.push('s4a-epave'); e.ressources = { ferraille: 999, minerai: 999, echantillons: 99, donnees: 99, noyaux: 9 }; });
  await continuer(page);
  await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
  await page.waitForSelector('dialog.fenetre-phare-vivant[open]');
  const quai = page.locator('[data-emplacement="quai"]');
  ok(await quai.getAttribute('data-etat') === 'plan' && await quai.locator('[data-construire]').count() === 1, 'rayon tracteur : retrouvé, constructible');
  await quai.locator('[data-construire]').click();
  e = await partie(page);
  ok(e.phare.plans['rayon-tracteur'] === 'construit' && e.ressources.ferraille === 849 && await quai.getAttribute('data-etat') === 'rouvert' && await quai.locator('.quai-liste li').count() === 4, 'quai : rouvert, quatre places');
  await fermerFenetres(page);
  ok(!page.erreurs.length, `plans : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 5. Faisceaux : éteint, vacillant, allumé -----------------------------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(300);
  const voyant = (sid) => page.locator(`.pv-voyants [data-secteur="${sid}"]`).getAttribute('data-etat');
  ok(await voyant(1) === 'eteint' && await voyant(4) === 'eteint', 'faisceaux : tous éteints au début');
  // Six objectifs du secteur 1 : le gardien est repéré, le faisceau vacille.
  await modifier(page, (e) => { e.secteurs.objectifs.push('s1a-signal', 's1a-nid', 's1b-nidmere', 's1c-signal', 's1c-nidmere', 's1a-epave'); });
  ok(await voyant(1) === 'vacillant' && await voyant(2) === 'eteint', 'faisceaux : gardien du secteur 1 repéré, faisceau vacillant');
  // Le gardien tombe (en expédition) ; au retour, EC rallume le faisceau.
  await modifier(page, (e) => { e.secteurs.gardiens.push(1); });
  await continuer(page);
  await page.waitForSelector('dialog.fenetre-faisceau[open]', { timeout: 6000 }).catch(() => {});
  ok(await page.locator('dialog.fenetre-faisceau[open]').count() === 1, 'faisceau : la fenêtre d\'EC « La base rallume un faisceau » s\'ouvre');
  await installerArrivees(page); // la fenêtre du faisceau, puis Ilse (épave de l'Opale)
  ok(await voyant(1) === 'allume' && await voyant(2) === 'eteint', 'faisceau : secteur 1 allumé, secteur 2 éteint');
  const e = await partie(page);
  ok(e.phare.faisceaux.join() === '1' && e.secteurs.faisceaux.join() === '1' && e.phare.journal.some((l) => /faisceau orangé marche de nouveau : Les Cendres d'Arkhal/.test(l.t)), 'faisceau : journal de la base, cohérent avec les secteurs d\'EC');
  await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
  await page.waitForSelector('dialog.fenetre-phare-vivant[open]');
  const etats = await page.locator('.pv-faisceau').evaluateAll((l) => l.map((x) => x.dataset.etat).join());
  ok(etats === 'allume,eteint,eteint,eteint', `faisceaux : fenêtre de la base (${etats})`);
  await page.screenshot({ path: `${dossier}/pv-faisceaux.png` });
  await fermerFenetres(page);
  // Tous les gardiens : trois faisceaux allumés, la Source jamais.
  const tout = await page.evaluate(async () => {
    const m = await import('./src/phareVivant.js');
    const e = JSON.parse(JSON.stringify(window.EPAVE.partie.etat));
    e.secteurs.gardiens = [1, 2, 3];
    return m.faisceauxEtat(e).map((x) => x.etat).join();
  });
  ok(tout.startsWith('allume,allume,allume,') && !tout.endsWith('allume'), `faisceaux : trois gardiens, trois faisceaux ; la Source reste éteinte (${tout})`);
  await page.screenshot({ path: `${dossier}/pv-phare-faisceau.png` });
  ok(!page.erreurs.length, `faisceaux : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 6. Migration d'une vraie sauvegarde de main (v14, expédition et abordage en cours) -----------
{
  const { ctx, page } = await ouvrir();
  const origine = JSON.parse(SAUVEGARDE_MAIN);
  await poser(page, SAUVEGARDE_MAIN);
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'abordage' && window.EPAVE.abordage.pret, null, { timeout: 90000 }).catch(() => {});
  ok(await page.evaluate(() => window.EPAVE.ecrans.actuel) === 'abordage', 'migration main : l\'abordage en cours reprend dans l\'épave');
  const copies = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie.avant-migration') || '[]'));
  ok(copies.length === 1 && copies[0].json === SAUVEGARDE_MAIN && copies[0].de === 14 && copies[0].vers === VERSION_SAUVEGARDE, 'migration main : copie brute de la sauvegarde gardée avant la migration');
  const e = await partie(page);
  ok(e.version === VERSION_SAUVEGARDE && e.phare && Object.keys(e.phare.survivants).length === 0 && e.phare.journal.length === 0, `migration main : version ${e.version}, champ phare neuf (rien inventé en expédition)`);
  const champs = ['ressources', 'modules', 'heros', 'consommables', 'expeditions', 'vaisseau', 'secteurs', 'journaux', 'plans', 'baie', 'crise', 'depart', 'descente', 'creeLe'];
  // Chaque valeur d'origine est encore là, à sa place ; un champ ajouté depuis (les tourelles) a le droit d'apparaître.
  const garde = (a, b) => (a && typeof a === 'object' ? Boolean(b) && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length) && Object.keys(a).every((k) => garde(a[k], b[k])) : a === b);
  if (garde({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }] }) || garde([1, 2], [1]) || !garde({ a: 1 }, { a: 1, b: 2 })) throw new Error('garde() ne voit pas une perte');
  const diff = champs.filter((k) => !garde(origine[k], e[k]));
  ok(!diff.length, `migration main : tout est gardé (${diff.join(', ') || champs.length + ' champs identiques'})`);
  const ex = ['graine', 'profondeur', 'pois', 'sorties', 'epaves', 'carburant', 'commenceLe'].filter((k) => JSON.stringify(e.expedition[k]) !== JSON.stringify(origine.expedition[k]));
  ok(!ex.length && e.expedition.abordage?.graine === origine.expedition.abordage.graine && e.expedition.abordage.poi === origine.expedition.abordage.poi,
    `migration main : expédition et abordage intacts${ex.length ? ` (différents : ${ex.join(', ')})` : ''}`);
  const avantG = (origine.expedition.greffes || []).length + (origine.expedition.greffesEtat?.attente || []).length;
  ok(e.expedition.cargaison.echantillons === (origine.expedition.cargaison.echantillons || 0) + 3 * avantG && e.expedition.cargaison.ferraille === origine.expedition.cargaison.ferraille && !('greffes' in e.expedition), `migration main : ${avantG} greffe(s) devenue(s) des échantillons, soute intacte`);
  // Idempotente : deux rechargements, rien ne change ni ne s'empile.
  for (let k = 0; k < 2; k++) {
    await page.reload();
    await page.waitForFunction(() => window.EPAVE?.pret);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'abordage' && window.EPAVE.abordage.pret, null, { timeout: 90000 }).catch(() => {});
  }
  const e2 = await partie(page);
  const copies2 = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie.avant-migration') || '[]'));
  ok(copies2.length === 1 && champs.every((k) => JSON.stringify(e2[k]) === JSON.stringify(e[k])) && JSON.stringify(e2.phare) === JSON.stringify(e.phare), 'migration main : idempotente (rechargements : même état, une seule copie)');
  // Une sauvegarde v14 qui porterait déjà un champ phare (partie importée d'une branche) le garde.
  const avecPhare = await page.evaluate(async (brut) => {
    const d = JSON.parse(brut);
    d.phare = { survivants: { maren: 'installe' }, plans: { serre: 'construit' }, faisceaux: [], journal: [{ le: 1, t: 'Ligne gardée.' }], soins: -1, recolte: 3 };
    const s = (await import('./src/sauvegarde.js')).partie;
    const avant = JSON.stringify(s.etat);
    const code = `EPAVE14-${btoa(unescape(encodeURIComponent(JSON.stringify(d)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}-`;
    let h = 0x811c9dc5; const j = JSON.stringify(d);
    for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    const r = s.importerCode(code + (h >>> 0).toString(16).padStart(8, '0').slice(0, 6));
    const p = JSON.parse(JSON.stringify(s.etat.phare));
    s.importerCode(s.exporterCode()); // relu une fois de plus : rien ne change
    const p2 = JSON.parse(JSON.stringify(s.etat.phare));
    localStorage.setItem('epave.partie', avant);
    return { r, p, p2 };
  }, SAUVEGARDE_MAIN);
  ok(avecPhare.r.ok && avecPhare.p.survivants.maren === 'installe' && avecPhare.p.plans.serre === 'construit' && avecPhare.p.journal[0].t === 'Ligne gardée.' && JSON.stringify(avecPhare.p) === JSON.stringify(avecPhare.p2),
    'migration : un champ phare déjà présent est gardé tel quel (idempotente)');
  // Sortie de l'épave, retour à la base : Maren et le plan de la serre arrivent.
  await poser(page, SAUVEGARDE_MAIN);
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'abordage' && window.EPAVE.abordage.pret, null, { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.locator('.ab-sortir').click();
  await page.waitForSelector('dialog[open]', { timeout: 30000 }).catch(() => {});
  await page.getByRole('button', { name: 'Reprendre le vol' }).click().catch(() => {});
  await pret(page);
  await rentrer(page);
  const n = await installerArrivees(page);
  const e3 = await partie(page);
  ok(n === 1 && e3.phare.survivants.maren === 'installe' && e3.phare.plans.serre === 'trouve' && e3.ressources.ferraille >= origine.ressources.ferraille,
    `migration main : au retour, Maren est sauvée et installée, le plan de la serre apparaît (${n})`);
  ok(!page.erreurs.length, `migration main : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 7. Migration de très anciennes sauvegardes (E2f.3 v4 avec expédition, E1 v1) ------------------
{
  const { ctx, page } = await ouvrir();
  const v4 = JSON.parse(SAUVEGARDE_V4);
  await poser(page, SAUVEGARDE_V4);
  await pret(page);
  const e = await partie(page);
  const copies = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie.avant-migration') || '[]'));
  ok(copies.length === 1 && copies[0].json === SAUVEGARDE_V4 && copies[0].de === 4, 'migration v4 : copie brute gardée avant');
  ok(e.version === VERSION_SAUVEGARDE && JSON.stringify(e.phare.survivants) === '{}' && JSON.stringify(e.ressources) === JSON.stringify(v4.ressources)
    && e.expedition.graine === v4.expedition.graine && JSON.stringify(e.expedition.cargaison) === JSON.stringify(v4.expedition.cargaison) && e.expedition.pois === v4.expedition.pois,
    `migration v4 -> v${e.version} : expédition en cours, cargaison et réserves gardées, Vie de la base neuf`);
  await rentrer(page);
  await page.waitForTimeout(600);
  ok(!(await page.locator('dialog.fenetre-sauvetage[open]').count()) && /0\/12/.test(await page.locator('[data-id="phare-vivant"]').textContent()), 'migration v4 : retour à la base, aucun survivant inventé');
  // E1 (v1) : la toute première sauvegarde.
  const v1 = JSON.stringify({ version: 1, creeLe: 1764800000000, derniereHeure: 1764800000000, tempsJeuMs: 120000, ressources: { ferraille: 7, carburant: 3, echantillons: 1, donnees: 0, noyaux: 0 }, modules: { chantier: { construit: true } }, expeditions: 2 });
  await poser(page, v1);
  await page.waitForTimeout(800);
  const e1 = await partie(page);
  const c1 = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie.avant-migration') || '[]'));
  ok(e1.version === VERSION_SAUVEGARDE && e1.ressources.ferraille === 7 && e1.expeditions === 2 && e1.phare && c1.some((c) => c.json === v1), 'migration v1 : partie gardée, copie brute avant, Vie de la base neuf');
  ok(!page.erreurs.length, `migrations anciennes : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- Capture en 1920 x 1080 : Phare et fenêtre de la base avec un peu de vie ---------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await modifier(page, (e) => {
    e.secteurs.objectifs.push('s1a-epave', 's1b-survivant', 's1b-epave', 's1c-debris', 's1a-signal', 's1a-nid', 's1b-nidmere', 's1c-signal');
    e.secteurs.gardiens.push(1); e.secteurs.faisceaux.push(1);
    e.ressources = { ferraille: 120, minerai: 60, echantillons: 20, donnees: 8, noyaux: 1 };
  });
  await continuer(page);
  await installerArrivees(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dossier}/pv-phare-1920.png` });
  await page.locator('[data-id="phare-vivant"]').evaluate((b) => b.click());
  await page.waitForSelector('dialog.fenetre-phare-vivant[open]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/pv-fenetre-1920.png` });
  ok(!page.erreurs.length, `captures : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// Téléphone debout : le bouton « La base » est le seul accès, il ne doit jamais être caché.
{
  const { ctx, page } = await ouvrir({ largeur: 390, hauteur: 844 });
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'phare');
  const b = page.locator('[data-id="phare-vivant"]');
  ok(await b.isVisible(), 'téléphone (390x844) : le bouton « La base » est visible');
  if (await b.isVisible()) {
    await b.click();
    await page.waitForSelector('dialog.fenetre-phare-vivant[open]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.pv-fenetre *')].every((x) => x.getBoundingClientRect().right <= innerWidth + 1)), 'téléphone : la fenêtre de la base tient en largeur');
    await page.screenshot({ path: `${dossier}/pv-fenetre-390.png` });
  }
  ok(!page.erreurs.length, `téléphone : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tous les essais de la base vivant passent.');
process.exit(echecs ? 1 : 0);
