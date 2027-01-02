// Essai de l'étape E2f « comme un vrai joueur » : node tests/e2f.mjs [dossier-captures]
// E2f.1 : nouveau vaisseau (tourelle, bouches des canons). E2f.2 : tir sur les astéroïdes
// (bouton Tir et touche G, visée du plus proche, minerai, cible lâchée trop loin, pas de tir
// en distorsion, rochers détruits gardés au rechargement, minerai déchargé à la base, clics
// frénétiques, appels de dessin). Depuis E4, seul le laser minier mine : il est monté ici en
// modifiant la sauvegarde (l'achat d'armes viendra avec le Chantier). PC seulement pour le moment (demande d'Andreas du 6 déc.). Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { TIR } from '../data/galaxies.js';
import { ARMES } from '../data/armes.js';

const PORTEE = Math.min(TIR.portee, ARMES.laser.portee);

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8775;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const VITRINE = 1063;
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);

async function ouvrir({ largeur, hauteur, tactile = false, echelle = 1 }) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: tactile, isMobile: tactile, deviceScaleFactor: echelle });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ champ: 1100 })); } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
async function partir(page, tactile = false) {
  const b = page.getByRole('button', { name: 'Nouvelle partie' });
  if (tactile) await b.tap(); else await b.click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await pret(page);
  await page.evaluate(() => {
    const { partie, expedition: x } = window.EPAVE;
    x.fluiditeAuto = false;
    // E4 : laser minier monté (sauvegarde), vaisseau à l'abri des ennemis pendant l'essai du minage.
    partie.etat.vaisseau.armesPossedees = ['canon', 'laser'];
    partie.etat.vaisseau.armes = ['canon', 'laser'];
    x.combat.essai.invulnerable = 1e9;
  });
}
const tir = (page) => page.evaluate(() => window.EPAVE.expedition.etat.tir);
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
// Un champ de rochers près du départ (au moins 8 rochers visables autour).
const trouverChamp = (page) => page.evaluate(() => {
  const x = window.EPAVE.expedition; const e = x.etat;
  for (let r = 0; r < 40000; r += 400) for (let a = 0; a < 6.28; a += 0.5) {
    const px = e.x + Math.cos(a) * r, py = e.y + Math.sin(a) * r;
    let c = 0;
    for (let k = 0; k < 12; k++) if (x.rendu.rocherProche(px + (k % 4 - 1.5) * 300, py + (Math.floor(k / 4) - 1) * 300, 300, 5)) c++;
    if (c >= 8) return { x: px, y: py };
  }
  return null;
});
const aller = (page, p) => page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x, p.y); x.revelerTout(); }, p);
const boutonTir = (page) => page.locator('.cmd-bouton[data-id="tir"]');

// --- 1. Vaisseau (E2f.1) et bouton Tir --------------------------------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1440, hauteur: 900 });
  await partir(page);
  const v = await page.evaluate(() => { const ud = window.EPAVE.expedition.rendu._debug.scene.children.find((o) => o.userData?.tourelle)?.userData; return ud ? { bouches: ud.bouches.length, tourelle: Boolean(ud.tourelle) } : null; });
  ok(v && v.tourelle && v.bouches === 3, `vaisseau : tourelle dorsale et 3 bouches de tir (${JSON.stringify(v)})`);
  const b = boutonTir(page);
  ok(await b.getAttribute('aria-disabled') !== 'true' && await b.getAttribute('aria-pressed') === 'false', 'bouton Tir disponible, coupé au départ');
  ok(await b.getAttribute('aria-keyshortcuts') === 'G', `touche du tir : ${await b.getAttribute('aria-keyshortcuts')}`);
  const tb = await b.boundingBox();
  ok(tb.width >= 44 && tb.height >= 44, `bouton Tir assez grand (${Math.round(tb.width)} x ${Math.round(tb.height)})`);

  // Dézoom au maximum : pas de champs entiers coupés au plafond (E2f.3).
  await page.mouse.move(720, 400);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(30); }
  await page.waitForTimeout(400);
  const rz = await page.evaluate(() => { window.EPAVE.expedition.mesurerImage(); return window.EPAVE.expedition.rendu.mesures.rochers; });
  ok(rz > 100 && rz < 1450, `dézoom maximal : ${rz} rochers dessinés, sous le plafond (les plus petits écartés partout)`);
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(30); }
  await page.waitForTimeout(300);

  // --- 2. Tir sur un champ d'astéroïdes ---------------------------------------------------
  const champ = await trouverChamp(page);
  ok(Boolean(champ), 'un champ d\'astéroïdes près du départ');
  await aller(page, champ);
  await page.waitForTimeout(500);
  ok((await tir(page)).cible === null && !(await tir(page)).laser, 'tir coupé : aucune cible, aucun tir');
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(150);
  let t = await tir(page);
  const e0 = await etat(page);
  const d0 = t.cible ? Math.hypot(t.cible.x - e0.x, t.cible.y - e0.y) : Infinity;
  ok(t.actif && t.cible && d0 <= PORTEE, `G : tir activé, cible à ${Math.round(d0)} (portée ${PORTEE})`);
  ok(await boutonTir(page).getAttribute('aria-pressed') === 'true', 'bouton Tir enfoncé');
  ok((await page.locator('.exp-journal').textContent()).includes('Tir activé'), 'journal : « Tir activé »');
  // C'est bien le plus proche (parmi les rochers visables).
  // Lu dans la même image que la cible (le laser détruit vite les petits rochers).
  let proche = {};
  for (let k = 0; k < 30 && !(proche.vise && proche.vise === proche.attendu); k++) {
    proche = await page.evaluate(({ p, m }) => { const x = window.EPAVE.expedition; const e = x.etat; return { vise: e.tir.cible?.id, attendu: x.rendu.rocherProche(e.x, e.y, p, m)?.id }; }, { p: PORTEE, m: TIR.tailleMin });
    await page.waitForTimeout(20);
  }
  ok(proche.vise && proche.vise === proche.attendu, `la cible est le rocher le plus proche (${proche.vise} / ${proche.attendu})`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dossier}/1440-tir.png` });
  // Le reste en temps de jeu : sans carte graphique, 3 secondes réelles n'en font qu'une demie.
  await page.evaluate(() => window.EPAVE.expedition.simuler(1 / 60, 190)); await page.waitForTimeout(300);
  t = await tir(page);
  const e1 = await etat(page);
  ok(t.detruits >= 2 && e1.cargaison.minerai >= t.detruits, `en 3,5 s : ${t.detruits} rochers détruits, ${e1.cargaison.minerai} minerai`);
  // Lus dans la même image (le laser continue de miner entre deux lectures ; correctif de la fusion E5).
  const lu = await page.evaluate(() => ({ m: window.EPAVE.expedition.etat.cargaison.minerai, l: document.querySelector('.exp-cargaison').getAttribute('aria-label') }));
  ok(lu.l.includes(`${lu.m} minerai`), `cargaison : « ${lu.l} »`);

  // --- 3. Trop loin : cible lâchée ; distorsion : pas de tir -------------------------------
  const avant = await tir(page);
  if (avant.cible) {
    await page.evaluate(({ c, d }) => { const x = window.EPAVE.expedition; x.teleporter(c.x + d, c.y); }, { c: avant.cible, d: TIR.decroche + 200 });
    await page.evaluate(() => window.EPAVE.expedition.simuler(1 / 60, 2));
    const apres = await tir(page);
    ok(!apres.cible || apres.cible.id !== avant.cible.id, 'trop loin de la cible : elle est lâchée');
  }
  await aller(page, champ);
  await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
  await page.evaluate(() => window.EPAVE.expedition.simuler(1 / 60, 30));
  t = await tir(page);
  ok(t.actif && t.cible === null, `distorsion : plus de cible (${(await etat(page)).distorsion})`);
  await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
  await page.evaluate(() => window.EPAVE.expedition.simuler(1 / 60, 240));
  await aller(page, champ);

  // --- 4. Clics frénétiques, appels de dessin --------------------------------------------
  const avantClics = (await tir(page)).actif;
  for (let i = 0; i < 11; i++) await boutonTir(page).click({ delay: 10 });
  await page.waitForTimeout(300);
  t = await tir(page);
  ok(t.actif === !avantClics && await boutonTir(page).getAttribute('aria-pressed') === String(!avantClics), `11 clics rapides : état cohérent (${avantClics} -> ${t.actif})`);
  if (!t.actif) await boutonTir(page).click();
  await page.waitForTimeout(600);
  const appels = await page.evaluate(() => { const r = window.EPAVE.expedition.rendu._debug.renderer; r.info.autoReset = false; r.info.reset(); window.EPAVE.expedition.mesurerImage(); const n = r.info.render.calls; r.info.autoReset = true; return n; });
  ok(appels < 160, `appels de dessin en plein tir : ${appels}`);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(200);
  t = await tir(page);
  ok(!t.actif && !t.cible && await boutonTir(page).getAttribute('aria-pressed') === 'false', 'G : tir coupé');
  await page.waitForTimeout(800);
  ok(!(await tir(page)).laser, 'tir coupé : laser éteint');

  // --- 5. Rechargement : rochers détruits gardés ------------------------------------------
  const detruits = (await tir(page)).detruits;
  const minerai = (await etat(page)).cargaison.minerai;
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  t = await tir(page);
  const e2 = await etat(page);
  ok(t.detruits === detruits && e2.cargaison.minerai === minerai && !t.actif, `rechargement : ${t.detruits} rochers détruits gardés, minerai ${e2.cargaison.minerai}, tir coupé`);

  // --- 6. Retour à la base : minerai déchargé ----------------------------------------------
  const resAvant = await page.evaluate(() => window.EPAVE.partie.etat.ressources.minerai);
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.waitForTimeout(600);
  const resApres = await page.evaluate(() => window.EPAVE.partie.etat.ressources.minerai);
  ok(resApres === resAvant + minerai, `Phare : minerai déchargé (${resAvant} -> ${resApres})`);
  const d = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);
  ok(!d, 'Phare : la page ne défile pas');
  await page.screenshot({ path: `${dossier}/1440-phare.png` });
  ok(!page.erreurs.length, `console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 7. Ancienne sauvegarde (sans minerai ni rochers) -----------------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await page.evaluate(() => {
    localStorage.setItem('epave.partie', JSON.stringify({ version: 4, creeLe: 1, derniereHeure: 1, ressources: { ferraille: 30, echantillons: 2, donnees: 1, noyaux: 0 }, modules: {}, heros: { niveau: 1, experience: 0 }, expeditions: 1, expedition: null }));
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  const r = await page.evaluate(() => window.EPAVE.partie.etat?.ressources);
  ok(r === undefined || r === null || r.minerai === 0, `ancienne sauvegarde : minerai à 0 (${JSON.stringify(r)})`);
  ok(!page.erreurs.length, `ancienne sauvegarde : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
