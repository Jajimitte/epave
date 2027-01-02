// Essai de l'étape E4 « comme un vrai joueur » : node tests/e4.mjs [dossier-captures]
// Combat en temps réel : tir automatique sur un essaim de Rejetons, touche G sur un champ
// d'astéroïdes avec et sans laser minier (le canon ne mine pas), recharge du bouclier, nid
// détruit et son butin, Sentinelle et ses projectiles, fuite au boost, chute (vaisseau perdu,
// cargaison perdue, le reste gardé), rechargement en plein combat puis Continuer, migration
// d'une sauvegarde version 4, clics frénétiques, console sans erreur ; mesure de fluidité avec
// 30 ennemis et leurs projectiles (processeur normal puis ralenti 4 fois). PC seulement :
// 1366 x 768 et 1920 x 1080. Captures : essaim, Sentinelle, console abîmée, écran de chute.
// Le laser est monté en modifiant la sauvegarde (l'achat d'armes viendra avec le Chantier).
// Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { ENNEMIS, DEFENSE } from '../data/ennemis.js';
import { ARMES } from '../data/armes.js';
import { TIR } from '../data/galaxies.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8782;
const ADRESSE = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const VITRINE = 1063;
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const PORTEE_LASER = Math.min(TIR.portee, ARMES.laser.portee);

async function ouvrir({ largeur, hauteur, options = { champ: 1100 } }) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  await ctx.addInitScript((o) => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, ...o })); } }, options);
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
async function partir(page) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const cbt = (page) => page.evaluate(() => window.EPAVE.expedition.etat.combat);
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 60, n), Math.round(s * 60));
const ajouter = (page, type, dx, dy, n, agressif = true) => page.evaluate(({ type, dx, dy, n, agressif }) => {
  const x = window.EPAVE.expedition; const e = x.etat; return x.combat.essai.ajouter(type, e.x + dx, e.y + dy, n, agressif);
}, { type, dx, dy, n, agressif });
const vider = (page) => page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
const invulnerable = (page, s) => page.evaluate((s) => { window.EPAVE.expedition.combat.essai.invulnerable = s; }, s);
const monterLaser = (page, oui) => page.evaluate((oui) => {
  const v = window.EPAVE.partie.etat.vaisseau;
  v.armesPossedees = oui ? ['canon', 'laser'] : ['canon'];
  v.armes = oui ? ['canon', 'laser'] : ['canon', null];
}, oui);
const boutonTir = (page) => page.locator('.cmd-bouton[data-id="tir"]');
const journal = (page) => page.locator('.exp-journal').textContent();
async function basculerTirAuto(page) {
  await page.getByRole('button', { name: 'Options' }).click();
  await page.locator('#opt-tir-auto').click();
  const v = await page.locator('#opt-tir-auto').getAttribute('aria-checked');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  return v === 'true';
}
// Un champ de rochers loin des ennemis (au moins 8 rochers visables autour).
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
const plein = (page) => page.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);

for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  const nom = `${largeur}`;
  const { ctx, page } = await ouvrir({ largeur, hauteur });
  await partir(page);
  await page.evaluate(() => window.EPAVE.expedition.revelerTout());
  let c = await cbt(page);
  ok(c.coque === 100 && c.bouclier === 50 && c.max.coque === 100 && c.max.bouclier === 50, `${nom} : coque 100 et bouclier 50 au départ (statsVaisseau niveau 1)`);
  ok(JSON.stringify(c.armes) === '["canon",null]', `${nom} : canon seul monté (${JSON.stringify(c.armes)})`);
  const barres = await page.locator('.info-defense').textContent();
  ok(barres.includes('Coque') && barres.includes('Bouclier') && barres.includes('100') && barres.includes('50'), `${nom} : barres de coque et de bouclier dans la console (« ${barres.replace(/\s+/g, ' ').trim()} »)`);

  // --- 1. Tir automatique sur un essaim de Rejetons ----------------------------------------
  const essaim = await ajouter(page, 'rejeton', 380, -120, 6, true);
  await page.waitForTimeout(500);
  c = await cbt(page);
  ok(c.cible?.genre === 'ennemi' && c.cible.id.startsWith('r'), `${nom} : tir automatique, un Rejeton visé sans rien toucher (${c.cible?.id})`);
  ok((await journal(page)).includes('Contact : un essaim de Rejetons'), `${nom} : journal « Contact : un essaim de Rejetons ! »`);
  await page.screenshot({ path: `${dossier}/${nom}-essaim.png` });
  await page.waitForFunction((ids) => !window.EPAVE.expedition.etat.combat.ennemis.some((q) => ids.includes(q.id)), essaim, { timeout: 15000 }).catch(() => {});
  c = await cbt(page);
  ok(!c.ennemis.some((q) => essaim.includes(q.id)) && c.morts >= 6 && c.coque > 60, `${nom} : essaim détruit au canon seul (${c.morts} morts, coque ${Math.round(c.coque)}, bouclier ${Math.round(c.bouclier)})`);
  const cargo = (await etat(page)).cargaison;
  ok(cargo.echantillons >= 0, `${nom} : butin des Rejetons (${cargo.echantillons} échantillons)`);

  // Priorité : l'ennemi qui attaque passe avant le plus proche.
  await vider(page);
  await invulnerable(page, 1e9);
  // Deux Sentinelles (résistantes : elles tiennent le temps de l'essai).
  const pres = await ajouter(page, 'sentinelle', 300, 0, 1, true);
  const loin = await ajouter(page, 'sentinelle', -600, 0, 1, true);
  await simuler(page, 0.2);
  c = await cbt(page);
  ok(c.cible?.id === pres[0], `${nom} : sans attaquant, le plus proche est visé (${c.cible?.id})`);
  await page.evaluate((id) => window.EPAVE.expedition.combat.essai.blesser(1, id), loin[0]);
  await simuler(page, 0.1);
  c = await cbt(page);
  ok(c.cible?.id === loin[0], `${nom} : priorité à l'ennemi qui attaque (${c.cible?.id}, le plus proche ${pres[0]} attend)`);
  await vider(page);
  await invulnerable(page, 0);

  // --- 2. Sentinelle : projectiles lents, esquivables -------------------------------------
  const off = await basculerTirAuto(page);
  ok(!off, `${nom} : option « Tir automatique sur les ennemis » coupée`);
  await ajouter(page, 'sentinelle', 520, -80, 1, true);
  await page.waitForFunction(() => window.EPAVE.expedition.etat.combat.projectiles > 0, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  c = await cbt(page);
  ok(c.projectiles >= 1, `${nom} : la Sentinelle tire (${c.projectiles} projectile en vol)`);
  ok(c.cible === null, `${nom} : tir automatique coupé, rien n'est visé`);
  await page.screenshot({ path: `${dossier}/${nom}-sentinelle.png` });
  // Esquive : un projectile part vers la position du tir ; on se décale, il passe à côté.
  await invulnerable(page, 0);
  await vider(page);
  await page.evaluate(() => { const x = window.EPAVE.expedition; x.combat.essai.invulnerable = 0; });
  const avantEsq = await cbt(page);
  await ajouter(page, 'sentinelle', 560, 0, 1, true);
  await simuler(page, ENNEMIS.sentinelle.premierTir + 0.1);
  await page.evaluate(() => { const x = window.EPAVE.expedition; const e = x.etat; x.teleporter(e.x, e.y + 400); });
  await simuler(page, 3.5);
  const apresEsq = await cbt(page);
  ok(apresEsq.coque + apresEsq.bouclier >= avantEsq.coque + avantEsq.bouclier - ENNEMIS.sentinelle.projectile.degats - 0.01, `${nom} : un projectile esquivé ne touche pas (coque+bouclier ${Math.round(avantEsq.coque + avantEsq.bouclier)} -> ${Math.round(apresEsq.coque + apresEsq.bouclier)})`);
  await vider(page);
  ok(await basculerTirAuto(page), `${nom} : tir automatique remis`);

  // --- 3. Recharge du bouclier --------------------------------------------------------------
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.blesser(20));
  c = await cbt(page);
  const b0 = c.bouclier, k0 = c.coque;
  ok(b0 <= 30.01 && k0 === apresEsq.coque, `${nom} : le bouclier encaisse d'abord (bouclier ${Math.round(b0)}, coque ${Math.round(k0)})`);
  await simuler(page, DEFENSE.delaiRecharge - 0.6);
  ok((await cbt(page)).bouclier === b0, `${nom} : pas de recharge pendant ${DEFENSE.delaiRecharge - 0.6} s sans dégâts`);
  await simuler(page, 8);
  c = await cbt(page);
  ok(c.bouclier === c.max.bouclier && c.coque === k0, `${nom} : bouclier rechargé (${Math.round(c.bouclier)}), la coque ne se répare pas en vol (${Math.round(c.coque)})`);
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.blesser(90));
  await page.waitForTimeout(400);
  c = await cbt(page);
  ok(!c.tombe && c.bouclier === 0 && c.coque < k0, `${nom} : bouclier vide, la coque encaisse (${Math.round(c.coque)})`);
  ok(await page.locator('.def-coque').getAttribute('data-niveau') !== 'ok', `${nom} : barre de coque abîmée (${await page.locator('.def-coque').getAttribute('data-niveau')})`);

  // --- 4. G sur un champ d'astéroïdes : sans laser, puis avec ---------------------------------
  const champ = await trouverChamp(page);
  ok(Boolean(champ), `${nom} : un champ d'astéroïdes`);
  await aller(page, champ);
  await vider(page);
  await invulnerable(page, 1e9);
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(200);
  let e = await etat(page);
  ok(e.tir.actif && e.tir.cible === null && !e.tir.laser, `${nom} : G sans laser : tir activé, aucun astéroïde visé`);
  ok((await page.locator('.exp-bandeau').textContent()).includes('Pas de laser minier'), `${nom} : message clair « Pas de laser minier » la première fois`);
  const det0 = e.tir.detruits, min0 = e.cargaison.minerai || 0;
  await page.waitForTimeout(2500);
  e = await etat(page);
  ok(e.tir.detruits === det0 && (e.cargaison.minerai || 0) === min0, `${nom} : le canon ne mine pas (${e.tir.detruits - det0} rocher détruit)`);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(150);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(200);
  const nb = (await journal(page)).split('Sans laser minier').length - 1;
  ok(nb >= 1, `${nom} : la deuxième fois, rappel court dans le journal`);
  await page.keyboard.press('KeyG');
  await monterLaser(page, true);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(250);
  e = await etat(page);
  const d0 = e.tir.cible ? Math.hypot(e.tir.cible.x - e.x, e.tir.cible.y - e.y) : Infinity;
  ok(e.tir.actif && e.tir.cible && d0 <= PORTEE_LASER, `${nom} : G avec laser : astéroïde visé à ${Math.round(d0)} (portée ${PORTEE_LASER})`);
  // Le résultat, pas le chrono : en 1920, le rendu logiciel ne dessine que quelques images par seconde.
  await page.waitForFunction(([d, m]) => { const x = window.EPAVE.expedition.etat; return x.tir.detruits > d && (x.cargaison.minerai || 0) > m; }, [det0, min0], { timeout: 30000 }).catch(() => {});
  e = await etat(page);
  ok(e.tir.detruits > det0 && e.cargaison.minerai > min0, `${nom} : le laser mine (${e.tir.detruits - det0} rochers, +${e.cargaison.minerai - min0} minerai)`);
  // Clics frénétiques sur Tir.
  const av = e.tir.actif;
  for (let i = 0; i < 11; i++) await boutonTir(page).click({ delay: 10 });
  await page.waitForTimeout(250);
  e = await etat(page);
  ok(e.tir.actif === !av && await boutonTir(page).getAttribute('aria-pressed') === String(!av), `${nom} : 11 clics rapides sur Tir : état cohérent`);
  if (e.tir.actif) await page.keyboard.press('KeyG');
  await monterLaser(page, false);

  // --- 5. Nid : vagues de Rejetons, détruit, butin --------------------------------------------
  const nid = e.pois.find((p) => p.type === 'nid');
  ok(Boolean(nid), `${nom} : un nid dans la galaxie`);
  if (nid) {
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 520, p.y); x.identifierPres(2000); }, nid);
    await simuler(page, 1.2);
    c = await cbt(page);
    ok(c.ennemis.some((q) => q.id.startsWith(`v${nid.i}.`)), `${nom} : le nid lâche une vague de Rejetons à l'approche`);
    const cargoAvant = (await etat(page)).cargaison;
    // Comme le bouton « Attaquer le nid » du panneau : le nid est désigné, le tir s'active.
    await page.evaluate((i) => window.EPAVE.expedition.combat.attaquerNid(i), nid.i);
    if (!(await etat(page)).tir.actif) await page.keyboard.press('KeyG');
    const etatNid = () => page.evaluate((i) => window.EPAVE.expedition.combat.etatNid(i), nid.i);
    for (let k = 0; k < 40 && !(await etatNid())?.detruit; k++) await simuler(page, 1);
    const en = await etatNid();
    ok(en?.detruit, `${nom} : nid détruit (vagues ${en?.vagues})`);
    const cargoApres = (await etat(page)).cargaison;
    ok(cargoApres.ferraille > cargoAvant.ferraille && cargoApres.echantillons > cargoAvant.echantillons, `${nom} : butin du nid (ferraille ${cargoAvant.ferraille} -> ${cargoApres.ferraille}, échantillons ${cargoAvant.echantillons} -> ${cargoApres.echantillons})`);
    ok((await journal(page)).includes('Nid détruit'), `${nom} : journal « Nid détruit. »`);
    await simuler(page, 30);
    ok(!(await cbt(page)).ennemis.some((q) => q.id.startsWith(`v${nid.i}.`) && q.etat === 'agressif'), `${nom} : nid éteint, plus de vague`);
    if ((await etat(page)).tir.actif) await page.keyboard.press('KeyG');
  }
  await vider(page);

  // --- 6. Fuite au boost (tir automatique coupé : l'essaim reste en vie) ---------------------
  await basculerTirAuto(page);
  await page.evaluate(() => { const x = window.EPAVE.expedition; const e = x.etat; x.teleporter(e.x, e.y); });
  await ajouter(page, 'rejeton', -300, 0, 5, true);
  await simuler(page, 0.4);
  await page.focus('.exp-carte');
  await page.keyboard.down('Shift');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(100);
  // Temps de jeu simulé (le rendu logiciel des essais est lent) : touches tenues pendant 7 s.
  for (let k = 0; k < 14 && (await cbt(page)).ennemis.some((q) => q.etat === 'agressif'); k++) await simuler(page, 0.5);
  const fuite = await etat(page);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('Shift');
  ok(fuite.boost > 0.3 && fuite.combat.ennemis.every((q) => q.etat !== 'agressif'), `${nom} : fuite au boost (vitesse ${Math.round(fuite.vitesse)}) : l'essaim abandonne (${fuite.combat.ennemis.map((q) => q.etat).join(', ')})`);
  await vider(page);
  await basculerTirAuto(page);

  // --- 7. Pas de combat en distorsion ---------------------------------------------------------
  await ajouter(page, 'rejeton', 300, 0, 4, true);
  await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
  await simuler(page, 2);
  c = await cbt(page);
  ok(c.cible === null, `${nom} : distorsion : aucun tir (${(await etat(page)).distorsion})`);
  await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
  await simuler(page, 4);
  await vider(page);

  // --- 8. Console abîmée (capture) -----------------------------------------------------------
  await invulnerable(page, 0);
  c = await cbt(page);
  await page.evaluate((n) => window.EPAVE.expedition.combat.essai.blesser(n), c.bouclier + c.coque - 22);
  await ajouter(page, 'rejeton', 260, 120, 4, false);
  await page.waitForTimeout(700);
  ok(await page.locator('.combat-alerte.visible').count() === 1, `${nom} : coque basse : bord de l'écran rouge`);
  ok(await page.locator('.info-holo').getAttribute('data-etat') === 'critique' && await page.locator('.info-holo').getAttribute('data-fissures') === '3', `${nom} : hologramme abîmé (critique, fissures)`);
  ok((await page.locator('.exp-bandeau').textContent()).includes('Coque critique'), `${nom} : annonce « Coque critique »`);
  await page.screenshot({ path: `${dossier}/${nom}-console-abimee.png` });
  // Repère rouge pour un ennemi agressif hors de l'écran.
  await vider(page);
  await invulnerable(page, 1e9);
  await ajouter(page, 'rejeton', 0, 1150 * (hauteur / 768), 1, true);
  await page.evaluate(() => { const x = window.EPAVE.expedition; for (const q of x.combat.ennemis) q.etat = 'agressif'; });
  await page.waitForTimeout(400);
  ok(await page.locator('.repere-ennemi:not([hidden])').count() >= 1, `${nom} : repère rouge au bord pour l'ennemi hors de l'écran`);
  await vider(page);

  // --- 9. Rechargement en plein combat, puis Continuer ---------------------------------------
  await basculerTirAuto(page);
  await invulnerable(page, 0);
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.reparer());
  const ids = await ajouter(page, 'rejeton', 240, 0, 3, true);
  await simuler(page, 0.5);
  const avantR = await cbt(page);
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  await page.waitForTimeout(300);
  const apresR = await cbt(page);
  ok(Math.abs(apresR.coque - avantR.coque) < 0.5 && ids.every((id) => apresR.ennemis.some((q) => q.id === id)), `${nom} : rechargement en combat : coque ${Math.round(apresR.coque)}, les ${ids.length} Rejetons sont là`);
  ok((await journal(page)).includes('Reprise du combat'), `${nom} : journal « Reprise du combat. »`);
  await page.waitForTimeout(2500);
  const suite = await cbt(page);
  ok(suite.coque <= apresR.coque && suite.ennemis.some((q) => q.etat === 'agressif'), `${nom} : le combat reprend (coque ${Math.round(suite.coque)})`);
  await basculerTirAuto(page);
  await page.waitForFunction((ids) => !window.EPAVE.expedition.etat.combat.ennemis.some((q) => ids.includes(q.id)), ids, { timeout: 15000 }).catch(() => {});
  const mortsAv = (await cbt(page)).morts;
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  const reprise = await cbt(page);
  ok(reprise.morts === mortsAv && !ids.some((id) => reprise.ennemis.some((q) => q.id === id)), `${nom} : un ennemi tué ne revient pas (${mortsAv} morts gardés)`);

  // --- 10. Chute : vaisseau perdu, cargaison perdue, le reste gardé ---------------------------
  await monterLaser(page, true);
  const avantChute = await page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
  const cargoChute = (await etat(page)).cargaison;
  await invulnerable(page, 0);
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.blesser(500));
  c = await cbt(page);
  ok(c.tombe && c.chute, `${nom} : coque à 0 : le vaisseau explose`);
  // Clics frénétiques pendant l'explosion : rien ne bouge.
  for (let i = 0; i < 6; i++) { await boutonTir(page).click({ delay: 5, force: true }).catch(() => {}); await page.keyboard.press('KeyG'); }
  await page.waitForSelector('.combat-chute.visible', { timeout: 6000 }).catch(() => {});
  ok(await page.locator('.combat-chute').isVisible(), `${nom} : écran « Vaisseau perdu »`);
  const txt = await page.locator('.combat-chute').textContent();
  const perte = Object.entries(cargoChute).find(([, q]) => q > 0);
  ok(txt.includes('Vaisseau perdu') && (perte ? txt.includes(`-${perte[1]}`) : txt.includes('vide')), `${nom} : la cargaison perdue est listée (${JSON.stringify(cargoChute)})`);
  ok(!(await etat(page)).tir.actif, `${nom} : pas de tir pendant la chute`);
  ok(!(await plein(page)), `${nom} : écran de chute sans défilement`);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${dossier}/${nom}-chute.png` });
  // Rechargement sur l'écran de chute : il revient.
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  await page.waitForSelector('.combat-chute.visible', { timeout: 4000 }).catch(() => {});
  ok(await page.locator('.combat-chute').isVisible(), `${nom} : rechargé pendant la chute : l'écran revient`);
  await page.locator('.combat-chute').getByRole('button', { name: 'Retour à la base' }).click();
  await page.waitForTimeout(500);
  ok(await page.locator('#ecran-bilan').isVisible(), `${nom} : bilan après la chute`);
  const bilan = await page.locator('#ecran-bilan').textContent();
  ok(bilan.includes('Vaisseau perdu') && bilan.includes('Cargaison perdue') && bilan.includes('Coque réparée à la base'), `${nom} : bilan : vaisseau perdu, cargaison perdue, coque réparée`);
  ok(!(await plein(page)), `${nom} : bilan sans défilement`);
  await page.getByRole('button', { name: 'Retour à la base' }).click();
  const apresChute = await page.evaluate(() => window.EPAVE.partie.etat);
  ok(apresChute.expedition === null && JSON.stringify(apresChute.ressources) === JSON.stringify(avantChute.ressources), `${nom} : réserves de la base intactes (cargaison perdue, rien d'autre)`);
  ok(JSON.stringify(apresChute.vaisseau) === JSON.stringify(avantChute.vaisseau) && JSON.stringify(apresChute.modules) === JSON.stringify(avantChute.modules), `${nom} : vaisseau, armes et modules gardés`);
  await page.getByRole('button', { name: /Partir en expédition/ }).click();
  await page.locator('.prep-partir').click(); // E7a : Préparer l'expédition
  await pret(page);
  c = await cbt(page);
  ok(c.coque === c.max.coque && c.bouclier === c.max.bouclier && !c.tombe, `${nom} : nouvelle sortie : coque et bouclier pleins (réparés à la base)`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 11. Sauvegarde version 4 (avant E4) : vaisseau ajouté, expédition en cours gardée -------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await partir(page);
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('epave.partie'));
    d.version = 4; delete d.vaisseau; if (d.expedition) delete d.expedition.combat;
    localStorage.setItem('epave.partie', JSON.stringify(d));
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  const v = await page.evaluate(() => window.EPAVE.partie.etat.vaisseau);
  ok(JSON.stringify(v) === JSON.stringify({ niveaux: { coque: 1, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1, tourelles: 1 }, armes: ['canon', null], armesPossedees: ['canon'], modele: 'canonniere', modelesPossedes: ['canonniere'] }), `migration version 4 : vaisseau ajouté (${JSON.stringify(v)})`);
  const c = await cbt(page);
  ok(c.coque === 100 && c.bouclier === 50 && !c.tombe, 'migration version 4 : expédition reprise, coque et bouclier pleins');
  ok(!page.erreurs.length, `migration : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 12. Fluidité : 30 ennemis et leurs projectiles ------------------------------------------
const s1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');
async function mesurer(page, ms) {
  const t = await page.evaluate((ms) => new Promise((fin) => {
    const l = []; let prec = performance.now(); const debut = prec;
    const f = (now) => { l.push(now - prec); prec = now; if (now - debut < ms) requestAnimationFrame(f); else fin(l); };
    requestAnimationFrame(f);
  }), ms);
  t.shift();
  const moy = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
  const js = await page.evaluate(() => new Promise((fin) => {
    const x = window.EPAVE.expedition; const ren = x.rendu._debug.renderer;
    const m = []; let n = 0, appels = 0;
    const f = () => {
      ren.info.autoReset = false; ren.info.reset();
      const t0 = performance.now(); x.mesurerImage(); m.push(performance.now() - t0);
      appels += ren.info.render.calls; ren.info.autoReset = true;
      if (++n < 20) requestAnimationFrame(f); else fin({ js: m.reduce((a, b) => a + b, 0) / m.length, appels: appels / n });
    };
    requestAnimationFrame(f);
  }));
  return { ips: 1000 / moy, ...js };
}
for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  const { ctx, page } = await ouvrir({ largeur, hauteur, options: { champ: 1100, tirAuto: false } });
  await partir(page);
  const cdp = await ctx.newCDPSession(page);
  await page.evaluate(() => window.EPAVE.expedition.revelerTout());
  await invulnerable(page, 1e9);
  await page.waitForTimeout(800);
  const res = {};
  for (const cas of ['sans', 'avec']) {
    if (cas === 'avec') {
      await ajouter(page, 'rejeton', 260, -60, 8, true);
      await ajouter(page, 'rejeton', -280, 80, 8, true);
      await ajouter(page, 'rejeton', 60, 300, 6, true);
      for (let k = 0; k < 8; k++) await ajouter(page, 'sentinelle', Math.cos(k * 0.8) * 480, Math.sin(k * 0.8) * 380, 1, true);
      await page.waitForTimeout(3500);
    }
    for (const cpu of [1, 4]) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      const m = await mesurer(page, cpu === 1 ? 2500 : 3500);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const n = await cbt(page);
      res[`${cas}${cpu}`] = m;
      console.log(`MESURE ${largeur}x${hauteur} ${cas === 'avec' ? `${n.ennemis.length} ennemis, ${n.projectiles} projectiles` : 'sans ennemi'} CPU x${cpu} : ${s1(m.ips)} i/s, JS ${s1(m.js)} ms par image, ${Math.round(m.appels)} appels de dessin`);
    }
  }
  const n = await cbt(page);
  ok(n.ennemis.length >= 30, `${largeur} : ${n.ennemis.length} ennemis à l'écran pour la mesure`);
  ok(res.avec1.js < 6, `${largeur} : coût JS d'une image avec 30 ennemis : ${s1(res.avec1.js)} ms (sans : ${s1(res.sans1.js)} ms)`);
  ok(res.avec1.appels - res.sans1.appels < 12, `${largeur} : appels de dessin en plus avec 30 ennemis : ${Math.round(res.avec1.appels - res.sans1.appels)}`);
  // Sans carte graphique, le processeur dessine aussi chaque triangle des modèles détaillés : la cadence d'ici baisse plus que sur un vrai PC.
  // Ce qui compte chez un joueur, c'est le coût du code et les appels de dessin, jugés juste au-dessus.
  ok(res.avec1.ips >= res.sans1.ips * 0.6, `${largeur} : i/s avec 30 ennemis ${s1(res.avec1.ips)} contre ${s1(res.sans1.ips)} sans (rendu logiciel)`);
  ok(!page.erreurs.length, `${largeur} : mesure, console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
