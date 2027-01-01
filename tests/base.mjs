// Essai de la base en 3D « comme un vrai joueur » : node tests/base.mjs [dossier-captures]
// Bâtir sur un terrain choisi, refus sans ressources, améliorer, déplacer, annuler, tourner sans
// cliquer, zoomer, entrer dans un écran et revenir, recharger, vieille sauvegarde, petit écran.
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const PORT = Number(process.env.EPAVE_PORT) || 8821, dossier = process.argv[2] || '/tmp';
let echecs = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };
await demarrerServeur(PORT);
const nav = await lancerNavigateur(), ctx = await nav.newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage(), erreurs = [];
page.setDefaultTimeout(20000);
page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
const charger = async (p = page) => { await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 }); };
const reprendre = async () => { await charger(); await page.getByRole('button', { name: /Continuer/ }).first().click(); await page.waitForSelector('.phare-base', { timeout: 40000 }); };
const etat = () => page.evaluate(() => JSON.parse(JSON.stringify({ base: window.EPAVE.partie.etat.base, r: window.EPAVE.partie.etat.ressources, m: window.EPAVE.partie.etat.modules })));
const module = (id) => page.locator(`.module[data-id="${id}"]`), action = (id) => page.locator(`.base-panneau [data-action="${id}"]`);
const donner = (r) => page.evaluate((x) => window.EPAVE.partie.modifier((e) => Object.assign(e.ressources, x)), r);
await charger();
// À chaque image depuis l'arrivée : l'ancien écran (ses panneaux de modules) ne doit jamais se voir.
await page.evaluate(() => { window.ancien = 0; window.vues = 0; const f = () => { const e = document.querySelector('#ecran-phare'), b = document.querySelector('.module[data-id="chantier"]'); if (e && b && window.EPAVE.ecrans.actuel === 'phare') { window.vues++; if (!e.classList.contains('phare-base') && getComputedStyle(b).visibility !== 'hidden') window.ancien++; } requestAnimationFrame(f); }; f(); });
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
await page.waitForSelector('.phare-base', { timeout: 40000 }); await page.waitForTimeout(2500);
ok(await page.locator('.base-vue').isVisible(), 'la base 3D est affichée');
ok(await page.evaluate(() => window.vues > 0 && window.ancien === 0), 'à l\'arrivée : jamais l\'ancien écran, pas même une image');
ok(await page.locator('.base-panneau').isHidden(), 'aucun panneau à l\'arrivée');
ok(await page.locator('.base-terrain:not(.base-absent)').count() === 7, 'sept terrains libres, cinq bâtiments');

await module('terrain-2').click(); await page.waitForTimeout(500);
ok(await page.locator('.base-choix').count() === 2, 'terrain libre : deux bâtiments possibles');
await page.locator('.base-choix[data-choix="infirmerie"]').hover(); await page.waitForTimeout(400); await page.screenshot({ path: `${dossier}/base-choix.png` });
await action('construire-infirmerie').click();
ok(!(await etat()).m.infirmerie.construit, 'sans noyau : refusé, rien n\'est bâti');
await donner({ noyaux: 1, ferraille: 60, minerai: 40, echantillons: 6 });
await action('construire-infirmerie').click({ clickCount: 2 }); await page.waitForTimeout(900);
let e = await etat();
ok(e.m.infirmerie.construit && e.r.noyaux === 0 && e.base.places.infirmerie === 2, 'Infirmerie bâtie sur le terrain choisi, payée une fois');
await page.screenshot({ path: `${dossier}/base-travaux.png` });
{ // Les messages : centrés sur le bouton de départ, à côté du panneau ; un refus ne ressemble pas à une réussite.
  const m = await page.evaluate(() => {
    window.EPAVE.ecrans.refus('Il manque 1 noyau.'); window.EPAVE.ecrans.message('En service.');
    const l = [...document.querySelectorAll('#annonces .annonce')], r = (e) => e.getBoundingClientRect(), b = r(document.querySelector('.bouton-partir')), p = r(document.querySelector('.base-panneau'));
    return { axe: Math.max(...l.map((a) => Math.abs((r(a).left + r(a).right) / 2 - (b.left + b.right) / 2))), marge: p.left - Math.max(...l.map((a) => r(a).right)), refus: l.filter((a) => a.classList.contains('refus')).map((a) => a.textContent), teintes: new Set(l.map((a) => getComputedStyle(a).borderLeftColor)).size };
  });
  ok(m.axe < 2 && m.marge > 0, `les messages restent au-dessus du bouton, hors du panneau (${JSON.stringify(m)})`);
  ok(m.refus.includes('Il manque 1 noyau.') && !m.refus.includes('En service.') && m.teintes === 2, 'un refus se distingue d\'une réussite');
  await page.screenshot({ path: `${dossier}/base-messages.png` });
}
ok(await page.locator('.base-panneau h2').textContent() === 'Infirmerie', 'le panneau passe au bâtiment');
{ const b = await action('ameliorer').boundingBox(), r = await page.evaluate(async () => { const m = await import('/src/base.js'); return Boolean(m.prochain(window.EPAVE.partie.etat, 'infirmerie')); }); ok(Boolean(b) && r && e.base.niveaux.infirmerie !== 2, 'le double-clic sur Construire n\'a pas acheté le niveau 2'); }
await action('ameliorer').click(); await page.waitForTimeout(500); e = await etat();
ok(e.base.niveaux.infirmerie === 2 && e.r.ferraille === 25, `améliorée au niveau 2 (ferraille ${e.r.ferraille})`);
await action('ameliorer').click(); ok((await etat()).base.niveaux.infirmerie === 2, 'pas assez pour le niveau 3 : refusé');
ok(await page.evaluate(async () => (await import('/src/modificateurs.js')).modificateurs(window.EPAVE.partie.etat).pvHeros || 0) === 5, 'le bonus du niveau 2 compte vraiment (+5 % de vie)');

await action('deplacer').click(); ok(await page.locator('.base-consigne').isVisible(), 'déplacer : la consigne s\'affiche');
await page.keyboard.press('Escape'); ok((await etat()).base.places.infirmerie === 2, 'Échap annule le déplacement');
await page.waitForTimeout(2500); await module('infirmerie').click(); await action('deplacer').click(); await page.waitForTimeout(2500); await module('terrain-6').click({ position: { x: 20, y: 20 } }); await page.waitForTimeout(500);
ok((await etat()).base.places.infirmerie === 6, 'déplacée sur un autre terrain');
await page.waitForTimeout(2800); await module('infirmerie').click(); await action('deplacer').click(); await page.waitForTimeout(2500); await module('labo').click(); await page.waitForTimeout(400); e = await etat();
ok(e.base.places.labo === 6 && e.base.places.infirmerie === 8, 'sur un terrain pris : les deux échangent');

await page.waitForTimeout(2500);
const av = await module('cartographie').boundingBox(); await page.mouse.move(av.x + av.width / 2, av.y + av.height / 2); await page.mouse.down(); await page.mouse.move(av.x - 220, av.y + 20, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1500);
const ap = await module('cartographie').boundingBox();
ok(Math.abs(ap.x - av.x) + Math.abs(ap.y - av.y) > 6 && await page.locator('.base-panneau').isHidden(), `glisser tourne la vue sans rien ouvrir (${Math.round(ap.x - av.x)} px)`);
await page.mouse.wheel(0, -600); await page.waitForTimeout(1500); ok((await module('chantier').boundingBox()).width > av.width * 0.8, 'la molette approche');
await page.mouse.wheel(0, 2000); await page.waitForTimeout(1500);

for (const [id, ecran] of [['chantier', '#ecran-chantier'], ['atelier', '#ecran-atelier']]) {
  await module(id).click(); await page.locator('.base-entrer').click(); ok(await page.locator(ecran).isVisible(), `${id} : on entre`);
  await page.evaluate(() => window.EPAVE.ecrans.afficher('phare')); await page.waitForTimeout(1500); ok(await page.locator('.phare-base').isVisible() && await page.locator('.base-panneau').isHidden(), `${id} : retour à la base, sans panneau`);
}
await module('phare').click(); ok(await action('journal').isVisible(), 'la porte : verrous, faisceaux et journal'); await page.keyboard.press('Escape');
await page.waitForTimeout(2000); await module('chantier').focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); ok(await page.locator('.base-panneau').isVisible(), 'au clavier : Tab puis Entrée ouvre un panneau'); await page.keyboard.press('Escape');

await page.evaluate(() => window.EPAVE.partie.sauverMaintenant()); const avant = await etat(); await reprendre();
ok(JSON.stringify(await etat().then((x) => x.base)) === JSON.stringify(avant.base), 'rechargement : niveaux et terrains gardés');
// Vieille sauvegarde (avant la base) : tout ce qui était construit l'est toujours, à sa place.
await page.evaluate(() => { const c = 'epave.partie', d = JSON.parse(localStorage.getItem(c)); d.version = 16; delete d.base; d.palmares = { volants: 7, sentinelles: -2, nids: 'x' }; window.EPAVE.partie.sauverMaintenant = () => {}; window.addEventListener('pagehide', () => localStorage.setItem(c, JSON.stringify(d))); });
await reprendre(); e = await etat(); ok(e.m.infirmerie.construit && Object.keys(e.base.niveaux).length === 0 && e.r.ferraille === avant.r.ferraille, 'sauvegarde d\'avant la base : bâtiments et réserves gardés');
ok(await page.evaluate(() => JSON.stringify(window.EPAVE.partie.etat.palmares)) === '{"volants":7,"sentinelles":0,"nids":0}', 'trophées relus, valeurs abîmées remises à zéro');
const vue = await page.evaluate(async () => { const m = await import('/src/base.js'); return Object.keys(m.places(window.EPAVE.partie.etat)).length; }); ok(vue === 6, `six bâtiments à leur place (${vue})`);

// Un visiteur, puis le coeur : quatre verrous, le passage, et l'éclosion à la dernière boucle.
await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.expeditions = 3; e.ressources.ferraille = 200; e.comptoir.visiteurs = [{ id: 'colporteur', place: 0 }]; e.comptoir.tour = 3; })); await page.waitForTimeout(4500);
await page.screenshot({ path: `${dossier}/base-visiteur.png` });
await module('visite-0').click(); ok(await page.locator('.base-panneau h2').textContent() === 'Un colporteur', 'un visiteur : son repère s\'ouvre d\'un clic');
{ const d = (await etat()).r; await action('repondre-0').click(); await page.waitForTimeout(400); const f = (await etat()).r; ok(f.donnees === d.donnees + 3 && f.ferraille === d.ferraille - 12 && await page.locator('.visite-resultat').isVisible() && (await action('fin').click(), await page.locator('.base-panneau').isHidden()), 'sa réponse est payée, reçue, et il s\'en va'); }
await page.waitForTimeout(2500); await module('phare').click(); ok(await action('nourrir').count() === 0, 'tant qu\'un verrou tient : pas de choix'); await page.keyboard.press('Escape');
const garde0 = await page.evaluate(() => { const e = window.EPAVE.partie.etat; return JSON.stringify([e.base, e.modules, e.heros, e.vaisseau, Object.keys(e.phare.survivants)]); });
for (let b = 0; b < 4; b++) {
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.secteurs.gardiens = [1, 2, 3, 4]; e.secteurs.faisceaux = [1, 2, 3, 4]; })); await page.waitForTimeout(2500);
  await module('phare').click(); if (b === 0) { await action('brider').click(); await page.waitForTimeout(2200); ok(await page.evaluate(() => window.EPAVE.partie.etat.coeur.boucle) === 0, 'le brider : rien ne change'); await module('phare').click(); }
  await action('nourrir').click(); await page.locator('.fenetre-coeur .bouton-principal, dialog[open] .bouton-principal').last().click();
  await page.waitForTimeout(3200); if (b === 3) await page.screenshot({ path: `${dossier}/base-eclosion.png` }); await page.locator('dialog[open] .bouton-principal').last().click(); await page.waitForTimeout(900);
  const c = await page.evaluate(() => { const e = window.EPAVE.partie.etat; return { ...e.coeur, g: e.secteurs.gardiens.length, garde: JSON.stringify([e.base, e.modules, e.heros, e.vaisseau, Object.keys(e.phare.survivants)]) }; });
  if (b === 3) ok(await page.evaluate(async () => { const v = (await import('/src/base3d.js')).vueCourante(); for (let i = 0; i < 80 && v.etat.reine === null; i++) await new Promise((r) => setTimeout(r, 100)); return v.etat.reine !== null; }), 'elle s\'envole au-dessus de la base');
  ok(b < 3 ? c.boucle === b + 1 && c.g === 0 : c.ne && c.g === 4, b < 3 ? `nourri : boucle ${b + 1}, secteurs refermés` : 'dernière boucle : elle est née'); if (c.garde !== garde0) ok(false, `boucle ${b + 1} : quelque chose s'est perdu`);
  await page.waitForTimeout(3500); await page.screenshot({ path: `${dossier}/base-boucle${b + 1}.png` });
}
await page.evaluate(() => window.EPAVE.partie.sauverMaintenant()); await reprendre(); ok(await page.evaluate(() => window.EPAVE.partie.etat.coeur.ne && window.EPAVE.partie.etat.coeur.boucle === 3), 'rechargement : la boucle est gardée');

const c2 = await nav.newContext({ viewport: { width: 1000, height: 700 } }), p2 = await c2.newPage(); p2.on('pageerror', (x) => erreurs.push(x.message)); await charger(p2); await p2.getByRole('button', { name: 'Nouvelle partie' }).click(); await p2.waitForTimeout(1000);
ok(await p2.locator('.phare-base').count() === 0 && await p2.locator('.module[data-id="chantier"]').isVisible() && await p2.locator('.base-terrain:visible').count() === 0, 'petite fenêtre : l\'ancien écran, sans les terrains');
ok(await page.evaluate(() => !document.querySelector('#ecran-phare').classList.contains('base-attend')), 'plus rien en attente');
ok(!erreurs.length, `console sans erreur ${erreurs.slice(0, 3).join(' | ')}`);
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.'); await nav.close(); process.exit(echecs ? 1 : 0);
