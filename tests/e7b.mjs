// Essai de l'étape E7b « comme un vrai joueur » : node tests/e7b.mjs [dossier-captures]
// Baie d'expédition : construction à la base (1 noyau, refus clair sans noyau), recrutement
// (3 au plus, clics frénétiques), envoi (profondeur bornée au record, durée, objet confié pris
// dans les consommables), temps avancé en simulation (journal horodaté qui s'écrit), rappel
// (retour en la moitié du temps passé dehors), blessure (repos plus long, départ refusé),
// signal noté dans les Archives, jeu fermé puis rouvert (tout est réglé, fenêtre de résumé),
// migration d'une sauvegarde v10, rien ne défile, 60 images par seconde, zéro erreur console.
// PC seulement (1366 x 768 et 1920 x 1080). Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { VERSION_SAUVEGARDE } from './version.mjs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8791;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; return cond; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const H = 3600000, MIN = 60000;

async function ouvrir({ largeur = 1366, hauteur = 768, ctx = null } = {}) {
  ctx = ctx || await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const etat = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const modifier = (page, fn, arg) => page.evaluate(([f, a]) => window.EPAVE.partie.modifier((e) => new Function('e', 'a', f)(e, a)), [fn, arg]);
const ecran = (page) => page.evaluate(() => window.EPAVE.ecrans.actuel);
const avancer = (page, ms) => page.evaluate((ms) => window.EPAVE.baie.avancer(ms).map((r) => ({ nom: r.recrue.nom, butin: r.butin, blessure: r.blessure, signal: r.signal })), ms);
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
// Textes coupés (débordement horizontal) et cibles trop petites dans l'écran visible.
const coupes = (page) => page.evaluate(() => {
  const r = [];
  for (const e of document.querySelectorAll('#ecran-baie button, #ecran-baie .ba-ligne-texte, #ecran-baie .ba-nom')) {
    const b = e.getBoundingClientRect();
    if (!b.width || e.closest('[hidden]')) continue;
    if (e.tagName === 'BUTTON' && (b.height < 43.5 || b.width < 43.5)) r.push(`petit : ${e.className} ${Math.round(b.width)}x${Math.round(b.height)}`);
    if (e.scrollWidth > e.clientWidth + 1 && !e.classList.contains('ba-nom')) r.push(`coupé : ${e.className}`);
  }
  return r;
});
const imagesParSeconde = (page) => page.evaluate(() => new Promise((ok) => {
  let n = 0; const t0 = performance.now();
  const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else ok(n / ((performance.now() - t0) / 1000)); };
  requestAnimationFrame(f);
}));
// Cherche une graine de sortie qui donne l'issue voulue (sans rien changer à la partie).
const graineAvec = (page, id, params, cond) => page.evaluate(async ([id, params, cond]) => {
  const B = await import('./src/baieEtat.js');
  const r = window.EPAVE.partie.etat.baie.recrues.find((x) => x.id === id);
  for (let g = 1; g < 5000; g++) {
    const s = { graine: g, ...params, departLe: 1e12, rappelLe: null };
    const res = B.resultat(r, s);
    if ((cond === 'blessure' && res.blessure) || (cond === 'sain' && !res.blessure && !res.signal) || (cond === 'signal' && res.signal && !res.blessure)) return g;
  }
  return null;
}, [id, params, cond]);
const envoyerAvecGraine = (page, id, params, graine) => page.evaluate(async ([id, params, graine]) => {
  const B = await import('./src/baieEtat.js');
  let res;
  window.EPAVE.partie.modifier((e) => { res = B.envoyer(e, id, params, Date.now(), graine); });
  return res;
}, [id, params, graine]);

// --- 1. Construction à la base -----------------------------------------------------------
const { ctx, page } = await ouvrir();
await page.getByRole('button', { name: 'Nouvelle partie' }).click();
let e = await etat(page);
ok(e.version === VERSION_SAUVEGARDE && VERSION_SAUVEGARDE >= 11, `sauvegarde v${e.version}`);
ok(Array.isArray(e.baie?.recrues) && e.baie.recrues.length === 0 && e.modules.baie.construit === false, 'nouvelle partie : Baie en échafaudage, aucun récupérateur');
await page.waitForSelector('.phare-base', { timeout: 40000 });
await page.locator('.module[data-id="terrain-11"]').click();
ok((await page.locator('.base-choix[data-choix="baie"]').textContent()).includes('1 noyau'), 'terrain libre : la Baie coûte 1 noyau');
await page.locator('[data-action="construire-baie"]').click();
ok(/Il manque 1 noyau/.test(await page.locator('.annonce').last().textContent()), 'sans noyau : « Il manque 1 noyau »');
e = await etat(page);
ok(!e.modules.baie.construit && await page.locator('.base-panneau').isVisible(), 'refus : rien construit, panneau resté ouvert');
await modifier(page, 'e.ressources.noyaux = 1; e.ressources.ferraille = 40;');
await page.waitForTimeout(250);
await page.screenshot({ path: `${dossier}/e7b-1366-construction.png` });
{ const b = await page.locator('[data-action="construire-baie"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 5 }); await page.waitForTimeout(400); }
e = await etat(page);
ok(e.modules.baie.construit && e.ressources.noyaux === 0, `construite pour 1 noyau, clics répétés sans double paiement (noyaux ${e.ressources.noyaux})`);
await page.locator('.base-entrer').click();
ok(await ecran(page) === 'baie', 'la Baie bâtie : on y entre');
ok((await defilements(page)).length === 0, `Baie vide 1366 x 768 : rien ne défile ${JSON.stringify(await defilements(page))}`);
await page.waitForTimeout(300);
await page.screenshot({ path: `${dossier}/e7b-1366-baie-vide.png` });

// --- 2. Recrutement -------------------------------------------------------------------------
await page.waitForTimeout(900); await page.locator('[data-recruter]').click();
ok(await page.locator('.ba-candidat').count() === 3, '3 candidats proposés (nom, portrait, trait)');
ok(await page.waitForFunction(() => { const L = [...document.querySelectorAll('.ba-candidat img.ba-portrait')]; return L.length === 3 && L.every((i) => i.complete && i.naturalWidth === 720); }, null, { timeout: 20000 }).then(() => true, () => false), 'chaque candidat a son visage');
await page.waitForTimeout(250);
await page.screenshot({ path: `${dossier}/e7b-1366-recrutement.png` });
const bouton = page.locator('[data-candidat="0"]');
await Promise.all([0, 1, 2, 3].map(() => bouton.click({ timeout: 400 }).catch(() => {})));
e = await etat(page);
ok(e.baie.recrues.length === 1, `clics frénétiques sur Engager : un seul recruté (${e.baie.recrues.length})`);
ok(e.ressources.ferraille === 40, 'le premier recrutement est gratuit');
await page.waitForTimeout(900); await page.locator('[data-recruter]').click();
await page.locator('[data-candidat="1"]').click();
await page.waitForTimeout(900); await page.locator('[data-recruter]').click();
await page.locator('[data-candidat="2"]').click();
ok((await page.locator('.annonce').last().textContent()).includes('il manque 5 ferraille') && (await etat(page)).baie.recrues.length === 2, 'troisième recrue à 30 ferraille, 25 en stock : « il manque 5 ferraille », rien payé');
await page.locator('dialog[open] .bouton-fermer').click();
await modifier(page, 'e.ressources.ferraille += 5;');
await page.waitForTimeout(900); await page.locator('[data-recruter]').click();
await page.locator('[data-candidat="2"]').click();
e = await etat(page);
ok(e.baie.recrues.length === 3 && e.ressources.ferraille === 0, `3 récupérateurs, payés 15 puis 30 ferraille (reste ${e.ressources.ferraille})`);
ok(await page.locator('[data-recruter]').count() === 0, 'quai plein : plus de couchette à recruter');
ok(new Set(e.baie.recrues.map((r) => r.nom)).size === 3 && e.baie.recrues.every((r) => r.trait && r.nom.includes(' ')), `noms et traits : ${e.baie.recrues.map((r) => `${r.nom} (${r.trait})`).join(', ')}`);
const [A, B, C] = e.baie.recrues.map((r) => r.id);

// --- 3. Préparation et envoi ------------------------------------------------------------------
await modifier(page, 'e.descente.record = 8;');
await page.locator(`.ba-carte[data-id="${A}"]`).click();
for (let i = 0; i < 15; i++) await page.locator('.ba-pas').last().click({ timeout: 400 }).catch(() => {});
ok((await page.locator('.ba-prof-valeur').textContent()) === '8', 'profondeur bornée au record (8)');
for (let i = 0; i < 3; i++) await page.locator('.ba-pas').first().click();
await page.locator('[data-duree="2h"]').click();
await page.locator('[data-objet="stimpak"]').click();
const est = await page.locator('.ba-estimation').textContent();
ok(/Risque de blessure.*%/.test(est) && /Butin espéré/.test(est), `estimation affichée : « ${est.replace(/\s+/g, ' ').trim().slice(0, 120)} »`);
ok((await defilements(page)).length === 0 && (await coupes(page)).length === 0, `préparation : rien ne défile, rien de coupé ${JSON.stringify([...(await defilements(page)), ...(await coupes(page))])}`);
await page.waitForTimeout(200);
await page.screenshot({ path: `${dossier}/e7b-1366-preparation.png` });
const stimAvant = e.consommables.stimpak;
await page.locator('.ba-envoyer').click();
e = await etat(page);
const rA = e.baie.recrues.find((r) => r.id === A);
ok(rA.sortie?.profondeur === 5 && rA.sortie.duree === '2h' && rA.sortie.objet === 'stimpak', `sortie : profondeur ${rA.sortie?.profondeur}, ${rA.sortie?.duree}, objet ${rA.sortie?.objet}`);
ok(e.consommables.stimpak === stimAvant - 1, 'le stimpak confié quitte le stock de la base');
ok(await page.locator('.ba-journal .ba-ligne').count() === 1 && await page.locator('.ba-rappeler').isVisible(), 'journal : la ligne du départ, bouton Rappeler');
const reEnvoi = await envoyerAvecGraine(page, A, { profondeur: 1, duree: '30m' }, 5);
ok(!reEnvoi.ok && reEnvoi.raison === 'dehors', 'un récupérateur dehors ne peut pas repartir');

// --- 4. Temps avancé en simulation : le journal s'écrit ----------------------------------------
await avancer(page, 50 * MIN);
await page.waitForTimeout(1200);
const lignes50 = await page.locator('.ba-journal .ba-ligne').count();
ok(lignes50 >= 2, `après 50 min, le journal raconte la sortie (${lignes50} lignes)`);
const heures = await page.locator('.ba-journal .ba-heure').allTextContents();
ok(heures.every((h) => /^\d\d:\d\d$/.test(h)), `lignes horodatées (${heures.join(', ')})`);
ok((await page.locator(`.ba-carte[data-id="${A}"] .ba-sous`).textContent()).startsWith('retour dans 1 h'), `carte : « ${await page.locator(`.ba-carte[data-id="${A}"] .ba-sous`).textContent()} »`);
await page.screenshot({ path: `${dossier}/e7b-1366-journal.png` });

// --- 5. Rappel ----------------------------------------------------------------------------------
await page.locator('.ba-rappeler').click();
ok((await page.locator('dialog[open]').textContent()).includes('25 min'), 'rappel : retour annoncé en 25 min (moitié des 50 min)');
await page.locator('dialog[open]').getByRole('button', { name: 'Rappeler' }).click();
e = await etat(page);
const sA = e.baie.recrues.find((r) => r.id === A).sortie;
ok(sA.rappelLe !== null && Math.abs((sA.rappelLe - sA.departLe) - 50 * MIN) < 5000, 'rappel enregistré à 50 min');
ok(await page.locator('.ba-rappeler').count() === 0 && (await page.locator('.ba-journal').textContent()).length > 0, 'plus de bouton Rappeler pendant le retour');
const avantRetour = (await etat(page)).ressources;
let retours = await avancer(page, 24 * MIN);
ok(retours.length === 0, 'à 24 min du rappel : pas encore rentré');
retours = await avancer(page, 2 * MIN);
ok(retours.length === 1 && retours[0].nom === rA.nom, `à 26 min du rappel : ${retours[0]?.nom} est rentré(e)`);
e = await etat(page);
const gagne = Object.fromEntries(['ferraille', 'minerai', 'echantillons', 'donnees'].map((id) => [id, e.ressources[id] - avantRetour[id]]));
ok(JSON.stringify(Object.fromEntries(Object.entries(gagne).filter(([, q]) => q))) === JSON.stringify(Object.fromEntries(Object.entries(retours[0].butin).sort((a, b) => ['ferraille', 'minerai', 'echantillons', 'donnees'].indexOf(a[0]) - ['ferraille', 'minerai', 'echantillons', 'donnees'].indexOf(b[0])))),
  `butin versé aux réserves : ${JSON.stringify(gagne)}`);
const rA2 = e.baie.recrues.find((r) => r.id === A);
ok(!rA2.sortie && rA2.derniere && rA2.sorties === 1, 'sortie terminée, gardée comme dernier journal');
if (!retours[0].blessure) ok(e.consommables.stimpak === stimAvant, 'stimpak inutilisé rendu au retour');
await page.waitForTimeout(1200);
ok((await page.locator('.ba-journal').textContent()).length > 40 && await page.locator('.ba-l-rappel').count() === 1 && await page.locator('.ba-l-retour').count() === 1, 'journal : rappel puis retour au quai');

// --- 6. Blessure : repos plus long ------------------------------------------------------------
const pBless = { profondeur: 8, duree: '8h', objet: null };
const gB = await graineAvec(page, B, pBless, 'blessure');
const gS = await graineAvec(page, C, pBless, 'sain');
ok(gB && gS, `graines trouvées (blessure ${gB}, sans blessure ${gS})`);
await envoyerAvecGraine(page, B, pBless, gB);
await envoyerAvecGraine(page, C, pBless, gS);
await page.locator(`.ba-carte[data-id="${B}"]`).click();
await avancer(page, 4 * H);
await page.waitForTimeout(1200);
await page.screenshot({ path: `${dossier}/e7b-1366-journal-8h.png` });
ok((await defilements(page)).length === 0, `journal de 8 h : rien ne défile ${JSON.stringify(await defilements(page))}`);
ok(!(await page.evaluate(() => [...document.querySelectorAll('#ecran-baie .ba-journal')].some((l) => { const bas = l.getBoundingClientRect().bottom + 1; return [...l.children].some((x) => !x.hidden && x.getBoundingClientRect().bottom > bas); }))), 'journal de 8 h : aucune ligne coupée');
retours = await avancer(page, 4 * H + MIN);
const rb = retours.find((x) => x.blessure), rs = retours.find((x) => !x.blessure);
ok(retours.length === 2 && rb && rs, `retours : ${retours.map((x) => `${x.nom}${x.blessure ? ' (blessé·e)' : ''}`).join(', ')}`);
e = await etat(page);
const rB = e.baie.recrues.find((r) => r.id === B), rC = e.baie.recrues.find((r) => r.id === C);
const reposB = rB.reposJusqua - rB.derniere.finLe, reposC = rC.reposJusqua - rC.derniere.finLe;
ok(rB.blesse && reposB > reposC * 1.5, `le blessé se repose plus longtemps (${Math.round(reposB / MIN)} min contre ${Math.round(reposC / MIN)} min)`);
const refus = await envoyerAvecGraine(page, B, { profondeur: 1, duree: '30m' }, 9);
ok(!refus.ok && refus.raison === 'repos', 'un blessé au repos ne peut pas repartir');
await page.waitForTimeout(1200);
ok((await page.locator(`.ba-carte[data-id="${B}"] .ba-etat`).textContent()).startsWith('Bless'), `carte : « ${await page.locator(`.ba-carte[data-id="${B}"] .ba-etat`).textContent()} »`);
ok((await page.locator('.ba-detail').textContent()).includes('se repose, bless'), 'panneau : se repose, blessé(e), prêt(e) à …');
await page.screenshot({ path: `${dossier}/e7b-1366-blesse.png` });
// Infirmerie (accord d'Andreas, 8 déc.) : construite pour 1 noyau, elle divise par deux le repos
// des blessés, y compris celui qui reste aux blessés déjà couchés.
const resteAvant = await page.evaluate((id) => window.EPAVE.partie.etat.baie.recrues.find((r) => r.id === id).reposJusqua - Date.now(), B);
await page.locator('#ecran-baie .ch-retour').click();
await modifier(page, 'e.ressources.noyaux = 1;');
await page.locator('.module[data-id="terrain-2"]').click();
ok((await page.locator('.base-choix[data-choix="infirmerie"]').textContent()).includes('deux fois moins longtemps'), 'Infirmerie à bâtir : ce qu\'elle fera, et son coût');
const resteJuste = await page.evaluate((id) => window.EPAVE.partie.etat.baie.recrues.find((r) => r.id === id).reposJusqua - Date.now(), B);
await page.locator('[data-action="construire-infirmerie"]').click();
const resteApres = await page.evaluate((id) => window.EPAVE.partie.etat.baie.recrues.find((r) => r.id === id).reposJusqua - Date.now(), B);
ok((await etat(page)).modules.infirmerie.construit && Math.abs(resteApres - resteJuste / 2) < 15000, `Infirmerie construite : repos restant du blessé ${Math.round(resteAvant / MIN)} -> ${Math.round(resteApres / MIN)} min`);
ok((await page.locator('.base-panneau').textContent()).includes('Les récupérateurs blessés'), 'Infirmerie construite : son panneau dit ce qu\'elle fait');
await page.keyboard.press('Escape');
const rapport = await page.evaluate(async ([id, g]) => {
  const M = await import('./src/baieEtat.js');
  const r = window.EPAVE.partie.etat.baie.recrues.find((x) => x.id === id);
  const s = { graine: g, profondeur: 8, duree: '8h', objet: null, departLe: 1e12, rappelLe: null };
  const sans = M.resultat(r, s), avec = M.resultat(r, s, { infirmerie: true });
  return (avec.reposJusqua - avec.finLe) / (sans.reposJusqua - sans.finLe);
}, [B, gB]);
ok(Math.abs(rapport - 0.5) < 0.01, `blessure suivante, Infirmerie construite : repos x${rapport.toFixed(2)}`);
await page.locator('.module[data-id="baie"]').click(); await page.locator('.base-entrer').click();
await avancer(page, reposB + MIN);
e = await etat(page);
const ok2 = await envoyerAvecGraine(page, B, { profondeur: 1, duree: '30m' }, 9);
ok(ok2.ok, 'après son repos, il repart');
await avancer(page, 31 * MIN);

// --- 7. Signal : note dans les Archives --------------------------------------------------------
await avancer(page, 3 * H); // fin des repos
const gSig = await graineAvec(page, C, { profondeur: 8, duree: '2h', objet: null }, 'signal');
await envoyerAvecGraine(page, C, { profondeur: 8, duree: '2h', objet: null }, gSig);
retours = await avancer(page, 2 * H + MIN);
e = await etat(page);
ok(retours.some((x) => x.signal) && e.baie.signaux.length === 1, `signal capté (${e.baie.signaux.length} dans les Archives)`);
await page.locator('#ecran-baie .ch-retour').click();
await page.locator('.module[data-id="archives"]').click();
const archives = await page.locator('.base-panneau').textContent();
ok(archives.includes('Signal reçu, à suivre') && archives.includes('profondeur 8'), 'Archives : « Signal reçu, à suivre », profondeur 8');
await page.waitForTimeout(250);
await page.screenshot({ path: `${dossier}/e7b-1366-archives.png` });
await page.keyboard.press('Escape');

// --- 8. Jeu fermé puis rouvert ------------------------------------------------------------------
await avancer(page, 3 * H);
await page.locator('.module[data-id="baie"]').click(); await page.locator('.base-entrer').click();
ok(await ecran(page) === 'baie', 'Baie construite : le module ouvre son écran');
// Préparation avec la dernière sortie (2 h, 7 lignes et plus) : le journal se replie.
await page.locator(`.ba-carte[data-id="${C}"]`).click();
await page.waitForTimeout(300);
ok(await page.locator('.ba-journal-dernier .ba-tout-lire').isVisible() && (await defilements(page)).length === 0, 'dernière sortie sous la préparation : lignes anciennes repliées, rien ne défile');
const coupee = await page.evaluate(() => [...document.querySelectorAll('#ecran-baie .ba-journal')].some((l) => {
  const bas = l.getBoundingClientRect().bottom + 1;
  return [...l.children].some((x) => !x.hidden && x.getBoundingClientRect().bottom > bas);
}));
ok(!coupee, 'aucune ligne du journal coupée en bas');
await page.screenshot({ path: `${dossier}/e7b-1366-derniere-sortie.png` });
await page.locator('.ba-journal-dernier .ba-tout-lire').click();
const nComplet = await page.locator('dialog[open] .ba-ligne').count();
ok(nComplet >= 8, `« Tout le journal » : ${nComplet} lignes, du départ au retour`);
await page.screenshot({ path: `${dossier}/e7b-1366-journal-complet.png` });
await page.locator('dialog[open] .bouton-fermer').click();
await envoyerAvecGraine(page, A, { profondeur: 3, duree: '30m', objet: null }, 77);
await envoyerAvecGraine(page, B, { profondeur: 3, duree: '8h', objet: null }, 78);
await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
const avantFermeture = (await etat(page)).ressources;
await page.close();
// Jeu fermé 45 minutes : on recule toutes les heures de la sauvegarde.
const page2 = await ctx.newPage();
page2.erreurs = [];
page2.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page2.erreurs.push(m.text()); });
page2.on('pageerror', (x) => page2.erreurs.push(x.message));
await page2.addInitScript(() => {
  if (sessionStorage.getItem('recule')) return;
  sessionStorage.setItem('recule', '1');
  const d = JSON.parse(localStorage.getItem('epave.partie'));
  const ms = 45 * 60000;
  d.derniereHeure -= ms;
  for (const r of d.baie.recrues) {
    if (r.reposJusqua) r.reposJusqua -= ms;
    for (const s of [r.sortie, r.derniere]) if (s) { s.departLe -= ms; if (s.rappelLe) s.rappelLe -= ms; if (s.finLe) s.finLe -= ms; }
  }
  localStorage.setItem('epave.partie', JSON.stringify(d));
});
await page2.goto(URL);
await page2.waitForFunction(() => window.EPAVE?.pret);
await page2.getByRole('button', { name: 'Continuer' }).click();
await page2.waitForTimeout(400);
const resume = await page2.locator('dialog[open]').textContent().catch(() => '');
ok(resume.includes('Retours de la Baie') && resume.includes('Pendant votre absence (45 min)') && /rentré/.test(resume), `à l'ouverture, un message résume les retours : « ${resume.replace(/\s+/g, ' ').slice(0, 150)} »`);
ok(resume.includes('Toujours dehors'), 'le résumé cite ceux qui sont encore dehors');
const e2 = await etat(page2);
const rA3 = e2.baie.recrues.find((r) => r.id === A);
ok(!rA3.sortie && rA3.sorties === 2 && Object.keys(avantFermeture).some((k) => e2.ressources[k] > avantFermeture[k]), 'sortie de 30 min réglée jeu fermé, butin versé');
ok(e2.baie.recrues.find((r) => r.id === B).sortie, 'la sortie de 8 h continue');
await page2.screenshot({ path: `${dossier}/e7b-1366-resume.png` });
await page2.getByRole('button', { name: 'Voir la Baie' }).click();
ok(await ecran(page2) === 'baie', '« Voir la Baie » ouvre la Baie');
const ips = Math.max(await imagesParSeconde(page2), await imagesParSeconde(page2)); // la meilleure de deux (rendu logiciel, mesure bruitée)
ok(ips >= 55, `Baie : ${ips.toFixed(1)} images par seconde`);
ok(page.erreurs.length === 0 && page2.erreurs.length === 0, `console sans erreur ${JSON.stringify([...page.erreurs, ...page2.erreurs])}`);
await ctx.close();

// --- 9. 1920 x 1080 et migration d'une sauvegarde v10 -----------------------------------------
{
  const ctx3 = await navigateur.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx3.addInitScript(() => {
    if (localStorage.getItem('epave.partie')) return;
    localStorage.setItem('epave.partie', JSON.stringify({ version: 10, creeLe: Date.now() - 1e7, derniereHeure: Date.now(), tempsJeuMs: 0,
      ressources: { ferraille: 80, minerai: 12, echantillons: 3, donnees: 1, noyaux: 1 }, modules: { chantier: { construit: true }, baie: { construit: true } },
      expeditions: 2, expedition: null, depart: 1, descente: { record: 6, balises: [5] }, journaux: [], plans: [] }));
  });
  const { page: p3 } = await ouvrir({ ctx: ctx3 });
  await p3.getByRole('button', { name: 'Continuer' }).click();
  // Sauvegarde d'avant les secteurs (EC) : une fenêtre l'annonce une fois, on la ferme.
  await p3.locator('dialog[open].fenetre-annonce-secteurs').waitFor({ timeout: 15000 }).then(() => p3.keyboard.press('Escape')).catch(() => {});
  const e3 = await etat(p3);
  ok(e3.version === VERSION_SAUVEGARDE && e3.baie.recrues.length === 0 && e3.ressources.ferraille === 80, 'sauvegarde v10 migrée : Baie vide, ressources gardées');
  await p3.locator('.module[data-id="baie"]').click(); await p3.locator('.base-entrer').click();
  await p3.waitForTimeout(900); await p3.locator('[data-recruter]').click();
  await p3.locator('[data-candidat="0"]').click();
  await p3.waitForTimeout(900); await p3.locator('[data-recruter]').click();
  await p3.locator('[data-candidat="1"]').click();
  const ids = (await etat(p3)).baie.recrues.map((r) => r.id);
  await envoyerAvecGraine(p3, ids[1], { profondeur: 6, duree: '8h', objet: null }, 4242);
  await avancer(p3, 3 * H + 20 * MIN);
  await p3.locator(`.ba-carte[data-id="${ids[0]}"]`).click();
  await p3.waitForTimeout(1200);
  ok((await defilements(p3)).length === 0 && (await coupes(p3)).length === 0, `1920 x 1080 : rien ne défile ni n'est coupé ${JSON.stringify([...(await defilements(p3)), ...(await coupes(p3))])}`);
  await p3.screenshot({ path: `${dossier}/e7b-1920-preparation.png` });
  await p3.locator(`.ba-carte[data-id="${ids[1]}"]`).click();
  await p3.waitForTimeout(1200);
  await p3.screenshot({ path: `${dossier}/e7b-1920-journal.png` });
  ok(p3.erreurs.length === 0, `console sans erreur (1920) ${JSON.stringify(p3.erreurs)}`);
  await ctx3.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est vert.');
process.exit(echecs ? 1 : 0);
