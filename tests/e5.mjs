// Essai de l'étape E5 « comme un vrai joueur » : node tests/e5.mjs [dossier-captures]
// Abordage façon Fallout Shelter : panneau de l'épave et bouton Aborder, épave en coupe générée
// de sa graine, salle noire puis éclairée par la lampe, chemin automatique (échelles et
// ascenseurs), fouille des caisses et des consoles, combat à pied, stimpak, recul, lampe vide
// (les ennemis frappent plus fort), sortie par le sas (butin dans la cargaison, épave entamée
// ou fouillée), épave fouillée de bout en bout, chute du héros (butin de l'épave perdu, rien
// d'autre, héros blessé), rechargement au milieu de l'épave, clics frénétiques, migration
// d'une sauvegarde version 7, mesure de fluidité (processeur normal puis ralenti 4 fois).
// PC seulement : 1366 x 768 et 1920 x 1080. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { genererEpave } from '../src/abordageGen.js';
import { VERSION_SAUVEGARDE } from './version.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8785;
const ADRESSE = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const VITRINE = 1063;
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels|fonts\.g/.test(t);

async function ouvrir({ largeur = 1366, hauteur = 768 } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100 })); } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
async function partir(page) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
// Épaves de la galaxie, de la plus proche à la plus lointaine.
const epaves = (page) => page.evaluate(() => {
  const e = window.EPAVE.expedition.etat;
  return e.pois.filter((p) => p.type === 'epave').sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
});
// Approche d'une épave et ouverture de son panneau par un clic sur elle (comme un joueur).
async function ouvrirPanneau(page, p) {
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 160, p.y); x.identifierPres(500); x.combat.essai.vider(); x.combat.essai.invulnerable = 1e9; }, p);
  await page.waitForTimeout(250);
  const e = await page.evaluate((p) => window.EPAVE.expedition.versEcran(p.x, p.y), p);
  await page.mouse.click(e.x, e.y);
  await page.waitForSelector('dialog[open]', { timeout: 20000 });
  await page.waitForTimeout(200);
}
async function aborder(page, p) {
  await ouvrirPanneau(page, p);
  await page.locator('dialog[open] button[data-id="aborder"]').click();
  await page.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 60000 });
  await page.waitForTimeout(300);
}
const A = (page) => page.evaluate(() => {
  const a = window.EPAVE.abordage; const ab = a.ab; if (!ab) return null; const h = ab.heros;
  return {
    seg: h.seg, etat: h.etat, pv: h.pv, pvMax: h.pvMax, batterie: h.batterie, x: h.x, y: h.y, finie: ab.finie, chemin: ab.chemin.length,
    butin: JSON.parse(JSON.stringify(ab.butin)), visitees: [...ab.visitees], ouverts: [...ab.ouverts],
    ennemis: ab.ennemis.map((e) => ({ id: e.id, type: e.type, seg: e.seg, pv: e.pv, pvMax: e.pvMax, mort: e.mort, x: e.x })),
    voiles: a.rendu.voiles(), lampe: a.rendu.lampe,
    segments: a.epave.segments.map((s) => ({ i: s.i, sorte: s.sorte, pont: s.pont, cx: s.cx, fouillable: s.fouillable, caisses: s.caisses.length, console: Boolean(s.console) })),
    graine: a.epave.graine, sas: a.epave.sas,
  };
});
const simuler = (page, s, dt = 1 / 30) => page.evaluate(({ n, dt }) => window.EPAVE.abordage.simuler(dt, n), { n: Math.round(s / dt), dt });
// Fait avancer jusqu'à ce que le héros soit au repos (ou à la limite de temps simulé).
const attendreRepos = (page, max = 120) => page.evaluate((max) => {
  const a = window.EPAVE.abordage; let t = 0;
  while (t < max && a.ab && !a.ab.finie) {
    a.simuler(1 / 30, 1); t += 1 / 30;
    const e = a.ab.heros.etat;
    if (t > 0.2 && (e === 'repos' || e === 'sas') && !a.ab.chemin.length) break;
  }
  return t;
}, max);
const allerSalle = (page, seg) => page.evaluate((s) => window.EPAVE.abordage.ab.aller(s), seg);
// Clic de la souris au milieu d'une salle (doit être à l'écran).
async function cliquerSalle(page, seg) {
  const p = await page.evaluate((s) => { const a = window.EPAVE.abordage; const g = a.epave.segments[s]; return a.versEcran(g.cx, g.pont, 1.3); }, seg);
  await page.mouse.click(p.x, p.y);
  return p;
}
const stimpaks = (page) => page.evaluate(() => window.EPAVE.partie.etat.consommables.stimpak);
const sansDefilement = (page) => page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1);

// --- 1 à 9 : une partie à 1366 x 768 ------------------------------------------------------
{
  const { ctx, page } = await ouvrir();
  await partir(page);
  const liste = await epaves(page);
  ok(liste.length >= 3, `galaxie vitrine : ${liste.length} épaves`);
  const p0 = liste[0];
  // 1. Panneau d'une épave.
  await ouvrirPanneau(page, p0);
  const texte = await page.locator('dialog[open]').textContent();
  ok(/Aborder/.test(texte) && /ponts/.test(texte), `panneau de l'épave : bouton Aborder et taille (« ${texte.match(/Épave de taille [a-z]+ : \d ponts/)?.[0]} »)`);
  ok(await page.locator('dialog[open] button[data-id="aborder"]').isEnabled(), 'Aborder actif sur une épave jamais abordée');
  await page.screenshot({ path: `${dossier}/e5-panneau-epave.png` });
  await page.locator('dialog[open] button[data-id="aborder"]').click();
  await page.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 60000 });
  await page.waitForTimeout(500);
  // 2. Épave en coupe : générée de la graine, héros au sas, tout est noir sauf le sas.
  let a = await A(page);
  const attendue = genererEpave(a.graine, 1);
  ok(await page.evaluate(() => window.EPAVE.ecrans.actuel) === 'abordage', 'Aborder : écran d\'abordage');
  ok(attendue.segments.length === a.segments.length && attendue.ponts >= 2 && attendue.ponts <= 4, `épave générée de sa graine : ${attendue.ponts} ponts, ${a.segments.length} salles et passages`);
  ok(a.seg === a.sas && a.etat === 'sas', 'le héros entre par le sas');
  ok(a.voiles[a.sas] < 0.2 && a.voiles.filter((v, i) => i !== a.sas).every((v) => v > 0.9), 'au départ, seule la salle du sas est éclairée ; le reste est noir');
  ok(a.segments.some((s) => s.sorte === 'echelle' || s.sorte === 'ascenseur'), 'des échelles ou des ascenseurs relient les ponts');
  ok(await sansDefilement(page), 'abordage : aucune fenêtre qui défile');
  await page.screenshot({ path: `${dossier}/e5-entree-sas.png` });
  const pd = await page.evaluate(() => window.EPAVE.partie.etat.expedition.pois);
  ok(pd[p0.i] === '3', 'l\'épave abordée compte comme visitée');

  // 3. Salle noire puis éclairée : une salle voisine sans ennemi, cliquée à la souris.
  const occupees = new Set(a.ennemis.map((e) => e.seg));
  const voisine = a.segments.filter((s) => s.pont === a.segments[a.sas].pont && s.i !== a.sas && !occupees.has(s.i))
    .sort((x, y) => Math.abs(x.cx - a.segments[a.sas].cx) - Math.abs(y.cx - a.segments[a.sas].cx))[0];
  ok(Boolean(voisine), `salle voisine sans ennemi : ${voisine?.sorte}`);
  ok(a.voiles[voisine.i] > 0.9, 'elle est noire avant que le héros y entre');
  await cliquerSalle(page, voisine.i);
  await page.waitForTimeout(150);
  a = await A(page);
  ok(a.chemin > 0 || a.seg === voisine.i, 'clic sur la salle : le héros y va seul');
  await page.waitForFunction((s) => window.EPAVE.abordage.ab.heros.seg === s, voisine.i, { timeout: 30000 });
  await page.waitForTimeout(900);
  a = await A(page);
  ok(a.voiles[voisine.i] < 0.15 && a.lampe > 5, `à l'entrée, la lampe l'éclaire (voile ${a.voiles[voisine.i]}, lampe ${a.lampe.toFixed(1)})`);
  await page.screenshot({ path: `${dossier}/e5-salle-eclairee.png` });

  // 4. Fouille : il ouvre seul les caisses et lit la console.
  await attendreRepos(page, 30);
  a = await A(page);
  const vs = a.segments[voisine.i];
  ok(vs.caisses === 0 || a.ouverts.length >= vs.caisses, `fouille : ${a.ouverts.length} objet(s) ouvert(s) sur ${vs.caisses + (vs.console ? 1 : 0)}`);
  const journal = await page.locator('.ab-journal').textContent();
  ok(vs.caisses === 0 || /Caisse ouverte/.test(journal), 'journal : caisse ouverte');
  ok(vs.caisses === 0 || a.butin.ferraille > 0, `butin ramassé affiché (${a.butin.ferraille} ferraille)`);

  // 5. Combat : une salle occupée ; le héros s'arrête et se bat seul.
  const cible = a.ennemis.filter((e) => !e.mort).map((e) => e.seg)[0];
  ok(cible !== undefined, `salle occupée : ${a.segments[cible]?.sorte}`);
  await allerSalle(page, cible);
  await page.waitForFunction(() => window.EPAVE.abordage.ab.enCombat, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  a = await A(page);
  ok(a.etat === 'combat' && a.seg === cible, 'combat : le héros s\'arrête dans la salle occupée');
  const barres = await page.locator('.ab-barre:not([hidden])').count();
  ok(barres >= 2, `barres de vie visibles (${barres})`);
  ok(await page.locator('.ab-chiffre:not([hidden])').count() >= 1 || a.ennemis.some((e) => e.pv < e.pvMax), 'chiffres de dégâts lisibles');
  await page.screenshot({ path: `${dossier}/e5-combat-1366.png` });
  // 6. Recul : il revient dans la salle précédente, les ennemis gardent leur salle.
  const avantRecul = a.seg;
  await page.locator('.ab-reculer').click();
  await page.waitForFunction((s) => window.EPAVE.abordage.ab.heros.seg !== s, avantRecul, { timeout: 20000 });
  await attendreRepos(page, 20);
  a = await A(page);
  ok(a.seg !== avantRecul && !a.ennemis.some((e) => !e.mort && e.seg === a.seg), 'Reculer : le héros quitte la salle, les ennemis ne le suivent pas');
  ok(a.ennemis.filter((e) => e.seg === cible && !e.mort).length > 0, 'les ennemis restent dans leur salle');
  // 7. Stimpak.
  await page.evaluate(() => window.EPAVE.abordage.ab.essai.blesser(40));
  a = await A(page);
  const pvAvant = a.pv, st0 = await stimpaks(page);
  await page.locator('.ab-stimpak').click();
  a = await A(page);
  ok(a.pv > pvAvant && (await stimpaks(page)) === st0 - 1, `stimpak : santé ${pvAvant} -> ${a.pv}, stimpaks ${st0} -> ${await stimpaks(page)}`);
  await page.locator('.ab-stimpak').click();
  const st1 = await stimpaks(page);
  await page.evaluate(() => { const a = window.EPAVE.abordage.ab; a.heros.pv = a.heros.pvMax; });
  await page.locator('.ab-stimpak').click();
  ok((await stimpaks(page)) === st1, 'stimpak refusé quand la santé est pleine (rien n\'est dépensé)');
  await page.evaluate(() => { window.EPAVE.partie.etat.consommables.stimpak = 0; window.EPAVE.abordage.ab.essai.blesser(20); });
  await page.locator('.ab-stimpak').click();
  ok(/Plus de stimpak/.test(await page.locator('.ab-journal').textContent()), 'sans stimpak : message clair');
  await page.evaluate(() => { window.EPAVE.partie.etat.consommables.stimpak = 2; });
  // 8. Batterie vide, sans batterie de rechange : la lampe faiblit, les ennemis frappent plus fort.
  await page.evaluate(() => { const h = window.EPAVE.abordage.ab.heros; h.pv = h.pvMax; window.EPAVE.partie.etat.consommables.batterie = 0; });
  const coup = async () => page.evaluate(() => { const h = window.EPAVE.abordage.ab.heros; const avant = h.pv; window.EPAVE.abordage.ab.essai.blesser(10); return avant - h.pv; });
  const normal = await coup();
  const lampeAvant = (await A(page)).lampe;
  await page.evaluate(() => window.EPAVE.abordage.ab.essai.batterie(0));
  await page.waitForTimeout(600);
  const vide = await coup();
  a = await A(page);
  ok(vide >= normal * 1.4, `lampe vide : un même coup fait ${vide} au lieu de ${normal}`);
  ok(a.lampe < lampeAvant * 0.5, `lampe vide : la lumière faiblit (${a.lampe.toFixed(1)} contre ${lampeAvant.toFixed(1)})`);
  ok(/Lampe vide/.test(await page.locator('.ab-jauge-lampe').textContent()) && /Plus de lampe/.test(await page.locator('.ab-journal').textContent()), 'jauge et journal : lampe vide');
  await page.screenshot({ path: `${dossier}/e5-lampe-vide.png` });
  // 8 bis. Avec une batterie de rechange, elle est changée d'elle-même quand la lampe s'éteint.
  await page.evaluate(() => { window.EPAVE.partie.etat.consommables.batterie = 2; window.EPAVE.abordage.ab.essai.batterie(0); });
  await page.waitForTimeout(600);
  const rech = await page.evaluate(() => ({ b: window.EPAVE.abordage.ab.heros.batterie, stock: window.EPAVE.partie.etat.consommables.batterie }));
  ok(rech.b > 90 && rech.stock === 1, `batterie de rechange : la lampe repart (${Math.round(rech.b)} s, ${rech.stock} batterie restante)`);
  ok(/Batterie changée/.test(await page.locator('.ab-journal').textContent()), 'journal : batterie changée');
  await page.evaluate(() => { const h = window.EPAVE.abordage.ab.heros; h.batterie = h.batterieMax; h.pv = h.pvMax; });

  // Le combat jusqu'au bout (temps simulé) : les ennemis meurent, leur butin s'ajoute.
  await allerSalle(page, cible);
  const tCombat = await page.evaluate((c) => {
    const a = window.EPAVE.abordage; let t = 0;
    while (t < 90 && a.ab.ennemis.some((e) => e.seg === c && !e.mort) && !a.ab.finie) { a.simuler(1 / 30, 1); t += 1 / 30; if (a.ab.heros.pv < a.ab.heros.pvMax * 0.4) a.ab.heros.pv = a.ab.heros.pvMax; }
    return t;
  }, cible);
  a = await A(page);
  ok(!a.ennemis.some((e) => e.seg === cible && !e.mort), `combat gagné en ${tCombat.toFixed(1)} s de jeu`);
  ok(/plus rien ne bouge/.test(await page.locator('.ab-journal').textContent()), 'journal : la salle est sûre');

  // 9. Sortie par le sas : le butin rejoint la cargaison.
  await attendreRepos(page, 40);
  a = await A(page);
  const butin = a.butin;
  const cargoAvant = await page.evaluate(() => ({ ...window.EPAVE.partie.etat.expedition.cargaison }));
  await page.locator('.ab-sortir').click();
  await page.waitForTimeout(300);
  await attendreRepos(page, 60);
  await page.waitForSelector('dialog[open]', { timeout: 20000 });
  const rapport = await page.locator('dialog[open]').textContent();
  ok(/Retour au vaisseau/.test(rapport), 'sortie par le sas : rapport « Retour au vaisseau »');
  await page.screenshot({ path: `${dossier}/e5-retour.png` });
  await page.getByRole('button', { name: 'Reprendre le vol' }).click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 60000 });
  const apres = await page.evaluate(() => {
    const ex = window.EPAVE.partie.etat.expedition;
    return { cargo: ex.cargaison, abordage: ex.abordage, epaves: ex.epaves };
  });
  ok(apres.cargo.ferraille === cargoAvant.ferraille + butin.ferraille && apres.cargo.donnees === cargoAvant.donnees + butin.donnees, `cargaison : +${butin.ferraille} ferraille, +${butin.donnees} données`);
  ok(apres.abordage === null, 'retour au vaisseau dans la galaxie');
  const etatEp = Object.values(apres.epaves)[0];
  ok(etatEp && etatEp.f === 0 && etatEp.o.length > 0, 'l\'épave est notée « entamée » (caisses ouvertes gardées)');
  await ouvrirPanneau(page, p0);
  ok(/Entamée/.test(await page.locator('dialog[open]').textContent()), 'panneau : « Entamée »');
  await page.keyboard.press('Escape');

  // 10. Chute : butin de l'épave perdu, rien d'autre ; héros blessé.
  const p1 = liste[1];
  const avantChute = await page.evaluate(() => ({ cargo: { ...window.EPAVE.partie.etat.expedition.cargaison }, res: { ...window.EPAVE.partie.etat.ressources }, st: window.EPAVE.partie.etat.consommables.stimpak }));
  await aborder(page, p1);
  a = await A(page);
  const fouillable = a.segments.filter((s) => s.fouillable && s.caisses > 0 && !a.ennemis.some((e) => e.seg === s.i))[0] || a.segments.find((s) => s.fouillable);
  await allerSalle(page, fouillable.i);
  await attendreRepos(page, 60);
  a = await A(page);
  ok(a.butin.ferraille > 0 || a.butin.donnees > 0, `avant la chute, le héros a ramassé ${a.butin.ferraille} ferraille`);
  await page.evaluate(() => window.EPAVE.abordage.ab.essai.blesser(9999));
  await page.waitForSelector('dialog[open]', { timeout: 10000 });
  const chute = await page.locator('dialog[open]').textContent();
  ok(/Kael est tombé/.test(chute) && /Perdu dans l'épave/.test(chute), 'chute : écran « Kael est tombé », ce qui est perdu');
  await page.screenshot({ path: `${dossier}/e5-chute.png` });
  await page.getByRole('button', { name: 'Retour au vaisseau' }).click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 60000 });
  const apresChute = await page.evaluate(() => ({ cargo: window.EPAVE.partie.etat.expedition.cargaison, res: window.EPAVE.partie.etat.ressources, st: window.EPAVE.partie.etat.consommables.stimpak, pv: window.EPAVE.partie.etat.expedition.pvHeros, vaisseau: window.EPAVE.expedition.etat.combat.coque }));
  ok(JSON.stringify(apresChute.cargo) === JSON.stringify(avantChute.cargo) && JSON.stringify(apresChute.res) === JSON.stringify(avantChute.res), 'chute : cargaison et réserves inchangées (seul le butin de l\'épave est perdu)');
  ok(apresChute.st === avantChute.st, 'chute : stimpaks gardés');
  ok(apresChute.pv === 30, `chute : le héros revient blessé (${apresChute.pv} de santé)`);
  ok(apresChute.vaisseau > 0, 'chute : le vaisseau n\'est pas touché');
  // La santé suit au prochain abordage.
  await aborder(page, p1);
  a = await A(page);
  ok(a.pv === 30, `abordage suivant : le héros garde sa blessure (${a.pv})`);
  ok(a.ouverts.length > 0, 'l\'épave garde ses caisses ouvertes (le butin perdu ne revient pas)');

  // 11. Rechargement au milieu de l'épave.
  const loin = a.segments.filter((s) => s.pont !== a.segments[a.sas].pont && !a.ennemis.some((e) => e.seg === s.i))[0];
  await allerSalle(page, loin.i);
  await attendreRepos(page, 60);
  await page.waitForTimeout(400);
  const avantRe = await A(page);
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const apresRe = await A(page);
  ok(apresRe.seg === avantRe.seg && Math.abs(apresRe.x - avantRe.x) < 0.6, `rechargement : reprise dans l'épave, même salle (${apresRe.seg}) et même endroit`);
  ok(JSON.stringify(apresRe.visitees.sort()) === JSON.stringify(avantRe.visitees.sort()) && apresRe.ouverts.length === avantRe.ouverts.length, 'rechargement : salles vues et caisses ouvertes gardées');
  ok(Math.abs(apresRe.batterie - avantRe.batterie) < 6 && apresRe.pv === avantRe.pv, 'rechargement : santé et lampe gardées');
  ok(apresRe.voiles[apresRe.seg] < 0.2, 'rechargement : la salle du héros est éclairée');

  // 12. Clics frénétiques.
  const t0 = Date.now();
  while (Date.now() - t0 < 3500) {
    const x = 40 + Math.random() * 1280, y = 90 + Math.random() * 480;
    await page.mouse.click(x, y);
    if (Math.random() < 0.15) await page.locator('.ab-reculer').click();
    if (Math.random() < 0.1) await page.locator('.ab-stimpak').click();
  }
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('KeyD');
  await page.waitForTimeout(500);
  a = await A(page);
  ok(a && a.seg >= 0 && Number.isFinite(a.x) && !a.finie, 'clics frénétiques : le héros reste dans un état sain');
  ok(!page.erreurs.length, `partie à 1366 : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 13. Épave fouillée de bout en bout, captures à 1920 x 1080 ---------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await partir(page);
  const liste = await epaves(page);
  // La plus petite des épaves proches.
  const p = liste[2];
  await aborder(page, p);
  let a = await A(page);
  const occupee = a.ennemis.find((e) => !e.mort)?.seg;
  if (occupee !== undefined) {
    await allerSalle(page, occupee);
    await page.waitForFunction(() => window.EPAVE.abordage.ab.enCombat, null, { timeout: 60000 });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${dossier}/e5-combat-1920.png` });
  }
  ok(await sansDefilement(page), '1920 : aucune fenêtre qui défile');
  const tout = await page.evaluate(() => {
    const a = window.EPAVE.abordage; let t = 0;
    const ordre = a.epave.segments.map((s) => s.i);
    for (const s of ordre) {
      a.ab.aller(s);
      let k = 0;
      while (k++ < 60 * 30 && !a.ab.finie) {
        a.simuler(1 / 30, 1); t += 1 / 30;
        if (a.ab.heros.pv < a.ab.heros.pvMax * 0.4) a.ab.heros.pv = a.ab.heros.pvMax;
        if (k > 5 && (a.ab.heros.etat === 'repos' || a.ab.heros.etat === 'sas') && !a.ab.chemin.length) break;
      }
    }
    return { t, fouillee: a.ab.fouillee(), morts: a.ab.ennemis.filter((e) => e.mort).length, total: a.ab.ennemis.length };
  });
  ok(tout.fouillee && tout.morts === tout.total, `abordage complet : toute l'épave fouillée en ${Math.round(tout.t)} s de jeu, ${tout.morts}/${tout.total} ennemis vaincus`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dossier}/e5-epave-fouillee-1920.png` });
  a = await A(page);
  ok(a.voiles.every((v) => v < 0.6), 'toutes les salles visitées restent visibles (pénombre)');
  await page.locator('.ab-sortir').click();
  await attendreRepos(page, 90);
  await page.waitForSelector('dialog[open]', { timeout: 20000 });
  await page.getByRole('button', { name: 'Reprendre le vol' }).click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition', null, { timeout: 60000 });
  await ouvrirPanneau(page, p);
  ok(/Fouillée/.test(await page.locator('dialog[open]').textContent()) && !(await page.locator('dialog[open] button[data-id="aborder"]').isEnabled()), 'une épave fouillée le reste : « Fouillée », Aborder grisé');
  await page.keyboard.press('Escape');
  ok(!page.erreurs.length, `1920 : console sans erreur ${page.erreurs.join(' | ')}`);

  // 14. Fluidité : abordage avec un combat, comparé à l'exploration (rendu logiciel).
  const s1 = (x) => x.toFixed(1);
  const mesurer = (ms, ecran) => page.evaluate(({ ms, ecran }) => new Promise((fin) => {
    const l = []; let prec = performance.now(); const debut = prec;
    const f = (now) => {
      l.push(now - prec); prec = now;
      if (now - debut < ms) requestAnimationFrame(f);
      else {
        l.shift();
        const x = window.EPAVE[ecran]; const m = [];
        for (let k = 0; k < 15; k++) { const t0 = performance.now(); x.mesurerImage(); m.push(performance.now() - t0); }
        fin({ ips: 1000 / (l.reduce((a, b) => a + b, 0) / l.length), js: m.reduce((a, b) => a + b, 0) / m.length });
      }
    };
    requestAnimationFrame(f);
  }), { ms, ecran });
  const cdp = await ctx.newCDPSession(page);
  // Rendu logiciel bruité (quelques images par seconde) : 4 s par mesure, la meilleure de deux.
  const meilleure = async (ecran) => { const a = await mesurer(4000, ecran); const b = await mesurer(4000, ecran); return a.ips >= b.ips ? a : b; };
  const expl = await meilleure('expedition');
  console.log(`MESURE exploration 1920 : ${s1(expl.ips)} i/s, ${s1(expl.js)} ms par image (JS et dessin)`);
  await aborder(page, liste[0]);
  a = await A(page);
  const occ = a.ennemis.find((e) => !e.mort)?.seg;
  await page.evaluate(() => { window.EPAVE.abordage.fluiditeAuto = false; });
  if (occ !== undefined) { await allerSalle(page, occ); await page.waitForFunction(() => window.EPAVE.abordage.ab.enCombat, null, { timeout: 60000 }); }
  await page.evaluate(() => { const h = window.EPAVE.abordage.ab.heros; h.pvMax = 1e6; h.pv = 1e6; });
  const res = {};
  for (const cpu of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    res[cpu] = cpu === 1 ? await meilleure('abordage') : await mesurer(4000, 'abordage');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    console.log(`MESURE abordage 1920 en combat, CPU x${cpu} : ${s1(res[cpu].ips)} i/s, ${s1(res[cpu].js)} ms par image (JS et dessin)`);
  }
  const appels = await page.evaluate(() => window.EPAVE.abordage.rendu.info.calls);
  ok(res[1].ips >= expl.ips * 0.9, `abordage aussi fluide que l'exploration (${s1(res[1].ips)} contre ${s1(expl.ips)} i/s, rendu logiciel)`);
  ok(appels < 260, `appels de dessin par image : ${appels}`);
  ok(!page.erreurs.length, `mesure : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 15. Migration d'une sauvegarde version 7 (expédition en cours) ----------------------
{
  const { ctx, page } = await ouvrir();
  await partir(page);
  await page.evaluate(() => {
    const e = JSON.parse(JSON.stringify(window.EPAVE.partie.etat));
    e.version = 7; delete e.consommables; delete e.journaux; delete e.plans;
    delete e.expedition.abordage; delete e.expedition.epaves; delete e.expedition.pvHeros;
    localStorage.setItem('epave.partie', JSON.stringify(e));
  });
  await page.evaluate(() => { window.EPAVE.ecrans.afficher('titre'); });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 60000 });
  const m = await page.evaluate(() => ({ v: window.EPAVE.partie.etat.version, c: window.EPAVE.partie.etat.consommables, ab: window.EPAVE.partie.etat.expedition.abordage, ecran: window.EPAVE.ecrans.actuel }));
  ok(m.v === VERSION_SAUVEGARDE && m.c.stimpak === 2 && m.ab === null && m.ecran === 'expedition', 'migration version 7 : 2 stimpaks, expédition reprise sans épave abordée');
  ok(!page.erreurs.length, `migration : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
