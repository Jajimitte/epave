// Essai de l'étape E9 « comme un vrai joueur » : node tests/e9.mjs [dossier-captures]
// Nids-mères et gardiens : panneau à l'approche, « Affronter » (clics frénétiques compris),
// nid-mère abattu au seul tir automatique (carapace puis cœur exposé), galaxie éteinte
// (message, teinte, ennemis affaiblis) et 1 noyau dans les réserves de la base ; gardien de la
// profondeur 5 : pas de balise à l'arrivée, rechargement en plein combat (vie et phase
// gardées), phase 2, abattu, balise posée et gardée ; chute pendant un combat de boss puis
// retour à la base et nouvelle sortie ; captures des quatre boss (1366 x 768 et 1920 x 1080) ;
// barre du boss sans chevauchement ; fluidité pendant un combat de boss (processeur normal
// puis ralenti 4 fois) ; console sans erreur. Lance aussi l'équilibrage (tests/e9-equilibre.mjs).
// Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { ETEINTE } from '../data/boss.js';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PORT = 8784;
const ADRESSE = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const GRAINE = 1063;
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);

async function ouvrir({ largeur, hauteur, options = { champ: 1800 } }) {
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
const pret = (page) => page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
async function partir(page, profondeur) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate(({ g, p }) => window.EPAVE.partir(g, p), { g: GRAINE, p: profondeur });
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
async function continuer(page) {
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await pret(page);
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
}
const etat = (page) => page.evaluate(() => window.EPAVE.expedition.etat);
const bossDe = async (page, type) => (await etat(page)).boss.find((b) => b.type === type);
const simuler = (page, s) => page.evaluate((n) => window.EPAVE.expedition.simuler(1 / 60, n), Math.round(s * 60));
const invulnerable = (page, s) => page.evaluate((s) => { window.EPAVE.expedition.combat.essai.invulnerable = s; }, s);
const journal = (page) => page.locator('.exp-journal').textContent();
const plein = (page) => page.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);
const blesserBoss = (page, i, pc) => page.evaluate(({ i, pc }) => {
  const B = window.EPAVE.expedition.combat.boss; const b = B.liste.find((x) => x.i === i);
  B.essai.blesser(i, b.pv - b.pvMax * pc);
}, { i, pc });
// Approche du boss : le vaisseau arrive près de lui, le point est identifié, le panneau s'ouvre.
async function approcher(page, b) {
  await page.evaluate((b) => { const x = window.EPAVE.expedition; x.teleporter(b.x + b.rayon + 1500, b.y + 200); x.identifierPres(3000); }, b);
  await page.waitForSelector('dialog[open] button[data-id="affronter"]', { timeout: 6000 }).catch(() => {});
}
// Vue cadrée pour la capture : vaisseau au bord du boss, deux crans de zoom.
async function cadrer(page, b) {
  await page.evaluate((b) => window.EPAVE.expedition.teleporter(b.x + b.rayon + 260, b.y + 60), b);
  for (let k = 0; k < 2; k++) await page.keyboard.press('KeyR');
}
// Barre du boss : visible, entière à l'écran, ne chevauche aucun élément de l'interface.
const barreSaine = (page) => page.evaluate(() => {
  const barre = document.querySelector('.boss-barre');
  if (!barre || barre.hidden) return { ok: false, raison: 'cachée' };
  const r = barre.getBoundingClientRect();
  if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.height < 40) return { ok: false, raison: `hors écran ${JSON.stringify(r)}` };
  const touche = [];
  for (const e of document.querySelectorAll('#ecran-expedition *')) {
    if (barre.contains(e) || e.closest('.exp-carte, .exp-reperes, .exp-bandeau, .boss-victoire, canvas') || e.children.length) continue;
    const q = e.getBoundingClientRect();
    if (!q.width || !q.height || getComputedStyle(e).visibility === 'hidden') continue;
    if (q.width >= innerWidth * 0.9 && q.height >= innerHeight * 0.9) continue; // calques plein écran (alerte, coup)
    if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) touche.push(e.className || e.tagName);
  }
  return { ok: !touche.length, raison: touche.join(', '), largeur: Math.round(r.width), haut: Math.round(r.top) };
});

// --- 1. Nid-mère complet (1366 x 768) : panneau, Affronter, carapace, cœur, galaxie éteinte ---
{
  const nom = '1366';
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await partir(page, 1);
  let b = await bossDe(page, 'nidmere');
  ok(b && b.etat === 'repos' && b.pv === b.pvMax && b.phases === 2, `${nom} : un nid-mère dans la galaxie (${b?.pvMax} pv, 2 phases)`);
  await approcher(page, b);
  const txt = await page.locator('dialog[open]').textContent().catch(() => '');
  ok(txt.includes('Nid-mère') && txt.includes('Carapace') && txt.includes('1 noyau'), `${nom} : panneau du nid-mère à l'approche (phases, récompense)`);
  ok(!(await plein(page)), `${nom} : panneau sans défilement`);
  await page.screenshot({ path: `${dossier}/e9-${nom}-panneau-nidmere.png` });
  // Clics frénétiques sur « Affronter » et la touche E : un seul engagement.
  for (let k = 0; k < 5; k++) { await page.locator('button[data-id="affronter"]').click({ delay: 5, force: true, timeout: 400 }).catch(() => {}); await page.keyboard.press('KeyE'); }
  await page.waitForTimeout(600);
  if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
  b = await bossDe(page, 'nidmere');
  const j0 = await journal(page);
  ok(b.etat === 'combat' && j0.split('Combat : Nid-mère').length === 2, `${nom} : clics frénétiques : engagé une seule fois`);
  await page.waitForTimeout(800);
  let e = await etat(page);
  ok(e.barreBoss && (await page.locator('.boss-barre').textContent()).includes('Phase 1/2'), `${nom} : barre du boss en haut, « Phase 1/2 · Carapace »`);
  const sb = await barreSaine(page);
  ok(sb.ok, `${nom} : barre entière, sans chevauchement (largeur ${sb.largeur}, haut ${sb.haut}) ${sb.raison || ''}`);
  // Ennemi de référence avant l'extinction (pour mesurer l'affaiblissement).
  const pvAvant = await page.evaluate(() => { const x = window.EPAVE.expedition; const id = x.combat.essai.ajouter('rejeton', x.etat.x + 9000, x.etat.y + 9000, 1, false)[0]; const q = x.combat.ennemis.find((z) => z.id === id); const pv = q.pvMax; x.combat.essai.vider(); return pv; });
  // Le combat au seul tir automatique (vaisseau immobile, rendu invulnérable pour l'essai :
  // l'équilibre est vérifié par tests/e9-equilibre.mjs).
  await invulnerable(page, 1e9);
  const phases = new Set();
  let attaques = new Set();
  for (let t = 0; t < 240 && b.etat !== 'mort'; t += 2) {
    await simuler(page, 2);
    b = await bossDe(page, 'nidmere');
    phases.add(b.phase); if (b.attaque) attaques.add(b.attaque);
    if (b.phase === 1 && !phases.has('capture')) {
      phases.add('capture');
      await page.waitForTimeout(400);
      ok((await page.locator('.boss-barre').textContent()).includes('Phase 2/2 · Cœur exposé'), `${nom} : phase 2 annoncée sur la barre (« Cœur exposé »)`);
      ok((await journal(page)).includes('Nid-mère : Cœur exposé'), `${nom} : phase 2 dans le journal`);
    }
  }
  ok(b.etat === 'mort' && phases.has(0) && phases.has(1), `${nom} : nid-mère abattu au tir automatique, par ses deux phases (attaques vues : ${[...attaques].join(', ')})`);
  ok(attaques.size >= 3, `${nom} : au moins trois attaques différentes`);
  await page.waitForTimeout(1200);
  e = await etat(page);
  ok(e.eteinte && !e.barreBoss, `${nom} : galaxie éteinte, barre retirée`);
  const victoire = await page.locator('.boss-victoire').textContent();
  ok(await page.locator('.boss-victoire').isVisible() && victoire.includes('Galaxie éteinte') && victoire.includes('+1 noyau'), `${nom} : grand message « Galaxie éteinte · +1 noyau »`);
  ok((await page.evaluate(() => window.EPAVE.partie.etat.ressources.noyaux)) === 1, `${nom} : 1 noyau dans les réserves de la base`);
  ok((await journal(page)).includes('+1 noyau'), `${nom} : journal du noyau`);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dossier}/e9-${nom}-galaxie-eteinte.png` });
  const pvApres = await page.evaluate(() => { const x = window.EPAVE.expedition; const id = x.combat.essai.ajouter('rejeton', x.etat.x + 9000, x.etat.y + 9000, 1, false)[0]; const q = x.combat.ennemis.find((z) => z.id === id); const pv = q.pvMax; x.combat.essai.vider(); return pv; });
  ok(pvApres > 0 && Math.abs(pvApres - pvAvant * ETEINTE.force) <= 1, `${nom} : ennemis affaiblis (Rejeton ${pvAvant.toFixed(1)} pv -> ${pvApres.toFixed(1)})`);
  // Rechargement : le nid-mère reste mort, le noyau n'est pas compté deux fois.
  await continuer(page);
  e = await etat(page);
  b = e.boss.find((x) => x.type === 'nidmere');
  ok(b.etat === 'mort' && e.eteinte && (await page.evaluate(() => window.EPAVE.partie.etat.ressources.noyaux)) === 1, `${nom} : rechargé : nid-mère mort, galaxie toujours éteinte, 1 noyau`);
  // Panneau du nid-mère mort (touche E tout près de lui).
  await page.evaluate((b) => { const x = window.EPAVE.expedition; x.teleporter(b.x + 40, b.y); x.identifierPres(3000); }, b);
  await page.waitForTimeout(500);
  const proche = (await etat(page)).proche;
  if (proche === `poi${b.i}`) await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  const tm = await page.locator('dialog[open]').textContent().catch(() => '');
  ok(tm.includes('Éteint') && !tm.includes('Affronter'), `${nom} : panneau du nid-mère mort : « Éteint », plus d'« Affronter » (proche : ${proche})`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 2. Gardien de la profondeur 5 (1920 x 1080) : arrivée, rechargement, phase 2, balise ---
{
  const nom = '1920';
  const { ctx, page } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await partir(page, 5);
  let d = await page.evaluate(() => window.EPAVE.partie.etat.descente);
  ok(!(d?.balises || []).includes(5), `${nom} : arrivée à la profondeur 5 : pas de balise (${JSON.stringify(d)})`);
  let b = await bossDe(page, 'ruche');
  ok(b && b.phases === 2, `${nom} : le gardien de la profondeur 5 est le vaisseau-ruche`);
  await approcher(page, b);
  const txt = await page.locator('dialog[open]').textContent().catch(() => '');
  ok(txt.includes('Vaisseau-ruche') && txt.includes('Gardien de la profondeur 5') && txt.includes('Balise de la profondeur 5'), `${nom} : panneau du gardien (nom, palier, récompense)`);
  await page.locator('dialog[open] button[data-id="affronter"]').click();
  await page.waitForTimeout(1500);
  b = await bossDe(page, 'ruche');
  ok(b.etat === 'combat' && (await etat(page)).barreBoss, `${nom} : « Affronter » engage le gardien, barre visible`);
  const sb = await barreSaine(page);
  ok(sb.ok, `${nom} : barre entière, sans chevauchement (largeur ${sb.largeur}, haut ${sb.haut}) ${sb.raison || ''}`);
  await page.waitForTimeout(3000);
  e9Cible: {
    // Le vaisseau-ruche tourne autour du vaisseau : regardé sur quelques instants, pas un seul
    // (correctif de la fusion E5 : un instantané tombait parfois hors de portée).
    let c = null;
    for (let k = 0; k < 12 && c?.genre !== 'boss'; k++) { c = (await etat(page)).combat.cible; if (c?.genre !== 'boss') await page.waitForTimeout(250); }
    ok(c?.genre === 'boss', `${nom} : le tir automatique vise le gardien (${c?.genre})`);
  }
  // Rechargement en plein combat : vie et phase gardées, le combat reprend.
  await blesserBoss(page, b.i, 0.62);
  const avant = await bossDe(page, 'ruche');
  await continuer(page);
  await page.waitForTimeout(1500);
  let r = await bossDe(page, 'ruche');
  ok(r.pv <= avant.pv && avant.pv - r.pv < avant.pvMax * 0.06 && r.phase === avant.phase, `${nom} : rechargé en plein combat : ${Math.round(r.pv)} pv (avant ${Math.round(avant.pv)}), phase ${r.phase + 1}`);
  ok(r.etat === 'combat' && (await etat(page)).barreBoss, `${nom} : le combat reprend, barre revenue`);
  ok(!(await page.locator('dialog[open]').count()), `${nom} : rechargé : pas de panneau rouvert par-dessus le combat`);
  // Phase 2 : Furie.
  await blesserBoss(page, b.i, 0.4);
  await page.waitForTimeout(600);
  r = await bossDe(page, 'ruche');
  ok(r.phase === 1 && (await page.locator('.boss-barre').textContent()).includes('Phase 2/2 · Furie'), `${nom} : phase 2 « Furie » sur la barre`);
  await page.evaluate((i) => window.EPAVE.expedition.combat.boss.essai.exposer(i, 3), b.i);
  await page.waitForTimeout(300);
  ok(await page.locator('.boss-barre.expose .boss-expose').isVisible(), `${nom} : voyant « Exposé » sur la barre`);
  // Abattu : balise posée.
  const xpTotale = () => page.evaluate(async () => {
    const { xpPourNiveau } = await import('/src/heros.js');
    const h = window.EPAVE.partie.etat.heros; let t = h.experience;
    for (let n = 1; n < h.niveau; n++) t += xpPourNiveau(n);
    return t;
  });
  const xpAvant = await xpTotale();
  await page.evaluate((i) => window.EPAVE.expedition.combat.boss.essai.abattre(i), b.i);
  await page.waitForTimeout(1500);
  const xpGagnee = (await xpTotale()) - xpAvant;
  ok(xpGagnee >= 250, `${nom} : gardien abattu : le héros gagne l'XP du gardien (${xpGagnee} XP)`);
  d = await page.evaluate(() => window.EPAVE.partie.etat.descente);
  ok(d.balises.includes(5), `${nom} : gardien abattu : balise posée (${JSON.stringify(d.balises)})`);
  const v = await page.locator('.boss-victoire').textContent();
  ok(v.includes('Vaisseau-ruche abattu') && v.includes('profondeur 5'), `${nom} : message « Vaisseau-ruche abattu · balise »`);
  ok((await journal(page)).includes('Balise posée à la profondeur 5'), `${nom} : journal de la balise`);
  ok(!(await plein(page)) && !(await page.locator('dialog[open]').count()), `${nom} : sans défilement, aucun panneau ouvert`);
  await page.screenshot({ path: `${dossier}/e9-${nom}-gardien-abattu.png` });
  await continuer(page);
  r = await bossDe(page, 'ruche');
  d = await page.evaluate(() => window.EPAVE.partie.etat.descente);
  ok(r.etat === 'mort' && d.balises.includes(5), `${nom} : rechargé : gardien mort, balise gardée`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 3. Chute pendant un combat de boss, retour à la base, nouvelle sortie ---------------------
{
  const nom = '1366 chute';
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await partir(page, 5);
  let b = await bossDe(page, 'ruche');
  await approcher(page, b);
  await page.locator('dialog[open] button[data-id="affronter"]').click();
  await page.waitForTimeout(1200);
  await blesserBoss(page, b.i, 0.7);
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.blesser(500));
  await page.waitForSelector('.combat-chute.visible', { timeout: 8000 }).catch(() => {});
  ok(await page.locator('.combat-chute').isVisible(), `${nom} : vaincu par le gardien : écran « Vaisseau perdu »`);
  ok(!(await etat(page)).barreBoss, `${nom} : barre du boss retirée pendant la chute`);
  await page.locator('.combat-chute').getByRole('button', { name: 'Retour à la base' }).click();
  await page.waitForTimeout(500);
  ok(await page.locator('#ecran-bilan').isVisible(), `${nom} : bilan`);
  await page.getByRole('button', { name: 'Retour à la base' }).click();
  const ap = await page.evaluate(() => window.EPAVE.partie.etat);
  ok(ap.expedition === null && !(ap.descente?.balises || []).includes(5), `${nom} : retour à la base, pas de balise`);
  await page.evaluate((g) => window.EPAVE.partir(g, 5), GRAINE);
  await pret(page);
  b = await bossDe(page, 'ruche');
  ok(b.etat === 'repos' && b.pv === b.pvMax, `${nom} : nouvelle sortie : le gardien est là, entier (${Math.round(b.pv)} pv)`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 4. Captures des quatre boss, aux deux tailles d'écran ------------------------------------
for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  for (const [p, type, pc] of [[1, 'nidmere', 0.4], [5, 'ruche', 0.4], [10, 'croiseur', 0.5], [15, 'echo', 0.5]]) {
    const nom = `${largeur} ${type}`;
    const { ctx, page } = await ouvrir({ largeur, hauteur });
    await partir(page, p);
    const b = await bossDe(page, type);
    ok(Boolean(b), `${nom} : boss présent à la profondeur ${p}`);
    if (!b) { await ctx.close(); continue; }
    await approcher(page, b);
    await page.locator('dialog[open] button[data-id="affronter"]').click().catch(() => {});
    await invulnerable(page, 1e9);
    await cadrer(page, b);
    await page.waitForTimeout(3500);
    ok((await etat(page)).barreBoss, `${nom} : en combat, barre visible`);
    const sb = await barreSaine(page);
    ok(sb.ok, `${nom} : barre entière, sans chevauchement ${sb.raison || ''}`);
    await page.screenshot({ path: `${dossier}/e9-${largeur}-${type}-1.png` });
    await blesserBoss(page, b.i, pc);
    await page.waitForTimeout(3000);
    const r = await bossDe(page, type);
    ok(r.phase >= 1, `${nom} : phase ${r.phase + 1}/${r.phases}`);
    await page.screenshot({ path: `${dossier}/e9-${largeur}-${type}-2.png` });
    if (r.phases === 3) {
      await blesserBoss(page, b.i, 0.2);
      await page.waitForTimeout(3000);
      ok((await bossDe(page, type)).phase === 2, `${nom} : phase 3/3`);
      await page.screenshot({ path: `${dossier}/e9-${largeur}-${type}-3.png` });
    }
    ok(!(await plein(page)), `${nom} : sans défilement`);
    ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
    await ctx.close();
  }
}

// --- 5. Fluidité pendant un combat de boss (croiseur, ses tourelles, ses drones) ---------------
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
    const x = window.EPAVE.expedition; const m = []; let n = 0;
    const f = () => { const t0 = performance.now(); x.mesurerImage(); m.push(performance.now() - t0); if (++n < 20) requestAnimationFrame(f); else fin(m.reduce((a, b) => a + b, 0) / m.length); };
    requestAnimationFrame(f);
  }));
  return { ips: 1000 / moy, js };
}
for (const [largeur, hauteur] of [[1366, 768], [1920, 1080]]) {
  const { ctx, page } = await ouvrir({ largeur, hauteur, options: { champ: 1800 } });
  await partir(page, 10);
  const cdp = await ctx.newCDPSession(page);
  const b = await bossDe(page, 'croiseur');
  await page.evaluate((b) => window.EPAVE.expedition.teleporter(b.x + b.rayon + 2600, b.y), b);
  await page.waitForTimeout(1500);
  const res = {};
  for (const cas of ['sans', 'avec']) {
    if (cas === 'avec') {
      await approcher(page, b);
      await page.locator('dialog[open] button[data-id="affronter"]').click().catch(() => {});
      await invulnerable(page, 1e9);
      await blesserBoss(page, b.i, 0.25); // phase 3 : tout s'allume
      await page.waitForTimeout(5000);
    }
    for (const cpu of [1, 4]) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      const m = await mesurer(page, 12000); // à 2 i/s, 2,5 s ne comptaient que cinq images : trop peu pour comparer
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      res[`${cas}${cpu}`] = m;
      const e = await etat(page);
      console.log(`MESURE ${largeur}x${hauteur} ${cas === 'avec' ? `combat du croiseur (${e.combat.ennemis.length} ennemis)` : 'sans boss'} CPU x${cpu} : ${s1(m.ips)} i/s, JS ${s1(m.js)} ms par image`);
    }
  }
  ok((await etat(page)).barreBoss, `${largeur} : mesure pendant le combat du croiseur`);
  ok(res.avec1.js < 6, `${largeur} : coût JS d'une image en combat de boss : ${s1(res.avec1.js)} ms (sans : ${s1(res.sans1.js)} ms)`);
  ok(res.avec1.ips >= res.sans1.ips * 0.85, `${largeur} : i/s en combat de boss ${s1(res.avec1.ips)} contre ${s1(res.sans1.ips)} sans (rendu logiciel)`);
  ok(res.avec4.ips >= res.sans4.ips * 0.8, `${largeur} : processeur ralenti 4 fois : ${s1(res.avec4.ips)} i/s contre ${s1(res.sans4.ips)} sans`);
  ok(!page.erreurs.length, `${largeur} : mesure, console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

// --- 5 bis. Clic sur un boss déjà en combat : arrêt à portée de tir, pas collé à son bord ------
// (Avant le 16 décembre, le vaisseau allait se coller au bord, où chaque salve en éventail
// touche en entier. Hors combat, l'engagement à 700 du bord efface déjà la cible.)
{
  const nom = 'clic';
  const { ctx, page } = await ouvrir({ largeur: 1366, hauteur: 768 });
  await partir(page, 1);
  const b = await bossDe(page, 'nidmere');
  await approcher(page, b);
  if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
  await page.evaluate((b) => { const x = window.EPAVE.expedition; x.teleporter(b.x + b.rayon + 1000, b.y); x.combat.boss.engager(b.i); x.combat.essai.invulnerable = 1e9; }, b);
  // Vue élargie à la molette : le boss est à l'écran.
  await page.mouse.move(683, 384);
  for (let k = 0; k < 6; k++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(120); }
  await page.waitForTimeout(600);
  ok((await bossDe(page, 'nidmere')).etat === 'combat', `${nom} : le nid-mère est en combat`);
  const p = await page.evaluate((b) => window.EPAVE.expedition.versEcran(b.x, b.y), b);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(200);
  const visee = (await etat(page)).cible;
  ok(visee?.objet === `poi${b.i}`, `${nom} : le clic désigne le boss (${JSON.stringify(visee)})`);
  await simuler(page, 20); // s'arrête de lui-même quand le panneau du boss se rouvre
  const e = await etat(page);
  const bord = Math.hypot(e.x - b.x, e.y - b.y) - b.rayon;
  ok(await page.locator('dialog[open]').count() > 0, `${nom} : arrivé près du boss, son panneau se rouvre`);
  ok(bord > 350 && bord < 480, `${nom} : le vaisseau s'arrête à portée de tir, loin des salves serrées (${Math.round(bord)} du bord)`);
  ok(!page.erreurs.length, `${nom} : console sans erreur ${page.erreurs.join(' | ')}`);
  await ctx.close();
}

await navigateur.close();
serveur.close();

// --- 6. Équilibrage (simulation sans navigateur) ---------------------------------------------
const eq = spawnSync(process.execPath, [fileURLToPath(new URL('./e9-equilibre.mjs', import.meta.url))], { encoding: 'utf8' });
process.stdout.write(eq.stdout);
ok(eq.status === 0, 'équilibrage : immobile, il gagne ; en esquivant, nettement plus vite');

console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.');
process.exit(echecs ? 1 : 0);
