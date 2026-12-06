// Essai de l'étape E2f « comme un vrai joueur » : node tests/e2f.mjs [dossier-captures]
// Fluidité automatique : détection du rendu sans carte graphique (SwiftShader, celui des
// essais, doit être reconnu : qualité Basse et message, une seule fois), qualité Automatique
// qui mesure, choisit et mémorise un palier, baisse sans clic quand on ralentit le processeur,
// remontée sans yoyo, choix manuel respecté, bloc Diagnostic et bouton Copier, mesure par
// couche (?mesure=1), voile du brouillard envoyé moins souvent, aucune lecture de mise en page
// par image, migration des réglages d'E2e, rechargement en pleine expédition puis Continuer,
// captures (message, diagnostic) en 390x844, 844x390 et 1366x768. Compte les échecs.
// Les essais tournent en rendu logiciel : pour mesurer le choix d'un palier, la carte
// graphique est simulée (window.EPAVE_RENDU_FORCE = 'materiel') et, quand il le faut, les
// images par seconde de chaque palier aussi (window.EPAVE_IPS_SIMULE(id)).
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8773;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const VITRINE = 1063;
const VERSION = JSON.parse(readFileSync(new globalThis.URL('../version.json', import.meta.url)));

// --- Outils ---------------------------------------------------------------------------------
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
// avant : fonction lancée avant chaque chargement de page (window, localStorage).
async function ouvrir({ largeur = 1366, hauteur = 768, tactile = false, echelle = 1, avant = null, arg = null, adresse = URL } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: tactile, isMobile: tactile, deviceScaleFactor: echelle });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL.slice(0, -1) });
  if (avant) await ctx.addInitScript(avant, arg);
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(adresse);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 60000 });
async function partir(page, g = VITRINE, tactile = false) {
  const b = page.getByRole('button', { name: 'Nouvelle partie' });
  if (tactile) await b.tap(); else await b.click();
  await page.evaluate((g) => window.EPAVE.partir(g), g);
  await pret(page);
}
async function recharger(page) {
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.evaluate(() => document.fonts.ready);
}
async function continuer(page) {
  await page.getByRole('button', { name: /Continuer/ }).click();
  await pret(page);
}
const auto = (page) => page.evaluate(() => window.EPAVE.expedition.auto);
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const options = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('epave.options') || 'null'));
const appareil = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('epave.appareil') || 'null'));
const attendre = (page, fn, arg, ms = 60000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 200 }).then(() => true, () => false);
const reglerAuto = (page, r) => page.evaluate((r) => import('/data/rendu3d.js').then((m) => Object.assign(m.AUTO, r)), r);
// Vitrine : une épave, une planète et le trou noir à l'écran, tout identifié.
async function vitrine(page) {
  await page.evaluate(() => {
    const x = window.EPAVE.expedition; const e = x.etat;
    const tn = e.sorties.find((s) => s.type === 'troudenoir');
    const d = (p) => Math.hypot(p.x - tn.x, p.y - tn.y);
    const ep = e.pois.filter((p) => p.type === 'epave').sort((a, b) => d(a) - d(b))[0];
    const pl = e.pois.filter((p) => p.type === 'planete').sort((a, b) => d(a) - d(b))[0];
    x.teleporter((tn.x + ep.x + pl.x) / 3, (tn.y + ep.y + pl.y) / 3 + 120);
    x.revelerTout(); x.identifierPres(5000);
  });
  await page.waitForTimeout(1500);
}
// Cibles de 44 px, texte de 16 px, rien qui dépasse de l'écran, page qui ne défile pas.
const audit = (page, racine = 'body') => page.evaluate((racine) => {
  const defauts = [];
  const zone = document.querySelector(racine) || document.body;
  for (const n of zone.querySelectorAll('button, [role="switch"]')) {
    const r = n.getBoundingClientRect();
    if (!r.width || n.closest('[hidden]') || getComputedStyle(n).visibility === 'hidden') continue;
    if (r.width < 43.5 || r.height < 43.5) defauts.push(`petit : ${n.getAttribute('aria-label') || n.textContent.trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) defauts.push(`hors écran : ${n.textContent.trim().slice(0, 24)}`);
  }
  const w = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode;
    if (!t.textContent.trim() || !t.parentElement.getClientRects().length) continue;
    const st = getComputedStyle(t.parentElement);
    if (st.opacity === '0' || st.visibility === 'hidden' || t.parentElement.closest('.exp-bandeau:not(.visible)')) continue;
    if (parseFloat(st.fontSize) < 16) defauts.push(`texte ${t.textContent.trim().slice(0, 20)} (${st.fontSize})`);
    const r = t.parentElement.getBoundingClientRect();
    if (r.right > innerWidth + 1 || r.left < -1) defauts.push(`texte coupé : ${t.textContent.trim().slice(0, 20)}`);
  }
  for (const n of zone.querySelectorAll('.fenetre-corps')) if (n.scrollHeight > n.clientHeight + 1) defauts.push(`la fenêtre défile (${n.closest('dialog').className})`);
  const d = document.documentElement;
  if (d.scrollHeight > innerHeight || d.scrollWidth > innerWidth) defauts.push('la page défile');
  return defauts;
}, racine);
async function verifier(page, nom, racine) {
  const d = await audit(page, racine);
  ok(!d.length, `${nom} : cibles 44 px, texte 16 px, rien de coupé ${d.join(' | ')}`);
}
// Avant le chargement : rendu matériel simulé et images par seconde par palier.
const materiel = (t) => { window.EPAVE_RENDU_FORCE = 'materiel'; if (t) window.EPAVE_IPS_SIMULE = (id) => window.__ips?.[id] ?? t[id] ?? 60; };

// --- 0. Version, modules, Automatique par défaut ----------------------------------------------
{
  const index = readFileSync(new globalThis.URL('../index.html', import.meta.url), 'utf8');
  const liste = (d) => JSON.parse(`[${index.match(new RegExp(`${d}: \\[([^\\]]*)\\]`))[1].replace(/'/g, '"')}]`).sort();
  const fichiers = (d) => readdirSync(new globalThis.URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
  for (const d of ['src', 'data']) ok(JSON.stringify(liste(d)) === JSON.stringify(fichiers(d)), `index.html : modules de ${d}/ à jour (${fichiers(d).length})`);
  ok(VERSION.etape === 'E2f' && VERSION.date === '6 déc.', `version.json : « ${VERSION.etape} · ${VERSION.date} »`);
  for (const [l, h, tactile] of [[1366, 768, false], [390, 844, true]]) {
    const { ctx, page } = await ouvrir({ largeur: l, hauteur: h, tactile });
    ok((await page.locator('.titre-version').textContent()) === 'E2f · 6 déc.', `${l}x${h} : écran titre « E2f · 6 déc. »`);
    const b = page.getByRole('button', { name: 'Options' });
    if (tactile) await b.tap(); else await b.click();
    await page.waitForTimeout(400);
    ok(await page.getByRole('radio', { name: 'Automatique' }).getAttribute('aria-checked') === 'true', `${l}x${h} : qualité Automatique par défaut (${tactile ? 'téléphone' : 'ordinateur'})`);
    await verifier(page, `Options ${l}x${h}`);
    await page.screenshot({ path: `${dossier}/${l}-options.png` });
    ok(!page.erreurs.length, `console sans erreur (options ${l}) ${page.erreurs.join(' | ')}`);
    await ctx.close();
  }
}

// --- 1. Rendu sans carte graphique (SwiftShader, celui des essais) -------------------------
for (const [l, h, tactile, echelle] of [[1366, 768, false, 1], [390, 844, true, 3], [844, 390, true, 3]]) {
  const { ctx, page } = await ouvrir({ largeur: l, hauteur: h, tactile, echelle });
  const det = await page.evaluate(() => import('/src/diagnostic.js').then((d) => d.detecterRendu()));
  ok(/swiftshader/i.test(det.nom) && det.logiciel && !det.accelere, `${l}x${h} : SwiftShader reconnu comme rendu logiciel (« ${det.nom.slice(0, 60)}… »)`);
  await partir(page, VITRINE, tactile);
  await page.waitForTimeout(600);
  const a = await auto(page);
  ok(a.modeAuto && a.rendu.qualite === 'basse' && a.rendu.bloom === null && a.palier === 'b', `${l}x${h} : qualité Automatique passée d'elle-même en Basse (${a.rendu.qualite}, densité ${a.rendu.densite})`);
  const avis = page.locator('.exp-avis');
  ok(await avis.isVisible(), `${l}x${h} : message affiché sans rien bloquer`);
  const texte = await avis.textContent();
  ok(texte.includes("n'utilise pas la carte graphique") && texte.includes('mode léger') && !/webgl|gpu|swiftshader|rendu logiciel/i.test(texte), `${l}x${h} : message court et sans jargon (« ${texte.slice(0, 70)}… »)`);
  if (l === 1366) {
    // Le jeu continue : un clic sur la carte fait bouger le vaisseau, le message reste.
    const e0 = await etat(page);
    await page.mouse.click(300, 450);
    await page.waitForTimeout(1500);
    const e1 = await etat(page);
    ok(Math.hypot(e1.x - e0.x, e1.y - e0.y) > 5 || e1.cible, 'le jeu n\'est pas bloqué : un clic sur la carte envoie le vaisseau');
  }
  const lien = page.getByRole('button', { name: 'Comment corriger' });
  if (tactile) await lien.tap(); else await lien.click();
  await page.waitForTimeout(300);
  const aide = await page.locator('.exp-avis-aide').textContent();
  ok(await page.locator('.exp-avis-aide').isVisible() && aide.includes('Chrome') && aide.includes('Edge') && (await page.locator('.exp-avis-aide p').count()) === 2, `${l}x${h} : « Comment corriger » déplie deux lignes (Chrome, Edge)`);
  await verifier(page, `message ${l}x${h}`, '.exp-hud');
  await page.screenshot({ path: `${dossier}/${l}-rendu-logiciel.png` });
  const compris = page.getByRole('button', { name: 'Compris' });
  if (tactile) await compris.tap(); else await compris.click();
  ok(await avis.isHidden(), `${l}x${h} : « Compris » ferme le message`);
  // Une seule fois : rechargement, Continuer, le message ne revient pas.
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await recharger(page);
  await continuer(page);
  await page.waitForTimeout(800);
  ok(await avis.isHidden() && (await auto(page)).rendu.qualite === 'basse', `${l}x${h} : après rechargement, toujours en Basse et le message ne revient pas`);
  ok(!page.erreurs.length, `console sans erreur (rendu logiciel ${l}) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}
// Choix manuel : avec un rendu logiciel, un choix fait à la main n'est pas remplacé.
{
  const { ctx, page } = await ouvrir({ avant: () => localStorage.setItem('epave.options', JSON.stringify({ version: 3, qualite: 'haute' })) });
  await partir(page);
  await page.waitForTimeout(500);
  const a = await auto(page);
  ok(!a.modeAuto && a.rendu.qualite === 'haute' && a.avis, `rendu logiciel mais Haute choisie à la main : Haute gardée, message affiché quand même (${a.rendu.qualite})`);
  await ctx.close();
}

// --- 2. Qualité Automatique : mesure, choix, mémoire ------------------------------------------
const IPS = { h15: 30, h125: 40, h1: 50, hl: 58 }; // une carte graphique moyenne, simulée
{
  const { ctx, page } = await ouvrir({ echelle: 1.5, avant: materiel, arg: IPS });
  await partir(page);
  let a = await auto(page);
  ok(a.modeAuto && a.phase === 'calibrage' && a.palier === 'h15', `premier lancement : mesure en partant du plus beau (${a.paliers.join(', ')})`);
  const fini = await attendre(page, () => window.EPAVE.expedition.auto.phase === 'suivi', null, 40000);
  a = await auto(page);
  ok(fini && a.palier === 'hl' && a.rendu.qualite === 'haute' && a.rendu.bloom === 'leger' && a.rendu.densite === 1, `palier choisi : le plus beau qui tient 60 images/s, Haute, densité 1, halo allégé (${a.palier}, mesures ${a.calibrage.map((c) => `${c.id} ${c.ips}`).join(' / ')})`);
  ok(a.calibrage.length <= 3, `mesure courte : ${a.calibrage.length} paliers mesurés (saut de deux paliers à 30 i/s)`);
  let fiche = await appareil(page);
  ok(fiche?.palier === 'hl' && fiche.cle.includes('E2f') && fiche.cle.includes('1366x768@1.5'), `mémorisé pour l'appareil (${fiche?.palier}, ${fiche?.cle.split('|').slice(0, 2).join(' | ')})`);
  ok((await options(page))?.qualite !== 'haute', 'le choix Automatique n\'est pas transformé en choix manuel');
  // Rechargement en pleine expédition, Continuer : palier repris tel quel, sans nouvelle mesure.
  await page.keyboard.down('KeyD'); await page.waitForTimeout(800); await page.keyboard.up('KeyD');
  await page.waitForFunction(() => window.EPAVE.expedition.etat.vitesse < 0.5, null, { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  const ici = await etat(page);
  await recharger(page);
  ok(await page.getByRole('button', { name: /Continuer/ }).isVisible(), 'écran titre : Continuer');
  await continuer(page);
  a = await auto(page);
  const e = await etat(page);
  ok(a.phase === 'suivi' && a.palier === 'hl' && !a.calibrage.length, `reprise : même palier, aucune nouvelle mesure (${a.palier}, ${a.phase})`);
  ok(Math.hypot(e.x - ici.x, e.y - ici.y) < 2 && e.graine === ici.graine, 'reprise : même galaxie, même endroit');
  // Nouvelle version : la mesure recommence.
  await page.evaluate(() => { const f = JSON.parse(localStorage.getItem('epave.appareil')); f.cle = f.cle.replace('E2f', 'E2e'); localStorage.setItem('epave.appareil', JSON.stringify(f)); });
  await recharger(page);
  await continuer(page);
  ok((await auto(page)).phase === 'calibrage', 'nouvelle version : nouvelle mesure');
  await attendre(page, () => window.EPAVE.expedition.auto.phase === 'suivi', null, 40000);
  ok(!page.erreurs.length, `console sans erreur (Automatique) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}
// Autre écran (densité 1) : autre clé, nouvelle mesure ; les paliers identiques sont fondus.
{
  const { ctx, page } = await ouvrir({ echelle: 1, avant: (t) => {
    window.EPAVE_RENDU_FORCE = 'materiel'; window.EPAVE_IPS_SIMULE = (id) => t[id] ?? 60;
    localStorage.setItem('epave.appareil', JSON.stringify({ cle: 'E2f-0.5.0|1366x768@1.5|ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', palier: 'hl' }));
  }, arg: { h15: 61 } });
  await partir(page);
  const a = await auto(page);
  ok(a.phase === 'calibrage' && a.paliers.length === 5 && a.paliers[0] === 'h15', `autre écran : nouvelle mesure ; sur un écran de densité 1, ${a.paliers.length} paliers (${a.paliers.join(', ')})`);
  await attendre(page, () => window.EPAVE.expedition.auto.phase === 'suivi', null, 30000);
  ok((await auto(page)).palier === 'h15' && (await appareil(page)).palier === 'h15', 'carte rapide : le plus beau palier, du premier coup');
  await ctx.close();
}

// --- 3. Baisse sans clic quand on ralentit le processeur ------------------------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1024, hauteur: 640, echelle: 1.5, avant: () => {
    window.EPAVE_RENDU_FORCE = 'materiel';
    // Palier déjà mesuré pour cet écran : le plus beau.
    const v = window.EPAVE_VERSION;
    localStorage.setItem('epave.appareil', JSON.stringify({ palier: 'h15', cleAttendue: true }));
    void v;
  } });
  // La clé dépend du nom du moteur graphique : on la recopie telle que le jeu la calcule.
  await page.evaluate(() => import('/src/diagnostic.js').then((d) => localStorage.setItem('epave.appareil', JSON.stringify({ palier: 'h15', cle: d.cleAppareil(d.detecterRendu().nom) }))));
  await partir(page);
  let a = await auto(page);
  ok(a.phase === 'suivi' && a.palier === 'h15', `départ au palier mémorisé (${a.palier})`);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const baisse = await attendre(page, () => window.EPAVE.expedition.auto.indice >= 2, null, 90000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  a = await auto(page);
  const j = await page.locator('.exp-journal').textContent();
  ok(baisse, `processeur ralenti 4 fois : le jeu descend seul de palier en palier (${a.palier} : ${a.rendu.qualite}, densité ${a.rendu.densite}, halo ${a.rendu.bloom || 'coupé'})`);
  ok(await page.locator('.exp-proposition:not(.exp-avis)').isHidden() && !(await page.locator('dialog[open]').count()), 'aucune question, aucune fenêtre');
  ok((j.match(/Affichage allégé/g) || []).length === 1, 'un seul petit mot discret dans le journal');
  ok((await appareil(page)).palier === a.palier, 'palier mémorisé');
  ok(!page.erreurs.length, `console sans erreur (baisse) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 4. Remontée sans yoyo ----------------------------------------------------------------------
{
  const { ctx, page } = await ouvrir({ echelle: 1.5, avant: materiel, arg: { h15: 30, h125: 40, h1: 48, hl: 60, hs: 60 } });
  await page.evaluate(() => import('/src/diagnostic.js').then((d) => localStorage.setItem('epave.appareil', JSON.stringify({ palier: 'hs', cle: d.cleAppareil(d.detecterRendu().nom) }))));
  await partir(page);
  await reglerAuto(page, { hausse: 4, essai: 3 }); // attentes raccourcies pour l'essai (60 s et 8 s en jeu)
  // Une scène plus lourde a fait baisser le palier : la marge revient, on remonte d'un cran.
  const monte = await attendre(page, () => window.EPAVE.expedition.auto.palier === 'hl' && window.EPAVE.expedition.auto.phase === 'suivi', null, 40000);
  ok(monte && (await appareil(page)).palier === 'hl', `de la marge pendant longtemps : remontée d'un palier, gardée (${(await auto(page)).palier})`);
  // Au-dessus (48 i/s), ça ne tient pas : essai, retour, attente doublée, puis plus d'essai.
  const vus = await page.evaluate(() => new Promise((fin) => {
    const l = []; const t0 = performance.now();
    const f = () => { const p = window.EPAVE.expedition.auto.palier; if (l[l.length - 1] !== p) l.push(p); if (performance.now() - t0 < 45000) setTimeout(f, 100); else fin(l); };
    f();
  }));
  const essais = vus.filter((p) => p === 'h1').length;
  ok(essais >= 1 && essais <= 2 && vus[vus.length - 1] === 'hl', `palier au-dessus qui ne tient pas : ${essais} essai(s) brefs en 45 s puis plus rien, pas de yoyo (${vus.join(' → ')})`);
  ok((await appareil(page)).palier === 'hl', 'le palier mémorisé reste celui qui tient');
  ok(!page.erreurs.length, `console sans erreur (remontée) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 5. Choix manuel respecté, retour à Automatique, clics frénétiques ---------------------------
{
  const { ctx, page } = await ouvrir({ echelle: 1.5, avant: materiel, arg: { h15: 20, h125: 20, h1: 20, hl: 20, hs: 20, m: 20, b: 20 } });
  await partir(page);
  await page.getByRole('button', { name: 'Options' }).click();
  await page.getByRole('radio', { name: 'Haute' }).click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  let a = await auto(page);
  ok(!a.modeAuto && a.rendu.qualite === 'haute' && (await options(page)).qualite === 'haute', 'Haute choisie à la main : appliquée et enregistrée');
  // L'affichage rame (rendu logiciel) : proposition d'E2e, jamais de changement imposé.
  const prop = await attendre(page, () => window.EPAVE.expedition.fluidite.proposition, null, 90000);
  a = await auto(page);
  ok(prop && a.rendu.qualite === 'haute', `qualité choisie à la main : la proposition d'E2e revient (${await page.locator('.exp-proposition:not(.exp-avis) .exp-proposition-texte').textContent()}), la qualité reste Haute`);
  await page.getByRole('button', { name: 'Garder' }).click();
  await recharger(page);
  await continuer(page);
  ok((await auto(page)).rendu.qualite === 'haute' && (await options(page)).qualite === 'haute', 'après rechargement : le choix manuel n\'est pas écrasé');
  // Retour à Automatique : le palier mémorisé (ou une mesure) reprend la main.
  await page.getByRole('button', { name: 'Options' }).click();
  await page.getByRole('radio', { name: 'Automatique' }).click();
  await page.keyboard.press('Escape');
  a = await auto(page);
  ok(a.modeAuto && (await options(page)).qualite === 'auto', `retour à Automatique (${a.phase})`);
  // Clics frénétiques sur les choix de qualité.
  await page.getByRole('button', { name: 'Options' }).click();
  for (let i = 0; i < 24; i++) await page.getByRole('radio', { name: ['Automatique', 'Basse', 'Moyenne', 'Haute'][i % 4] }).click({ force: true });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  a = await auto(page);
  ok(!a.modeAuto && a.rendu.qualite === 'haute', `clics frénétiques : dernier choix appliqué (${a.rendu.qualite})`);
  ok(!page.erreurs.length, `console sans erreur (manuel) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 6. Diagnostic, Copier, mesure par couche ------------------------------------------------------
for (const [l, h, tactile, echelle] of [[1366, 768, false, 1], [390, 844, true, 3], [844, 390, true, 3]]) {
  const mesure = l === 1366;
  const { ctx, page } = await ouvrir({ largeur: l, hauteur: h, tactile, echelle, adresse: mesure ? `${URL}?mesure=1` : URL,
    avant: () => localStorage.setItem('epave.appareil', JSON.stringify({ logicielSignale: true })) });
  await partir(page, VITRINE, tactile);
  await vitrine(page);
  await page.waitForTimeout(2500);
  const tap = (loc) => (tactile ? loc.tap() : loc.click());
  await tap(page.getByRole('button', { name: 'Options' }));
  await tap(page.getByRole('button', { name: 'Diagnostic' }));
  await page.waitForTimeout(500);
  const lignes = await page.locator('.diagnostic dt').allTextContents();
  const valeurs = await page.locator('.diagnostic dd').allTextContents();
  const v = Object.fromEntries(lignes.map((n, i) => [n, valeurs[i]]));
  ok(['Carte graphique', 'Accélération', 'Qualité', 'Images par seconde', 'Temps de la carte graphique', 'Résolution de rendu', 'Version', 'Navigateur'].every((n) => n in v), `${l}x${h} : les huit lignes du diagnostic`);
  ok(/SwiftShader/.test(v['Carte graphique']) && v['Accélération'].startsWith('Non'), `${l}x${h} : carte graphique (« ${v['Carte graphique'].slice(0, 40)}… ») et accélération (« ${v['Accélération']} »)`);
  ok(/Basse .* \(Automatique, palier \d sur \d\)/.test(v['Qualité']), `${l}x${h} : qualité et palier (« ${v['Qualité']} »)`);
  ok(/^\d+ en moyenne sur la dernière minute, pire image \d+ ms$/.test(v['Images par seconde']), `${l}x${h} : images par seconde et pire image (« ${v['Images par seconde']} »)`);
  ok(/ms par image|Non mesurable/.test(v['Temps de la carte graphique']), `${l}x${h} : temps GPU (« ${v['Temps de la carte graphique']} »)`);
  ok(/^\d+ × \d+ pixels$/.test(v['Résolution de rendu']) && v.Version.startsWith('E2f · 6 déc.') && /^Chrome \d+/.test(v['Navigateur']), `${l}x${h} : résolution (${v['Résolution de rendu']}), version (${v.Version}), navigateur (${v['Navigateur']})`);
  await verifier(page, `Diagnostic ${l}x${h}`, 'dialog.fenetre-diagnostic');
  await page.screenshot({ path: `${dossier}/${l}-diagnostic.png` });
  await tap(page.getByRole('button', { name: 'Copier le diagnostic' }));
  await page.waitForTimeout(300);
  const copie = await page.evaluate(() => navigator.clipboard.readText());
  ok(copie.startsWith('Épave · diagnostic') && copie.includes('Carte graphique : ') && copie.includes('Version : E2f') && copie.includes('Détail navigateur'), `${l}x${h} : « Copier le diagnostic » copie un texte simple (${copie.split('\n').length} lignes)`);
  ok(await page.locator('.annonce').filter({ hasText: 'Diagnostic copié' }).count() > 0, `${l}x${h} : « Diagnostic copié. »`);
  if (mesure) {
    // ?mesure=1 : bouton de mesure par couche ; la fenêtre se ferme, la scène tourne seule.
    await page.evaluate(() => import('/src/expedition.js'));
    const bouton = page.getByRole('button', { name: /Mesurer chaque couche/ });
    ok(await bouton.isVisible(), '?mesure=1 : bouton « Mesurer chaque couche »');
    await bouton.click();
    ok(await attendre(page, () => document.querySelector('dialog.fenetre-diagnostic .diagnostic-liste'), null, 120000), 'mesure faite, fenêtre rouverte avec le coût de chaque couche');
    const couches = await page.locator('.diagnostic-liste li').allTextContents();
    ok(couches.length === 12 && couches.some((c) => c.startsWith('Halo lumineux')) && couches.some((c) => c.startsWith('Console')), `12 lignes (scène complète + 11 couches) : ${couches.slice(0, 3).join(' ; ')}…`);
    await page.screenshot({ path: `${dossier}/${l}-diagnostic-couches.png` });
    await tap(page.getByRole('button', { name: 'Copier le diagnostic' }));
    ok((await page.evaluate(() => navigator.clipboard.readText())).includes('Coût par couche'), 'le texte copié contient le coût par couche');
  }
  ok(!page.erreurs.length, `console sans erreur (diagnostic ${l}) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 7. Coût caché : voile, mise en page, boucles -------------------------------------------------
{
  const { ctx, page } = await ouvrir({ avant: () => localStorage.setItem('epave.appareil', JSON.stringify({ logicielSignale: true })) });
  await partir(page);
  // En vol, 4 s à vitesse de croisière : envois de la texture du voile et lectures de mise en page.
  const m = await page.evaluate(() => new Promise((fin) => {
    const x = window.EPAVE.expedition, r = x.rendu;
    // Lectures comptées par fonction appelante (pile d'appels).
    const lectures = { n: 0, par: {} };
    const noter = () => { lectures.n++; const f = (new Error().stack.split('\n')[3] || '').trim().split(' ')[1] || '?'; lectures.par[f] = (lectures.par[f] || 0) + 1; };
    const espion = (proto, nom) => { const d = Object.getOwnPropertyDescriptor(proto, nom); Object.defineProperty(proto, nom, { configurable: true, get() { noter(); return d.get.call(this); } }); return () => Object.defineProperty(proto, nom, d); };
    const gbcr = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () { noter(); return gbcr.call(this); };
    const retraits = ['offsetWidth', 'offsetHeight', 'offsetTop', 'clientWidth', 'clientHeight'].map((n) => espion(n.startsWith('client') ? Element.prototype : HTMLElement.prototype, n));
    const e = x.etat;
    x.teleporter(e.x, e.y);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' }));
    const v0 = r.compteurs.voile; let images = 0;
    const t0 = performance.now();
    const f = () => { images++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else {
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd' }));
      Element.prototype.getBoundingClientRect = gbcr; retraits.forEach((g) => g());
      fin({ voile: r.compteurs.voile - v0, images, lectures: lectures.n, par: lectures.par, vitesse: x.etat.vitesse });
    } };
    requestAnimationFrame(f);
  }));
  ok(m.vitesse > 100, `vol pour la mesure (${Math.round(m.vitesse)} km/s, ${m.images} images)`);
  ok(m.voile < m.images / 2, `voile du brouillard renvoyé ${m.voile} fois en ${m.images} images (E2e : à chaque image où une case est découverte)`);
  // Aucune lecture à chaque image : seulement sur événement (bandeau, texte d'un repère qui
  // change de longueur). E2e : la minicarte en faisait une à chaque dessin (10 par seconde).
  const pire = Math.max(0, ...Object.values(m.par));
  ok(pire < m.images / 6, `lectures de mise en page pendant le vol : ${m.lectures} en ${m.images} images, jamais à chaque image (${Object.entries(m.par).map(([f, n]) => `${f} ${n}`).join(', ')})`);
  // Une seule boucle dessine : le fond 2D est figé pendant l'exploration.
  const fond = await page.evaluate(() => new Promise((fin) => {
    const c = document.getElementById('fond').getContext('2d'); let n = 0;
    const d = c.drawImage; c.drawImage = function (...a) { n++; return d.apply(this, a); };
    setTimeout(() => { c.drawImage = d; fin(n); }, 1500);
  }));
  ok(fond === 0, `fond 2D (titre, Phare) : aucun dessin pendant l'exploration (${fond})`);
  ok(await page.evaluate(() => document.getElementById('ecran-titre').hidden && document.getElementById('ecran-phare')?.hidden !== false), 'écrans titre et Phare cachés : leurs animations ne tournent pas');
  ok(!page.erreurs.length, `console sans erreur (coûts) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 8. Migration des réglages d'E2e ----------------------------------------------------------------
{
  const E2E = { modeCalme: false, tailleTexte: 'grand', volume: 40, champ: 2600, ips: true, touches: { distorsion: { code: 'KeyV', nom: 'V' } } };
  for (const [nom, q, tactile, attendu] of [['Haute (défaut d\'E2e sur ordinateur)', 'haute', false, 'auto'], ['Basse choisie à la main', 'basse', false, 'basse'], ['Moyenne sur ordinateur (choix)', 'moyenne', false, 'moyenne'], ['Moyenne au doigt (défaut d\'E2e)', 'moyenne', true, 'auto']]) {
    const { ctx, page } = await ouvrir({ tactile, largeur: tactile ? 390 : 1366, hauteur: tactile ? 844 : 768, avant: (o) => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify(o)); } }, arg: { version: 2, qualite: q, ...E2E } });
    const o = await options(page);
    ok(o.version === 3 && o.qualite === attendu && o.tailleTexte === 'grand' && o.volume === 40 && o.champ === 2600 && o.ips === true && o.touches.distorsion.code === 'KeyV', `migration E2e, ${nom} : ${o.qualite}, autres réglages gardés`);
    await ctx.close();
  }
  // Partie d'E2e en pleine expédition : reprise telle quelle.
  const { ctx, page } = await ouvrir({ avant: () => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, qualite: 'haute' })); localStorage.setItem('epave.appareil', JSON.stringify({ logicielSignale: true })); } } });
  await partir(page);
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  const ici = await etat(page);
  await recharger(page);
  await continuer(page);
  const e = await etat(page);
  ok(Math.hypot(e.x - ici.x, e.y - ici.y) < 2 && e.graine === ici.graine && (await auto(page)).modeAuto, 'partie en cours reprise après la migration, en qualité Automatique');
  ok(!page.erreurs.length, `console sans erreur (migration) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
