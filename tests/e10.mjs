// Essai de l'étape E10 « comme un vrai joueur » : node tests/e10.mjs [dossier-captures]
// Crises de campagne : règles de déclenchement (jamais avant la 3e expédition, une seule à la
// fois, chacune une fois), Nécrose déclenchée par la contamination, saut bloqué, les trois
// choix (remède par une quête, attente payée qui revient, sacrifice confirmé), les trois
// sortes de quête (point marqué, nid marqué détruit au combat, galaxie marquée par une
// sortie), suivi dans la console et à la base, modules de la base tenus (Chantier, Cartographie),
// Brèche qui bloque la distorsion, rechargement en pleine quête, clics frénétiques, migration
// d'une sauvegarde v7, coût d'une image avec une crise suivie, zéro erreur console, captures
// en 1366 x 768 et 1920 x 1080. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import {
  verifier, bloque, choisir, criseDepart, validerCrise, choisirCible, guerir, criseActive, prixAttente, apercuSacrifice, compterEpave, objectif,
} from '../src/crises.js';
import { modificateurs } from '../src/modificateurs.js';
import { CRISES } from '../data/crises.js';
import { genererGalaxie } from '../src/galaxie.js';
import { VERSION_SAUVEGARDE } from './version.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8790;
const URL = `http://localhost:${PORT}/`;
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const VITRINE = 1063;
const MIN = 60000;

// --- 0. Logique pure (Node) -----------------------------------------------------------------
{
  const base = (o = {}) => ({
    expeditions: 3, tempsJeuMs: 30 * MIN,
    ressources: { ferraille: 40, minerai: 10, echantillons: 10, donnees: 10, noyaux: 0 },
    vaisseau: { niveaux: { coque: 1, bouclier: 1, radar: 2, scanner: 1, soute: 1, moteurs: 2 }, armes: ['canon', null], armesPossedees: ['canon'] },
    descente: { record: 6, balises: [5] }, depart: 5, crise: criseDepart(), ...o,
  });
  ok(CRISES.length === 5 && ['necrose', 'ia', 'breche', 'passager', 'echo'].every((id) => CRISES.some((c) => c.id === id)), 'cinq crises : Nécrose, IA parasite, Brèche, Passager, Écho');
  ok(CRISES.every((c) => c.remede.quete && c.attente.cout && c.sacrifice.perte), 'chacune a un remède par quête, une attente et un sacrifice');
  ok(new Set(CRISES.map((c) => c.declencheur.type)).size === 4, 'déclencheurs : profondeur, contamination, épaves, temps de jeu');
  let e = base({ expeditions: 2 });
  ok(verifier(e, { enExpedition: true, contamination: 95, profondeur: 9 }) === null, 'jamais avant la 3e expédition');
  e = base({ tempsJeuMs: 5 * MIN });
  ok(verifier(e, { enExpedition: true, contamination: 95 }) === null, 'jamais avant le temps de jeu minimal');
  e = base();
  ok(verifier(e, { enExpedition: true, contamination: 40, profondeur: 1 }) === null, 'rien sous les seuils');
  ok(verifier(e, { enExpedition: true, contamination: 60, profondeur: 9 })?.id === 'necrose', 'contamination 60 et profondeur 9 : la Nécrose (priorité)');
  ok(bloque('saut', e) && !bloque('distorsion', e) && !bloque('module:chantier', e), 'Nécrose : bloque le saut, rien d\'autre');
  ok(modificateurs(e).vitesse === -10, `source « crises » des modificateurs : vitesse ${modificateurs(e).vitesse}`);
  ok(verifier(e, { enExpedition: true, contamination: 99, profondeur: 9 }) === null, 'une seule crise active à la fois');
  // Attente : coût, levée, retour, prix qui monte.
  let r = choisir(e, 'attente', { enExpedition: true });
  ok(r.ok && e.ressources.echantillons === 7 && criseActive(e).statut === 'attente' && !bloque('saut', e) && !modificateurs(e).vitesse, 'attente : 3 échantillons payés, saut rendu, modificateurs levés');
  ok(!choisir(e, 'attente').ok, 'attente : pas de double paiement');
  e.expeditions = 4;
  ok(criseActive(e).statut === 'attente', 'attente : couvre l\'expédition suivante');
  e.expeditions = 5;
  ok(criseActive(e).statut === 'revenue' && bloque('saut', e), 'attente finie : la crise revient');
  ok(prixAttente(e).echantillons === 5, `deuxième attente plus chère (${prixAttente(e).echantillons} échantillons)`);
  e.ressources.echantillons = 2;
  r = choisir(e, 'attente');
  ok(!r.ok && r.manque?.echantillons === 3 && e.ressources.echantillons === 2, 'attente refusée : dit ce qui manque, ne retire rien');
  // Sacrifice : niveau perdu, fin, répit.
  ok(apercuSacrifice(e)[0]?.id === 'moteurs', 'aperçu du sacrifice : moteurs');
  r = choisir(e, 'sacrifice');
  ok(r.ok && e.vaisseau.niveaux.moteurs === 1 && !e.crise.active && e.crise.resolues[0]?.par === 'sacrifice', 'sacrifice : moteurs 2 -> 1, crise terminée');
  ok(verifier(e, { enExpedition: true, contamination: 99, profondeur: 9 }) === null, 'répit après une crise');
  e.expeditions = 8;
  ok(verifier(e, { enExpedition: true, contamination: 99, profondeur: 9 })?.id === 'breche', 'après le répit, une autre crise (la Nécrose ne revient jamais)');
  ok(bloque('distorsion', e) && modificateurs(e).contamination === 40, 'Brèche : distorsion bloquée, contamination +40 %');
  // Sacrifice au niveau 1 : ressources à la place.
  e.vaisseau.niveaux.soute = 1;
  choisir(e, 'sacrifice');
  ok(e.ressources.ferraille === 28 && e.ressources.minerai === 4, `sacrifice au niveau 1 : ressources à la place (ferraille ${e.ressources.ferraille}, minerai ${e.ressources.minerai})`);
  // Passager (épaves, à la base) puis IA (temps de jeu) et son sacrifice (données).
  e = base();
  for (let k = 0; k < 3; k++) compterEpave(e);
  ok(verifier(e, { enExpedition: false })?.id === 'passager' && bloque('module:cartographie', e), 'trois épaves visitées : Passager, Cartographie tenue');
  choisir(e, 'sacrifice');
  ok(e.ressources.ferraille === 20 && e.ressources.echantillons === 5, 'sacrifice du Passager : moitié des réserves');
  e = base({ tempsJeuMs: 80 * MIN });
  ok(verifier(e, { enExpedition: false })?.id === 'ia' && bloque('module:chantier', e), '80 min de jeu : IA parasite, Chantier tenu');
  choisir(e, 'sacrifice');
  ok(e.ressources.donnees === 5 && e.descente.balises.length === 1, 'sacrifice de l\'IA : moitié des données perdue, balises gardées');
  ok(verifier(base(), { enExpedition: false, contamination: 99, profondeur: 9 }) === null, 'hors expédition, ni contamination ni profondeur');
  // Remède : quêtes.
  const g = genererGalaxie(VITRINE, 1);
  e = base();
  verifier(e, { enExpedition: true, contamination: 60 });
  choisir(e, 'remede');
  const info = { x: g.depart.x, y: g.depart.y, etatPoi: () => 0, nidDetruit: () => false };
  let c = choisirCible(e, g, info);
  ok(c && c.genre === 'poi' && ['epave', 'planete'].includes(g.pois[c.i].type) && objectif(e).includes('marqué'), `quête « objet » : ${c && g.pois[c.i].type} marqué`);
  ok(choisirCible(e, g, { ...info, x: 0, y: 0 })?.i === c.i, 'la cible choisie est gardée dans la même galaxie');
  const res = guerir(e);
  ok(res?.id === 'necrose' && e.ressources.echantillons === 14 && !e.crise.active && e.crise.resolues[0].par === 'remede', 'guérison : récompense versée, crise terminée');
  e = base();
  e.crise.active = { id: 'passager', depuis: 3, vue: true, choix: 'remede', attentes: 0, jusqua: 0, revenue: false, quete: null };
  c = choisirCible(e, g, info);
  ok(c && g.pois[c.i].type === 'nid', 'quête « nid » : un nid marqué');
  e.crise.active.quete = null;
  ok(choisirCible(e, g, { ...info, nidDetruit: (i) => i === c.i })?.i !== c.i, 'un nid déjà détruit n\'est pas marqué');
  e = base();
  e.crise.active = { id: 'ia', depuis: 3, vue: true, choix: 'remede', attentes: 0, jusqua: 0, revenue: false, quete: null };
  c = choisirCible(e, g, info);
  const dest = c && g.sorties[c.i].destination;
  ok(c?.genre === 'sortie' && e.crise.active.quete.dest === dest.graine, 'quête « galaxie » : une sortie marquée, sa destination est la galaxie marquée');
  const g2 = genererGalaxie(dest.graine, dest.profondeur);
  c = choisirCible(e, g2, { ...info, x: g2.depart.x, y: g2.depart.y });
  ok(c?.genre === 'poi' && ['anomalie', 'signal', 'epave'].includes(g2.pois[c.i].type), 'dans la galaxie marquée : un point marqué');
  // Sauvegarde du champ crise.
  const v = validerCrise(JSON.parse(JSON.stringify(e.crise)));
  ok(JSON.stringify(v) === JSON.stringify(e.crise), 'champ crise : relu à l\'identique');
  ok(JSON.stringify(validerCrise({ active: { id: 'inconnue' }, resolues: 'x', epaves: -4 })) === JSON.stringify(criseDepart()), 'champ crise abîmé : remis à neuf');
}

// --- Navigateur ---------------------------------------------------------------------------
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const pages = [];

async function ouvrir(largeur = 1366, hauteur = 768) {
  // Une page par section : la précédente est fermée (sinon les scènes 3D s'accumulent et le
  // rendu logiciel sature le processeur ; correctif de la fusion E5).
  for (const p of pages.splice(0)) await p.context().close().catch(() => {});
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  pages.push(page);
  return page;
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const crise = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat.crise)));
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 60, n), Math.round(s * 60));
const dialogue = (page, classe = 'fenetre-crise') => page.locator(`dialog.${classe}[open]`);
const ecranCrise = (page) => page.locator('dialog.fenetre-crise[open]:not(.fenetre-crise-fin):not(.fenetre-crise-bloque)');
// Nouvelle partie préparée (expeditions, temps de jeu, ressources, crise...), puis l'écran voulu.
async function nouvelle(page, reglage) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((r) => {
    const e = window.EPAVE.partie.etat;
    window.EPAVE.partie.modifier((x) => {
      x.expeditions = r.expeditions ?? 2;
      x.tempsJeuMs = (r.minutes ?? 30) * 60000;
      Object.assign(x.ressources, r.ressources || {});
      if (r.niveaux) Object.assign(x.vaisseau.niveaux, r.niveaux);
      if (r.crise) x.crise.active = { depuis: x.expeditions, vue: true, choix: null, attentes: 0, jusqua: 0, revenue: false, quete: null, ...r.crise };
      if (r.balises) { x.descente.balises = r.balises; x.descente.record = Math.max(...r.balises); }
    });
    return e;
  }, reglage);
}
async function partir(page, graine = VITRINE, profondeur = null) {
  await page.evaluate(({ g, p }) => window.EPAVE.partir(g, p), { g: graine, p: profondeur });
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
async function ouvrirSortie(page, i) {
  const s = (await etat(page)).sorties[i];
  await page.evaluate((s) => { const x = window.EPAVE.expedition; x.teleporter(s.x + 95, s.y); x.identifierPres(400); }, s);
  await page.waitForFunction((i) => window.EPAVE.expedition.etat.proche === `sortie${i}`, i, { timeout: 10000 });
  if (!(await page.locator('dialog[open] button[data-id="sauter"]').count())) await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="sauter"]').waitFor({ timeout: 20000 });
  return s;
}
async function ouvrirPoi(page, i) {
  const p = (await etat(page)).pois[i];
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 60, p.y); }, p);
  await page.waitForFunction((i) => window.EPAVE.expedition.etat.proche === `poi${i}`, i, { timeout: 10000 });
  if (!(await page.locator('dialog[open]').count())) await page.keyboard.press('KeyE');
  await page.locator('dialog[open]').first().waitFor({ timeout: 20000 });
  return p;
}
async function rentrer(page) {
  await page.locator('.cmd-bouton[data-id="rentrer"]').click();
  await page.locator('dialog[open] .bouton-principal').click();
  await page.waitForFunction(() => document.body.dataset.ecran === 'bilan');
  await page.locator('#ecran-bilan .bouton-principal').click();
  await page.waitForFunction(() => document.body.dataset.ecran === 'phare');
}
const fermerTout = async (page) => { while (await page.locator('dialog[open]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };
const sansDefilement = (page) => page.evaluate(() => {
  const d = document.querySelector('dialog[open] .fenetre-corps');
  const r = document.querySelector('dialog[open] .fenetre-cadre')?.getBoundingClientRect();
  return Boolean(d) && d.scrollHeight <= d.clientHeight + 1 && r.top >= 0 && r.bottom <= innerHeight;
});
const lisible = (page) => page.evaluate(() => {
  const mini = [...document.querySelectorAll('dialog[open] *')].filter((n) => n.childNodes.length && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
    .map((n) => parseFloat(getComputedStyle(n).fontSize));
  const boutons = [...document.querySelectorAll('dialog[open] button')].filter((b) => b.offsetParent);
  const tailles = boutons.map((b) => { const r = b.getBoundingClientRect(); return { t: Math.min(r.width, r.height), c: b.className }; });
  const pire = tailles.sort((a, b) => a.t - b.t)[0];
  return { police: Math.min(...mini), cible: pire.t, quel: pire.c };
});

// --- 1. Nécrose : déclenchement, saut bloqué, remède, rechargement, guérison -----------------
for (const [L, H] of [[1366, 768], [1920, 1080]]) {
  const nom = `${L}`;
  const page = await ouvrir(L, H);
  await nouvelle(page, { expeditions: 2, minutes: 30, ressources: { echantillons: 5, ferraille: 40 }, niveaux: { moteurs: 2 } });
  await partir(page);
  ok((await page.evaluate(() => window.EPAVE.partie.etat.expeditions)) === 3, `${nom} : 3e expédition`);
  await simuler(page, 2);
  ok(!(await crise(page)).active, `${nom} : contamination basse : aucune crise`);
  await page.evaluate(() => { window.EPAVE.partie.etat.expedition.contamination = 60; });
  await simuler(page, 1.5);
  await ecranCrise(page).waitFor({ timeout: 20000 });
  const texte = await ecranCrise(page).innerText();
  ok(/NÉCROSE/i.test(texte) && /Remède/i.test(texte) && /Attente/i.test(texte) && /Sacrifice/i.test(texte), `${nom} : contamination 60 : écran de crise de la Nécrose, trois choix`);
  ok(await sansDefilement(page), `${nom} : écran de crise entier, sans défilement`);
  await page.waitForTimeout(300); // fin de l'animation d'ouverture
  const lu = await lisible(page);
  ok(lu.police >= 16 && lu.cible >= 44, `${nom} : texte ${lu.police} px, cibles ${Math.round(lu.cible)} px (${lu.quel})`);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${dossier}/e10-${nom}-ecran-crise.png` });
  await page.getByRole('button', { name: 'Décider plus tard' }).click();
  ok(!(await ecranCrise(page).count()), `${nom} : « Décider plus tard » ferme l'écran`);
  const journal = await page.locator('.exp-journal').innerText();
  ok(/Crise : Nécrose/.test(journal), `${nom} : la crise est notée dans le journal`);
  const suivi = page.locator('.suivi-crise-exp');
  ok(await suivi.isVisible() && /Nécrose/i.test(await suivi.innerText()), `${nom} : suivi de la crise dans la console`);
  // Saut bloqué.
  const e0 = await etat(page);
  await ouvrirSortie(page, 0);
  const bSauter = page.locator('dialog[open] button[data-id="sauter"]');
  ok(await bSauter.isDisabled() && /Nécrose/.test(await page.locator('dialog[open] .saut-crise').innerText()), `${nom} : panneau de sortie : « Sauter » grisé, la Nécrose est nommée`);
  await page.screenshot({ path: `${dossier}/e10-${nom}-saut-bloque.png` });
  await bSauter.click({ force: true, timeout: 2000 }).catch(() => {});
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(300);
  ok((await etat(page)).graine === e0.graine && !(await etat(page)).saut, `${nom} : aucun saut (clic forcé, touche E)`);
  await fermerTout(page);
  // Remède : clics frénétiques.
  await suivi.click();
  await ecranCrise(page).waitFor();
  const bRemede = page.locator('dialog[open] .crise-choix-remede .crise-bouton');
  await Promise.all([1, 2, 3, 4, 5].map((n) => bRemede.click({ timeout: n === 1 ? 20000 : 1500 }).catch(() => {})));
  await page.waitForTimeout(400);
  await page.waitForFunction(() => window.EPAVE.expedition.etat.quete, null, { timeout: 10000 }).catch(() => {}); // posée à l'image suivante
  let c = await crise(page);
  let ex = await etat(page);
  if (!ex.quete) { console.log('choix', JSON.stringify(c), 'pois', ex.pois.map((q) => q.type + q.etat).join(' ')); await page.screenshot({ path: `${dossier}/e10-echec.png` }); }
  ok(c.active?.choix === 'remede' && ex.quete?.genre === 'poi', `${nom} : remède choisi (5 clics) : quête en cours, cible marquée (${ex.quete && ex.pois[ex.quete.i].type})`);
  ok(ex.pois[ex.quete.i].etat >= 2, `${nom} : la cible est identifiée (visible sur la carte)`);
  ok(/récupérer la souche/.test(await suivi.innerText()), `${nom} : la console affiche l'objectif`);
  await page.waitForTimeout(400);
  const repere = await page.locator('.exp-repere.repere-quete').count();
  ok(repere === 1, `${nom} : repère « Quête » au bord de l'écran`);
  // La minicarte montre la cible : un pixel rouge vif à sa place.
  const rouge = await page.evaluate(() => {
    const c = document.querySelector('.minicarte'); const x = c.getContext('2d');
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k] > 220 && d[k + 1] < 120 && d[k + 2] < 110) n++;
    return n;
  });
  ok(rouge > 10, `${nom} : repère de quête sur la minicarte (${rouge} pixels rouges)`);
  await page.screenshot({ path: `${dossier}/e10-${nom}-quete.png` });
  const cibleAvant = ex.quete.i;
  if (L === 1366) {
    // Rechargement en pleine quête.
    await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
    await page.reload();
    await page.waitForFunction(() => window.EPAVE?.pret);
    await page.getByRole('button', { name: /Continuer/ }).click();
    await pret(page);
    await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
    await page.waitForTimeout(300);
    ex = await etat(page);
    c = await crise(page);
    ok(c.active?.id === 'necrose' && c.active.choix === 'remede' && ex.quete?.i === cibleAvant && !(await ecranCrise(page).count()), `${nom} : rechargement : même crise, même cible, pas d'écran rouvert`);
    await ouvrirSortie(page, 0);
    ok(await page.locator('dialog[open] button[data-id="sauter"]').isDisabled(), `${nom} : rechargement : saut toujours bloqué`);
    await fermerTout(page);
  }
  // Guérison : atteindre le point marqué.
  const avant = await page.evaluate(() => window.EPAVE.partie.etat.ressources.echantillons);
  await ouvrirPoi(page, cibleAvant);
  c = await crise(page);
  ok(!c.active && c.resolues[0]?.id === 'necrose' && c.resolues[0].par === 'remede', `${nom} : point marqué atteint : Nécrose guérie`);
  ok(await page.evaluate(() => window.EPAVE.partie.etat.ressources.echantillons) === avant + 4, `${nom} : récompense dans les réserves de la base`);
  await page.keyboard.press('Escape'); // ferme le panneau du point ; l'écran de fin suit
  await simuler(page, 1.5);
  await dialogue(page, 'fenetre-crise-fin').waitFor({ timeout: 20000 });
  ok(/guérie/i.test(await dialogue(page, 'fenetre-crise-fin').innerText()), `${nom} : écran de fin « guérie »`);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${dossier}/e10-${nom}-guerie.png` });
  await fermerTout(page);
  ok(!(await suivi.isVisible()), `${nom} : le suivi disparaît`);
  await ouvrirSortie(page, 0);
  ok(!(await page.locator('dialog[open] button[data-id="sauter"]').isDisabled()), `${nom} : le saut est rendu`);
  await fermerTout(page);
  ok(!page.erreurs.length, `${nom} : console sans erreur (${page.erreurs.slice(0, 3).join(' | ')})`);
}

// --- 2. Attente à la base, retour de la crise, sacrifice confirmé ------------------------------
{
  const page = await ouvrir();
  await nouvelle(page, { expeditions: 3, ressources: { echantillons: 5 }, niveaux: { moteurs: 3 }, crise: { id: 'necrose', vue: false } });
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  await ecranCrise(page).waitFor({ timeout: 20000 });
  ok(true, 'Phare : une crise pas encore vue ouvre son écran');
  const suivi = page.locator('.suivi-crise-phare');
  await suivi.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
  ok(await suivi.isVisible(), 'Phare : suivi de la crise sous les réserves');
  const bAttente = page.locator('dialog[open] .crise-choix-attente .crise-bouton');
  await bAttente.dblclick({ timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(300);
  let c = await crise(page);
  ok(c.active?.choix === 'attente' && await page.evaluate(() => window.EPAVE.partie.etat.ressources.echantillons) === 2, 'attente choisie (double clic) : payée une seule fois (5 -> 2 échantillons)');
  ok(/en attente/i.test(await suivi.innerText()), 'Phare : suivi « en attente »');
  await page.screenshot({ path: `${dossier}/e10-1366-phare-attente.png` });
  await partir(page);
  await ouvrirSortie(page, 0);
  ok(!(await page.locator('dialog[open] button[data-id="sauter"]').isDisabled()), 'attente : le saut est possible pendant l\'attente');
  await fermerTout(page);
  await rentrer(page);
  await partir(page);
  await simuler(page, 1.5);
  ok(!(await ecranCrise(page).count()), 'attente : la 2e expédition est encore couverte');
  await rentrer(page);
  await partir(page);
  await page.waitForTimeout(200);
  await simuler(page, 1.5);
  await ecranCrise(page).waitFor({ timeout: 20000 });
  c = await crise(page);
  ok(c.active?.revenue === true && /Il manque 3 échantillons/.test(await ecranCrise(page).innerText()), 'attente finie : la crise revient, l\'écran se rouvre, la nouvelle attente (5) est trop chère');
  ok(await page.locator('dialog[open] .crise-choix-attente .crise-bouton').isDisabled(), 'attente impossible : bouton grisé');
  await page.screenshot({ path: `${dossier}/e10-1366-crise-revenue.png` });
  const bSac = page.locator('dialog[open] .crise-bouton-sacrifice');
  await bSac.click();
  ok(/Confirmer/.test(await bSac.innerText()) && (await crise(page)).active, 'sacrifice : un premier clic demande confirmation, rien n\'est perdu');
  await bSac.click();
  await page.waitForTimeout(300);
  c = await crise(page);
  ok(!c.active && c.resolues[0]?.par === 'sacrifice' && await page.evaluate(() => window.EPAVE.partie.etat.vaisseau.niveaux.moteurs) === 2, 'sacrifice confirmé : moteurs 3 -> 2, crise terminée');
  await dialogue(page, 'fenetre-crise-fin').waitFor({ timeout: 3000 });
  ok(/Moteurs niveau 3/.test(await dialogue(page, 'fenetre-crise-fin').innerText()), 'écran de fin du sacrifice : la perte est dite');
  await fermerTout(page);
  ok(!page.erreurs.length, `attente et sacrifice : console sans erreur (${page.erreurs.slice(0, 3).join(' | ')})`);
}

// --- 3. IA parasite à la base : Chantier tenu, quête « galaxie » par un saut --------------------
for (const [L, H] of [[1366, 768], [1920, 1080]]) {
  const nom = `${L}`;
  const page = await ouvrir(L, H);
  await nouvelle(page, { expeditions: 3, minutes: 80, ressources: { donnees: 1 } });
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  await ecranCrise(page).waitFor({ timeout: 20000 });
  ok(/IA PARASITE/i.test(await ecranCrise(page).innerText()), `${nom} : 80 min de jeu : l'IA parasite se déclare à la base`);
  ok(await sansDefilement(page), `${nom} : écran sans défilement`);
  await page.screenshot({ path: `${dossier}/e10-${nom}-phare-ia.png` });
  await page.getByRole('button', { name: 'Décider plus tard' }).click();
  const chantier = page.locator('.module[data-id="chantier"]');
  ok(/Bloqué/i.test(await chantier.innerText()), `${nom} : module Chantier marqué « Bloqué »`);
  await page.screenshot({ path: `${dossier}/e10-${nom}-phare-suivi.png` });
  await chantier.click();
  await dialogue(page, 'fenetre-crise-bloque').waitFor({ timeout: 3000 });
  ok(await page.evaluate(() => document.body.dataset.ecran) === 'phare', `${nom} : le Chantier ne s'ouvre pas, une fenêtre dit pourquoi`);
  if (L === 1366) await page.screenshot({ path: `${dossier}/e10-${nom}-module-bloque.png` });
  await page.getByRole('button', { name: 'Voir la crise', exact: true }).click();
  await ecranCrise(page).waitFor({ timeout: 3000 });
  await page.locator('dialog[open] .crise-choix-remede .crise-bouton').click();
  await page.waitForTimeout(200);
  // Préparation : le lien vers le Chantier est tenu aussi.
  await page.locator('.bouton-partir').click();
  await page.waitForFunction(() => document.body.dataset.ecran === 'preparation');
  await page.locator('#ecran-preparation button', { hasText: /Chantier/ }).first().click();
  await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.body.dataset.ecran) === 'preparation' && await dialogue(page, 'fenetre-crise-bloque').count() === 1, `${nom} : préparation : le Chantier reste tenu`);
  await fermerTout(page);
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  await partir(page);
  await page.waitForTimeout(300);
  let ex = await etat(page);
  ok(ex.quete?.genre === 'sortie', `${nom} : quête « galaxie » : une sortie marquée`);
  const dest = ex.sorties[ex.quete.i].destination;
  await ouvrirSortie(page, ex.quete.i);
  await page.locator('dialog[open] button[data-id="sauter"]').click();
  await page.locator('dialog[open] button[data-id="confirmer"]').click();
  await page.waitForFunction(() => window.EPAVE.expedition.etat && !window.EPAVE.expedition.etat.saut, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  ex = await etat(page);
  ok(ex.graine === dest.graine && ex.quete?.genre === 'poi', `${nom} : arrivé dans la galaxie marquée (${ex.nom}) : le relais est marqué (${ex.quete && ex.pois[ex.quete.i].type})`);
  if (L === 1920) await page.screenshot({ path: `${dossier}/e10-${nom}-relais.png` });
  await ouvrirPoi(page, ex.quete.i);
  const c = await crise(page);
  ok(!c.active && c.resolues[0]?.id === 'ia', `${nom} : relais atteint : IA parasite guérie`);
  await fermerTout(page);
  await simuler(page, 1.5);
  await fermerTout(page);
  await rentrer(page);
  ok(!/Bloqué/i.test(await chantier.innerText()), `${nom} : à la base, le Chantier est rendu`);
  ok(!page.erreurs.length, `${nom} : IA : console sans erreur (${page.erreurs.slice(0, 3).join(' | ')})`);
}

// --- 4. Brèche (profondeur) : distorsion bloquée ; Passager : nid marqué, Cartographie ---------
{
  const page = await ouvrir();
  await nouvelle(page, { expeditions: 2 });
  await partir(page, 4242, 4);
  await simuler(page, 1.2);
  await ecranCrise(page).waitFor({ timeout: 20000 });
  ok(/BRÈCHE/i.test(await ecranCrise(page).innerText()), 'profondeur 4 : la Brèche se déclare à l\'arrivée');
  await page.getByRole('button', { name: 'Décider plus tard' }).click();
  await page.locator('.exp-carte').focus();
  await page.keyboard.press('KeyF');
  await simuler(page, 2);
  ok((await etat(page)).distorsion === 'arret' && /Brèche/.test(await page.locator('.exp-journal').innerText()), 'Brèche : la distorsion ne se lance pas, le journal dit pourquoi');
  ok(!page.erreurs.length, `Brèche : console sans erreur (${page.erreurs.slice(0, 3).join(' | ')})`);
}
{
  const page = await ouvrir();
  await nouvelle(page, { expeditions: 3, crise: { id: 'passager' } });
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  await page.locator('.module[data-id="cartographie"]').click(); // tenue : la fenêtre de crise s'ouvre à la place du panneau
  await dialogue(page, 'fenetre-crise-bloque').waitFor({ timeout: 3000 });
  ok(/Passager/.test(await dialogue(page, 'fenetre-crise-bloque').innerText()), 'Passager : la Cartographie est tenue');
  await fermerTout(page);
  await page.locator('.phare-record').evaluate((b) => b.click());
  await page.waitForTimeout(200);
  ok(await dialogue(page, 'fenetre-crise-bloque').count() === 1 && !(await page.locator('dialog.fenetre-carto[open]').count()), 'Passager : même par le record de profondeur');
  await fermerTout(page);
  await page.locator('.suivi-crise-phare').click();
  await page.locator('dialog[open] .crise-choix-remede .crise-bouton').click();
  await partir(page);
  await page.waitForTimeout(300);
  let ex = await etat(page);
  const nid = ex.quete && ex.pois[ex.quete.i];
  ok(nid?.type === 'nid', 'Passager : quête « nid » : un nid marqué');
  if (nid) {
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 520, p.y); x.combat.essai.invulnerable = 999; }, nid);
    await simuler(page, 1.2);
    await page.evaluate((i) => window.EPAVE.expedition.combat.attaquerNid(i), nid.i);
    if (!(await etat(page)).tir.actif) await page.evaluate(() => window.EPAVE.expedition.basculerTir());
    for (let k = 0; k < 60 && (await crise(page)).active; k++) await simuler(page, 1);
    const c = await crise(page);
    ok(!c.active && c.resolues[0]?.id === 'passager', 'Passager : nid marqué détruit au combat : guéri');
    await dialogue(page, 'fenetre-crise-fin').waitFor({ timeout: 4000 }).catch(() => {});
    ok(await dialogue(page, 'fenetre-crise-fin').count() === 1, 'Passager : écran de fin');
  }
  ok(!page.erreurs.length, `Passager : console sans erreur (${page.erreurs.slice(0, 3).join(' | ')})`);
}

// --- 5. Migration d'une sauvegarde v7, fluidité avec une crise suivie -------------------------
{
  const page = await ouvrir();
  await page.evaluate(() => {
    localStorage.setItem('epave.partie', JSON.stringify({ version: 7, creeLe: 1, derniereHeure: 1, tempsJeuMs: 9000, ressources: { ferraille: 31, minerai: 4, echantillons: 2, donnees: 1, noyaux: 0 }, modules: {}, heros: { niveau: 1, experience: 0 }, expeditions: 4, expedition: null, depart: 1, descente: { record: 3, balises: [] }, vaisseau: { niveaux: { coque: 2, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1 }, armes: ['canon', null], armesPossedees: ['canon'] } }));
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  // Sauvegarde d'avant les secteurs (EC) : une fenêtre l'annonce une fois, on la ferme.
  await page.locator('dialog[open].fenetre-annonce-secteurs').waitFor({ timeout: 15000 }).then(() => page.keyboard.press('Escape')).catch(() => {});
  await page.waitForFunction(() => document.body.dataset.ecran === 'phare');
  const d = await page.evaluate(() => window.EPAVE.partie.etat);
  ok(d.version === VERSION_SAUVEGARDE && VERSION_SAUVEGARDE >= 8 && !d.crise.active && d.crise.epaves === 0 && d.ressources.ferraille === 31 && d.vaisseau.niveaux.coque === 2, `migration v7 -> v${VERSION_SAUVEGARDE} : champ crise neuf, le reste gardé`);

  // Coût d'une image (calcul et dessin, sans faire avancer le temps) : même vol avec et sans
  // crise suivie (repère « Quête », minicarte, encart). SwiftShader dessine sur le processeur :
  // on compare les deux, au même endroit, plutôt qu'un nombre absolu.
  const mesurer = () => page.evaluate(() => {
    const x = window.EPAVE.expedition;
    for (let k = 0; k < 5; k++) x.mesurerImage();
    const t0 = performance.now();
    for (let k = 0; k < 40; k++) x.mesurerImage();
    return (performance.now() - t0) / 40;
  });
  await partir(page);
  await page.waitForTimeout(1500);
  const sans = await mesurer();
  await page.evaluate(() => { const p = window.EPAVE.partie; p.modifier((e) => { e.tempsJeuMs = 40 * 60000; e.crise.active = { id: 'necrose', depuis: 5, vue: true, choix: 'remede', attentes: 0, jusqua: 0, revenue: false, quete: null }; }); });
  await rentrer(page);
  await partir(page);
  await page.waitForTimeout(1500);
  ok(Boolean((await etat(page)).quete), 'mesure : quête suivie pendant le vol');
  const avec = await mesurer();
  console.log(`     ms par image sans crise : ${sans.toFixed(2)} ; avec une crise suivie : ${avec.toFixed(2)}`);
  ok(avec <= sans * 1.15 + 0.5, `coût d'une image tenu avec une crise suivie (${avec.toFixed(2)} contre ${sans.toFixed(2)} ms)`);
  ok(!page.erreurs.length, `migration et mesure : console sans erreur (${page.erreurs.slice(0, 3).join(' | ')})`);
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est vert.');
process.exit(echecs ? 1 : 0);
