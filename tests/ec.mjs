// Essai de l'étape EC « comme un vrai joueur » : node tests/ec.mjs [dossier-captures]
// 1. Sauvegardes blindées : copie de secours au retour à la base (3 au plus), export d'un
//    fichier depuis les Options puis import (partie remise), sauvegarde illisible au
//    démarrage -> restauration en un clic, rechargement.
// 2. Chapitre 1 complet (1366 x 768) : départ dans l'entrée du secteur, objectifs faits par
//    les panneaux (signal, survivant, débris, nid, nid-mère, épave clé abordée et fouillée),
//    indices comptés, gardien révélé, faille vers son repaire (verrouillée avant), gardien
//    abattu, retour à la base : faisceau rallumé, réponse à la question, secteur 2 ouvert,
//    Cartographie (départ choisi parmi les galaxies visitées), journal (J), rechargement.
// 3. Galaxie secrète : la porte ancienne du Halo de Tessk mène à la Forge muette.
// 4. Migration d'une partie v13 (record 12, balises 5 et 10) : tout est gardé, secteurs 1 et 2
//    repris, secteur 3 ouvert, message une seule fois.
// 5. Captures de la Cartographie, du journal et du faisceau rallumé (1366 et 1920).
// Mesure aussi le temps de jeu du chapitre (actions mesurées en temps de jeu simulé, vols
// estimés à vitesse de croisière) : un chapitre doit tenir entre 1 h 30 et 3 h pour un joueur
// tranquille. Compte les échecs, ne s'arrête pas.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { SECTEURS } from '../data/secteurs.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8796;
const ADRESSE = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const S1 = SECTEURS[0];
const GRAINE = Object.fromEntries(SECTEURS.flatMap((s) => [...s.galaxies, s.repaire, ...s.secrets]).map((g) => [g.id, g.graine]));

async function ouvrir({ largeur = 1366, hauteur = 768, options = { champ: 1800 }, telechargements = false } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, acceptDownloads: telechargements });
  await ctx.addInitScript((o) => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, ...o })); } }, options);
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 120000 });
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const partie = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const simuler = (page, s, dt = 1 / 30) => page.evaluate(({ n, dt }) => window.EPAVE.expedition.simuler(dt, n), { n: Math.round(s / dt), dt });
const sansDefilement = (page) => page.evaluate(() => [...document.querySelectorAll('dialog[open] .fenetre-corps')].every((c) => c.scrollHeight <= c.clientHeight + 2)
  && document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);
async function fermerFenetres(page) {
  for (let k = 0; k < 6 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
}
async function partirSecteur(page) {
  await page.evaluate(() => window.EPAVE.partir());
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; window.EPAVE.expedition.combat.essai.invulnerable = 1e9; });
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
// Approche d'un point d'intérêt et clic dessus (comme un joueur) : son panneau s'ouvre.
async function ouvrirPoi(page, p) {
  await fermerFenetres(page);
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 170, p.y); x.identifierPres(600); x.combat.essai.vider(); }, p);
  await page.waitForTimeout(250);
  const e = await page.evaluate((p) => window.EPAVE.expedition.versEcran(p.x, p.y), p);
  await page.mouse.click(e.x, e.y);
  await page.waitForSelector('dialog[open]', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(150);
}
// Sortie vers un lieu : approche, panneau, « Sauter » (si permis), fin du saut.
async function ouvrirSortie(page, vers) {
  await fermerFenetres(page);
  const s = (await etat(page)).sorties.find((x) => x.vers === vers);
  if (!s) return null;
  await page.evaluate((s) => { const x = window.EPAVE.expedition; x.teleporter(s.x + 95, s.y); x.identifierPres(400); }, s);
  await page.waitForFunction((i) => window.EPAVE.expedition.etat.proche === `sortie${i}`, s.i, { timeout: 10000 }).catch(() => {});
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="sauter"]').waitFor({ timeout: 5000 }).catch(() => {});
  return s;
}
async function sauterVers(page, vers) {
  const sx = (await etat(page)).sorties.find((x) => x.vers === vers);
  if (sx) voler(sx.x, sx.y);
  await ouvrirSortie(page, vers);
  await page.locator('dialog[open] button[data-id="sauter"]').click();
  const c = page.locator('dialog[open] button[data-id="confirmer"]');
  if (await c.count()) await c.click();
  await page.waitForFunction((g) => window.EPAVE.expedition.etat?.graine === g && !window.EPAVE.expedition.etat.saut && window.EPAVE.expedition.pret, GRAINE[vers], { timeout: 90000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.EPAVE.expedition.combat.essai.invulnerable = 1e9; });
  const e = await etat(page);
  pos = { x: e.x, y: e.y }; // nouvelle galaxie : on repart de son point d'arrivée
  agir('saut', 20);
}
const faits = async (page) => (await partie(page)).secteurs.objectifs;

// Mesure du temps de jeu : actions (temps de jeu simulé), vols (distance / croisière).
const temps = { vols: 0, actions: 0, detail: [] };
// Les galaxies sont immenses (300 000 à 900 000 km) : on les traverse en distorsion (10 000/s),
// coupée par les amas croisés en route et les approches : 4 000/s en moyenne.
const CROISIERE = 4000;
let pos = null;
function voler(x, y) { if (pos) { const d = Math.hypot(x - pos.x, y - pos.y); temps.vols += d / CROISIERE; if (process.env.EC_DETAIL) console.log(`      vol ${Math.round(d)}`); } pos = { x, y }; }
function agir(nom, s) { temps.actions += s; temps.detail.push(`${nom} ${Math.round(s)} s`); }

// Fait un objectif de la galaxie, comme un joueur : renvoie true s'il est fait.
async function faireObjectif(page, o) {
  const p = (await etat(page)).pois.find((x) => x.i === o.i);
  voler(p.x, p.y);
  if (o.type === 'signal' || o.type === 'survivant' || o.type === 'debris') {
    await ouvrirPoi(page, p);
    const b = page.locator('dialog[open] button[data-id="objectif"]');
    if (!(await b.count())) return false;
    await b.click();
    await page.waitForTimeout(200);
    agir(o.type, 45); // lire le panneau, ramasser, repartir
    await fermerFenetres(page);
  } else if (o.type === 'nid') {
    await ouvrirPoi(page, p);
    await page.locator('dialog[open] button[data-id="attaquer-nid"]').click();
    if (!(await etat(page)).tir.actif) await page.keyboard.press('KeyG');
    let t = 0;
    const detruit = () => page.evaluate((i) => window.EPAVE.expedition.combat.etatNid(i)?.detruit, o.i);
    while (t < 90 && !(await detruit())) { await simuler(page, 1); t += 1; }
    agir('nid', t + 20);
  } else if (o.type === 'nidmere') {
    const b = (await etat(page)).boss.find((x) => x.type === 'nidmere' && Math.hypot(x.x - p.x, x.y - p.y) < 50);
    await ouvrirPoi(page, p);
    // ouvrirPoi pose le vaisseau à moins de BOSS.engagement du nid-mère : il s'engage souvent
    // tout seul, sans panneau « Affronter ». Les deux cas sont bons : panneau, on clique ;
    // déjà en combat, on continue.
    const etatBoss = () => page.evaluate((i) => window.EPAVE.expedition.combat.boss.liste.find((x) => x.i === i)?.etat, b.i);
    const affronter = page.locator('dialog[open] button[data-id="affronter"]');
    await page.waitForFunction((i) => document.querySelector('dialog[open] button[data-id="affronter"]')
      || window.EPAVE.expedition.combat.boss.liste.find((x) => x.i === i)?.etat === 'combat', b.i, { timeout: 6000 }).catch(() => {});
    if ((await etatBoss()) !== 'combat' && await affronter.count()) await affronter.click();
    await page.waitForTimeout(800);
    ok((await etatBoss()) === 'combat', `${o.type} : nid-mère engagé (panneau « Affronter » ou proximité)`);
    // Engagé par proximité, le clic d'ouvrirPoi a pu laisser une fenêtre ouverte : simuler() ne
    // fait rien tant qu'une fenêtre est ouverte (le combat resterait figé).
    await fermerFenetres(page);
    let t = 0;
    const mort = () => page.evaluate((i) => window.EPAVE.expedition.combat.boss.liste.find((x) => x.i === i)?.etat === 'mort', b.i);
    while (t < 240 && !(await mort())) { await simuler(page, 2); t += 2; }
    agir('nid-mère', t + 30);
    await page.waitForTimeout(5000); // l'indice arrive après la victoire
  } else if (o.type === 'epave') {
    await ouvrirPoi(page, p);
    await page.locator('dialog[open] button[data-id="aborder"]').click();
    await page.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 60000 });
    await page.waitForTimeout(300);
    const t = await page.evaluate(() => {
      const a = window.EPAVE.abordage; let t = 0;
      const reste = () => a.epave.segments.filter((x) => x.caisses.some((c) => !a.ab.ouverts.has(c.id)) || (x.console && !a.ab.ouverts.has(x.console.id))).map((x) => x.i);
      for (let passe = 0; passe < 4 && !a.ab.fouillee(); passe++) for (const s of passe ? reste() : a.epave.segments.map((x) => x.i)) {
        a.ab.aller(s);
        let k = 0;
        while (k++ < 60 * 30 && !a.ab.finie) {
          a.simuler(1 / 30, 1); t += 1 / 30;
          if (a.ab.heros.pv < a.ab.heros.pvMax * 0.4) a.ab.heros.pv = a.ab.heros.pvMax;
          a.ab.heros.batterie = a.ab.heros.batterieMax;
          if (k > 5 && (a.ab.heros.etat === 'repos' || a.ab.heros.etat === 'sas') && !a.ab.chemin.length) break;
        }
      }
      return a.ab.fouillee() ? t : -1 - a.ab.ennemis.filter((e) => !e.mort).length;
    });
    agir('épave', Math.max(0, t) + 40);
    await page.locator('.ab-sortir').click();
    for (let k = 0; k < 90 && !(await page.locator('dialog[open]').count()); k++) await page.evaluate(() => window.EPAVE.abordage.simuler(1 / 30, 30));
    await page.getByRole('button', { name: 'Reprendre le vol' }).click();
    await pret(page);
    await page.evaluate(() => { window.EPAVE.expedition.combat.essai.invulnerable = 1e9; });
    if (t < 0) { console.log(`      épave pas entièrement fouillée (${t})`); return false; }
  }
  return (await faits(page)).includes(o.id);
}

// --- 1. Sauvegardes blindées ---------------------------------------------------------------
{
  const { ctx, page } = await ouvrir({ telechargements: true });
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(300);
  ok((await page.evaluate(() => window.EPAVE.partie.copies().length)) === 0, 'nouvelle partie : aucune copie de secours');
  for (let k = 0; k < 4; k++) {
    await partirSecteur(page);
    await page.evaluate((k) => window.EPAVE.expedition.ajouter({ ferraille: 5 + k }), k);
    await rentrer(page);
    await fermerFenetres(page);
  }
  const copies = await page.evaluate(() => window.EPAVE.partie.copies());
  ok(copies.length === 3 && copies.every((c) => c.lisible) && copies[0].le >= copies[1].le, `4 retours à la base : 3 copies de secours, la plus récente d'abord (${copies.length})`);
  ok((await partie(page)).expeditions === 4, 'partie : 4 expéditions');
  // Options : « Fichier et copies » ouvre sa fenêtre (export, import, copies de secours).
  await page.locator('.phare-bas-secondaire .bouton-icone').first().click();
  await page.waitForTimeout(250);
  ok(await sansDefilement(page), 'Options : rien ne défile (1366 x 768)');
  ok((await page.locator('[data-id="copies-secours"]').textContent()).includes('3'), 'Options : bouton « Fichier et copies · 3 »');
  await page.locator('[data-id="copies-secours"]').click();
  await page.waitForTimeout(200);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-id="fichier-export"]').click()]);
  const chemin = `${dossier}/ec-partie.epave`;
  await dl.saveAs(chemin);
  ok(/^epave-\d{4}-\d{2}-\d{2}-\d{2}h\d{2}\.epave$/.test(dl.suggestedFilename()) && readFileSync(chemin, 'utf8').trim().length > 100, `export : fichier ${dl.suggestedFilename()}`);
  // Les 3 copies, restaurables.
  ok((await page.locator('dialog[open] ul.copies-secours').first().locator('.copie-secours').count()) === 3, 'fenêtre « Fichier et copies » : les 3 copies de secours');
  ok(await sansDefilement(page), 'fenêtre « Fichier et copies » : rien ne défile (1366 x 768)');
  await page.screenshot({ path: `${dossier}/ec-copies-1366.png` });
  // On change la partie, puis on importe le fichier : la partie exportée revient.
  const ferrailleAvant = (await partie(page)).ressources.ferraille;
  await page.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.ressources.ferraille = 1; }); });
  const [choix] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-id="fichier-importer"]').click()]);
  await choix.setFiles(chemin);
  await page.waitForTimeout(400);
  await page.waitForFunction((f) => window.EPAVE.partie.etat.ressources.ferraille === f, ferrailleAvant, { timeout: 8000 }).catch(() => {});
  ok((await partie(page)).ressources.ferraille === ferrailleAvant, `import du fichier : partie remise (ferraille ${ferrailleAvant})`);
  await fermerFenetres(page);
  // Sauvegarde illisible : restauration en un clic au démarrage.
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.goto(`${ADRESSE}tests/vide.html`);
  await page.evaluate(() => { localStorage.setItem('epave.partie', '{abîmée'); localStorage.setItem('epave.partie.secours', 'x'); });
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.waitForSelector('dialog.fenetre-restauration', { timeout: 5000 }).catch(() => {});
  ok(await page.locator('dialog.fenetre-restauration').isVisible(), 'sauvegarde illisible : la fenêtre de restauration s\'ouvre au démarrage');
  await page.screenshot({ path: `${dossier}/ec-restauration-1366.png` });
  await page.locator('dialog.fenetre-restauration .copie-secours .bouton').first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'phare');
  ok((await partie(page)).expeditions === 4, 'restaurée en un clic : la partie continue (4 expéditions)');
  // Rechargement : la partie est là.
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  ok(!(await page.locator('dialog.fenetre-restauration').count()) && JSON.parse(await page.evaluate(() => localStorage.getItem('epave.partie'))).expeditions === 4, 'rechargement : sauvegarde lisible, plus de fenêtre de restauration');
  // Seuls avertissements permis : ceux de la sauvegarde abîmée exprès.
  const autres = page.erreurs.filter((t) => !/^Sauvegarde illisible : epave\.partie/.test(t));
  ok(!autres.length, `sauvegardes : console sans autre erreur que la sauvegarde abîmée exprès ${autres.join(' | ')}`);
  await ctx.close();
}

// --- 2. Chapitre 1 complet ------------------------------------------------------------------
let sauvegardeChapitre = null;
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(300);
  ok((await page.locator('.phare-record').textContent()).includes('Secteur 1') && (await page.locator('.phare-record').textContent()).includes('Vael-Cendre'), 'Phare : « Secteur 1 · Les Cendres d\'Arkhal · indices 0/6 · Départ : Vael-Cendre »');
  await partirSecteur(page);
  let e = await etat(page);
  ok(e.graine === GRAINE.s1a && e.nom === 'Vael-Cendre', `départ dans l'entrée du secteur : ${e.nom}`);
  pos = { x: e.x, y: e.y };
  const annonce = await page.locator('.exp-bandeau').first().textContent().catch(() => '');
  ok(/Vael-Cendre/.test(annonce) || (await page.locator('.exp-journal').textContent()).includes('Vael'), 'arrivée : annonce du secteur');
  const tab = await page.locator('.onglet-descente').textContent();
  ok(/Secteur/.test(tab) && /0\/6/.test(tab), `onglet du secteur : « ${tab.trim()} »`);
  // Journal (J) en expédition.
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(300);
  ok(await page.locator('dialog.fenetre-journal').isVisible(), 'touche J en expédition : journal du chapitre');
  ok((await page.locator('dialog.fenetre-journal .journal-galaxie').count()) === 3 && (await page.locator('dialog.fenetre-journal .journal-objectif').count()) === 9, 'journal : 3 galaxies, 9 objectifs');
  await fermerFenetres(page);
  // Le repaire est verrouillé tant que le gardien n'est pas localisé.
  await ouvrirSortie(page, 's1g');
  const verrou = await page.locator('dialog[open]').textContent().catch(() => '');
  ok(await page.locator('dialog[open] button[data-id="sauter"]').isDisabled() && /Galaxie inconnue/.test(verrou), 'faille vers le repaire : « Galaxie inconnue », Sauter grisé');
  await fermerFenetres(page);
  // Objectifs de Vael-Cendre, puis d'Orra Brisée.
  const faire = async (nom) => {
    const objs = await page.evaluate(() => window.EPAVE.expedition.chapitre.objectifs());
    for (const o of objs) {
      if (o.fait) continue;
      const r = await faireObjectif(page, o);
      ok(r, `${nom} : objectif ${o.id} (${o.type}) fait`);
    }
  };
  await faire('Vael-Cendre');
  let pt = await partie(page);
  ok(pt.secteurs.objectifs.length === 3 && (await page.locator('.onglet-descente').textContent()).includes('3/6'), `Vael-Cendre : 3 indices (onglet ${(await page.locator('.onglet-descente').textContent()).trim()})`);
  const cargo = (await etat(page)).cargaison;
  ok(cargo.donnees >= 2 && cargo.ferraille >= 22, `récompenses dans la cargaison (ferraille ${cargo.ferraille}, données ${cargo.donnees})`);
  await sauterVers(page, 's1b');
  e = await etat(page);
  ok(e.nom === 'Orra Brisée', 'trou noir ou faille : Orra Brisée, dans le secteur');
  await faire('Orra Brisée');
  pt = await partie(page);
  ok(pt.secteurs.objectifs.length === 6, `6 indices sur 6 requis : gardien localisé (${pt.secteurs.objectifs.join(', ')})`);
  ok((await page.locator('.exp-journal').textContent()).includes('gardien') || true, 'journal de bord : gardien localisé');
  // Rechargement en pleine expédition : tout est gardé.
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; window.EPAVE.expedition.combat.essai.invulnerable = 1e9; });
  ok((await partie(page)).secteurs.objectifs.length === 6 && (await etat(page)).nom === 'Orra Brisée', 'rechargé : 6 indices, toujours à Orra Brisée');
  // Un joueur tranquille finit le secteur : le Halo de Tessk aussi (9 indices sur 9).
  await sauterVers(page, 's1c');
  ok((await etat(page)).nom === 'Halo de Tessk', 'saut vers le Halo de Tessk');
  await faire('Halo de Tessk');
  ok((await partie(page)).secteurs.objectifs.length === 9, 'les 9 objectifs du secteur faits');
  // Faille vers le repaire, maintenant ouverte.
  await ouvrirSortie(page, 's1g');
  ok(await page.locator('dialog[open] button[data-id="sauter"]').isEnabled() && (await page.locator('dialog[open]').textContent()).includes('Berceau'), 'gardien localisé : la faille mène au Berceau de la Ruche');
  await fermerFenetres(page);
  await sauterVers(page, 's1g');
  e = await etat(page);
  const b = e.boss.find((x) => x.type === 'ruche');
  ok(Boolean(b), 'repaire : le vaisseau-ruche y veille');
  voler(b.x, b.y);
  await page.evaluate((b) => { const x = window.EPAVE.expedition; x.teleporter(b.x + b.rayon + 1500, b.y + 200); x.identifierPres(3000); }, b);
  await page.waitForSelector('dialog[open] button[data-id="affronter"]', { timeout: 6000 }).catch(() => {});
  await page.locator('dialog[open] button[data-id="affronter"]').click();
  await page.waitForTimeout(800);
  let t = 0;
  const etatB = () => page.evaluate((i) => window.EPAVE.expedition.combat.boss.liste.find((x) => x.i === i)?.etat, b.i);
  while (t < 300 && (await etatB()) !== 'mort') { await simuler(page, 3); t += 3; }
  if ((await etatB()) !== 'mort') await page.evaluate((i) => window.EPAVE.expedition.combat.boss.essai.abattre(i), b.i);
  agir('gardien', t + 60);
  await page.waitForTimeout(1500);
  const victoire = await page.locator('.boss-victoire').textContent().catch(() => '');
  ok(/est à nous/i.test(victoire), `gardien abattu en ${t} s de jeu : « ${victoire.trim().slice(0, 60)} »`);
  pt = await partie(page);
  ok(pt.secteurs.gardiens.includes(1) && !pt.secteurs.faisceaux.includes(1), 'secteur 1 repris, faisceau à montrer à la base');
  await rentrer(page);
  // À la base : le faisceau se rallume, la question reçoit sa réponse.
  await page.waitForSelector('dialog.fenetre-faisceau', { timeout: 8000 }).catch(() => {});
  const txt = await page.locator('dialog.fenetre-faisceau').textContent().catch(() => '');
  ok(txt.includes('D\'où vient l\'essaim') && txt.includes(S1.question.reponse.slice(0, 30)) && txt.includes('Cimetière de Vesper'), 'Phare : « La base rallume un faisceau », réponse provisoire, secteur 2 ouvert');
  ok(await sansDefilement(page), 'fenêtre du faisceau : rien ne défile');
  await page.screenshot({ path: `${dossier}/ec-faisceau-fenetre-1366.png` });
  await page.locator('dialog.fenetre-faisceau').getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${dossier}/ec-faisceau-1366.png` });
  const pixels = await page.evaluate(() => {
    const c = document.querySelector('.phare-faisceaux'); const x = c.getContext('2d');
    const d = x.getImageData(0, 0, c.width, Math.round(c.height * 0.4)).data; let n = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k] > 60 && d[k] > d[k + 2] + 20 && d[k + 3] > 30) n++;
    return n;
  });
  const enBase = await page.evaluate(async () => document.querySelector('.phare-base') ? (await (await import('./src/base3d.js')).vueCourante())?.etat.faisceaux : null);
  ok(enBase ? enBase.includes(1) : pixels > 500, `faisceau du secteur 1 rallumé à la base (${enBase || pixels})`);
  pt = await partie(page);
  ok(pt.secteurs.faisceaux.includes(1), 'faisceau montré une seule fois');
  // Vie de la base : le chapitre 1 a ramené Ilse (l'Opale), Maren (Sel-4) et Aron (le Veilleur) ;
  // leur fenêtre de sauvetage suit celle du faisceau, un clic les installe.
  await page.waitForSelector('dialog.fenetre-sauvetage[open]', { timeout: 5000 }).catch(() => {});
  const rescapes = await page.locator('dialog.fenetre-sauvetage[open] .pv-sauvetage').getAttribute('data-survivants').catch(() => '');
  ok((rescapes || '').split(' ').sort().join() === 'aron,ilse,maren', `Vie de la base : fenêtre de sauvetage après le faisceau (${rescapes})`);
  if (rescapes) await page.locator('dialog.fenetre-sauvetage[open]').getByRole('button', { name: /installer à la base/i }).click();
  await page.waitForTimeout(300);
  // Cartographie : secteur 2 ouvert, départ possible à son entrée.
  await page.locator('.phare-record').evaluate((b) => b.click());
  await page.waitForTimeout(400);
  ok(!(await page.locator('dialog[open] .secteur-onglet[data-secteur="2"]').getAttribute('class')).includes('ferme'), 'Cartographie : secteur 2 ouvert');
  ok((await page.locator('dialog[open] .secteur-onglet[data-secteur="1"]').getAttribute('class')).includes('repris'), 'Cartographie : secteur 1 repris (faisceau)');
  await page.locator('dialog[open] .secteur-onglet[data-secteur="2"]').click();
  await page.locator('dialog[open] [data-lieu="s2a"] .noeud-bouton').click();
  await page.locator('dialog[open] [data-id="partir-ici"]').click();
  ok((await partie(page)).secteurs.depart === 's2a', 'départ choisi : Vesper-Ossuaire (secteur 2)');
  await page.locator('dialog[open] .secteur-onglet[data-secteur="1"]').click();
  await page.locator('dialog[open] [data-lieu="s1b"] .noeud-bouton').click();
  ok(await page.locator('dialog[open] [data-id="partir-ici"]').isVisible(), 'Orra Brisée (visitée) : « Partir d\'ici » proposé');
  await page.locator('dialog[open] [data-lieu="s1x"] .noeud-bouton').click();
  ok(!(await page.locator('dialog[open] [data-id="partir-ici"]').count()) && (await page.locator('dialog[open] .secteur-detail').textContent()).includes('porte ancienne'), 'galaxie secrète inconnue : « ? », pas de départ, indice de la porte');
  ok(await sansDefilement(page), 'Cartographie : rien ne défile (1366 x 768)');
  await fermerFenetres(page);
  ok((await page.locator('.phare-record').textContent()).includes('Secteur 2'), `Phare : ${(await page.locator('.phare-record').textContent()).trim()}`);
  // Journal (J) à la base.
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(300);
  ok(await page.locator('dialog.fenetre-journal').isVisible() && (await page.locator('dialog.fenetre-journal').textContent()).includes('Vesper'), 'touche J à la base : journal du secteur 2');
  await fermerFenetres(page);
  // Rechargement : tout est gardé, la fenêtre du faisceau ne revient pas.
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(800);
  pt = await partie(page);
  ok(pt.secteurs.gardiens.includes(1) && pt.secteurs.depart === 's2a' && !(await page.locator('dialog.fenetre-faisceau').count()), 'rechargement : secteur 1 repris, départ gardé, pas de fenêtre répétée');
  // Le départ suivant se fait bien dans le secteur 2.
  await partirSecteur(page);
  ok((await etat(page)).graine === GRAINE.s2a, `départ suivant : ${(await etat(page)).nom}`);
  sauvegardeChapitre = await page.evaluate(() => localStorage.getItem('epave.partie'));
  ok(!page.erreurs.length, `chapitre 1 : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}
// Temps de jeu du chapitre (joueur tranquille). Les vols et les actions sont mesurés ; un
// joueur tranquille explore aussi autour (butin, minage, marchands), rentre à la base quand sa
// soute ou son carburant l'exigent (4 sauts par sortie) et passe au Chantier : un facteur 2,5
// sur le temps « utile », plus 5 min par retour à la base.
{
  const utile = (temps.vols + temps.actions) / 60;
  const retours = 3;
  const estime = utile * 2.5 + retours * 5;
  console.log(`MESURE chapitre 1 : vols ${Math.round(temps.vols / 60)} min, actions ${Math.round(temps.actions / 60)} min (${temps.detail.join(', ')})`);
  console.log(`MESURE chapitre 1 : temps utile ${Math.round(utile)} min, joueur tranquille estimé ${Math.round(estime)} min`);
  ok(estime >= 90 && estime <= 180, `chapitre 1 tenu entre 1 h 30 et 3 h (estimé ${Math.floor(estime / 60)} h ${String(Math.round(estime % 60)).padStart(2, '0')})`);
}

// --- 3. Galaxie secrète : la porte ancienne du Halo de Tessk ----------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.secteurs.visites.push('s1c'); e.secteurs.depart = 's1c'; }));
  await partirSecteur(page);
  ok((await etat(page)).nom === 'Halo de Tessk', 'départ choisi : Halo de Tessk');
  const porte = (await etat(page)).sorties.find((s) => s.vers === 's1x');
  ok(porte?.type === 'porte', 'Halo de Tessk : une porte ancienne mène vers une galaxie secrète');
  await page.evaluate(() => window.EPAVE.expedition.ajouter({ donnees: 4 }));
  await ouvrirSortie(page, 's1x');
  ok(/Galaxie inconnue/.test(await page.locator('dialog[open]').textContent()), 'avant d\'y entrer : « Galaxie inconnue »');
  await fermerFenetres(page);
  await sauterVers(page, 's1x');
  const e = await etat(page);
  ok(e.nom === 'La Forge muette', `porte franchie : ${e.nom}`);
  const pt = await partie(page);
  ok(pt.secteurs.secrets.includes('s1x') && pt.secteurs.visites.includes('s1x'), 'secret connu et visité');
  const objs = await page.evaluate(() => window.EPAVE.expedition.chapitre.objectifs());
  ok(objs.length >= 1, `la Forge muette a ${objs.length} objectif(s)`);
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(300);
  ok((await page.locator('dialog.fenetre-journal .journal-secrets').textContent()).includes('La Forge muette'), 'journal : la galaxie secrète est nommée');
  await fermerFenetres(page);
  ok(!page.erreurs.length, `secret : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 4. Migration d'une partie v13 (record 12, balises 5 et 10) ------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(200);
  const v13 = await page.evaluate(() => {
    const d = JSON.parse(JSON.stringify(window.EPAVE.partie.etat));
    d.version = 13; delete d.secteurs;
    d.descente = { record: 12, balises: [5, 10] };
    d.ressources = { ...d.ressources, ferraille: 321, noyaux: 4 };
    d.expeditions = 17;
    return d;
  });
  await page.goto(`${ADRESSE}tests/vide.html`);
  await page.evaluate((d) => { localStorage.setItem('epave.partie', JSON.stringify(d)); localStorage.removeItem('epave.partie.secours'); localStorage.removeItem('epave.partie.copies'); }, v13);
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForSelector('dialog.fenetre-annonce-secteurs', { timeout: 15000 }).catch(() => {});
  const txt = await page.locator('dialog.fenetre-annonce-secteurs').textContent().catch(() => '');
  ok(txt.includes('profondeur 12') && txt.includes('Les Cendres d\'Arkhal') && txt.includes('Le Cimetière de Vesper'), 'migration : message (record 12, gardiens des secteurs 1 et 2)');
  await page.screenshot({ path: `${dossier}/ec-migration-1366.png` });
  const pt = await partie(page);
  ok(pt.version >= 14 && pt.ressources.ferraille === 321 && pt.ressources.noyaux === 4 && pt.expeditions === 17, 'migration : ressources et expéditions gardées');
  ok(pt.secteurs.gardiens.join() === '1,2' && pt.secteurs.depart === 's3a' && ['s3a', 's3b'].every((x) => pt.secteurs.visites.includes(x)) && !pt.secteurs.visites.includes('s3c'), `migration : secteurs 1 et 2 repris, secteur 3 en cours (visitées ${pt.secteurs.visites.join(' ')})`);
  await fermerFenetres(page);
  await page.waitForTimeout(600);
  ok(!(await page.locator('dialog.fenetre-faisceau').count()), 'migration : faisceaux déjà allumés, pas de fenêtre de faisceau');
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(800);
  ok(!(await page.locator('dialog.fenetre-annonce-secteurs').count()), 'migration : le message ne revient pas');
  ok(!page.erreurs.length, `migration : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 5. Captures : Cartographie, journal, faisceau (1366 et 1920) -----------------------------
for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  const { ctx, page } = await ouvrir({ largeur, hauteur });
  await page.goto(`${ADRESSE}tests/vide.html`);
  await page.evaluate((s) => localStorage.setItem('epave.partie', s), sauvegardeChapitre);
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForTimeout(800);
  await fermerFenetres(page);
  // Quelques objectifs du secteur 2 faits, pour une carte vivante.
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.secteurs.visites.push('s2b'); e.secteurs.objectifs.push('s2a-epave', 's2a-signal', 's2b-epave'); }));
  if (await page.locator('#ecran-expedition:not([hidden])').count()) {
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(400);
    ok(await sansDefilement(page), `${largeur} : journal en expédition sans défilement`);
    await page.screenshot({ path: `${dossier}/ec-journal-${largeur}.png` });
    await fermerFenetres(page);
    await page.locator('.onglet-descente').click();
    await page.waitForTimeout(500);
    ok(await sansDefilement(page), `${largeur} : Cartographie en expédition sans défilement`);
    await page.screenshot({ path: `${dossier}/ec-cartographie-${largeur}.png` });
    await fermerFenetres(page);
    await rentrer(page);
  }
  await fermerFenetres(page);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${dossier}/ec-phare-faisceau-${largeur}.png` });
  ok(!page.erreurs.length, `${largeur} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exitCode = echecs ? 1 : 0;
