// Essai de l'étape E7a « comme un vrai joueur » : node tests/e7a.mjs [dossier-captures]
// Chantier (améliorations du vaisseau, armement) et « Préparer l'expédition » : niveau 1
// identique au jeu d'avant, achat d'un niveau, refus faute de ressources (message clair),
// clics frénétiques, effet réel en expédition (soute, radar, scanner), achat du laser monté
// d'office, changement d'arme dans la préparation (mémorisé), départ en deux clics,
// migration d'une sauvegarde v4, aucune fenêtre qui défile, zéro erreur console.
// PC seulement (1366 x 768 et 1920 x 1080). Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { VERSION_SAUVEGARDE } from './version.mjs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { MODULES_VAISSEAU, ARMES_CHANTIER } from '../data/chantier.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8777;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const VITRINE = 1063;
const coutNiveau2 = (id) => MODULES_VAISSEAU.find((m) => m.id === id).niveaux[1].cout;
const prixLaser = ARMES_CHANTIER.find((a) => a.id === 'laser').prix;

async function ouvrir({ largeur = 1366, hauteur = 768 } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const etatPartie = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const donner = (page, r) => page.evaluate((r) => window.EPAVE.partie.modifier((e) => Object.assign(e.ressources, r)), r);
const ecran = (page) => page.evaluate(() => window.EPAVE.ecrans.actuel);
// Aucun élément de l'écran visible ne défile, et rien ne déborde de la fenêtre.
const defilements = (page) => page.evaluate(() => {
  const r = [];
  for (const e of document.querySelectorAll('.ecran:not([hidden]), .ecran:not([hidden]) *')) {
    const s = getComputedStyle(e);
    if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(s.overflowY)) r.push(e.className || e.tagName);
    const b = e.getBoundingClientRect();
    if (b.width && (b.bottom > innerHeight + 1 || b.right > innerWidth + 1) && !e.closest('svg')) r.push(`hors écran : ${e.className || e.tagName}`);
  }
  return r;
});
const vaisseauModule = (page) => page.evaluate(async () => {
  const m = await import('./src/vaisseau.js');
  const s = await import('./src/statsVaisseau.js');
  return { radar: m.radar(), soute: m.capaciteSoute(), stats: s.statsVaisseau(window.EPAVE.partie.etat) };
});

// --- 1. Nouvelle partie : contrat et niveau 1 identique au jeu d'avant -----------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  const e = await etatPartie(page);
  ok(JSON.stringify(e.vaisseau) === JSON.stringify({ niveaux: { coque: 1, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1, tourelles: 1 }, armes: ['canon', null], armesPossedees: ['canon'], modele: 'canonniere', modelesPossedes: ['canonniere'] }),
    `nouvelle partie : champ vaisseau du contrat (${JSON.stringify(e.vaisseau)})`);
  const v = await vaisseauModule(page);
  ok(JSON.stringify(v.stats) === JSON.stringify({ coqueMax: 100, bouclierMax: 50, bouclierRecharge: 10, radarPortee: 40000, scannerPortee: 650, soute: 4, vitesse: 300, tourelles: 3, tourellesPrecision: 40, tourellesCadence: 7, emplacements: 2 }),
    `statsVaisseau au niveau 1 : ${JSON.stringify(v.stats)}`);
  ok(v.radar.portee === 40000 && v.radar.identifie === false && v.soute === 4, `radar ${v.radar.portee} km (type ${v.radar.identifie ? 'identifié' : 'inconnu'}), soute ${v.soute} : comme avant`);

  // --- 2. Chantier ouvert depuis la base -------------------------------------------------
  await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  ok(await ecran(page) === 'chantier', 'Phare > Chantier : écran du Chantier');
  ok(await page.locator('.ch-panneau-modules .ch-module').count() === 6 && await page.locator('.ch-panneau-armement .ch-module[data-id="tourelles"]').count() === 1, '6 modules à améliorer, et les tourelles dans l\'onglet Armement');
  const crans = await page.locator('.ch-module[data-id="soute"] .ch-crans i').count();
  ok(crans === 5, `5 niveaux par module (${crans} crans)`);
  const effet = (await page.locator('.ch-module[data-id="soute"] .ch-effet-valeurs').textContent()).replace(/\s+/g, ' ').trim();
  ok(/^4 carburant ?→ ?5 carburant$/.test(effet), `effet actuel et suivant en clair : « ${effet} »`);
  ok((await defilements(page)).length === 0, `Chantier 1366 x 768 : rien ne défile ni ne déborde ${JSON.stringify(await defilements(page))}`);

  // --- 3. Refus faute de ressources --------------------------------------------------------
  const avant = await etatPartie(page);
  await page.locator('.ch-module[data-id="soute"] .ch-acheter').click();
  const refus = await page.locator('.ch-module[data-id="soute"] .ch-refus').textContent();
  ok(/Pas assez de ressources : il manque \d+ minerai/.test(refus), `refus : « ${refus} »`);
  ok((await page.locator('.annonce').last().textContent()).startsWith('Pas assez de ressources'), 'refus : annonce affichée');
  const apres = await etatPartie(page);
  ok(apres.vaisseau.niveaux.soute === 1 && JSON.stringify(apres.ressources) === JSON.stringify(avant.ressources), 'refus : rien acheté, rien retiré');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dossier}/e7a-1366-chantier-refus.png` });

  // --- 4. Achat d'un niveau ---------------------------------------------------------------
  const c = coutNiveau2('soute');
  await donner(page, { ferraille: 100, minerai: 100, donnees: 0 });
  await page.locator('.ch-module[data-id="soute"] .ch-acheter').click();
  let x = await etatPartie(page);
  ok(x.vaisseau.niveaux.soute === 2 && x.ressources.ferraille === 100 - c.ferraille && x.ressources.minerai === 100 - c.minerai,
    `achat : soute niveau 2, payé ${c.ferraille} ferraille et ${c.minerai} minerai (reste ${x.ressources.ferraille} et ${x.ressources.minerai})`);
  ok((await page.locator('.ch-module[data-id="soute"] .ch-niveau').textContent()).includes('Niveau 2'), 'la carte affiche « Niveau 2 »');
  ok((await page.locator('.ch-module[data-id="soute"] .ch-refus').textContent()) === '', 'plus de message de refus');
  ok((await page.locator('#ecran-chantier .ch-fiche').textContent()).includes('5 carburant'), 'fiche du vaisseau : soute 5');
  ok(await page.evaluate(() => document.activeElement?.dataset?.achat) === 'soute', 'le focus reste sur le bouton Améliorer');

  // Clics frénétiques : de quoi payer exactement deux niveaux du radar.
  const r2 = coutNiveau2('radar'), r3 = MODULES_VAISSEAU.find((m) => m.id === 'radar').niveaux[2].cout;
  await donner(page, { ferraille: r2.ferraille + r3.ferraille, minerai: r2.minerai + r3.minerai });
  for (let i = 0; i < 12; i++) await page.locator('.ch-module[data-id="radar"] .ch-acheter').click({ delay: 5 }).catch(() => {});
  x = await etatPartie(page);
  ok(x.vaisseau.niveaux.radar === 3 && x.ressources.ferraille === 0 && x.ressources.minerai === 0, `12 clics rapides : radar niveau ${x.vaisseau.niveaux.radar}, reste ${x.ressources.ferraille} ferraille et ${x.ressources.minerai} minerai (jamais négatif)`);
  const vr = await vaisseauModule(page);
  ok(vr.radar.portee === 70000 && vr.radar.identifie, `radar niveau 3 : ${vr.radar.portee} km, type identifié`);
  // Niveau maximal.
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.niveaux.moteurs = 5; }));
  ok(await page.locator('.ch-module[data-id="moteurs"] .ch-acheter').count() === 0 && (await page.locator('.ch-module[data-id="moteurs"]').textContent()).includes('Niveau maximal'), 'moteurs niveau 5 : « Niveau maximal », plus de bouton');
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.niveaux.moteurs = 1; }));

  // --- 5. Armement : laser acheté et monté d'office ----------------------------------------
  await page.getByRole('tab', { name: 'Armement' }).click();
  ok(await page.locator('#ch-panneau-armement').isVisible(), 'onglet Armement');
  ok(await page.locator('.ch-arme-bientot').count() === 0 && await page.locator('.ch-arme .ch-acheter').count() === 3, 'laser, roquettes et arc : en vente, plus rien « bientôt »');
  await page.locator('[data-arme="laser"]').click();
  ok((await page.locator('.ch-arme[data-id="laser"] .ch-refus').textContent()).includes('il manque'), 'laser sans ressources : refus clair');
  await donner(page, { ferraille: prixLaser.ferraille + 5, minerai: 0 });
  for (let i = 0; i < 5; i++) await page.locator('[data-arme="laser"]').click({ delay: 5 }).catch(() => {});
  x = await etatPartie(page);
  ok(JSON.stringify(x.vaisseau.armes) === '["canon","laser"]' && JSON.stringify(x.vaisseau.armesPossedees) === '["canon","laser"]',
    `laser acheté et monté d'office sur l'emplacement vide : ${JSON.stringify(x.vaisseau.armes)}`);
  ok(x.ressources.ferraille === 5 && x.ressources.minerai === 0, `laser payé une seule fois malgré 5 clics (reste ${x.ressources.ferraille} ferraille)`);
  ok((await page.locator('.ch-emplacements').textContent()).includes('Laser minier'), 'montage actuel : laser minier sur l’emplacement 2');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/e7a-1366-armement.png` });
  ok((await defilements(page)).length === 0, 'Armement 1366 x 768 : rien ne défile');
  // Une carte de module survolée éclaire sa pièce sur le plan.
  await page.getByRole('tab', { name: 'Modules' }).click();
  await page.locator('.ch-module[data-id="moteurs"]').hover();
  ok(await page.locator('.plan-baie [data-piece="moteurs"].allume').count() === 1, 'survol de Moteurs : les moteurs s’éclairent sur le plan');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/e7a-1366-chantier.png` });

  // --- 6. Préparer l'expédition : changement d'arme -----------------------------------------
  await page.keyboard.press('Escape');
  ok(await ecran(page) === 'phare', 'Échap : retour à la base');
  await page.locator('.bouton-partir').click();
  ok(await ecran(page) === 'preparation', 'Partir en expédition : écran de préparation');
  ok((await page.locator('.prep-depart-valeur').textContent()) === 'Vael-Cendre', 'point de départ : « Vael-Cendre », première galaxie du secteur 1');
  const rappel = (await page.locator('#prep-vaisseau-titre + .prep-rappel').textContent()).replace(/\s+/g, ' ');
  ok(rappel.includes('100 pts') && rappel.includes('50 pts') && rappel.includes('5 carburant'), `rappel coque, bouclier, soute : « ${rappel.trim()} »`);
  ok(await page.evaluate(() => document.activeElement?.classList.contains('prep-partir')), 'le focus est sur Partir');
  ok((await defilements(page)).length === 0, 'Préparation 1366 x 768 : rien ne défile');
  await page.locator('.prep-emplacement[data-emplacement="0"]').click();
  await page.locator('.prep-arme[data-arme="laser"]').click();
  x = await etatPartie(page);
  ok(JSON.stringify(x.vaisseau.armes) === '["laser","canon"]', `emplacement 1 + laser : les armes échangent leur place ${JSON.stringify(x.vaisseau.armes)}`);
  await page.locator('.prep-emplacement[data-emplacement="1"] .prep-vider').click();
  x = await etatPartie(page);
  ok(JSON.stringify(x.vaisseau.armes) === '["laser",null]', `Vider l'emplacement 2 : ${JSON.stringify(x.vaisseau.armes)}`);
  await page.locator('.prep-emplacement[data-emplacement="1"]').click();
  await page.locator('.prep-arme[data-arme="canon"]').click();
  // Clics frénétiques sur les armes et les emplacements : toujours un état valable.
  for (let i = 0; i < 10; i++) {
    await page.locator(`.prep-emplacement[data-emplacement="${i % 2}"]`).click({ delay: 2 });
    await page.locator(`.prep-arme[data-arme="${i % 3 ? 'laser' : 'canon'}"]`).click({ delay: 2 });
  }
  x = await etatPartie(page);
  const valable = x.vaisseau.armes.length === 2 && new Set(x.vaisseau.armes.filter(Boolean)).size === x.vaisseau.armes.filter(Boolean).length;
  ok(valable, `20 clics rapides : montage valable ${JSON.stringify(x.vaisseau.armes)}`);
  // Montage final voulu : canon puis laser.
  await page.locator('.prep-emplacement[data-emplacement="0"]').click();
  await page.locator('.prep-arme[data-arme="canon"]').click();
  await page.locator('.prep-emplacement[data-emplacement="1"]').click();
  await page.locator('.prep-arme[data-arme="laser"]').click();
  x = await etatPartie(page);
  ok(JSON.stringify(x.vaisseau.armes) === '["canon","laser"]', `montage : ${JSON.stringify(x.vaisseau.armes)}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dossier}/e7a-1366-preparation.png` });
  // Mémorisé : rechargement de la page, Continuer, Phare > Partir.
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  x = await etatPartie(page);
  ok(JSON.stringify(x.vaisseau.armes) === '["canon","laser"]' && x.vaisseau.niveaux.soute === 2 && x.vaisseau.niveaux.radar === 3, 'après rechargement : montage et niveaux gardés');

  // --- 7. Départ en deux clics, effet réel en expédition -----------------------------------
  await page.locator('.bouton-partir').click();
  await page.locator('.prep-partir').click();
  ok(await ecran(page) === 'expedition', 'deux clics (Partir en expédition, Partir) : en expédition');
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
  let ex = await page.evaluate(() => window.EPAVE.expedition.etat);
  ok(ex.carburant === 5 && ex.capacite === 5, `soute niveau 2 : ${ex.carburant}/${ex.capacite} carburant au départ`);
  ok((await page.locator('.exp-soute').getAttribute('aria-valuemax')) === '5' || (await page.locator('.exp-soute-valeur').textContent()).includes('5'), `console : soute sur 5 (${await page.locator('.exp-soute-valeur').textContent()})`);
  // Radar : un point non détecté à 62 000 km est repéré (portée 70 000 au niveau 3 ; 40 000 avant).
  const essaiRadar = await page.evaluate(() => {
    const x = window.EPAVE.expedition; const e = x.etat;
    // Le radar ne garde que les 3 points les plus proches : au plus 2 autres plus près.
    const libres = [...e.pois.filter((p) => p.etat === 0), ...e.sorties.filter((s) => s.etat === 0)];
    for (const p of e.pois) {
      if (p.etat !== 0) continue;
      for (let a = 0; a < 6.28; a += 0.1) {
        const px = p.x + Math.cos(a) * 62000, py = p.y + Math.sin(a) * 62000;
        if (Math.hypot(px, py) > e.rayon * 0.85) continue;
        if (libres.filter((q) => q !== p && Math.hypot(q.x - px, q.y - py) <= 62000).length <= 2) {
          x.teleporter(px, py); x.balayer();
          return { reperes: x.etat.reperes, cible: `poi${p.i}` };
        }
      }
    }
    return null;
  });
  ok(essaiRadar && essaiRadar.reperes.includes(essaiRadar.cible), `radar amélioré : un point à 62 000 km est repéré (${JSON.stringify(essaiRadar)})`);
  ok(Math.abs(ex.rayonScanner - 650 * { nebuleuse: 0.5, lourde: 1, morte: 1 }[ex.particularite]) < 1, `scanner niveau 1 : rayon ${ex.rayonScanner}`);
  await page.waitForTimeout(500);
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 8. Scanner et vitesse améliorés : effet en expédition ---------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.niveaux.scanner = 5; e.vaisseau.niveaux.moteurs = 5; }));
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
  const ex = await page.evaluate(() => window.EPAVE.expedition.etat);
  const k = { nebuleuse: 0.5, lourde: 1, morte: 1 }[ex.particularite];
  ok(Math.abs(ex.rayonScanner - 1100 * k) < 1, `scanner niveau 5 : rayon ${ex.rayonScanner} (1 100 x ${k})`);
  // Vitesse : pilotage au clavier une seconde, sans croisière ni boost.
  await page.locator('.exp-carte').focus();
  await page.keyboard.down('ArrowRight');
  // Le premier palier (deux images à la même vitesse), avant que la croisière s'enclenche : un délai fixe
  // tombait à côté sur une machine lente.
  const vit = await page.evaluate(() => new Promise((fin) => {
    let avant = -1, n = 0;
    const f = () => { const q = window.EPAVE.expedition.etat.vitesse; if ((q > 100 && Math.abs(q - avant) < 0.5) || ++n > 600) fin(q); else { avant = q; requestAnimationFrame(f); } };
    requestAnimationFrame(f);
  }));
  await page.keyboard.up('ArrowRight');
  ok(vit > 330 && vit < 380, `moteurs niveau 5 : ${Math.round(vit)} km/s en pilotage (375 ; 300 avant)`);
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 9. Migration d'une sauvegarde v4 (E2f, avant le Chantier) -----------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  await page.evaluate(() => {
    const P = window.EPAVE.partie;
    P.sauverMaintenant();
    const v4 = JSON.parse(localStorage.getItem('epave.partie'));
    v4.version = 4;
    delete v4.vaisseau;
    v4.ressources.minerai = 37;
    v4.expedition.carburant = 9; // impossible : la soute du niveau 1 en contient 4
    localStorage.setItem('epave.partie', JSON.stringify(v4));
    localStorage.removeItem('epave.partie.secours');
  });
  // Recharger sans laisser la page réécrire sa sauvegarde actuelle par-dessus.
  await page.evaluate(() => { const s = localStorage.setItem.bind(localStorage); localStorage.setItem = (k, v) => (k.startsWith('epave.partie') ? undefined : s(k, v)); });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  const brut = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie')));
  ok(brut.version === 4 && !brut.vaisseau, 'sauvegarde v4 en place (sans champ vaisseau)');
  await page.getByRole('button', { name: /Continuer/ }).click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  const e = await etatPartie(page);
  ok(e.version === VERSION_SAUVEGARDE, `migrée en version ${e.version}`);
  ok(JSON.stringify(e.vaisseau) === JSON.stringify({ niveaux: { coque: 1, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1, tourelles: 1 }, armes: ['canon', null], armesPossedees: ['canon'], modele: 'canonniere', modelesPossedes: ['canonniere'] }),
    `ancien joueur : tout au niveau 1, canon monté (${JSON.stringify(e.vaisseau)})`);
  ok(e.ressources.minerai === 37 && e.expedition && e.expedition.carburant === 4, `réserves et expédition gardées (minerai ${e.ressources.minerai}, carburant ramené à ${e.expedition?.carburant}/4)`);
  // Sauvegarde v6 (E3/E4, avant le Chantier) : niveaux et emplacements hors des règles du Chantier.
  await page.evaluate(() => {
    const P = window.EPAVE.partie;
    P.sauverMaintenant();
    const v6 = JSON.parse(localStorage.getItem('epave.partie'));
    v6.version = 6;
    v6.vaisseau = { niveaux: { coque: 12, bouclier: 2, radar: 1, scanner: 1, soute: 1, moteurs: 1 }, armes: ['canon', 'laser', null, 'arc'], armesPossedees: ['canon', 'laser'] };
    localStorage.setItem('epave.partie', JSON.stringify(v6));
    localStorage.removeItem('epave.partie.secours');
    const s = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (k, v) => (k.startsWith('epave.partie') ? undefined : s(k, v));
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  const e6 = await etatPartie(page);
  ok(e6.version === VERSION_SAUVEGARDE && e6.vaisseau.niveaux.coque === 5 && e6.vaisseau.niveaux.bouclier === 2 && JSON.stringify(e6.vaisseau.armes) === '["canon","laser"]',
    `migration v6 -> v${e6.version} : vaisseau aux règles du Chantier (${JSON.stringify(e6.vaisseau)})`);
  // Sauvegarde abîmée : armes inconnues, niveaux absurdes.
  const v = await page.evaluate(async () => {
    const s = await import('./src/statsVaisseau.js');
    return s.validerVaisseau({ niveaux: { coque: 9, radar: -3, soute: '2' }, armes: ['laser', 'laser', 'canon'], armesPossedees: ['bazooka', 'laser'] });
  });
  ok(JSON.stringify(v) === JSON.stringify({ niveaux: { coque: 5, bouclier: 1, radar: 1, scanner: 1, soute: 2, moteurs: 1, tourelles: 1 }, armes: ['laser', null], armesPossedees: ['canon', 'laser'], modele: 'canonniere', modelesPossedes: ['canonniere'] }),
    `sauvegarde abîmée corrigée : ${JSON.stringify(v)}`);
  ok(page.erreurs.filter((t) => !/Sauvegarde illisible/.test(t)).length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 10. 1920 x 1080 : captures, rien ne défile ----------------------------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await donner(page, { ferraille: 60, minerai: 30, donnees: 1 });
  await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.locator('.ch-module[data-id="scanner"] .ch-acheter').click();
  await page.locator('.ch-module[data-id="bouclier"]').hover();
  await page.waitForTimeout(700);
  ok((await defilements(page)).length === 0, 'Chantier 1920 x 1080 : rien ne défile ni ne déborde');
  await page.screenshot({ path: `${dossier}/e7a-1920-chantier.png` });
  await page.getByRole('tab', { name: 'Armement' }).click();
  await page.locator('[data-arme="laser"]').click();
  await page.waitForTimeout(700);
  ok((await defilements(page)).length === 0, 'Armement 1920 x 1080 : rien ne défile');
  await page.screenshot({ path: `${dossier}/e7a-1920-armement.png` });
  await page.locator('#ecran-chantier .ch-retour').click();
  await page.locator('.bouton-partir').click();
  await page.waitForTimeout(3600); // les annonces du Chantier s'effacent
  ok((await defilements(page)).length === 0, 'Préparation 1920 x 1080 : rien ne défile');
  await page.screenshot({ path: `${dossier}/e7a-1920-preparation.png` });
  // Cartographie (E3) : sa fenêtre s'ouvre par-dessus la préparation, qu'on retrouve en la fermant.
  await page.getByRole('button', { name: 'Cartographie' }).click();
  const carto = await page.locator('dialog[open] .cartographie-secteurs').count();
  await page.keyboard.press('Escape');
  ok(carto === 1 && await ecran(page) === 'preparation', `lien Cartographie : fenêtre ouverte sur la préparation (${await ecran(page)})`);
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 11. Hangar 3D : le vrai vaisseau dans le Chantier et la préparation ----------------------
{
  const { ctx, page } = await ouvrir();
  const hangar = () => page.evaluate(async () => (await (await import('./src/hangar3d.js')).chargerHangar()).etat);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await donner(page, { ferraille: 60, minerai: 30 });
  await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.waitForSelector('#ecran-chantier .ch-plan[data-vue="3d"]', { timeout: 30000 });
  ok(await page.locator('#ecran-chantier .ch-plan .hangar-canvas').isVisible(), 'Chantier : le vaisseau 3D remplace le plan');
  ok(!(await page.locator('#ecran-chantier .ch-plan .plan-vaisseau').isVisible()), 'Chantier : le plan 2D est caché');
  const i0 = (await hangar()).images;
  await page.waitForTimeout(600);
  ok((await hangar()).images > i0, 'Chantier : le hangar s’anime');
  for (const m of ['coque', 'bouclier', 'radar', 'scanner', 'soute', 'moteurs']) {
    await page.locator(`.ch-module[data-id="${m}"]`).hover();
    ok((await hangar()).piece === m, `module ${m} désigné : éclairé sur le modèle 3D`);
  }
  await page.locator('.ch-onglet').first().hover();
  ok((await hangar()).piece === null, 'plus rien d’éclairé hors des cartes');
  // Glisser et molette.
  const b = await page.locator('#ecran-chantier .hangar-canvas').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(b.x + b.width / 2 + k * 25, b.y + b.height / 2 + k * 4);
  await page.mouse.up();
  await page.mouse.wheel(0, 400);
  await page.mouse.wheel(0, -900);
  ok(await ecran(page) === 'chantier', 'glisser et molette : on reste au Chantier');
  // Achat du laser : il apparaît monté sur le modèle.
  await page.getByRole('tab', { name: 'Armement' }).click();
  await page.locator('[data-arme="laser"]').click();
  ok(JSON.stringify((await hangar()).armes) === '["canon","laser"]', `armes du modèle : ${JSON.stringify((await hangar()).armes)}`);
  // Retour à la base : le hangar s'arrête.
  await page.locator('#ecran-chantier .ch-retour').click();
  const i1 = (await hangar()).images;
  await page.waitForTimeout(400);
  ok((await hangar()).images === i1, 'hors du Chantier : plus aucune image 3D calculée');
  // Préparation : même modèle, pastilles sur les armes.
  await page.locator('.bouton-partir').click();
  await page.waitForSelector('#ecran-preparation .prep-plan[data-vue="3d"]');
  ok(await page.locator('#ecran-preparation .prep-plan .hangar-canvas').count() === 1, 'Préparation : le canvas 3D a suivi');
  ok(await page.locator('#ecran-preparation .hangar-pastille').nth(1).isVisible(), 'Préparation : pastilles 1 et 2 sur les armes');
  await page.waitForTimeout(300);
  await page.locator('#ecran-preparation .hangar-pastille[data-pastille="1"]').click();
  ok(await page.locator('.prep-emplacement[data-emplacement="1"]').getAttribute('aria-checked') === 'true', 'pastille 2 : désigne l’emplacement 2');
  ok((await hangar()).choisi === 1, 'emplacement 2 mis en évidence sur le modèle');
  await page.locator('.prep-emplacement[data-emplacement="0"] .prep-vider').click();
  ok(JSON.stringify((await hangar()).armes) === '[null,"laser"]', 'emplacement vidé : support nu sur le modèle');
  await page.locator('.prep-emplacement[data-emplacement="0"]').click();
  await page.locator('.prep-arme[data-arme="canon"]').click();
  // Allers-retours frénétiques.
  for (let k = 0; k < 6; k++) {
    await page.locator('#ecran-preparation .ch-retour').click();
    await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
    await page.locator('#ecran-chantier .ch-retour').click();
    await page.locator('.bouton-partir').click();
  }
  await page.waitForSelector('#ecran-preparation .prep-plan[data-vue="3d"] .hangar-canvas');
  const i2 = (await hangar()).images;
  await page.waitForTimeout(500);
  ok((await hangar()).images > i2, 'après les allers-retours : le hangar tourne toujours');
  // Mesure, processeur ralenti 4 fois. Sans carte graphique (SwiftShader), le nombre d'i/s est
  // indicatif (comme e2.mjs) ; on vérifie le calcul JS d'une image et l'allègement automatique.
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.locator('#ecran-preparation .ch-retour').click();
  await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.waitForTimeout(800);
  const a = await hangar();
  await page.waitForTimeout(3000);
  const m1 = await hangar();
  await page.waitForTimeout(9000); // le temps que l'allègement agisse
  const a2 = await hangar();
  await page.waitForTimeout(3000);
  const m2 = await hangar();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const ips1 = (m1.images - a.images) / 3, ips2 = (m2.images - a2.images) / 3;
  console.log(`     (indicatif, rendu logiciel) hangar 3D, processeur x4 : ${ips1.toFixed(1)} i/s au départ, ${ips2.toFixed(1)} i/s après allègement (densité ${m2.densite}, cran ${m2.cran}) ; calcul JS ${m2.calcul.toFixed(1)} ms`);
  ok(m2.calcul < 8, `calcul JS d'une image du hangar au processeur x4 : ${m2.calcul.toFixed(1)} ms`);
  ok(ips2 >= 45 || m2.cran > 0, `affichage fluide ou allégé automatiquement (cran ${m2.cran})`);
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await page.screenshot({ path: `${dossier}/e7a-hangar3d.png` });
  await ctx.close();
}

// --- 12. Sans WebGL : le plan 2D reste ---------------------------------------------------
{
  const ctx = await navigateur.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => {
    const avant = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...r) { return /webgl/.test(type) ? null : avant.call(this, type, ...r); };
  });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.locator('.module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.waitForSelector('#ecran-chantier .ch-plan[data-vue="2d"]');
  ok(await page.locator('#ecran-chantier .plan-vaisseau').isVisible(), 'sans WebGL : le plan 2D reste affiché');
  await page.locator('.ch-module[data-id="radar"]').hover();
  ok(await page.locator('#ecran-chantier .pv-piece[data-piece="radar"].allume').count() === 1, 'sans WebGL : le plan s’éclaire toujours');
  ok(erreurs.length === 0, `sans WebGL : aucune erreur (${erreurs.join(' | ')})`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `\n${echecs} échec(s).` : '\nTout est bon.');
process.exit(echecs ? 1 : 0);
