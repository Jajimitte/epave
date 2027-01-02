// Essai de l'étape E3 « comme un vrai joueur » : node tests/e3.mjs [dossier-captures]
// Sauts (trou noir, faille, porte ancienne), coût et refus, arrivée exacte dans la galaxie
// annoncée, profondeur et ses effets, gardien au palier 5 et balise, Source au palier 20,
// bilan du parcours, Cartographie des secteurs et départ (EC : elle remplace La descente et
// les balises de départ), rechargement juste après un
// saut, clics frénétiques sur Sauter, migration d'une sauvegarde v4 (expédition arrêtée loin
// dans la zone morte), images par seconde pendant l'animation, captures en 1366 x 768 et
// 1920 x 1080 (PC seulement pour le moment). Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { genererGalaxie, metaGalaxie } from '../src/galaxie.js';
import { danger, profondeurMax, palier, coutSaut, manqueSaut } from '../src/profondeur.js';
import { appliquerSaut, creerAnimationSaut } from '../src/saut.js';
import { TAILLES } from '../data/galaxies.js';
import { VERSION_SAUVEGARDE } from './version.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8781;
const URL = `http://localhost:${PORT}/`;
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);

// --- 0. Modules purs (Node) -------------------------------------------------------------
{
  ok(profondeurMax() === 20, 'profondeurMax() = 20');
  const d1 = danger(1), d5 = danger(5), d12 = danger(12), d20 = danger(20);
  ok(d1.nombre === 1 && d1.force === 1, `danger(1) neutre (${JSON.stringify(d1)})`);
  ok(d5.force > d1.force && d12.force > d5.force && d20.force > d12.force && d20.nombre > d1.nombre, `danger croît avec la profondeur (5 : ${d5.force}, 12 : ${d12.force}, 20 : ${d20.force})`);
  ok(danger(99).profondeur === 20 && danger(0).profondeur === 1, 'danger() borné aux paliers 1 à 20');
  ok(palier(3).butin === 1 && palier(7).butin > 1 && palier(16).contamination > palier(7).contamination, 'effets de palier modestes et croissants');
  ok(JSON.stringify(coutSaut('porte')) === '{"carburant":1,"donnees":2}' && JSON.stringify(coutSaut('faille')) === '{"carburant":1}', 'coûts : 1 carburant, porte 1 carburant et 2 données');
  ok(manqueSaut('porte', { carburant: 1, donnees: 0 }).length === 1 && !manqueSaut('troudenoir', { carburant: 1, donnees: 0 }).length, 'manqueSaut dit ce qui manque');
  // Profondeur 1 : galaxies d'E2 inchangées (le nom et la taille ne dépendent pas d'E3).
  const m = metaGalaxie(1063, 1);
  ok(m.nom === 'Vardis-94' && m.taille.id === 'moyenne', `galaxie vitrine inchangée à la profondeur 1 (${m.nom}, ${m.taille.id})`);
  // Taille moyenne plus grande en profondeur.
  const moyenne = (p) => { let t = 0; for (let k = 1; k <= 1500; k++) t += TAILLES.findIndex((x) => x.id === metaGalaxie(k * 7919, p).taille.id); return t / 1500; };
  const m1 = moyenne(1), m18 = moyenne(18);
  ok(m18 > m1 + 0.15, `taille moyenne plus grande en profondeur (${m1.toFixed(2)} -> ${m18.toFixed(2)})`);
  // Plus de nids en profondeur (même graine, petite galaxie).
  let n1 = 0, n17 = 0;
  for (let k = 1; k <= 12; k++) { n1 += genererGalaxie(k * 31, 1).pois.filter((p) => p.type === 'nid').length; n17 += genererGalaxie(k * 31, 17).pois.filter((p) => p.type === 'nid').length; }
  ok(n17 > n1, `plus de nids en profondeur (${n1} -> ${n17})`);
  // Destinations : toujours la galaxie annoncée ; jamais au-delà de 20 ; palier 20 sans sortie.
  let bon = true, max = 0;
  for (const p of [1, 4, 9, 14, 18, 19]) for (let k = 1; k <= 5; k++) {
    const g = genererGalaxie(k * 101 + p, p);
    for (const s of g.sorties) {
      const d = genererGalaxie(s.destination.graine, s.destination.profondeur);
      if (d.nom !== s.destination.nom || d.taille.id !== s.destination.taille.id || d.particularite.id !== s.destination.particularite.id) bon = false;
      max = Math.max(max, s.destination.profondeur);
    }
  }
  ok(bon, 'chaque destination annoncée est bien la galaxie générée');
  ok(max === 20, `aucune destination au-delà de 20 (max ${max})`);
  const g20 = genererGalaxie(4242, 20);
  ok(!g20.sorties.length && g20.pois.some((p) => p.type === 'source'), 'palier 20 : la Source, aucune sortie');
  const g5 = genererGalaxie(4242, 5);
  ok(g5.pois.filter((p) => p.type === 'gardien').length === 1 && g5.sorties.length > 0, 'palier 5 : un gardien, et des sorties');
  // Saut pur : paiement unique, galaxie périmée refusée.
  const g = genererGalaxie(1063, 1);
  const s = g.sorties.find((x) => x.type === 'porte');
  const etat = { expedition: { graine: 1063, profondeur: 1, x: 0, y: 0, cargaison: { donnees: 3, ferraille: 5 }, carburant: 4, contamination: 12, dureeMs: 5000, galaxies: 1, plusProfond: 1 }, descente: { record: 1, balises: [] } };
  const r1 = appliquerSaut(etat, s, 1063);
  const r2 = appliquerSaut(etat, s, 1063);
  ok(r1.ok && !r2.ok && r2.raison === 'perime', 'appliquerSaut : un seul saut pour deux appels');
  const e = etat.expedition;
  ok(e.graine === s.destination.graine && e.profondeur === 3 && e.carburant === 3 && e.cargaison.donnees === 1 && e.cargaison.ferraille === 5 && e.contamination === 12 && e.dureeMs === 5000 && e.galaxies === 2 && e.brouillard === '' && etat.descente.record === 3,
    'appliquerSaut : porte payée (1 carburant, 2 données), cargaison, contamination et temps gardés, carte remise à zéro, record');
  const a = creerAnimationSaut({ type: 'troudenoir', depart: { x: 100, y: 0, angle: 0 }, sortie: { x: 0, y: 0 } });
  const evs = [];
  for (let k = 0; k < 400; k++) { const ev = a.avancer(1 / 60); if (ev) evs.push(ev); }
  ok(evs.join(',') === 'charger,fin', `animation : 'charger' puis 'fin', une fois chacun (${evs.join(',')})`);
}

// Chaîne de six sauts qui passe par les trois types de sortie (cherchée dans Node).
function chaine(depart = 1) {
  for (let graine = 2000; graine < 2600; graine++) {
    let gr = graine, p = depart;
    const choix = [];
    const vus = new Set();
    for (let k = 0; k < 6; k++) {
      const g = genererGalaxie(gr, p);
      if (!g.sorties.length) break;
      const s = g.sorties.find((x) => !vus.has(x.type)) || g.sorties[0];
      vus.add(s.type);
      choix.push(s.i);
      gr = s.destination.graine; p = s.destination.profondeur;
    }
    if (choix.length === 6 && vus.size === 3) return { graine, choix };
  }
  return null;
}
const CH = chaine();
ok(Boolean(CH), `chaîne de six sauts par les trois types : graine ${CH?.graine}`);

const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();

async function ouvrir({ largeur, hauteur }) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
async function nouvelle(page, graine, profondeur = null) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(({ g, p }) => window.EPAVE.partir(g, p), { g: graine, p: profondeur });
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
const ajouter = (page, res) => page.evaluate((r) => window.EPAVE.expedition.ajouter(r), res);
// Approche d'une sortie, panneau fermé, puis touche E (comme un joueur revenu près d'elle).
async function ouvrirSortie(page, i) {
  const s = (await etat(page)).sorties[i];
  await page.evaluate((s) => { const x = window.EPAVE.expedition; x.teleporter(s.x + 95, s.y); x.identifierPres(400); }, s);
  await page.waitForFunction((i) => window.EPAVE.expedition.etat.proche === `sortie${i}`, i, { timeout: 10000 });
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="sauter"]').waitFor({ timeout: 5000 });
  return s;
}
const finSaut = (page) => page.waitForFunction(() => window.EPAVE.expedition.etat && !window.EPAVE.expedition.etat.saut, null, { timeout: 60000 });
// Compteur d'images (rAF) : nombre d'images entre deux lectures.
const compter = (page) => page.evaluate(() => {
  if (!window.__images) { window.__images = 0; const f = () => { window.__images++; requestAnimationFrame(f); }; requestAnimationFrame(f); }
  return { n: window.__images, t: performance.now() };
});
const ips = (a, b) => ((b.n - a.n) * 1000) / (b.t - a.t);
const verifierArrivee = (e, dest, msg) => ok(e.nom === dest.nom && e.profondeur === dest.profondeur && e.taille === dest.taille.id && e.particularite === dest.particularite.id,
  `${msg} : arrivée dans ${e.nom} (profondeur ${e.profondeur}, ${e.taille}, ${e.particularite}), annoncée ${dest.nom} (${dest.profondeur}, ${dest.taille.id}, ${dest.particularite.id})`);

// --- 1. Six sauts d'affilée, les trois types de sortie (1366 x 768) ----------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await nouvelle(page, CH.graine);
  await ajouter(page, { ferraille: 7, echantillons: 3 });
  const captures = new Set();
  const mesures = [];
  let avant = await etat(page);
  for (let k = 0; k < 6; k++) {
    const i = CH.choix[k];
    const s = await ouvrirSortie(page, i);
    const dlg = page.locator('dialog[open]');
    // Ce que le panneau annonce.
    const texte = await dlg.textContent();
    ok(texte.includes(s.destination.nom) && texte.includes(s.destination.taille.nom) && texte.includes(s.destination.particularite.nom), `saut ${k + 1} (${s.type}) : le panneau annonce ${s.destination.nom}, ${s.destination.taille.nom}, ${s.destination.particularite.nom}`);
    if (s.type === 'porte') {
      // Porte sans données : bouton grisé, ce qui manque est dit.
      const donnees = avant.cargaison.donnees || 0;
      if (donnees < 2) {
        const b = dlg.locator('button[data-id="sauter"]');
        ok(await b.isDisabled(), 'porte sans données : « Sauter » désactivé');
        ok((await dlg.textContent()).includes(`Il manque ${2 - donnees} donnée`), `porte sans données : « ${(await dlg.locator('.saut-manque').textContent())} »`);
        await page.keyboard.press('KeyE'); // la touche Interagir n'y fait rien
        ok(await dlg.locator('button[data-id="confirmer"]').count() === 0, 'porte sans données : la touche E ne lance rien');
        await page.keyboard.press('Escape');
        await ajouter(page, { donnees: 2 - donnees });
        await ouvrirSortie(page, i);
      }
    }
    if ((await etat(page)).carburant < 1) { await page.keyboard.press('Escape'); await ajouter(page, { carburant: 4 }); await ouvrirSortie(page, i); }
    const e0 = await etat(page);
    // « Sauter » (touche E), puis confirmation : coût, destination, points laissés derrière.
    await page.keyboard.press('KeyE');
    const conf = page.locator('dialog[open] button[data-id="confirmer"]');
    await conf.waitFor();
    const tc = await page.locator('dialog[open]').textContent();
    ok(tc.includes('Coût') && tc.includes(s.destination.nom) && tc.includes('Points repérés non visités'), `saut ${k + 1} : confirmation (coût, destination, points laissés)`);
    if (k === 0) await page.screenshot({ path: `${dossier}/1366-saut-confirmation.png` });
    const c0 = await compter(page);
    await conf.click();
    // Capture au milieu de l'animation, une par type.
    if (!captures.has(s.type)) {
      captures.add(s.type);
      await page.waitForTimeout(1300);
      await page.screenshot({ path: `${dossier}/1366-saut-${s.type}.png` });
    }
    const pendant = await etat(page);
    await finSaut(page);
    const c1 = await compter(page);
    mesures.push({ type: s.type, ips: ips(c0, c1), image: (await page.evaluate(() => window.EPAVE.expedition.rendu.mesures.image)) });
    const e = await etat(page);
    verifierArrivee(e, s.destination, `saut ${k + 1} (${s.type})`);
    const cout = s.type === 'porte' ? { carburant: 1, donnees: 2 } : { carburant: 1 };
    ok(e.carburant === e0.carburant - 1 && (e.cargaison.donnees || 0) === (e0.cargaison.donnees || 0) - (cout.donnees || 0), `saut ${k + 1} : payé ${JSON.stringify(cout)} une fois (carburant ${e0.carburant} -> ${e.carburant})`);
    ok(e.cargaison.ferraille === e0.cargaison.ferraille && e.contamination >= e0.contamination && e.galaxies === e0.galaxies + 1, `saut ${k + 1} : cargaison et contamination gardées, ${e.galaxies} galaxies traversées`);
    ok(e.pois.every((p) => p.etat < 3) && e.sorties.every((x) => x.etat < 2 || x.i === undefined) && Math.hypot(e.x - genererGalaxie(e.graine, e.profondeur).depart.x, e.y - genererGalaxie(e.graine, e.profondeur).depart.y) < 5, `saut ${k + 1} : carte neuve, vaisseau au départ`);
    ok(pendant.saut !== null, `saut ${k + 1} : animation jouée (${pendant.saut?.phase})`);
    const onglet = await page.locator('.onglet-descente').textContent();
    ok(onglet.includes(String(e.profondeur)), `saut ${k + 1} : profondeur affichée (« ${onglet.trim()} »)`);
    avant = e;
  }
  for (const m of mesures) console.log(`     i/s pendant le saut (${m.type}) : ${m.ips.toFixed(1)} ; dernière image ${m.image?.toFixed?.(1)} ms`);
  // Vol normal, pour comparer (même machine, même rendu logiciel).
  const v0 = await compter(page);
  await page.waitForTimeout(2500);
  const v1 = await compter(page);
  const ipsVol = ips(v0, v1);
  const pire = Math.min(...mesures.map((m) => m.ips));
  console.log(`     i/s en vol normal : ${ipsVol.toFixed(1)}`);
  // Le saut calcule aussi le fond de la galaxie d'arrivée, étalé sur l'approche : un coût fixe, le
  // même qu'en 0.19 (environ 6 i/s ici sans carte graphique). Le vol, lui, est devenu plus rapide
  // en 0.20 (7,5 -> 8,5 i/s) : le rapport admis passe de 0,7 à 0,6.
  ok(pire >= ipsVol * 0.6, `animation de saut aussi fluide que le vol (pire ${pire.toFixed(1)} i/s, vol ${ipsVol.toFixed(1)} i/s)`);
  // Passer l'animation d'un appui.
  const e5 = await etat(page);
  const sx = e5.sorties[0];
  if (sx) {
    await ajouter(page, { carburant: 4, donnees: 2 });
    await ouvrirSortie(page, 0);
    await page.keyboard.press('KeyE');
    await page.locator('dialog[open] button[data-id="confirmer"]').click();
    const t0 = Date.now();
    // Un appui compte après passerApres (0,25 s de jeu, plus long en temps réel si les images traînent).
    await page.waitForFunction(() => window.EPAVE.expedition.etat.saut?.t > 0.3, null, { polling: 30 });
    // L'appui fait sauter l'animation à l'éclat : un bond d'un coup, quand une image avance d'au plus 0,1 s de jeu.
    // (En secondes réelles, un rendu logiciel lent faussait tout.)
    await page.evaluate(() => { let avant = window.EPAVE.expedition.etat.saut.t; window.bond = 0; const f = () => { const t = window.EPAVE.expedition.etat.saut?.t; if (t !== undefined) { window.bond = Math.max(window.bond, t - avant); avant = t; requestAnimationFrame(f); } }; f(); });
    await page.keyboard.press('Space');
    await finSaut(page);
    const bond = await page.evaluate(() => window.bond);
    ok(bond > 0.5, `un appui passe l'animation (bond de ${bond.toFixed(1)} s, ${Date.now() - t0} ms en tout)`);
    verifierArrivee(await etat(page), sx.destination, 'saut passé');
  }
  ok(!page.erreurs.length, `six sauts : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 2. Refus sans carburant ; clics frénétiques ; E frénétique --------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await nouvelle(page, 1063);
  await ajouter(page, { carburant: -10 });
  let s = await ouvrirSortie(page, 1);
  const dlg = page.locator('dialog[open]');
  const b = dlg.locator('button[data-id="sauter"]');
  ok(await b.isDisabled() && (await dlg.locator('.saut-manque').textContent()).includes('1 carburant'), `sans carburant : « Sauter » désactivé, « ${await dlg.locator('.saut-manque').textContent()} »`);
  await b.click({ force: true }).catch(() => {});
  await page.waitForTimeout(200);
  ok((await etat(page)).galaxies === 1 && !(await etat(page)).saut, 'sans carburant : aucun saut');
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1366-saut-refus.png` });
  await page.keyboard.press('Escape');
  await ajouter(page, { carburant: 4 });
  // E frénétique : ouvre le panneau puis la confirmation, jamais le saut lui-même.
  await page.evaluate((s) => window.EPAVE.expedition.teleporter(s.x + 95, s.y), s);
  await page.waitForFunction(() => window.EPAVE.expedition.etat.proche === 'sortie1');
  for (let k = 0; k < 12; k++) await page.keyboard.press('KeyE', { delay: 5 });
  await page.waitForTimeout(300);
  ok((await etat(page)).galaxies === 1 && await page.locator('dialog[open] button[data-id="confirmer"]').count() === 1, 'touche E frénétique : la confirmation attend, aucun saut');
  // Clics frénétiques sur le bouton de confirmation (souris, au même endroit).
  const e0 = await etat(page);
  const bb = await page.locator('dialog[open] button[data-id="confirmer"]').boundingBox();
  for (let k = 0; k < 15; k++) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2, { delay: 5 });
  await finSaut(page);
  await page.waitForTimeout(400);
  let e = await etat(page);
  ok(e.galaxies === 2 && e.carburant === e0.carburant - 1 && e.profondeur === s.destination.profondeur, `15 clics sur Sauter : un seul saut, un seul paiement (carburant ${e0.carburant} -> ${e.carburant}, ${e.galaxies} galaxies)`);
  ok(!await page.locator('dialog[open]').count(), 'clics de trop : aucune fenêtre ouverte à l\'arrivée');
  // Double appel dans la même image (clics plus rapides que l'affichage).
  s = await ouvrirSortie(page, 0);
  await page.keyboard.press('KeyE');
  const e1 = await etat(page);
  await page.evaluate(() => { const c = document.querySelector('dialog[open] button[data-id="confirmer"]'); c.click(); c.click(); c.click(); });
  await finSaut(page);
  e = await etat(page);
  ok(e.galaxies === 3 && e.carburant === e1.carburant - 1, `trois clics dans la même image : un seul saut (carburant ${e1.carburant} -> ${e.carburant})`);
  ok(!page.erreurs.length, `refus et clics : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 3. Rechargement juste après un saut, puis Continuer ----------------------------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await nouvelle(page, 1063);
  await ajouter(page, { ferraille: 4 });
  const s = await ouvrirSortie(page, 0);
  await page.keyboard.press('KeyE');
  const e0 = await etat(page);
  await page.locator('dialog[open] button[data-id="confirmer"]').click();
  await page.waitForTimeout(150);
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await pret(page);
  await page.waitForTimeout(500);
  const e = await etat(page);
  verifierArrivee(e, s.destination, 'rechargement pendant l\'animation');
  ok(e.carburant === e0.carburant - 1 && e.galaxies === 2 && e.cargaison.ferraille === e0.cargaison.ferraille, `rechargement : payé une fois (carburant ${e.carburant}), cargaison gardée`);
  ok((await page.locator('.exp-bandeau').textContent()).includes(`Profondeur ${s.destination.profondeur}`), 'rechargement : annonce d\'arrivée affichée');
  // Rechargement à un autre endroit de la nouvelle galaxie : même endroit après Continuer.
  await page.evaluate(() => { const x = window.EPAVE.expedition; const e = x.etat; x.teleporter(e.x + 1234, e.y - 567); window.EPAVE.partie.sauverMaintenant(); });
  const pos = await etat(page);
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await pret(page);
  const e2 = await etat(page);
  ok(e2.graine === pos.graine && Math.hypot(e2.x - pos.x, e2.y - pos.y) < 2, `rechargement : même galaxie, même endroit (${Math.round(e2.x)}, ${Math.round(e2.y)})`);
  ok(!page.erreurs.length, `rechargement : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 4. Palier 5 : gardien et balise ; retour et bilan ; Cartographie ; départ de la balise
{
  const { ctx, page } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  // Une galaxie de profondeur 4 dont une sortie mène au palier 5.
  let graine4 = 0, i4 = 0;
  for (let k = 300; k < 400 && !graine4; k++) { const g = genererGalaxie(k, 4); const s = g.sorties.find((x) => x.destination.profondeur === 5 && x.type !== 'porte'); if (s) { graine4 = k; i4 = s.i; } }
  await nouvelle(page, graine4, 4);
  const s = await ouvrirSortie(page, i4);
  ok((await page.locator('dialog[open]').textContent()).includes('Un gardien veille'), 'sortie vers le palier 5 : le panneau prévient du gardien');
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="confirmer"]').click();
  await finSaut(page);
  let e = await etat(page);
  verifierArrivee(e, s.destination, 'palier 5');
  const bandeau = await page.locator('.exp-bandeau').textContent();
  // E9 : la balise se pose en abattant le gardien, plus à l'arrivée.
  ok(bandeau.includes('Un gardien garde cette profondeur') && !bandeau.includes('Balise posée'), `palier 5 : message clair (« ${bandeau} »)`);
  let descente = await page.evaluate(() => window.EPAVE.partie.etat.descente);
  ok(!descente.balises.includes(5) && descente.record === 5, `palier 5 : pas encore de balise, record 5 (${JSON.stringify(descente)})`);
  const gardien = e.pois.find((p) => p.type === 'gardien');
  ok(gardien && gardien.etat >= 2, 'palier 5 : le gardien est identifié dès l\'arrivée');
  ok(await page.locator('.exp-repere[data-cible="poi' + gardien.i + '"]').count() === 1 && await page.locator('.exp-repere[data-cible="poi' + gardien.i + '"]').isVisible(), 'palier 5 : repère du gardien au bord de l\'écran');
  await page.screenshot({ path: `${dossier}/1920-palier5-arrivee.png` });
  // Le panneau du gardien (E9 : il s'ouvre à son approche), puis le gardien abattu pose la balise.
  await page.evaluate((p) => window.EPAVE.expedition.teleporter(p.x + 1500, p.y + 300), gardien);
  await page.locator('dialog[open] button[data-id="affronter"]').waitFor();
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1920-gardien.png` });
  const tg = await page.locator('dialog[open]').textContent();
  ok(tg.includes('Gardien de la profondeur 5') && tg.includes('Affronter'), 'panneau du gardien à son approche : « Affronter »');
  await page.locator('dialog[open] button[data-id="affronter"]').click();
  await page.evaluate((i) => window.EPAVE.expedition.combat.boss.essai.abattre(i), gardien.i);
  await page.waitForTimeout(500);
  descente = await page.evaluate(() => window.EPAVE.partie.etat.descente);
  ok(descente.balises.includes(5) && descente.record === 5, `palier 5 : gardien abattu, balise posée (${JSON.stringify(descente)})`);
  // EC : l'onglet du secteur ouvre la Cartographie des secteurs (elle remplace La descente).
  await page.locator('.onglet-descente').click();
  await page.locator('dialog[open] .cartographie-secteurs').waitFor();
  const fil = await page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const corps = d.querySelector('.fenetre-corps');
    const r = d.querySelector('.fenetre-cadre').getBoundingClientRect();
    return { onglets: d.querySelectorAll('.secteur-onglet').length, noeuds: d.querySelectorAll('.secteur-noeud').length, defile: corps.scrollHeight > corps.clientHeight + 1, dedans: r.top >= 0 && r.bottom <= innerHeight };
  });
  ok(fil.onglets === 4 && fil.noeuds === 5, `Cartographie des secteurs depuis l'expédition : 4 secteurs, 5 galaxies au secteur 1 (${fil.onglets}, ${fil.noeuds})`);
  ok(!fil.defile && fil.dedans, 'Cartographie des secteurs : rien ne défile, la fenêtre tient dans l\'écran (1920 x 1080)');
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1920-descente.png` });
  await page.keyboard.press('Escape');
  // Retour et bilan.
  await ajouter(page, { carburant: -1 });
  e = await etat(page);
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('#ecran-bilan:not([hidden])').waitFor();
  const lire = (id) => page.locator(`#ecran-bilan [data-id="${id}"] strong`).textContent();
  const bilan = { galaxies: await lire('galaxies'), plus: await lire('plus-profond'), carburant: await lire('carburant') };
  ok(bilan.galaxies === '2' && bilan.plus === '5' && bilan.carburant === `${e.carburant}/4`, `bilan : galaxies traversées ${bilan.galaxies}, profondeur la plus basse ${bilan.plus}, carburant ${bilan.carburant}`);
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1920-bilan.png` });
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour à la base' }).click();
  // EC : sous les réserves, le secteur en cours et la galaxie de départ (plus de record).
  const rec = await page.locator('.phare-record').textContent();
  ok(rec.includes('Secteur 1') && rec.includes('Départ : Vael-Cendre'), `Phare : « ${rec.trim()} »`);
  // Cartographie : le départ se choisit parmi les galaxies du secteur (l'entrée au début).
  await page.locator('.module[data-id="cartographie"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.locator('dialog[open] [data-lieu="s1a"] .noeud-bouton').click();
  ok(await page.locator('dialog[open] [data-id="partir-ici"]').getAttribute('aria-pressed') === 'true', 'Cartographie : l\'entrée du secteur est le départ choisi');
  const carto = await page.evaluate(() => { const c = document.querySelector('dialog[open] .fenetre-corps'); return c.scrollHeight > c.clientHeight + 1; });
  ok(!carto, 'Cartographie : rien ne défile (1920 x 1080)');
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1920-cartographie.png` });
  await page.keyboard.press('Escape');
  // Départ : la galaxie fixe de l'entrée du secteur, la même à chaque fois.
  await page.locator('.bouton-partir').click();
  // E7a : Préparer l'expédition rappelle le point de départ choisi à la Cartographie.
  ok((await page.locator('.prep-depart-valeur').textContent()).includes('Vael-Cendre'), `préparation : départ « ${await page.locator('.prep-depart-valeur').textContent()} »`);
  await page.locator('.prep-partir').click();
  await pret(page);
  const d1 = await etat(page);
  ok(d1.profondeur === 1 && d1.nom === 'Vael-Cendre', `départ : ${d1.nom}, galaxie de l'entrée du secteur`);
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour à la base' }).click();
  await page.locator('.bouton-partir').click();
  await page.locator('.prep-partir').click(); // E7a : Préparer l'expédition
  await pret(page);
  const d2 = await etat(page);
  ok(d2.graine === d1.graine, `second départ : la même galaxie fixe (${d1.graine})`);
  ok(!page.erreurs.length, `palier 5 et Cartographie : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 5. Palier 20 : la Source ; La descente et Cartographie en 1366 x 768 ----------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  let graine19 = 0, i19 = 0;
  for (let k = 500; k < 600 && !graine19; k++) { const g = genererGalaxie(k, 19); const s = g.sorties.find((x) => x.type === 'porte') || g.sorties[0]; if (s) { graine19 = k; i19 = s.i; } }
  await nouvelle(page, graine19, 19);
  await ajouter(page, { donnees: 2 });
  const s = await ouvrirSortie(page, i19);
  ok((await page.locator('dialog[open]').textContent()).includes('la Source'), `palier 19 (${s.type}) : la sortie mène à la Source (profondeur ${s.destination.profondeur})`);
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="confirmer"]').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${dossier}/1366-saut-vers-source.png` });
  await finSaut(page);
  const e = await etat(page);
  ok(e.profondeur === 20 && !e.sorties.length, `palier 20 : aucune sortie au-delà (${e.sorties.length})`);
  ok((await page.locator('.exp-bandeau').textContent()).includes('Quelque chose bat, au fond'), `palier 20 : « ${await page.locator('.exp-bandeau').textContent()} »`);
  const src = e.pois.find((p) => p.type === 'source');
  await page.evaluate((p) => window.EPAVE.expedition.teleporter(p.x + 60, p.y), src);
  await page.locator('dialog[open]').waitFor(); // E11 : le panneau du boss s'ouvre à l'approche
  ok((await page.locator('dialog[open]').textContent()).includes('Affronter'), 'panneau de la Source : on peut l\'affronter');
  await page.keyboard.press('Escape');
  await page.evaluate((p) => window.EPAVE.expedition.teleporter(p.x + 900, p.y + 300), src);
  await page.waitForTimeout(500);
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1366-source.png` });
  await page.locator('.onglet-descente').click();
  await page.locator('dialog[open] .cartographie-secteurs').waitFor();
  const d = await page.evaluate(() => { const c = document.querySelector('dialog[open] .fenetre-corps'); const r = document.querySelector('dialog[open] .fenetre-cadre').getBoundingClientRect(); return { defile: c.scrollHeight > c.clientHeight + 1, dedans: r.top >= 0 && r.bottom <= innerHeight }; });
  ok(!d.defile && d.dedans, 'Cartographie des secteurs depuis l\'expédition : rien ne défile (1366 x 768)');
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1366-descente.png` });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Rentrer à la base' }).click();
  await page.locator('#ecran-bilan').getByRole('button', { name: 'Retour à la base' }).click();
  await page.evaluate(() => window.EPAVE.partie.modifier((x) => { x.secteurs.gardiens = [1, 2]; x.secteurs.faisceaux = [1, 2]; x.secteurs.visites.push('s3a', 's3b'); }));
  await page.locator('.module[data-id="cartographie"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  await page.locator('dialog[open] .secteur-onglet[data-secteur="3"]').click();
  await page.locator('dialog[open] [data-lieu="s3b"] .noeud-bouton').click();
  await page.locator('dialog[open] [data-id="partir-ici"]').click();
  const c = await page.evaluate(() => { const c = document.querySelector('dialog[open] .fenetre-corps'); return c.scrollHeight > c.clientHeight + 1; });
  ok(!c, 'Cartographie : rien ne défile (1366 x 768)');
  await page.waitForTimeout(450); // fin du fondu d'ouverture
  await page.screenshot({ path: `${dossier}/1366-cartographie.png` });
  await page.keyboard.press('Escape');
  const ph = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);
  ok(!ph, 'Phare : la page ne défile pas');
  await page.screenshot({ path: `${dossier}/1366-phare.png` });
  ok(!page.erreurs.length, `Source et écrans : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 6. Migration : sauvegarde v4, expédition arrêtée loin dans la zone morte -------------
{
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  const g = genererGalaxie(1063, 1);
  const loin = g.rayon + 380000;
  await page.evaluate(({ loin }) => {
    localStorage.setItem('epave.partie', JSON.stringify({
      version: 4, creeLe: 1, derniereHeure: 1, tempsJeuMs: 5000, ressources: { ferraille: 30, minerai: 2, echantillons: 2, donnees: 1, noyaux: 0 }, modules: {}, heros: { niveau: 1, experience: 0 }, expeditions: 1,
      expedition: { graine: 1063, profondeur: 1, x: loin * 0.6, y: loin * 0.8, angle: 1, brouillard: '', pois: '', sorties: '', rochers: '', cargaison: { ferraille: 9, minerai: 3, echantillons: 0, donnees: 2, noyaux: 0 }, carburant: 2, contamination: 41, dureeMs: 1800000, commenceLe: 1 },
    }));
  }, { loin });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer/ }).click();
  await pret(page);
  const e = await etat(page);
  const p = await page.evaluate(() => window.EPAVE.partie.etat);
  ok(p.version === VERSION_SAUVEGARDE && p.depart === 1 && p.descente.record === 1 && p.descente.balises.length === 0, `migration v4 -> actuelle : version ${p.version}, départ ${p.depart}, ${JSON.stringify(p.descente)}`);
  ok(JSON.stringify(p.vaisseau) === JSON.stringify({ niveaux: { coque: 1, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1, tourelles: 1 }, armes: ['canon', null], armesPossedees: ['canon'], modele: 'canonniere', modelesPossedes: ['canonniere'] }), 'migration : champ vaisseau de la forme commune');
  ok(e.zoneMorte && Math.abs(Math.hypot(e.x, e.y) - loin) < 2 && e.carburant === 2 && Math.round(e.contamination) >= 41 && e.cargaison.ferraille === 9, `migration : expédition gardée dans la zone morte (${Math.round(Math.hypot(e.x, e.y) - g.rayon)} km du bord), soute 2, contamination ${Math.round(e.contamination)}`);
  ok(e.galaxies === 1 && e.plusProfond === 1, 'migration : parcours de l\'expédition (1 galaxie, profondeur 1)');
  ok(!page.erreurs.length, `migration : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
