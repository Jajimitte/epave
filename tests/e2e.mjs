// Essai de l'étape E2e « comme un vrai joueur » : node tests/e2e.mjs [dossier-captures]
// Fluidité (E2e.1 : une seule qualité, compteur d'images par seconde ; E2e.2 : image nette,
// allègement automatique sans question, par sauts), boost (clavier et bouton tactile), distorsion sur F,
// migration des touches d'E2d, rechargement en pleine expédition puis
// Continuer, version affichée et adresses versionnées, échelles des objets, lisibilité des
// noms et des repères, captures téléphone et PC. Compte les échecs, ne s'arrête pas.
// Chromium y tourne avec un WebGL logiciel (voir navigateur.mjs) : l'affichage y est lent,
// ce qui sert justement à déclencher l'allègement automatique.
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { VAISSEAU } from '../data/galaxies.js';
import { OBJETS, ALLEGEMENT } from '../data/rendu3d.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8772;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const VITRINE = 1063;
const VERSION = JSON.parse(readFileSync(new globalThis.URL('../version.json', import.meta.url)));

// --- Outils navigateur -------------------------------------------------------------
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
async function ouvrir({ largeur, hauteur, tactile = false, echelle = 1, options = null, avisRendu = false }) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: tactile, isMobile: tactile, deviceScaleFactor: echelle, avisRendu });
  if (options) await ctx.addInitScript((o) => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify(o)); } }, options);
  const page = await ctx.newPage();
  page.erreurs = [];
  page.requetes = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  page.on('request', (r) => page.requetes.push(r.url()));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 60000 });
async function partir(page, g, tactile = false) {
  const b = page.getByRole('button', { name: 'Nouvelle partie' });
  if (tactile) await b.tap(); else await b.click();
  await page.evaluate((g) => window.EPAVE.partir(g), g);
  await pret(page);
  await page.waitForTimeout(300);
}
const recharger = async (page) => {
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.evaluate(() => document.fonts.ready);
};
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const teleporter = (page, x, y) => page.evaluate(([x, y]) => window.EPAVE.expedition.teleporter(x, y), [x, y]);
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 60, n), Math.round(s * 60));
const auto = (page, oui) => page.evaluate((o) => { window.EPAVE.expedition.fluiditeAuto = o; }, oui);
const journal = (page) => page.locator('.exp-journal').textContent();
const touches = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('epave.options')));

// Cibles de 44 px, texte de 16 px, rien de coupé ni de superposé (panneaux, repères, noms).
const audit = (page) => page.evaluate(() => {
  const defauts = [];
  for (const n of document.querySelectorAll('button, [role="switch"]')) {
    const r = n.getBoundingClientRect();
    if (!r.width || n.closest('[hidden]') || getComputedStyle(n).visibility === 'hidden') continue;
    if (r.width < 43.5 || r.height < 43.5) defauts.push(`petit : ${n.getAttribute('aria-label') || n.textContent.trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) defauts.push(`hors écran : ${n.getAttribute('aria-label') || n.textContent.trim().slice(0, 24)}`);
  }
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode;
    if (!t.textContent.trim() || !t.parentElement.getClientRects().length) continue;
    const st = getComputedStyle(t.parentElement);
    if (st.opacity === '0' || st.visibility === 'hidden' || t.parentElement.closest('.exp-bandeau:not(.visible)')) continue;
    if (parseFloat(st.fontSize) < 16) defauts.push(`texte ${t.textContent.trim().slice(0, 20)} (${st.fontSize})`);
  }
  // Repères, noms des objets, panneaux de l'interface : aucun chevauchement entre eux.
  const visibles = (sel) => [...document.querySelectorAll(sel)].filter((n) => getComputedStyle(n).visibility !== 'hidden' && !n.closest('[hidden]'))
    .map((n) => [n, n.getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
  const plaques = [...visibles('.exp-repere'), ...visibles('.etiquette-3d .etiquette-nom'), ...visibles('.exp-hud > *:not(.exp-journal):not(.exp-console)'), ...visibles('.exp-console > *:not(.forge-image)')];
  for (let i = 0; i < plaques.length; i++) for (let j = i + 1; j < plaques.length; j++) {
    const [a, ra] = plaques[i], [b, rb] = plaques[j];
    if (a.contains(b) || b.contains(a)) continue;
    if (ra.left < rb.right - 1 && rb.left < ra.right - 1 && ra.top < rb.bottom - 1 && rb.top < ra.bottom - 1) defauts.push(`chevauchement : ${(a.className.baseVal ?? a.className).split(' ')[0]} « ${a.textContent.trim().slice(0, 14)} » / ${(b.className.baseVal ?? b.className).split(' ')[0]} « ${b.textContent.trim().slice(0, 14)} »`);
  }
  // Noms coupés par le bord de l'écran.
  for (const [n, r] of visibles('.etiquette-3d .etiquette-nom')) if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) defauts.push(`nom coupé : ${n.textContent}`);
  const d = document.documentElement;
  if (d.scrollHeight > innerHeight || d.scrollWidth > innerWidth) defauts.push('la page défile');
  return defauts;
});
async function verifier(page, nom) {
  const d = await audit(page);
  ok(!d.length, `${nom} : cibles 44 px, texte 16 px, rien de coupé ni de superposé ${d.join(' | ')}`);
}
// Vitrine : une épave près du vaisseau, le reste de l'amas identifié, radar balayé.
async function vitrine(page) {
  await page.evaluate(() => {
    const x = window.EPAVE.expedition; const e = x.etat;
    const tn = e.sorties.find((s) => s.type === 'troudenoir');
    const d = (p) => Math.hypot(p.x - tn.x, p.y - tn.y);
    const ep = e.pois.filter((p) => p.type === 'epave').sort((a, b) => d(a) - d(b))[0];
    x.teleporter(ep.x - 260, ep.y + 150); x.revelerTout(); x.identifierPres(2500); x.balayer();
  });
  await page.waitForTimeout(2500);
}

// --- 0. Version : un seul fichier, adresses versionnées -------------------------------------
{
  const index = readFileSync(new globalThis.URL('../index.html', import.meta.url), 'utf8');
  const liste = (d) => JSON.parse(`[${index.match(new RegExp(`${d}: \\[([^\\]]*)\\]`))[1].replace(/'/g, '"')}]`).sort();
  const fichiers = (d) => readdirSync(new globalThis.URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
  for (const d of ['src', 'data']) ok(JSON.stringify(liste(d)) === JSON.stringify(fichiers(d)), `index.html : la liste des modules de ${d}/ correspond aux fichiers (${fichiers(d).length})`);
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  const v = `${VERSION.etape} · ${VERSION.date}`;
  ok((await page.locator('.titre-version').textContent()) === v, `écran titre : « ${v} »`);
  const locales = page.requetes.filter((u) => u.startsWith(URL) && /\/(src|data|css)\//.test(u));
  ok(locales.length > 30 && locales.every((u) => u.includes('?v=')), `modules et feuilles de style chargés avec la version (${locales.length} adresses, ${locales.filter((u) => !u.includes('?v=')).join(' ') || 'toutes versionnées'})`);
  ok(page.requetes.some((u) => u.endsWith('version.json')), 'version.json relu à l\'ouverture');
  await page.getByRole('button', { name: 'Options' }).click();
  const tv = await page.locator('.options-version').textContent();
  ok(tv.includes(v), 'Options : version affichée');
  // E2e.2 : ce qui dessine la 3D (ici SwiftShader, rendu logiciel).
  ok(tv.endsWith(' · sans carte graphique'), `Options : rendu logiciel signalé sous la version (« ${tv} »)`);
  ok(await page.locator('#opt-ips').getAttribute('aria-checked') === 'false', 'Options : « Afficher les images par seconde » éteint par défaut');
  await page.waitForTimeout(500); // fin de l'animation d'ouverture
  await verifier(page, 'Options 1366');
  await page.screenshot({ path: `${dossier}/1366-options.png` });
  await page.keyboard.press('Escape');
  ok(!page.erreurs.length, `console sans erreur (version) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 0 bis. E2e.4 : fenêtre « sans carte graphique », une seule fois -----------------------
for (const ecran of [{ largeur: 1366, hauteur: 768 }, { largeur: 390, hauteur: 844, tactile: true, echelle: 3 }]) {
  const nom = `avis rendu ${ecran.largeur}`;
  const { ctx, page } = await ouvrir({ ...ecran, avisRendu: true });
  const dlg = page.locator('dialog[open]');
  const texte = await dlg.textContent().catch(() => '');
  ok(await dlg.count() === 1 && texte.includes("n'utilise pas la carte graphique") && texte.includes('accélération graphique'), `${nom} : fenêtre au premier lancement (rendu logiciel), avec la marche à suivre`);
  await page.waitForTimeout(500);
  await verifier(page, nom);
  await page.screenshot({ path: `${dossier}/${ecran.largeur}-avis-rendu.png` });
  const compris = page.getByRole('button', { name: 'Compris' });
  if (ecran.tactile) await compris.tap(); else await compris.click();
  ok(await dlg.count() === 0, `${nom} : « Compris » la ferme`);
  const nouvelle = page.getByRole('button', { name: 'Nouvelle partie' });
  for (let i = 0; i < 3; i++) await recharger(page);
  ok(await dlg.count() === 0, `${nom} : plus jamais montrée ensuite (3 rechargements)`);
  if (ecran.tactile) await nouvelle.tap(); else await nouvelle.click();
  ok(await page.locator('#ecran-titre').isHidden(), `${nom} : le jeu se lance normalement`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}
{
  // Échap au lieu de « Compris » : vue aussi (une seule fois).
  const { ctx, page } = await ouvrir({ largeur: 1440, hauteur: 900, avisRendu: true });
  await page.keyboard.press('Escape');
  await recharger(page);
  ok(await page.locator('dialog[open]').count() === 0 && !page.erreurs.length, 'avis rendu : fermée avec Échap, pas remontrée');
  await ctx.close();
}

// --- 1. PC 1366x768 (écran 2x) : image nette, boost, distorsion, compteur --------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768, echelle: 2 });
  await partir(page, VITRINE);
  await auto(page, false);
  let e = await etat(page);
  const cv = await page.evaluate(() => { const c = document.querySelector('.exp-canvas'); return { w: c.width, h: c.height, l: c.getBoundingClientRect().width, rendu: getComputedStyle(c).imageRendering }; });
  // E2e.2 : plus de gros pixels ; densité plafonnée à 1,5 (écran 2x), halo lumineux.
  ok(e.densite === Math.min(2, ALLEGEMENT[0].densite) && e.cranAllegement === 0 && e.bloom, `image nette : ${e.densite} pixel de rendu par pixel CSS, halo lumineux (premier cran)`);
  ok(cv.w === Math.round(1366 * e.densite) && cv.l === 1366 && cv.rendu !== 'pixelated', `canvas à la définition de l'écran (${cv.w}x${cv.h} pour ${cv.l} px CSS), agrandi avec lissage (${cv.rendu})`);
  const info = await page.evaluate(() => { const r = window.EPAVE.expedition.rendu._debug.renderer; r.info.autoReset = false; r.info.reset(); window.EPAVE.expedition.mesurerImage(); const n = r.info.render.calls; r.info.autoReset = true; return n; });
  ok(info < 160, `appels de dessin par image en Haute, bloom compris : ${info} (E2d : 258)`);

  // Échelles : épave 3 vaisseaux au moins, marchand proche, nid-mère une fois et demie le nid (modèles de 50 et 26 de large), signal petit.
  const ech = OBJETS.echelles;
  ok(ech.epave / OBJETS.vaisseau * 62 / 12.5 >= 3 && ech.marchand > ech.epave * 0.9 && ech.nidmere * 50 > ech.nid * 26 * 1.5 && ech.signal < OBJETS.vaisseau, `échelles (data/rendu3d.js) : épave ${(ech.epave / OBJETS.vaisseau * 62 / 12.5).toFixed(1)} fois le vaisseau, marchand ${ech.marchand}, nid-mère ${ech.nidmere}, signal ${ech.signal}`);

  // a. Boost au clavier (Maj maintenue), sans distorsion.
  await page.focus('.exp-carte');
  await teleporter(page, (await etat(page)).x, (await etat(page)).y);
  await page.keyboard.down('KeyD');
  await simuler(page, 1);
  const vNormale = (await etat(page)).vitesse;
  await page.keyboard.down('ShiftLeft');
  await simuler(page, 0.6);
  e = await etat(page);
  ok(e.vitesse > vNormale * 2.3 && e.vitesse < vNormale * 2.75 && e.distorsion === 'arret', `Maj maintenue : boost à ${Math.round(e.vitesse)} km/s (normale ${Math.round(vNormale)}, x${(e.vitesse / vNormale).toFixed(2)}), pas de distorsion`);
  ok(e.boost > 0.9, `effet du moteur en boost (${e.boost.toFixed(2)})`);
  await page.waitForTimeout(400);
  ok((await page.locator('.info-etat').textContent()) === 'Boost', 'panneau central : « Boost »');
  await page.screenshot({ path: `${dossier}/1366-boost.png` });
  await page.keyboard.up('ShiftLeft');
  await simuler(page, 1.5);
  e = await etat(page);
  // Toujours en route : la croisière a commencé à monter (cap tenu), sans le boost.
  const sansBoost = VAISSEAU.vitesseMax * (1 + e.croisiere ** 2 * (VAISSEAU.croisiere.multiplicateur - 1));
  ok(e.boost < 0.05 && Math.abs(e.vitesse - sansBoost) < 15, `Maj relâchée : retour à la vitesse sans boost (${Math.round(e.vitesse)} km/s, croisière ${e.croisiere.toFixed(2)})`);
  await page.keyboard.up('KeyD');
  await simuler(page, 1);
  ok((await etat(page)).boost === 0, 'boost éteint à l\'arrêt');
  // Maj sans bouger : rien (ni boost ni distorsion).
  await page.keyboard.down('ShiftLeft'); await simuler(page, 0.5); await page.keyboard.up('ShiftLeft');
  e = await etat(page);
  ok(e.distorsion === 'arret' && e.vitesse < 5, 'Maj seule, sans direction : rien ne se passe');

  // b. Distorsion sur F (et son bouton dans la grille).
  ok((await page.locator('.cmd-bouton[data-id="distorsion"]').getAttribute('aria-keyshortcuts')) === 'F', 'bouton de distorsion de la grille, touche F');
  await page.keyboard.press('f');
  ok((await etat(page)).distorsion === 'charge', 'F : la distorsion se charge');
  await page.keyboard.press('f');
  ok((await etat(page)).distorsion === 'arret', 'F pendant la charge : annulée');
  await page.locator('.cmd-bouton[data-id="distorsion"]').click();
  ok((await etat(page)).distorsion === 'charge', 'bouton de la grille : la distorsion se charge');
  await page.locator('.cmd-bouton[data-id="distorsion"]').click();
  // Boost pendant la distorsion : sans effet.
  await page.keyboard.down('KeyD');
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.EPAVE.expedition.etat.distorsion === 'active', null, { timeout: 20000 }).catch(() => {});
  await page.keyboard.down('ShiftLeft'); await simuler(page, 0.3);
  e = await etat(page);
  ok(e.distorsion === 'active' && e.boost < 0.1, `boost sans effet pendant la distorsion (${e.distorsion}, ${e.boost.toFixed(2)})`);
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyD');
  await page.keyboard.press('f');
  await page.waitForTimeout(300);
  // Zoom arrière : T (F appartient à la distorsion).
  const champ = (await etat(page)).champVise;
  await page.keyboard.press('t');
  ok((await etat(page)).champVise > champ, 'T : zoom arrière');
  await page.keyboard.press('r');

  // c. Compteur d'images par seconde.
  ok(await page.locator('.console-ips').isHidden(), 'compteur d\'images par seconde caché par défaut');
  await page.getByRole('button', { name: 'Options' }).click();
  await page.waitForTimeout(400);
  await page.locator('#opt-ips').click();
  ok(await page.locator('#opt-ips').getAttribute('aria-checked') === 'true', 'Options : compteur activé');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  const ips = await page.locator('.console-ips').textContent();
  ok(await page.locator('.console-ips').isVisible() && /^\d+ i\/s$/.test(ips), `compteur affiché dans le coin de la minicarte (« ${ips} »)`);

  // d. Une seule qualité (E2e.1) : plus de choix dans les Options.
  await page.getByRole('button', { name: 'Options' }).click();
  await page.waitForTimeout(400);
  ok(await page.getByRole('radio', { name: 'Basse' }).count() === 0 && !(await page.locator('dialog[open]').textContent()).includes('Qualité'), 'Options : plus de choix de qualité graphique');
  await page.keyboard.press('Escape');

  // e. Lisibilité : épave et vaisseau à l'écran, repères du radar.
  await vitrine(page);
  e = await etat(page);
  ok(e.reperes.length + e.echos.length >= 2, `repères du radar à l'écran (${e.reperes.length} radar, ${e.echos.length} échos)`);
  ok(await page.locator('.etiquette-3d[data-type="epave"] .etiquette-icone').count() > 0, 'noms des objets avec l\'icône de leur type');
  await verifier(page, 'exploration 1366');
  await page.screenshot({ path: `${dossier}/1366-epave.png` });

  // f. Allègement automatique (E2e.2) : sans halo puis définition plus basse, en sautant
  // directement au cran qui devrait suffire (ici, rendu logiciel très lent : le dernier).
  await auto(page, true);
  await page.waitForFunction(() => window.EPAVE.expedition.etat.cranAllegement >= 1, null, { timeout: 60000 }).catch(() => {});
  e = await etat(page);
  const f = await page.evaluate(() => window.EPAVE.expedition.fluidite);
  const premier = e.cranAllegement;
  ok(e.cranAllegement >= 1 && !e.bloom && e.densite < Math.min(2, ALLEGEMENT[0].densite), `affichage lent (${f.ips} i/s, SwiftShader) : sans halo, définition ${e.densite} (cran ${e.cranAllegement})`);
  ok(premier >= 3, `saut direct de plusieurs crans d'un coup (cran ${premier} au premier allègement)`);
  await page.waitForTimeout(8000);
  e = await etat(page);
  const dernier = ALLEGEMENT.length - 1;
  ok(e.cranAllegement === dernier && e.densite === Math.min(2, ALLEGEMENT[dernier].densite) && await page.locator('dialog[open], .exp-proposition').count() === 0, `jusqu'au dernier cran (définition ${e.densite}), sans fenêtre ni question`);
  const cv2 = await page.evaluate(() => { const c = document.querySelector('.exp-canvas'); return { w: c.width, l: c.getBoundingClientRect().width }; });
  ok(cv2.l === 1366 && cv2.w === Math.round(1366 * e.densite), `canvas allégé : ${cv2.w} pixels pour ${cv2.l} px CSS, toujours toute la carte`);
  await verifier(page, 'allègement 1366');
  await page.screenshot({ path: `${dossier}/1366-allege.png` });

  // g. Rechargement en pleine expédition, puis Continuer.
  await page.keyboard.down('KeyD'); await simuler(page, 1); await page.keyboard.up('KeyD');
  await simuler(page, 3);
  await page.waitForFunction(() => window.EPAVE.expedition.etat.vitesse < 0.5, null, { timeout: 20000 }).catch(() => {});
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  const ici = await etat(page);
  await recharger(page);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await pret(page);
  e = await etat(page);
  ok(Math.hypot(e.x - ici.x, e.y - ici.y) < 2 && e.graine === ici.graine, 'reprise après rechargement : même galaxie, même endroit');
  // E2e.3 : calibrage pendant le chargement ; le rendu logiciel des tests est très lent, donc
  // la scène apparaît directement au dernier cran (aucune image lente montrée au joueur).
  ok(e.cranAllegement === ALLEGEMENT.length - 1 && !e.bloom && await page.locator('.exp-message').isHidden(), `calibré avant la première image : cran ${e.cranAllegement}, définition ${e.densite}, sans halo`);
  await auto(page, false);
  e = await etat(page);
  ok(e.cranAllegement === 0, 'allègement coupé (mesures) : retour au premier cran');
  await auto(page, true);
  ok(await page.locator('.console-ips').isVisible(), 'compteur toujours affiché après rechargement');
  // Clics frénétiques : boost, distorsion, zoom, Options.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.down('ShiftLeft');
    await page.locator('.cmd-bouton[data-id="distorsion"]').click({ force: true });
    if (i % 3 === 0) await page.keyboard.press('f');
    if (i % 4 === 0) await page.mouse.click(300 + ((i * 97) % 700), 200 + ((i * 53) % 300));
    await page.keyboard.up('ShiftLeft');
    if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(1500);
  e = await etat(page);
  ok([e.x, e.y, e.vitesse].every(Number.isFinite) && ['arret', 'charge', 'active', 'sortie'].includes(e.distorsion), `clics frénétiques : état cohérent (${e.distorsion})`);
  ok(!page.erreurs.length, `console sans erreur (PC) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 2. Migration des touches d'E2d ------------------------------------------------------------
const E2D = (t) => ({ modeCalme: true, tailleTexte: 'normal', volume: 70, champ: 1800, qualite: 'haute', touches: {
  haut: { code: 'KeyW', nom: '' }, bas: { code: 'KeyS', nom: '' }, gauche: { code: 'KeyA', nom: '' }, droite: { code: 'KeyD', nom: '' },
  interagir: { code: 'KeyE', nom: '' }, distorsion: { code: 'ShiftLeft', nom: '' }, zoomPlus: { code: 'KeyR', nom: '' }, zoomMoins: { code: 'KeyF', nom: '' },
  stop: { code: 'KeyX', nom: '' }, radar: { code: 'KeyC', nom: '' }, fermer: { code: 'Escape', nom: '' }, ...t } });
{
  // a. Distorsion gardée sur Maj (défaut d'E2d) : elle passe sur F, le zoom arrière sur T.
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768, options: E2D({}) });
  let o = await touches(page);
  ok(o.version === 2 && o.touches.distorsion.code === 'KeyF' && o.touches.zoomMoins.code === 'KeyT' && o.touches.boost.code === 'ShiftLeft', `réglages d'E2d (distorsion sur Maj) migrés : distorsion F, zoom arrière T, boost Maj (version ${o.version})`);
  ok(o.champ === 1800 && o.volume === 70 && o.tirAuto === true && !('modeCalme' in o), 'les autres réglages sont gardés (l\'ancienne qualité et le mode calme, retiré en E4, sont ignorés)');
  await partir(page, VITRINE);
  await auto(page, false);
  ok((await journal(page)).includes('la distorsion passe sur F'), 'le journal annonce le changement de touches');
  await page.focus('.exp-carte');
  await page.keyboard.press('f');
  ok((await etat(page)).distorsion === 'charge', 'F lance la distorsion');
  await page.keyboard.press('f');
  await page.keyboard.down('KeyD'); await page.keyboard.down('ShiftLeft'); await simuler(page, 1);
  const e = await etat(page);
  ok(e.distorsion === 'arret' && e.boost > 0.9, 'Maj : boost, plus de distorsion');
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyD');
  await recharger(page);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await pret(page);
  ok(!(await journal(page)).includes('la distorsion passe sur F'), 'l\'annonce ne revient pas au lancement suivant');
  ok(!page.erreurs.length, `console sans erreur (migration) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}
{
  // b. Distorsion réattribuée en E2d (V) : le choix est gardé ; F reste au zoom arrière.
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768, options: E2D({ distorsion: { code: 'KeyV', nom: '' } }) });
  const o = await touches(page);
  ok(o.touches.distorsion.code === 'KeyV' && o.touches.zoomMoins.code === 'KeyF' && o.touches.boost.code === 'ShiftLeft', 'distorsion réattribuée en E2d : V gardé, zoom arrière toujours sur F, boost sur Maj');
  await ctx.close();
}
{
  // c. Maj prise par une autre action en E2d : le boost la prend aussi, conflit signalé.
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768, options: E2D({ distorsion: { code: 'KeyV', nom: '' }, interagir: { code: 'ShiftLeft', nom: '' } }) });
  await partir(page, VITRINE);
  await auto(page, false);
  ok((await journal(page)).includes('même touche pour Interagir et Boost') || (await journal(page)).includes('même touche pour Boost et Interagir'), `conflit signalé dans le journal (« ${(await journal(page)).slice(-90)} »)`);
  await page.getByRole('button', { name: 'Options' }).click();
  await page.getByRole('button', { name: 'Régler les touches' }).click();
  await page.waitForTimeout(250);
  ok(await page.locator('.touche-bouton.conflit').count() === 2, 'écran Commandes : les deux actions en conflit sont marquées');
  ok((await page.locator('.touche-bouton[data-action="boost"]').textContent()) === 'Maj', 'Commandes : Boost (maintenir) sur Maj, réattribuable');
  await page.locator('.touche-bouton[data-action="boost"]').click();
  await page.keyboard.press('b');
  ok((await page.locator('.touche-bouton[data-action="boost"]').textContent()) === 'B' && await page.locator('.touche-bouton.conflit').count() === 0, 'boost réattribué à B : plus de conflit');
  await page.screenshot({ path: `${dossier}/1366-commandes.png` });
  ok(!page.erreurs.length, `console sans erreur (conflit) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 3. Téléphone : boost au doigt, captures ---------------------------------------------------
for (const [l, h] of [[390, 844], [844, 390]]) {
  const { ctx, page } = await ouvrir({ largeur: l, hauteur: h, tactile: true, echelle: 2 });
  await partir(page, VITRINE, true);
  await auto(page, false);
  let e = await etat(page);
  ok(e.densite === Math.min(2, ALLEGEMENT[0].densite) && e.bloom, `${l}x${h} : image nette comme au PC (définition ${e.densite}, halo)`);
  const b = page.locator('.exp-boost');
  const r = await b.boundingBox();
  ok(r && r.width >= 44 && r.height >= 44 && r.x + r.width <= l && r.y + r.height <= h, `${l}x${h} : bouton Boost visible, ${r && Math.round(r.width)} px`);
  // Deux pouces : l'un tient le bouton Boost, l'autre pousse le joystick.
  const cdp = await ctx.newCDPSession(page);
  const bx = r.x + r.width / 2, by = r.y + r.height / 2;
  // Le pouce du joystick se pose sur la carte, à un endroit libre (pas sur un repère).
  const [jx, jy] = await page.evaluate(() => {
    const c = document.querySelector('.exp-carte').getBoundingClientRect();
    for (let y = c.top + c.height * 0.3; y < c.top + c.height * 0.7; y += 12) for (let x = c.left + 40; x < c.left + c.width * 0.5; x += 12) {
      const ok = [0, 24, 48, 72].every((d) => { const n = document.elementFromPoint(x + d, y); return n && n.closest('.exp-carte') && !n.closest('button'); });
      if (ok) return [x, y];
    }
    return [c.left + c.width / 2, c.top + c.height / 2];
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bx, y: by, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bx, y: by, id: 1 }, { x: jx, y: jy, id: 2 }] });
  for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: bx, y: by, id: 1 }, { x: jx + k * 12, y: jy, id: 2 }] });
  ok(await b.evaluate((n) => n.classList.contains('tenu')), 'Boost tenu au doigt');
  await simuler(page, 1.2);
  e = await etat(page);
  ok(e.boost > 0.9 && e.vitesse > VAISSEAU.vitesseMax * 2.2 && e.distorsion === 'arret', `${l}x${h} : boost au doigt pendant le joystick (${Math.round(e.vitesse)} km/s, sans distorsion)`);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: jx + 72, y: jy, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await simuler(page, 0.5);
  ok(!(await b.evaluate((n) => n.classList.contains('tenu'))) && (await etat(page)).boost < 0.1, 'doigt levé : boost relâché');
  ok(await page.locator('.cmd-bouton[data-id="distorsion"]').isVisible(), 'bouton de distorsion toujours dans la grille');
  await vitrine(page);
  await verifier(page, `exploration ${l}x${h}`);
  await page.screenshot({ path: `${dossier}/${l}-epave.png` });
  ok(!page.erreurs.length, `console sans erreur (${l}x${h}) ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
