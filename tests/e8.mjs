// Essai de l'étape E8 « comme un vrai joueur » : node tests/e8.mjs [dossier-captures]
// Le héros : contrat (champs heros et consommables, statsHeros, source « heros » des
// modificateurs), Atelier (achat refusé puis acheté, fabrication, équipement, consommables,
// clics frénétiques, rien ne défile), XP gagnée en combat, au minage et en fouillant, niveau
// gagné, point dépensé depuis la fiche ouverte par la console, effet mesuré (bouclier du
// vaisseau, statistiques du héros), kit de réparation en vol, consommable trouvé, barre des
// compétences actives (recharge), migration d'une sauvegarde v7, zéro erreur console.
// PC seulement (1366 x 768 et 1920 x 1080). Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { VERSION_SAUVEGARDE } from './version.mjs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { EQUIPEMENT, CONSOMMABLES, XP } from '../data/heros.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8778;
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const VITRINE = 1063;
const prix = (id) => (EQUIPEMENT.find((o) => o.id === id) || CONSOMMABLES.find((o) => o.id === id));

async function ouvrir({ largeur = 1366, hauteur = 768 } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const etatPartie = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.EPAVE.partie.etat)));
const modifier = (page, fn, arg) => page.evaluate(([f, a]) => window.EPAVE.partie.modifier((e) => new Function('e', 'a', f)(e, a)), [fn, arg]);
const stats = (page) => page.evaluate(async () => (await import('./src/heros.js')).statsHeros(window.EPAVE.partie.etat));
const ecran = (page) => page.evaluate(() => window.EPAVE.ecrans.actuel);
const defilements = (page) => page.evaluate(() => {
  const r = [];
  for (const e of document.querySelectorAll('.ecran:not([hidden]), .ecran:not([hidden]) *, dialog[open], dialog[open] *')) {
    const s = getComputedStyle(e);
    if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(s.overflowY)) r.push(e.className || e.tagName);
    const b = e.getBoundingClientRect();
    if (b.width && (b.bottom > innerHeight + 1 || b.right > innerWidth + 1) && !e.closest('svg')) r.push(`hors écran : ${e.className || e.tagName}`);
  }
  return r;
});
// Textes coupés (hors noms et effets qu'on coupe exprès avec « … » et qui ont un title).
const textesTropPetits = (page) => page.evaluate(() => [...document.querySelectorAll('.ecran:not([hidden]) *, dialog[open] *')]
  .filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length)
  .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 15.9).map((e) => e.className || e.tagName));

// --- 1. Nouvelle partie : contrat ----------------------------------------------------------
for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  const nom = `${largeur}`;
  const { ctx, page } = await ouvrir({ largeur, hauteur });
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  let e = await etatPartie(page);
  ok(JSON.stringify(e.heros) === JSON.stringify({ niveau: 1, experience: 0, points: 0, voies: { combat: 0, technique: 0, psi: 0 }, equipement: { arme: 'pistolet', armure: 'combinaison', outil: 'pince', lampe: 'frontale' }, pvMax: 100, possedes: ['pistolet', 'combinaison', 'pince', 'frontale'] }),
    `${nom} : champ heros du contrat (${JSON.stringify(e.heros)})`);
  ok(JSON.stringify(e.consommables) === '{"stimpak":2,"batterie":1,"kit":1}', `${nom} : consommables à la base ${JSON.stringify(e.consommables)}`);
  const s0 = await stats(page);
  ok(JSON.stringify(s0) === '{"pvMax":100,"degats":10,"defense":0,"porteeLampe":4,"batteries":2,"vitesse":100}', `${nom} : statsHeros au départ ${JSON.stringify(s0)}`);
  const m0 = await page.evaluate(async () => (await import('./src/modificateurs.js')).modificateurs(window.EPAVE.partie.etat));
  ok(Object.keys(m0).length === 0, `${nom} : modificateurs vides au départ (${JSON.stringify(m0)})`);
  ok((await page.locator('.phare-heros').textContent()).includes('Kael · Niv. 1'), `${nom} : Phare, bouton du héros « ${await page.locator('.phare-heros').textContent()} »`);

  // --- 2. Atelier -------------------------------------------------------------------------
  await page.locator('.module[data-id="atelier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
  ok(await ecran(page) === 'atelier', `${nom} : Phare > Atelier : écran de l'Atelier`);
  ok(await page.locator('.at-emplacement').count() === 4 && await page.locator('.at-objet').count() === 16, `${nom} : 4 emplacements, 16 objets`);
  const armes = await page.evaluate(async () => { const l = [...document.querySelectorAll('.at-arme-image')]; await Promise.all(l.map((i) => i.decode().catch(() => {}))); const P = document.querySelector('.at-emplacements').parentElement; return { n: l.filter((i) => i.naturalWidth === 640).length, tir: new Set([...document.querySelectorAll('.at-arme-tir')].map((t) => t.textContent)).size, tient: P.scrollHeight <= P.clientHeight + 1 }; });
  ok(armes.n === 4 && armes.tir === 4, `${nom} : chaque arme se voit et dit ce qu'elle fait (${armes.n} images, ${armes.tir} façons de tirer)`);
  if (largeur >= 1280) ok(armes.tient, `${nom} : tout l'équipement tient à l'écran`);
  ok((await defilements(page)).length === 0, `${nom} : Atelier, rien ne défile ni ne déborde ${JSON.stringify(await defilements(page))}`);
  ok((await textesTropPetits(page)).length === 0, `${nom} : textes de 16 px au moins ${JSON.stringify(await textesTropPetits(page))}`);
  // Achat refusé : 25 ferraille, le gilet en coûte 35.
  const avant = (await etatPartie(page)).ressources.ferraille;
  await page.locator('.at-bouton[data-objet="gilet"]').click();
  const refus = await page.locator('.at-objet[data-id="gilet"] .at-refus').textContent();
  ok(/il manque 10 ferraille\.$/.test(refus), `${nom} : achat refusé, message clair « ${refus} »`);
  ok((await etatPartie(page)).ressources.ferraille === avant && !(await etatPartie(page)).heros.possedes.includes('gilet'), `${nom} : refus, rien n'est retiré`);
  // Ressources données (sauvegarde modifiée), achat du gilet : équipé, payé, effet.
  await modifier(page, 'Object.assign(e.ressources, a)', { ferraille: 400, minerai: 150, echantillons: 40 });
  await page.locator('.at-objet[data-id="gilet"]').hover();
  const apercu = await page.locator('.hr-stats dd[data-stat="defense"]').textContent();
  ok(/0\s*→\s*3/.test(apercu), `${nom} : désigner le gilet montre la défense « ${apercu.trim()} »`);
  if (nom === '1366') await page.screenshot({ path: `${dossier}/${nom}-atelier-apercu.png` });
  await page.locator('.at-bouton[data-objet="gilet"]').click();
  e = await etatPartie(page);
  ok(e.heros.equipement.armure === 'gilet' && e.ressources.ferraille === 400 - prix('gilet').prix.ferraille, `${nom} : gilet acheté et équipé (ferraille ${e.ressources.ferraille})`);
  const s1 = await stats(page);
  ok(s1.defense === 3 && s1.pvMax === 110 && e.heros.pvMax === 110, `${nom} : effet sur statsHeros : défense ${s1.defense}, PV ${s1.pvMax} (heros.pvMax ${e.heros.pvMax})`);
  // Fabrication : découpeuse plasma (ferraille, minerai, échantillons).
  await page.locator('.at-bouton[data-objet="decoupeuse"]').click();
  e = await etatPartie(page);
  const f = prix('decoupeuse').fabrication;
  ok(e.heros.equipement.arme === 'decoupeuse' && e.ressources.minerai === 150 - f.minerai && e.ressources.echantillons === 40 - f.echantillons, `${nom} : découpeuse fabriquée et équipée`);
  ok((await stats(page)).degats === 24, `${nom} : dégâts du héros 10 → ${(await stats(page)).degats}`);
  // Rééquiper le pistolet (possédé) puis la découpeuse.
  await page.locator('.at-objet[data-id="pistolet"] .at-bouton').click();
  ok((await etatPartie(page)).heros.equipement.arme === 'pistolet', `${nom} : pistolet rééquipé (gratuit)`);
  await page.locator('.at-objet[data-id="decoupeuse"] .at-bouton').click();
  // Lampe : la portée et les batteries de l'abordage.
  await page.locator('.at-bouton[data-objet="torche"]').click();
  const s2 = await stats(page);
  ok(s2.porteeLampe === 6 && s2.batteries === 3, `${nom} : torche : lampe ${s2.porteeLampe} m, ${s2.batteries} batteries`);
  // Clics frénétiques sur un objet déjà acheté : aucun double paiement.
  const f0 = (await etatPartie(page)).ressources.ferraille;
  await page.locator('.at-bouton[data-objet="cloueur"]').click({ clickCount: 6 }).catch(() => {});
  for (let k = 0; k < 5; k++) await page.locator('.at-objet[data-id="cloueur"] button').click({ timeout: 300 }).catch(() => {});
  const f1 = (await etatPartie(page)).ressources.ferraille;
  ok(f0 - f1 === prix('cloueur').prix.ferraille, `${nom} : clics frénétiques : cloueur payé une seule fois (${f0 - f1} ferraille)`);

  // --- 3. Consommables : stimpak fabriqué, stock plafonné --------------------------------
  await page.locator('#at-onglet-consommables').click();
  ok((await defilements(page)).length === 0, `${nom} : onglet Consommables sans défilement`);
  const r0 = (await etatPartie(page)).ressources;
  await page.locator('[data-fabriquer="stimpak"]').click();
  e = await etatPartie(page);
  ok(e.consommables.stimpak === 3 && e.ressources.ferraille === r0.ferraille - prix('stimpak').fabrication.ferraille && e.ressources.echantillons === r0.echantillons - prix('stimpak').fabrication.echantillons,
    `${nom} : stimpak fabriqué (3 en stock, ressources retirées)`);
  ok((await page.locator('[data-stock="stimpak"]').textContent()) === 'En stock : 3/9', `${nom} : stock affiché « ${await page.locator('[data-stock="stimpak"]').textContent()} »`);
  for (let k = 0; k < 12; k++) await page.locator('[data-fabriquer="stimpak"]').click({ timeout: 300 }).catch(() => {});
  e = await etatPartie(page);
  ok(e.consommables.stimpak === 9 && await page.locator('[data-fabriquer="stimpak"]').isDisabled(), `${nom} : clics frénétiques : stock plafonné à 9, bouton grisé`);
  ok(await page.evaluate(async () => { const { ecrans } = await import('./src/ecrans.js'); for (let i = 1; i < 6; i++) ecrans.message(`Essai (${i} en stock).`); const z = document.getElementById('annonces'), n = z.children.length, t = z.lastElementChild.textContent, r = n <= 3 && t === 'Essai (5 en stock).' && [...z.children].filter((e) => /Essai/.test(e.textContent)).length === 1; z.lastElementChild.remove(); return r; }), `${nom} : les messages se remplacent au lieu de s'empiler`);
  if (nom === '1366') await page.screenshot({ path: `${dossier}/${nom}-atelier-consommables.png` });
  // Kit refusé faute de minerai.
  await modifier(page, 'e.ressources.minerai = 0');
  await page.locator('[data-fabriquer="kit"]').click();
  ok((await page.locator('.at-conso[data-id="kit"] .ch-refus').textContent()).includes('il manque 8 minerai'), `${nom} : kit refusé : « ${await page.locator('.at-conso[data-id="kit"] .ch-refus').textContent()} »`);
  await modifier(page, 'e.ressources.minerai = 60');

  // --- 4. Compétences : point dépensé, effet mesuré ---------------------------------------
  await page.locator('#at-onglet-competences').click();
  ok(await page.locator('.hr-investir[data-voie="combat"]').isDisabled(), `${nom} : niveau 1, aucun point : bouton grisé`);
  await page.screenshot({ path: `${dossier}/${nom}-atelier.png` });
  await page.locator('#at-onglet-equipement').click();
  await page.screenshot({ path: `${dossier}/${nom}-atelier-equipement.png` });
  ok(page.erreurs.length === 0, `${nom} : Atelier, zéro erreur console ${page.erreurs.join(' | ')}`);

  // --- 5. Expédition : XP en combat, niveau gagné, fiche, point, effet --------------------
  await page.keyboard.press('Escape');
  ok(await ecran(page) === 'phare', `${nom} : Échap : retour à la base`);
  await modifier(page, 'e.heros.experience = 50');
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
  await page.evaluate(() => { const x = window.EPAVE.expedition; x.fluiditeAuto = false; x.revelerTout(); x.combat.essai.invulnerable = 60; });
  ok((await page.locator('.info-metier').textContent()) === 'Récupérateur · Niveau 1' && await page.locator('.hr-xp-console').count() === 1, `${nom} : console : niveau et barre d'XP`);
  ok((await page.locator('.hr-kit-n').textContent()) === '1', `${nom} : kit de réparation emporté (1)`);
  const essaim = await page.evaluate(() => { const x = window.EPAVE.expedition; const e = x.etat; return x.combat.essai.ajouter('rejeton', e.x + 380, e.y - 120, 4, true); });
  await page.waitForFunction((ids) => !window.EPAVE.expedition.etat.combat.ennemis.some((q) => ids.includes(q.id)), essaim, { timeout: 20000 }).catch(() => {});
  e = await etatPartie(page);
  ok(e.heros.niveau === 2 && e.heros.points === 1, `${nom} : 4 Rejetons abattus (+${4 * XP.rejeton} XP) : niveau ${e.heros.niveau}, ${e.heros.points} point`);
  ok((await page.locator('.exp-journal').textContent()).includes('Kael passe au niveau 2'), `${nom} : journal : « Kael passe au niveau 2 »`);
  ok((await page.locator('.info-metier').textContent()) === 'Récupérateur · Niveau 2', `${nom} : console : niveau 2`);
  // Fiche ouverte depuis la console (portrait).
  await page.locator('.console-portrait').click();
  ok(await page.locator('dialog[open].fenetre-heros').count() === 1, `${nom} : portrait de la console : fiche du héros`);
  ok((await defilements(page)).length === 0, `${nom} : fiche sans défilement ${JSON.stringify(await defilements(page))}`);
  ok((await textesTropPetits(page)).length === 0, `${nom} : fiche, textes de 16 px au moins ${JSON.stringify(await textesTropPetits(page))}`);
  const bouclier0 = (await page.evaluate(() => window.EPAVE.expedition.etat.combat.max)).bouclier;
  await page.locator('dialog[open] .hr-investir[data-voie="technique"]').click();
  for (let k = 0; k < 4; k++) await page.locator('dialog[open] .hr-investir[data-voie="technique"]').click({ timeout: 300 }).catch(() => {});
  e = await etatPartie(page);
  ok(e.heros.voies.technique === 1 && e.heros.points === 0, `${nom} : point dépensé en Technique (rang ${e.heros.voies.technique}), clics frénétiques sans effet`);
  // Rang 2 : Ingénieur, bouclier +10 % : effet mesuré sur le vaisseau.
  await modifier(page, 'e.heros.niveau = 3; e.heros.points = 1');
  await page.locator('dialog[open] .hr-investir[data-voie="technique"]').click();
  await page.waitForTimeout(100);
  const max1 = await page.evaluate(() => window.EPAVE.expedition.etat.combat.max);
  ok(bouclier0 === 50 && max1.bouclier === 55, `${nom} : Ingénieur (bouclier +10 %) : bouclier max ${bouclier0} → ${max1.bouclier}`);
  ok((await page.locator('dialog[open] .hr-comp[data-comp="ingenieur"]').getAttribute('class')).includes('hr-acquise'), `${nom} : la compétence s'allume dans la fiche`);
  ok(await page.evaluate(async () => { const i = document.querySelector('dialog[open] .hr-arme-image'); await i.decode(); const r = i.getBoundingClientRect(), c = document.querySelector('dialog[open] .fenetre-corps'); return r.height > 30 && c.scrollWidth <= c.clientWidth + 1; }), `${nom} : l'arme portée se voit sur la fiche`);
  await page.screenshot({ path: `${dossier}/${nom}-fiche.png` });
  await page.keyboard.press('Escape');

  // --- 6. Kit de réparation en vol --------------------------------------------------------
  await page.evaluate(() => { const c = window.EPAVE.expedition.combat; c.essai.invulnerable = 0; c.essai.blesser(c.bouclier + 50); c.essai.invulnerable = 60; });
  const coque0 = (await page.evaluate(() => window.EPAVE.expedition.etat.combat)).coque;
  await page.locator('.hr-kit').click();
  const coque1 = (await page.evaluate(() => window.EPAVE.expedition.etat.combat)).coque;
  ok(Math.round(coque1 - coque0) === 30 && (await etatPartie(page)).consommables.kit === 0, `${nom} : kit utilisé : coque ${Math.round(coque0)} → ${Math.round(coque1)}, plus de kit`);
  await page.locator('.hr-kit').click();
  ok((await page.locator('.exp-journal').textContent()).includes('Plus de kit'), `${nom} : sans kit : message clair`);

  // --- 7. Fouille : XP et consommable trouvé ------------------------------------------------
  const planetes = (await page.evaluate(() => window.EPAVE.expedition.etat.pois)).filter((p) => p.type === 'planete');
  let trouve = false, xpFouille = false;
  for (const pl of planetes.slice(0, 10)) {
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.combat.essai.vider(); x.teleporter(p.x + 40, p.y); x.identifierPres(300); }, pl);
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyE');
    if (!(await page.locator('dialog[open]').getByRole('button', { name: /Fouiller/ }).count())) { await page.keyboard.press('Escape'); continue; }
    const h0 = await etatPartie(page);
    await page.locator('dialog[open]').getByRole('button', { name: /Fouiller/ }).click();
    const h1 = await etatPartie(page);
    const gain = (h1.heros.niveau - h0.heros.niveau) * 1000 + h1.heros.experience - h0.heros.experience;
    if (gain > 0) xpFouille = true;
    const total = (c) => Object.values(c.consommables).reduce((a, b) => a + b, 0);
    if (total(h1) > total(h0)) { trouve = true; ok((await page.locator('.exp-journal').textContent()).includes('Trouvé'), `${nom} : planète ${pl.i} : consommable trouvé, journal « Trouvé : … »`); }
    await page.keyboard.press('Escape');
    if (trouve) break;
  }
  ok(xpFouille, `${nom} : sonder une planète donne de l'XP`);
  ok(trouve, `${nom} : un consommable trouvé en fouillant`);
  // Minage : XP du minerai (laser).
  const xm0 = await etatPartie(page);
  await page.evaluate(() => { const x = window.EPAVE.expedition; x.combat.essai.vider(); });
  const avantMinage = (await etatPartie(page)).heros;
  await page.evaluate(() => { const v = window.EPAVE.partie.etat.vaisseau; v.armesPossedees = ['canon', 'laser']; v.armes = ['canon', 'laser']; });
  const champ = await page.evaluate(() => {
    const x = window.EPAVE.expedition; const e = x.etat;
    for (let r = 0; r < 40000; r += 400) for (let a = 0; a < 6.28; a += 0.5) {
      const px = e.x + Math.cos(a) * r, py = e.y + Math.sin(a) * r;
      if (x.rendu.rocherProche(px, py, 300, 5)) return { x: px, y: py };
    }
    return null;
  });
  if (champ) {
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x, p.y); x.basculerTir(); }, champ);
    await page.waitForFunction((m) => window.EPAVE.expedition.etat.cargaison.minerai > m, xm0.expedition.cargaison.minerai, { timeout: 20000 }).catch(() => {});
    const apres = (await etatPartie(page)).heros;
    ok(apres.niveau * 1e5 + apres.experience > avantMinage.niveau * 1e5 + avantMinage.experience, `${nom} : minage : XP gagnée (${avantMinage.experience} → ${apres.experience})`);
    await page.evaluate(() => window.EPAVE.expedition.basculerTir());
  } else ok(false, `${nom} : aucun champ de rochers trouvé`);
  await page.screenshot({ path: `${dossier}/${nom}-expedition-heros.png` });
  ok(page.erreurs.length === 0, `${nom} : zéro erreur console ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 8. Barre des compétences actives (abordage, E5) ------------------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await modifier(page, 'e.heros.niveau = 4; e.heros.voies.combat = 3; e.heros.points = 0');
  const r = await page.evaluate(async () => {
    const { creerBarreActives } = await import('./src/barreActives.js');
    let utilisees = 0;
    const b = creerBarreActives({ etat: () => window.EPAVE.partie.etat, surUtilisation: () => { utilisees++; } });
    document.body.append(b.element);
    b.element.style.cssText = 'position:fixed;left:20px;top:20px;z-index:99';
    b.maj(0);
    const bouton = b.element.querySelector('[data-active="ruee"]');
    bouton.click(); bouton.click(); bouton.click();
    const pendant = { utilisees, bonus: b.bonus(1), reste: bouton.textContent };
    b.maj(10);
    const apres = { bonus: b.bonus(10), reste: b.element.querySelector('.hr-active-reste').textContent };
    b.maj(18.1);
    bouton.click();
    const fin = { utilisees, ids: b.ids };
    b.element.remove();
    return { pendant, apres, fin };
  });
  ok(r.fin.ids.join() === 'ruee', `actives : la Ruée (Combat rang 3) a son bouton (${r.fin.ids})`);
  ok(r.pendant.utilisees === 1 && r.pendant.bonus.degatsHeros === 60, `actives : utilisée une fois malgré trois clics, dégâts +${r.pendant.bonus.degatsHeros} % pendant l'effet`);
  ok(Object.keys(r.apres.bonus).length === 0 && r.apres.reste === '8', `actives : effet fini, recharge affichée (${r.apres.reste} s)`);
  ok(r.fin.utilisees === 2, 'actives : de nouveau prête après la recharge');
  ok(page.erreurs.length === 0, `actives : zéro erreur console ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 9. Migration d'une sauvegarde v7 (E7a) -------------------------------------------------
{
  const { ctx, page } = await ouvrir();
  await page.evaluate(() => {
    localStorage.setItem('epave.partie', JSON.stringify({ version: 7, creeLe: 1, derniereHeure: 1, tempsJeuMs: 5000, ressources: { ferraille: 30, minerai: 2, echantillons: 2, donnees: 1, noyaux: 0 },
      modules: {}, heros: { niveau: 3, experience: 12 }, expeditions: 4, expedition: null, depart: 1, descente: { record: 2, balises: [] },
      vaisseau: { niveaux: { coque: 2, bouclier: 1, radar: 1, scanner: 1, soute: 1, moteurs: 1 }, armes: ['canon', null], armesPossedees: ['canon'] } }));
  });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  const e = await etatPartie(page);
  ok(e.version === VERSION_SAUVEGARDE && e.heros.niveau === 3 && e.heros.experience === 12 && e.heros.points === 2 && e.heros.equipement.arme === 'pistolet' && e.heros.voies.combat === 0,
    `v7 migrée en v${e.version} : niveau ${e.heros.niveau} gardé, ${e.heros.points} points à dépenser, équipement de départ`);
  ok(JSON.stringify(e.consommables) === '{"stimpak":2,"batterie":1,"kit":1}' && e.vaisseau.niveaux.coque === 2, 'v7 migrée : consommables de départ, vaisseau gardé');
  ok((await page.locator('.phare-heros').textContent()).includes('2 pts'), `Phare : points à dépenser signalés « ${await page.locator('.phare-heros').textContent()} »`);
  ok(page.erreurs.length === 0, `migration : zéro erreur console ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();
console.log(echecs ? `\n${echecs} échec(s).` : '\nTout est bon.');
process.exit(echecs ? 1 : 0);
