// Essai de l'étape EG (graphismes) : node tests/eg.mjs [dossier] [--logiciel] [--sans-perf]
// Joue une partie comme un joueur et photographie chaque écran en 1920 x 1080 : titre, Phare,
// Chantier, préparation, exploration, minage, combat contre un essaim, nid, abordage, nid-mère,
// saut, bilan, Baie, crise, choix de greffe, fiche du héros, Atelier. Puis mesure la fluidité
// (premier cran, halo compris : la qualité Haute) en combat avec 30 ennemis, en 1920 x 1080 et
// 1366 x 768. Par défaut, Chromium dessine avec la vraie carte graphique (ANGLE Direct3D 11) :
// les images par seconde sont celles d'un joueur. --logiciel : WebGL logiciel des autres essais.
// Compte les échecs (erreurs de console comprises) et ne s'arrête pas au premier.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dossier = process.argv.slice(2).find((a) => !a.startsWith('--')) || 'captures/eg';
const logiciel = process.argv.includes('--logiciel');
const sansPerf = process.argv.includes('--sans-perf');
mkdirSync(dossier, { recursive: true });
const PORT = 8791;
const serveur = await demarrerServeur(PORT);
const ADRESSE = `http://localhost:${PORT}/`;
const GRAINE = 1063;
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; return cond; };
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels|Automatic fallback to software WebGL/.test(t);

// Navigateur : vraie carte graphique, ou celui des autres essais (SwiftShader).
async function navigateurEG() {
  if (logiciel) return lancerNavigateur();
  const n = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-frame-rate-limit=false'] });
  const nouveau = n.newContext.bind(n);
  n.newContext = async ({ greffes = false, ...o } = {}) => {
    const ctx = await nouveau(o);
    if (!greffes) await ctx.addInitScript(() => { try { localStorage.setItem('epave.greffes-manuel', '1'); } catch { /* */ } });
    await ctx.addInitScript(() => { try { localStorage.setItem('epave.avis-rendu', '1'); } catch { /* */ } });
    return ctx;
  };
  return n;
}
const navigateur = await navigateurEG();

async function ouvrir(largeur = 1920, hauteur = 1080, { greffes = false, options = {} } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, greffes });
  await ctx.addInitScript((o) => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, son: false, ...o })); } }, options);
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
const photo = async (page, nom, attente = 400) => { await page.waitForTimeout(attente); await page.screenshot({ path: `${dossier}/${nom}.png` }); console.log(`     capture ${nom}`); };
const ex = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const teleporter = (page, x, y) => page.evaluate(({ x, y }) => window.EPAVE.expedition.teleporter(x, y), { x, y });
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 30, n), Math.round(s * 30));
const invulnerable = (page) => page.evaluate(() => { window.EPAVE.expedition.combat.essai.invulnerable = 1e9; });
const ajouter = (page, type, dx, dy, n) => page.evaluate(({ type, dx, dy, n }) => {
  const x = window.EPAVE.expedition; const e = x.etat; return x.combat.essai.ajouter(type, e.x + dx, e.y + dy, n, true);
}, { type, dx, dy, n });
const fermerTout = async (page) => { for (let k = 0; k < 3 && await page.locator('dialog.fenetre-greffes[open] .greffe-carte').count(); k++) { await page.locator('dialog.fenetre-greffes[open] .greffe-carte').first().click(); await page.waitForTimeout(200); } for (let k = 0; k < 6 && await page.locator('dialog[open]').count(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); } };
// Attend que le vaisseau soit près de l'objet id (etat.proche). Une fenêtre qui s'ouvre toute
// seule entre-temps (choix de greffe différé, crise tirée par le temps de jeu) met le jeu en
// pause et proche ne bougerait plus : on la ferme et on continue d'attendre.
async function attendreProche(page, id, ms = 15000) {
  for (let t = 0; t < ms; t += 250) {
    if (await page.evaluate((id) => window.EPAVE.expedition.etat.proche === id, id)) return;
    if (await page.locator('dialog[open]').count()) await fermerTout(page);
    await page.waitForTimeout(250);
  }
  throw new Error(`proche : ${id} attendu, ${await page.evaluate(() => window.EPAVE.expedition.etat.proche)} trouvé`);
}
// Ouvre le panneau de l'objet proche (touche E) jusqu'à voir le bouton data-id, en fermant
// une fenêtre surprise ouverte à sa place (greffe, crise).
async function ouvrirPanneau(page, id, ms = 15000) {
  const bouton = page.locator(`dialog[open] button[data-id="${id}"]`);
  for (let t = 0; t < ms; t += 400) {
    if (await bouton.count()) return;
    if (await page.locator('dialog[open]').count()) await fermerTout(page);
    else await page.keyboard.press('KeyE');
    await page.waitForTimeout(400);
  }
  throw new Error(`panneau : bouton ${id} introuvable`);
}
// --etapes=phare,exploration,... : ne joue que ces étapes (essais rapides pendant le travail).
const filtre = process.argv.find((a) => a.startsWith('--etapes='))?.slice(9).split(',');
async function etape(nom, fn) {
  if (filtre && !filtre.some((f) => nom.includes(f))) return;
  try { await fn(); } catch (e) { ok(false, `${nom} : ${e.message.split('\n')[0]}`); }
}

// --- 1. Partie jouée et captures (1920 x 1080) ------------------------------------------------
{
  const { ctx, page } = await ouvrir(1920, 1080, { greffes: true });
  await etape('titre', async () => { await photo(page, '01-titre', 1500); });
  await etape('phare', async () => {
    await page.getByRole('button', { name: 'Nouvelle partie' }).click();
    await page.evaluate(() => window.EPAVE.partie.modifier((e) => { Object.assign(e.ressources, { ferraille: 260, minerai: 120, echantillons: 30, donnees: 12, noyaux: 2 }); }));
    await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
    await photo(page, '02-phare', 1200);
  });
  await etape('fiche du héros', async () => {
    await page.locator('#ecran-phare .phare-heros, #ecran-phare [data-id="heros"], #ecran-phare button:has-text("Kael")').first().click();
    await page.waitForSelector('dialog[open]');
    await photo(page, '03-fiche-heros', 1200);
    await fermerTout(page);
  });
  await etape('chantier', async () => {
    await page.locator('#ecran-phare .module[data-id="chantier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
    await photo(page, '04-chantier', 1500);
    await page.locator('#ch-onglet-armement').click();
    const b = page.locator('.ch-arme[data-id="laser"] button[data-arme="laser"]');
    if (await b.count()) await b.click();
    await photo(page, '05-chantier-armement', 600);
    await page.locator('#ecran-chantier .ch-retour').click();
  });
  await etape('atelier', async () => {
    await page.locator('#ecran-phare .module[data-id="atelier"]').click(); if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click();
    await photo(page, '06-atelier', 1500);
    await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  });
  await etape('baie', async () => {
    await page.locator('.base-terrain:visible').first().click(); // pas encore bâtie : on choisit un terrain
    await page.waitForSelector('.base-panneau');
    await photo(page, '07a-baie-construire', 500);
    await fermerTout(page);
    await page.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.modules.baie.construit = true; }); window.EPAVE.ecrans.afficher('baie'); });
    await page.waitForTimeout(600);
    const eng = page.locator('#ecran-baie button', { hasText: 'Engager' });
    if (await eng.count()) await eng.first().click();
    await photo(page, '07-baie', 1200);
    await page.evaluate(() => window.EPAVE.ecrans.afficher('phare'));
  });
  await etape('préparation', async () => {
    await fermerTout(page);
    await page.evaluate(() => window.EPAVE.ecrans.afficher('preparation'));
    await photo(page, '08-preparation', 1800);
  });
  await etape('exploration', async () => {
    await page.evaluate((g) => { window.EPAVE.partie.modifier((e) => { e.expeditions += 1; }); window.EPAVE.partir(g); }, GRAINE);
    await pret(page);
    await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
    await invulnerable(page);
    await page.evaluate(() => {
      const x = window.EPAVE.expedition; const e = x.etat;
      const tn = e.sorties.find((s) => s.type === 'troudenoir') || e.sorties[0];
      const d = (p) => Math.hypot(p.x - tn.x, p.y - tn.y);
      const ep = e.pois.filter((p) => p.type === 'epave').sort((a, b) => d(a) - d(b))[0];
      const pl = e.pois.filter((p) => p.type === 'planete').sort((a, b) => d(a) - d(b))[0];
      x.teleporter((tn.x + ep.x + pl.x) / 3, (tn.y + ep.y + pl.y) / 3 + 120);
      x.revelerTout(); x.identifierPres(5000);
    });
    await photo(page, '09-exploration', 2500);
    // Plus près d'une épave (matières, lampes).
    await page.evaluate(() => {
      const x = window.EPAVE.expedition; const e = x.etat;
      const ep = e.pois.filter((p) => p.type === 'epave').sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
      x.teleporter(ep.x + 520, ep.y + 260); x.identifierPres(3000);
    });
    await fermerTout(page);
    for (let k = 0; k < 2; k++) await page.keyboard.press('KeyR');
    await photo(page, '10-epave-proche', 2000);
    for (let k = 0; k < 2; k++) await page.keyboard.press('KeyT');
  });
  await etape('boost et distorsion', async () => {
    await page.keyboard.down('ArrowRight'); await page.keyboard.down('ShiftLeft');
    await photo(page, '11-boost', 900);
    await page.keyboard.up('ShiftLeft'); await page.keyboard.up('ArrowRight');
    await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
    await page.waitForFunction(() => window.EPAVE.expedition.etat.distorsion === 'active', null, { timeout: 15000 }).catch(() => {});
    await photo(page, '12-distorsion', 900);
    await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
    await page.waitForTimeout(800);
  });
  await etape('minage', async () => {
    const champ = await page.evaluate(() => {
      const x = window.EPAVE.expedition; const e = x.etat;
      for (let r = 0; r < 30000; r += 400) for (let a = 0; a < 6.28; a += 0.4) {
        const px = e.x + Math.cos(a) * r, py = e.y + Math.sin(a) * r;
        if (x.rendu.rocherProche(px, py, 300, 8)) return { x: px, y: py };
      }
      return null;
    });
    await page.evaluate(() => { const v = window.EPAVE.partie.etat.vaisseau; if (!v.armesPossedees.includes('laser')) v.armesPossedees.push('laser'); v.armes = ['canon', 'laser']; });
    await teleporter(page, champ.x - 250, champ.y);
    await page.keyboard.press('KeyG');
    await page.waitForTimeout(2600);
    await photo(page, '13-minage', 0);
    await page.waitForTimeout(1500);
    await photo(page, '13b-minage-eclat', 0);
    await page.keyboard.press('KeyG');
  });
  await etape('combat essaim', async () => {
    await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
    await ajouter(page, 'rejeton', 380, -80, 7);
    await ajouter(page, 'sentinelle', -420, 160, 1);
    await page.waitForTimeout(2200);
    await photo(page, '14-combat-essaim', 0);
    await page.waitForTimeout(1400);
    await photo(page, '14b-combat-explosions', 0);
  });
  await etape('nid', async () => {
    await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
    const e0 = await ex(page);
    const nid = e0.pois.filter((p) => p.type === 'nid').sort((a, b) => Math.hypot(a.x - e0.x, a.y - e0.y) - Math.hypot(b.x - e0.x, b.y - e0.y))[0];
    await teleporter(page, nid.x + 520, nid.y + 120);
    await page.evaluate(() => window.EPAVE.expedition.identifierPres(2000));
    await fermerTout(page);
    await page.evaluate((i) => window.EPAVE.expedition.combat.attaquerNid(i), nid.i);
    if (!(await page.evaluate(() => document.querySelector('.cmd-bouton[data-id=tir]')?.getAttribute('aria-pressed') === 'true'))) await page.keyboard.press('KeyG');
    await page.waitForTimeout(2500);
    await photo(page, '15-nid', 0);
    // Nid presque mort, puis détruit (explosion).
    for (let k = 0; k < 120; k++) {
      const fini = await page.evaluate((i) => { const x = window.EPAVE.expedition; x.combat.essai.vider(); x.simuler(1 / 30, 15); return Boolean(x.combat.etatNid(i)?.detruit); }, nid.i);
      if (fini) break;
    }
    await photo(page, '15b-nid-detruit', 250);
  });
  await etape('greffe', async () => {
    await page.evaluate(() => { const g = window.EPAVE.expedition.greffes; g.offrir('nid'); });
    await page.evaluate(() => window.EPAVE.expedition.greffes.ouvrir());
    await page.waitForSelector('dialog.fenetre-greffes[open]', { timeout: 5000 });
    await photo(page, '16-greffes', 900);
    await page.keyboard.press('1');
    await page.waitForTimeout(400);
    await fermerTout(page);
  });
  await etape('abordage', async () => {
    await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
    const e = await ex(page);
    const p = e.pois.filter((q) => q.type === 'epave').sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
    await fermerTout(page);
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 60, p.y); x.identifierPres(500); x.combat.essai.vider(); }, p);
    await attendreProche(page, `poi${p.i}`);
    await page.waitForTimeout(300);
    await ouvrirPanneau(page, 'aborder');
    await photo(page, '17-panneau-epave', 500);
    await page.locator('dialog[open] button[data-id="aborder"]').click();
    await page.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 60000 });
    await photo(page, '18-abordage', 1500);
    // Le héros va dans la salle voisine (combat ou fouille).
    await page.evaluate(() => { const a = window.EPAVE.abordage; const sas = a.epave.sas; const voisins = a.epave.segments.filter((s) => s.pont === a.epave.segments[sas].pont && Math.abs(s.i - sas) <= 2 && s.i !== sas); if (voisins[0]) a.ab.aller(voisins[0].i); });
    await page.waitForTimeout(3500);
    await photo(page, '18b-abordage-salle', 0);
    // Sortie par le sas (comme le bouton) : le héros revient au sas, puis le rapport s'ouvre.
    await page.evaluate(() => { const a = window.EPAVE.abordage; a.ab.vider?.(); a.ab.sortir(); });
    await page.waitForSelector('dialog.fenetre-abordage[open]', { timeout: 30000 }).catch(() => {});
    await fermerTout(page);
    await page.evaluate(() => window.EPAVE.ecrans.actuel !== 'expedition' && window.EPAVE.ecrans.afficher('expedition'));
    await pret(page);
  });
  await etape('crise', async () => {
    // Une crise tirée plus tôt par le temps de jeu (fenêtre déjà fermée) empêcherait la nôtre.
    await fermerTout(page); // une fenêtre ouverte met le jeu en pause : la crise ne viendrait pas
    await page.evaluate(() => { window.EPAVE.partie.etat.crise.active = null; });
    await page.evaluate(() => { window.EPAVE.partie.modifier((e) => { e.expeditions = Math.max(3, e.expeditions); e.tempsJeuMs = 40 * 60000; }); window.EPAVE.partie.etat.expedition.contamination = 60; });
    await simuler(page, 1.5);
    await page.waitForSelector('dialog.fenetre-crise[open]', { timeout: 6000 });
    await photo(page, '19-crise', 900);
    await fermerTout(page);
  });
  await etape('saut', async () => {
    await fermerTout(page);
    const e = await ex(page);
    const s = e.sorties.find((q) => q.type === 'troudenoir') || e.sorties[0];
    // Lever la crise de l'étape précédente : sans baisser aussi la contamination (montée à 60
    // pour la provoquer), la Nécrose (seuil 55) revient au pas suivant et bloque le saut.
    await page.evaluate(() => { const e = window.EPAVE.partie.etat; e.crise.active = null; e.expedition.contamination = 0; });
    await page.evaluate((s) => { const x = window.EPAVE.expedition; x.teleporter(s.x + 95, s.y); x.identifierPres(400); }, s);
    await attendreProche(page, `sortie${s.i}`);
    await ouvrirPanneau(page, 'sauter');
    await photo(page, '20-panneau-sortie', 300);
    await page.locator('dialog[open] button[data-id="sauter"]').click();
    const conf = page.locator('dialog[open] .bouton-principal');
    if (await conf.count()) await conf.first().click();
    await page.waitForTimeout(1300);
    await photo(page, '21-saut', 0);
    await page.waitForFunction(() => !window.EPAVE.expedition.enSaut, null, { timeout: 20000 });
    await photo(page, '22-arrivee', 1500);
  });
  await etape('nid-mère', async () => {
    await fermerTout(page);
    const b = (await ex(page)).boss.find((q) => q.type === 'nidmere');
    await page.evaluate((b) => { const x = window.EPAVE.expedition; x.teleporter(b.x + b.rayon + 1500, b.y + 200); x.identifierPres(3000); }, b);
    await page.waitForSelector('dialog[open] button[data-id="affronter"]', { timeout: 8000 }).catch(async () => {
      await fermerTout(page); await page.keyboard.press('KeyE');
      await page.waitForSelector('dialog[open] button[data-id="affronter"]', { timeout: 8000 }).catch(async (err) => {
        console.log('     nid-mère :', JSON.stringify(await page.evaluate(() => ({ ecran: window.EPAVE.ecrans.actuel, proche: window.EPAVE.expedition.etat?.proche, dialogues: [...document.querySelectorAll('dialog[open]')].map((d) => d.className + ' ' + d.querySelector('h2')?.textContent) }))));
        throw err;
      });
    });
    await photo(page, '23-panneau-boss', 400);
    await page.locator('dialog[open] button[data-id="affronter"]').click();
    await page.evaluate((b) => window.EPAVE.expedition.teleporter(b.x + b.rayon + 260, b.y + 60), b);
    await page.waitForTimeout(3500);
    await photo(page, '24-boss', 0);
    await page.evaluate((i) => { const B = window.EPAVE.expedition.combat.boss; const q = B.liste.find((x) => x.i === i); B.essai.blesser(i, q.pv - q.pvMax * 0.4); }, b.i);
    await page.waitForTimeout(3000);
    await photo(page, '24b-boss-coeur', 0);
    await page.evaluate((i) => { const B = window.EPAVE.expedition.combat.boss; const q = B.liste.find((x) => x.i === i); B.essai.blesser(i, q.pv + 1); }, b.i);
    await page.waitForTimeout(900);
    await photo(page, '24c-boss-vaincu', 0);
    await page.waitForTimeout(2500);
    await fermerTout(page);
  });
  await etape('retour et bilan', async () => {
    await page.locator('.cmd-bouton[data-id="rentrer"]').click();
    await page.locator('dialog[open] .bouton-principal').click();
    await page.waitForFunction(() => document.body.dataset.ecran === 'bilan', null, { timeout: 10000 });
    await photo(page, '25-bilan', 1200);
    await page.locator('#ecran-bilan .bouton-principal').click();
    await photo(page, '26-phare-retour', 1200);
  });
  ok(!page.erreurs.length, `partie : console sans erreur ${page.erreurs.slice(0, 5).join(' | ')}`);
  await ctx.close();
}

// --- 2. Fluidité : qualité Haute (premier cran, halo), combat avec 30 ennemis -----------------
async function mesurer(page, ms) {
  const t = await page.evaluate((ms) => new Promise((fin) => {
    const l = []; let prec = performance.now(); const debut = prec;
    const f = (now) => { l.push(now - prec); prec = now; if (now - debut < ms) requestAnimationFrame(f); else fin(l); };
    requestAnimationFrame(f);
  }), ms);
  t.shift();
  t.sort((a, b) => a - b);
  const moy = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
  const r = await page.evaluate(() => { const x = window.EPAVE.expedition; return { cran: x.rendu.cranAllegement, bloom: x.rendu.bloom, densite: x.rendu.densite }; });
  return { ips: 1000 / moy, p95: t[Math.floor(t.length * 0.95)] || 0, ...r };
}
const perf = {};
if (!sansPerf) {
  for (const [l, h] of [[1920, 1080], [1366, 768]]) {
    const { ctx, page } = await ouvrir(l, h, { options: { champ: 1100 } });
    await page.getByRole('button', { name: 'Nouvelle partie' }).click();
    await page.evaluate((g) => window.EPAVE.partir(g), GRAINE);
    await pret(page);
    await page.evaluate(() => { const x = window.EPAVE.expedition; x.fluiditeAuto = false; x.rendu.remettre(); x.revelerTout(); x.combat.essai.invulnerable = 1e9; });
    await page.waitForTimeout(1500);
    const sans = await mesurer(page, 3000);
    await ajouter(page, 'rejeton', 260, -60, 8);
    await ajouter(page, 'rejeton', -280, 80, 8);
    await ajouter(page, 'rejeton', 60, 300, 8);
    await ajouter(page, 'rejeton', -60, -320, 6);
    for (let k = 0; k < 8; k++) await ajouter(page, 'sentinelle', Math.cos(k * 0.8) * 480, Math.sin(k * 0.8) * 380, 1);
    await page.waitForTimeout(2500);
    const n = (await ex(page)).combat.ennemis.length;
    const avec = await mesurer(page, 4000);
    // EG : en plus, une explosion en couches tous les quarts de seconde (le pire moment).
    await page.evaluate(() => { const x = window.EPAVE.expedition; let k = 0; window.__boum = setInterval(() => { const e = x.etat; x.rendu.interne.effets?.explosion(e.x + Math.cos(k) * 300, e.y + Math.sin(k) * 220, 10, 140, ['feu', 'nid', 'chair', 'roche'][k % 4]); k++; }, 250); });
    const boum = await mesurer(page, 4000);
    await page.evaluate(() => clearInterval(window.__boum));
    perf[`${l}x${h}`] = { sans, avec, explosions: boum, ennemis: n };
    console.log(`MESURE ${l}x${h} cran ${avec.cran}${avec.bloom ? ' halo' : ''} densité ${avec.densite} : sans ennemi ${sans.ips.toFixed(1)} i/s ; ${n} ennemis ${avec.ips.toFixed(1)} i/s (p95 ${avec.p95.toFixed(1)} ms) ; + explosions ${boum.ips.toFixed(1)} i/s (p95 ${boum.p95.toFixed(1)} ms)`);
    if (!logiciel) ok(avec.ips >= 58 && boum.ips >= 58 && avec.cran === 0 && avec.bloom, `${l}x${h} : 60 i/s tenues en Haute avec ${n} ennemis et des explosions (${avec.ips.toFixed(1)} / ${boum.ips.toFixed(1)} i/s)`);
    ok(!page.erreurs.length, `mesure ${l} : console sans erreur ${page.erreurs.slice(0, 5).join(' | ')}`);
    await ctx.close();
  }
  writeFileSync(`${dossier}/perf.json`, JSON.stringify(perf, null, 1));
}

await navigateur.close();
serveur.close();
console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
