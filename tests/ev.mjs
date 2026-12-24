// Essai de l'étape EV « comme un vrai joueur » : node tests/ev.mjs [dossier-captures]
// Vrais visuels du héros et plusieurs vaisseaux : onglet Vaisseaux du Chantier (cinq cartes,
// statuts, silhouettes), achat refusé puis accepté, pilotage (armes en trop démontées), stats
// appliquées (statsVaisseau, modificateurs, fiche, préparation), fabrication avec un plan
// donné par la sauvegarde, vaisseau de l'histoire verrouillé puis débloqué (trois
// emplacements), vaisseau piloté en exploration (hologramme, rendu), portrait 3D du héros
// (console, fiche, titre), migration v11 -> v12, clics frénétiques, aucune fenêtre qui
// défile, fluidité du hangar, zéro erreur console. PC seulement (1366 x 768 et 1920 x 1080).
// Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { VERSION_SAUVEGARDE } from './version.mjs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { VAISSEAUX } from '../data/vaisseaux.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8781;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const fiche = (id) => VAISSEAUX.find((v) => v.id === id);

async function ouvrir({ largeur = 1366, hauteur = 768, avant = null } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  if (avant) await page.addInitScript(avant.fn, avant.arg);
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const etatPartie = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const donner = (page, r) => page.evaluate((r) => window.EPAVE.partie.modifier((e) => Object.assign(e.ressources, r)), r);
const ecran = (page) => page.evaluate(() => window.EPAVE.ecrans.actuel);
const stats = (page) => page.evaluate(async () => (await import('./src/statsVaisseau.js')).statsVaisseau(window.EPAVE.partie.etat));
const mods = (page) => page.evaluate(async () => (await import('./src/modificateurs.js')).modificateurs(window.EPAVE.partie.etat));
const hangar = (page) => page.evaluate(async () => (await (await import('./src/hangar3d.js')).chargerHangar()).etat);
const statut = (page, id) => page.locator(`.hv-carte[data-id="${id}"]`).getAttribute('data-statut');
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
// Texte rogné (ellipse ou débordement) dans les cartes de l'onglet Vaisseaux.
const rognes = (page) => page.evaluate(() => [...document.querySelectorAll('.hv-carte .hv-nom, .hv-carte .hv-forces, .hv-carte .hv-pied, .hv-carte .hv-actions')]
  .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => `${e.closest('.hv-carte').dataset.id}:${e.className}`));
async function ouvrirVaisseaux(page) {
  await page.locator('.module[data-id="chantier"]').click();
  await page.getByRole('tab', { name: 'Vaisseaux' }).click();
}

// --- 1. Nouvelle partie : la canonnière, les quatre autres à obtenir ---------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  const e = await etatPartie(page);
  ok(e.vaisseau.modele === 'canonniere' && JSON.stringify(e.vaisseau.modelesPossedes) === '["canonniere"]', `nouvelle partie : canonnière pilotée (${e.vaisseau.modele}, ${JSON.stringify(e.vaisseau.modelesPossedes)})`);
  const s0 = await stats(page);
  ok(s0.coqueMax === 100 && s0.bouclierMax === 50 && s0.soute === 4 && s0.vitesse === 300 && s0.emplacements === 2, `canonnière : stats d'avant EV (${JSON.stringify(s0)})`);
  await ouvrirVaisseaux(page);
  ok(await page.locator('.hv-carte').count() === 5, 'onglet Vaisseaux : cinq vaisseaux');
  const st = {};
  for (const v of VAISSEAUX) st[v.id] = await statut(page, v.id);
  ok(JSON.stringify(st) === JSON.stringify({ canonniere: 'pilote', cargo: 'achat', intercepteur: 'plans', minier: 'plans', epave: 'histoire' }), `statuts : ${JSON.stringify(st)}`);
  ok((await page.locator('.hv-carte[data-id="canonniere"] .hv-pilote').textContent()).trim() === 'Piloté', 'canonnière : « Piloté »');
  ok(await page.locator('.hv-carte[data-id="cargo"] [data-acheter="cargo"]').isVisible(), 'cargo : bouton Acheter et son prix');
  ok((await page.locator('.hv-carte[data-id="intercepteur"] .hv-plan').textContent()) === 'Plan manquant', 'intercepteur : « Plan manquant »');
  const inconnu = await page.locator('.hv-carte[data-id="epave"]').textContent();
  ok(inconnu.includes('Vaisseau inconnu') && inconnu.includes('Signal à suivre') && !inconnu.includes(fiche('epave').nom), 'vaisseau de l’histoire : inconnu, verrouillé, « Signal à suivre », nom caché');
  await page.waitForFunction(() => document.querySelectorAll('.hv-vignette:not(.hv-vignette-2d)').length === 5, null, { timeout: 60000 }).catch(() => {});
  ok(await page.locator('img.hv-vignette').count() === 5, 'cinq vignettes 3D (photos du hangar)');
  ok((await defilements(page)).length === 0, `1366 x 768 : rien ne défile (${(await defilements(page)).join(', ')})`);
  ok((await rognes(page)).length === 0, `1366 x 768 : aucun texte rogné (${(await rognes(page)).join(', ')})`);
  // Survol : le vaisseau désigné est montré dans le hangar, en silhouette s'il n'est pas à nous.
  await page.waitForSelector('#ecran-chantier .ch-plan[data-vue="3d"]', { timeout: 30000 });
  await page.locator('.hv-carte[data-id="minier"]').hover();
  let h = await hangar(page);
  ok(h.modele === 'minier' && h.silhouette === true, `survol du minier : montré en silhouette (${h.modele}, ${h.silhouette})`);
  ok((await page.locator('.ch-legende').textContent()).includes('Plan à trouver'), 'légende : où trouver le plan');
  await page.locator('.hv-carte[data-id="epave"]').hover();
  ok((await page.locator('.ch-legende').textContent()).includes('Vaisseau inconnu'), 'légende du vaisseau de l’histoire : rien n’est dit');
  await page.locator('.ch-onglet').first().hover();
  h = await hangar(page);
  ok(h.modele === 'canonniere' && h.silhouette === false, 'hors des cartes : retour au vaisseau piloté');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dossier}/ev-1366-hangar.png` });
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 2. Acheter le cargo, le piloter : stats et armes ------------------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.armesPossedees.push('laser'); e.vaisseau.armes = ['canon', 'laser']; e.ressources.ferraille = 30; e.ressources.minerai = 10; }));
  await ouvrirVaisseaux(page);
  const prix = fiche('cargo').prix;
  // Refus : il manque des ressources, rien n'est payé.
  await page.locator('[data-acheter="cargo"]').click();
  const refus = await page.locator('.hv-carte[data-id="cargo"] .ch-refus').textContent();
  ok(/Il manque \d+ ferraille et \d+ minerai/.test(refus), `achat refusé, message clair : « ${refus} »`);
  let e = await etatPartie(page);
  ok(e.ressources.ferraille === 30 && e.vaisseau.modelesPossedes.length === 1, 'refus : rien payé, rien obtenu');
  // Achat, clics frénétiques compris : payé une seule fois.
  await donner(page, { ferraille: prix.ferraille + 50, minerai: prix.minerai + 5 });
  for (let k = 0; k < 8; k++) await page.locator('.hv-carte[data-id="cargo"] .hv-action').click({ delay: 2 }).catch(() => {});
  e = await etatPartie(page);
  ok(e.vaisseau.modelesPossedes.includes('cargo'), 'cargo acheté : il est au hangar');
  ok(e.ressources.ferraille >= 0 && e.ressources.minerai >= 0, 'jamais de ressource négative');
  // Les clics suivants ont pu piloter le cargo (le bouton devient « Piloter ») : on vérifie le paiement unique.
  ok(e.ressources.ferraille === 50 && e.ressources.minerai === 5, `payé une seule fois (${e.ressources.ferraille} ferraille, ${e.ressources.minerai} minerai)`);
  if (e.vaisseau.modele !== 'cargo') await page.locator('[data-piloter="cargo"]').click();
  e = await etatPartie(page);
  ok(e.vaisseau.modele === 'cargo', 'Piloter : le cargo est le vaisseau piloté');
  ok(JSON.stringify(e.vaisseau.armes) === '["canon"]' && e.vaisseau.armesPossedees.includes('laser'), `un seul emplacement : le laser est démonté mais reste possédé (${JSON.stringify(e.vaisseau.armes)})`);
  ok(await statut(page, 'cargo') === 'pilote' && await statut(page, 'canonniere') === 'possede', 'cartes : cargo « Piloté », canonnière « Piloter »');
  const s = await stats(page);
  ok(s.coqueMax === 135 && s.bouclierMax === 55 && s.soute === 6 && s.vitesse === 246 && s.emplacements === 1, `stats du cargo appliquées (${JSON.stringify(s)})`);
  const m = await mods(page);
  ok(m.butin === 15 && m.soute === 50, `modificateurs « vaisseaux » : butin +${m.butin} %, soute +${m.soute} %`);
  const ficheTexte = (await page.locator('#ecran-chantier').textContent()).replace(/\s+/g, ' ');
  ok(ficheTexte.includes('135 pts') && ficheTexte.includes('6 carburant') && ficheTexte.includes('246 km/s'), 'fiche du vaisseau : coque, soute et vitesse du cargo');
  let h = await hangar(page);
  ok(h.modele === 'cargo' && h.silhouette === false, 'hangar : le cargo est sur le plateau');
  ok((await defilements(page)).length === 0, `1920 x 1080 : rien ne défile (${(await defilements(page)).join(', ')})`);
  ok((await rognes(page)).length === 0, `1920 x 1080 : aucun texte rogné (${(await rognes(page)).join(', ')})`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/ev-1920-hangar-cargo.png` });
  // Armement : un seul emplacement.
  await page.getByRole('tab', { name: 'Armement' }).click();
  ok(await page.locator('.ch-emplacement').count() === 1, 'Armement : un emplacement');
  // Préparation : le cargo, une pastille.
  await page.keyboard.press('Escape');
  await page.locator('.bouton-partir').click();
  ok(await ecran(page) === 'preparation', 'préparation ouverte');
  ok(await page.locator('.prep-emplacement').count() === 1, 'préparation : un emplacement');
  await page.waitForSelector('#ecran-preparation .prep-plan[data-vue="3d"]', { timeout: 30000 });
  await page.waitForTimeout(400);
  h = await hangar(page);
  ok(h.modele === 'cargo', 'préparation : le cargo est montré');
  ok(await page.locator('#ecran-preparation .hangar-pastille:not([hidden])').count() === 1, 'préparation : une seule pastille');
  const rappel = (await page.locator('#prep-vaisseau-titre + .prep-rappel').textContent()).replace(/\s+/g, ' ');
  ok(rappel.includes('135 pts') && rappel.includes('6 carburant'), `préparation : rappel des stats du cargo (${rappel.trim()})`);
  ok((await defilements(page)).length === 0, 'préparation : rien ne défile');
  await page.screenshot({ path: `${dossier}/ev-1920-preparation-cargo.png` });
  // Retour à la canonnière : deux emplacements, le laser ne revient pas tout seul.
  await page.locator('#ecran-preparation .ch-retour').click();
  await ouvrirVaisseaux(page);
  await page.locator('[data-piloter="canonniere"]').click();
  e = await etatPartie(page);
  ok(e.vaisseau.modele === 'canonniere' && JSON.stringify(e.vaisseau.armes) === '["canon",null]', `retour à la canonnière : deux emplacements (${JSON.stringify(e.vaisseau.armes)})`);
  ok((await stats(page)).coqueMax === 100, 'stats de la canonnière revenues');
  // Changements frénétiques de vaisseau.
  for (let k = 0; k < 12; k++) await page.locator(`[data-piloter="${k % 2 ? 'canonniere' : 'cargo'}"]`).click({ delay: 1 }).catch(() => {});
  e = await etatPartie(page);
  ok(['canonniere', 'cargo'].includes(e.vaisseau.modele) && e.vaisseau.armes.length === (e.vaisseau.modele === 'cargo' ? 1 : 2), 'changements frénétiques : état cohérent');
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 3. Fabrication avec un plan donné par la sauvegarde ---------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await ouvrirVaisseaux(page);
  await donner(page, { ferraille: 500, minerai: 500, donnees: 10, echantillons: 20 });
  await page.locator('[data-fabriquer="intercepteur"]').click();
  ok((await page.locator('.hv-carte[data-id="intercepteur"] .ch-refus').textContent()) === 'Il faut d’abord trouver son plan.', 'sans plan : fabrication refusée');
  ok(!(await etatPartie(page)).vaisseau.modelesPossedes.includes('intercepteur'), 'sans plan : rien fabriqué');
  // Le plan arrive par la sauvegarde (trouvé en abordage, E5).
  await page.evaluate(() => {
    const P = window.EPAVE.partie;
    P.modifier((e) => { e.plans = ['plan.eclaireur']; e.ressources.ferraille = 95; e.ressources.minerai = 40; e.ressources.donnees = 2; });
    P.sauverMaintenant();
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await ouvrirVaisseaux(page);
  ok((await page.locator('.hv-carte[data-id="intercepteur"] .hv-plan').textContent()) === 'Plan trouvé', 'après rechargement : « Plan trouvé »');
  ok((await page.locator('.hv-carte[data-id="minier"] .hv-plan').textContent()) === 'Plan manquant', 'minier : toujours « Plan manquant »');
  for (let k = 0; k < 6; k++) await page.locator('[data-fabriquer="intercepteur"]').click({ delay: 2 }).catch(() => {});
  let e = await etatPartie(page);
  const f = fiche('intercepteur').fabrication;
  ok(e.vaisseau.modelesPossedes.includes('intercepteur'), 'intercepteur fabriqué');
  ok(e.ressources.ferraille === 95 - f.ferraille && e.ressources.minerai === 40 - f.minerai && e.ressources.donnees === 2 - f.donnees, `fabrication payée une fois (${e.ressources.ferraille}/${e.ressources.minerai}/${e.ressources.donnees})`);
  await page.locator('[data-piloter="intercepteur"]').click();
  const s = await stats(page);
  ok(s.coqueMax === 70 && s.vitesse === 366 && s.emplacements === 2, `stats de l'intercepteur : coque 70, vitesse 366 (${s.coqueMax}, ${s.vitesse})`);
  ok((await mods(page)).degatsArmes === 15, 'intercepteur : dégâts des armes +15 % (modificateurs)');
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 4. Vaisseau de l'histoire : débloqué, trois emplacements, en exploration ------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  ok(await page.evaluate(async () => { const f = await import('./src/flotte.js'); return f.etatModele(window.EPAVE.partie.etat, 'epave').statut; }) === 'histoire', 'épave relevée : verrouillée au départ');
  await page.evaluate(async () => {
    const f = await import('./src/flotte.js');
    window.EPAVE.partie.modifier((e) => { f.debloquerModele(e, 'epave'); e.vaisseau.armesPossedees.push('laser', 'roquettes'); });
  });
  await ouvrirVaisseaux(page);
  ok(await statut(page, 'epave') === 'possede', 'débloquée par l’histoire : au hangar');
  ok((await page.locator('.hv-carte[data-id="epave"] .hv-nom').textContent()) === fiche('epave').nom, 'son nom apparaît');
  await page.locator('[data-piloter="epave"]').click();
  let e = await etatPartie(page);
  ok(e.vaisseau.armes.length === 3, `trois emplacements (${JSON.stringify(e.vaisseau.armes)})`);
  await page.getByRole('tab', { name: 'Armement' }).click();
  ok(await page.locator('.ch-emplacement').count() === 3, 'Armement : trois emplacements');
  await page.keyboard.press('Escape');
  await page.locator('.bouton-partir').click();
  ok(await page.locator('.prep-emplacement').count() === 3, 'préparation : trois emplacements');
  await page.locator('.prep-emplacement[data-emplacement="2"]').click();
  await page.locator('.prep-arme[data-arme="laser"]').click();
  e = await etatPartie(page);
  ok(e.vaisseau.armes[2] === 'laser', 'une arme montée sur le troisième emplacement');
  await page.waitForSelector('#ecran-preparation .prep-plan[data-vue="3d"]', { timeout: 30000 });
  await page.waitForTimeout(500);
  ok(await page.locator('#ecran-preparation .hangar-pastille:not([hidden])').count() === 3, 'préparation : trois pastilles sur le modèle');
  ok((await defilements(page)).length === 0, 'préparation (trois emplacements) : rien ne défile');
  await page.screenshot({ path: `${dossier}/ev-1366-preparation-epave.png` });
  // Exploration : hologramme et portrait.
  await page.locator('.prep-partir').click();
  await page.waitForFunction(() => window.EPAVE.expedition?.pret, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  ok(await page.locator('.info-holo .hologramme').getAttribute('data-modele') === 'epave', 'console : l’hologramme montre l’épave relevée');
  ok(await page.locator('.info-holo .hologramme .holo-fissures').count() === 1, 'console : les fissures de combat restent sur l’hologramme');
  ok(await page.locator('.console-portrait canvas.portrait-heros').count() === 1, 'console : portrait du héros en canvas');
  ok(await page.waitForFunction(() => document.querySelector('.portrait-console')?.dataset.visage, null, { timeout: 30000 }).then(() => true, () => false), 'console : la gueule de Kael est à l’écran');
  ok(await page.waitForFunction(() => document.querySelectorAll('.cmd-bouton .cmd-relief').length === 9, null, { timeout: 30000 }).then(() => true, () => false), 'console : neuf commandes en relief');
  ok(await page.evaluate(() => window.EPAVE.expedition.etat.pois.filter((p) => p.type === 'planete').every((p) => /^(Convoi broyé|Station éventrée|Avant-poste mort)$/.test(p.nom))), 'plus de planètes : des champs de débris');
  const peint = await page.evaluate(() => { const c = document.querySelector('.portrait-console'); const d = c.getContext('2d').getImageData(c.width / 2, c.height * 0.3, 1, 1).data; return d[0] + d[1] + d[2]; });
  ok(peint > 30, `portrait dessiné (${peint})`);
  await page.screenshot({ path: `${dossier}/ev-1366-exploration-epave.png` });
  // Fiche du héros : portrait 3D.
  await page.locator('.console-portrait').click();
  await page.waitForTimeout(800);
  ok(await page.locator('dialog[open] canvas').count() >= 1, 'fiche du héros ouverte depuis le portrait');
  await page.screenshot({ path: `${dossier}/ev-1366-fiche-heros.png` });
  await page.keyboard.press('Escape');
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 5. Migration v11 -> v12 et sauvegarde abîmée ----------------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(() => {
    const P = window.EPAVE.partie;
    P.modifier((e) => { e.vaisseau.armesPossedees.push('laser'); e.vaisseau.armes = ['laser', 'canon']; });
    P.sauverMaintenant();
    const d = JSON.parse(localStorage.getItem('epave.partie'));
    d.version = 11;
    delete d.vaisseau.modele;
    delete d.vaisseau.modelesPossedes;
    localStorage.setItem('epave.partie', JSON.stringify(d));
    localStorage.removeItem('epave.partie.secours');
    const s = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (k, v) => (k.startsWith('epave.partie') ? undefined : s(k, v));
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  ok((await page.evaluate(() => JSON.parse(localStorage.getItem('epave.partie')).version)) === 11, 'sauvegarde v11 (E7b) en place');
  await page.getByRole('button', { name: /Continuer/ }).click();
  let e = await etatPartie(page);
  ok(e.vaisseau.modele === 'canonniere' && JSON.stringify(e.vaisseau.modelesPossedes) === '["canonniere"]', 'migration v11 -> v12 : canonnière pilotée et possédée');
  ok(JSON.stringify(e.vaisseau.armes) === '["laser","canon"]', 'migration : armes gardées');
  ok(VERSION_SAUVEGARDE >= 12, `version de sauvegarde (12 ou suivante) : ${VERSION_SAUVEGARDE}`);
  // Sauvegarde abîmée : modèle inconnu, liste vide, cargo piloté sans être possédé.
  const valide = await page.evaluate(async () => {
    const s = await import('./src/statsVaisseau.js');
    return [
      s.validerVaisseau({ niveaux: {}, armes: ['canon', null], armesPossedees: ['canon'], modele: 'fusee', modelesPossedes: 'x' }),
      s.validerVaisseau({ niveaux: {}, armes: ['canon', 'laser', 'laser'], armesPossedees: ['canon', 'laser'], modele: 'cargo', modelesPossedes: ['cargo', 'cargo', 'zz'] }),
    ];
  });
  ok(valide[0].modele === 'canonniere' && JSON.stringify(valide[0].modelesPossedes) === '["canonniere"]', 'modèle inconnu : retour à la canonnière');
  ok(valide[1].modele === 'cargo' && JSON.stringify(valide[1].modelesPossedes) === '["canonniere","cargo"]' && valide[1].armes.length === 1, `cargo : liste nettoyée, un emplacement (${JSON.stringify(valide[1])})`);
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 6. Écran titre : le héros en buste ----------------------------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.waitForSelector('.titre-heros.pret', { timeout: 30000 });
  await page.waitForTimeout(1400);
  const b = await page.locator('.titre-heros').boundingBox();
  const menu = await page.locator('.titre-menu').boundingBox();
  ok(b && b.x + b.width < menu.x + 4, 'titre : le héros ne passe pas sous le menu');
  ok((await defilements(page)).length === 0, 'titre : rien ne défile');
  await page.screenshot({ path: `${dossier}/ev-1366-titre.png` });
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

// --- 7. Fluidité : hangar avec un grand vaisseau, processeur x4 ---------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.vaisseau.modelesPossedes.push('minier'); e.vaisseau.modele = 'minier'; }));
  await ouvrirVaisseaux(page);
  await page.waitForSelector('#ecran-chantier .ch-plan[data-vue="3d"]', { timeout: 30000 });
  // Survols frénétiques des cinq cartes.
  for (let k = 0; k < 25; k++) await page.locator(`.hv-carte[data-id="${VAISSEAUX[k % 5].id}"]`).hover();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.locator('.ch-onglet').first().hover();
  await page.waitForTimeout(800);
  const a = await hangar(page);
  await page.waitForTimeout(3000);
  const m = await hangar(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const ips = (m.images - a.images) / 3;
  console.log(`     (indicatif, rendu logiciel) hangar 3D du minier, processeur x4 : ${ips.toFixed(1)} i/s (cran ${m.cran}) ; calcul JS ${m.calcul.toFixed(1)} ms`);
  ok(m.modele === 'minier', 'hangar : le minier piloté');
  ok(m.calcul < 8, `calcul JS d'une image du hangar au processeur x4 : ${m.calcul.toFixed(1)} ms`);
  ok(ips >= 45 || m.cran > 0, `affichage fluide ou allégé automatiquement (cran ${m.cran})`);
  ok(page.erreurs.length === 0, `console sans erreur (${page.erreurs.join(' | ')})`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `\n${echecs} échec(s)` : '\nTout est vert.');
process.exit(echecs ? 1 : 0);
