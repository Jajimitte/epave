// Essai de l'étape VV (épaves en vue visière) : node tests/vv.mjs [dossier-captures] [partie]
// partie : 1 (une épave de bout en bout), 2 (autres épaves, chute, mémoire), 3 (téléphone,
// bascule en coupe) ; sans elle, les trois à la suite.
// Une épave abordée depuis son panneau, comme un joueur, vue visière choisie dans les options :
// 1. entrée au sas, déplacement au clavier, résonateur, minicarte ; 2. fouille d'une caisse
// avec E (butin des règles communes) ; 3. rechargement au milieu : même place, même butin ;
// 4. embuscade : le temps se fige (rien n'avance), plan, exécution, visière fendue ou ennemis
// touchés ; 5. attaque par surprise après écoute ; 6. courant rétabli ; 7. sortie par le sas :
// butin dans la cargaison ; 8. chute : butin perdu, retour au vaisseau ; 9. mémoire rendue ;
// 10. passage à la vue en coupe et retour ; 11. téléphone couché. Règles pures :
// tests/visiere-jeu.mjs. Compte les échecs, ne s'arrête pas.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const dossier = process.argv[2] || 'captures';
mkdirSync(dossier, { recursive: true });
const PARTIE = process.argv[3] || '123';
const PORT = 8821 + (Number(PARTIE) % 10), ADRESSE = `http://localhost:${PORT}/`, VITRINE = 1063;
const serveur = await demarrerServeur(PORT), navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const bruit = (t) => /GL Driver Message|GPU stall due to ReadPixels|fonts\.g/.test(t);
const PRET = () => window.EPAVE.abordage.pret && window.EPAVE.abordage.visiere?.essai.S.pos;

async function ouvrir({ largeur = 1366, hauteur = 768, tactile = false } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, hasTouch: tactile, isMobile: tactile });
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100, vueEpave: 'visiere' })); } });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning' || /Visière :/.test(m.text())) && !bruit(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.stack || e.message));
  await page.goto(ADRESSE);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
async function partir(page) {
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 90000 });
}
const epaves = (page) => page.evaluate(() => window.EPAVE.expedition.etat.pois.filter((p) => p.type === 'epave'));
async function aborder(page, p, attente = PRET) {
  await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 160, p.y); x.identifierPres(500); x.combat.essai.vider(); x.combat.essai.invulnerable = 1e9; }, p);
  await page.waitForTimeout(400);
  const e = await page.evaluate((p) => window.EPAVE.expedition.versEcran(p.x, p.y), p);
  await page.mouse.click(e.x, e.y);
  await page.waitForSelector('dialog[open] button[data-id="aborder"]', { timeout: 20000 });
  await page.locator('dialog[open] button[data-id="aborder"]').click();
  await page.waitForFunction(attente, null, { timeout: 120000 });
}
const leger = (page) => page.evaluate(() => { window.EPAVE.abordage.visiere.essai.rendu = 0.35; });
const net = async (page, nom) => { await page.evaluate(() => { window.EPAVE.abordage.visiere.essai.rendu = 1; }); await page.waitForTimeout(1500); await page.screenshot({ path: `${dossier}/${nom}.png` }); await leger(page); };
const E = (page, fn, a) => page.evaluate(`(${fn})(window.EPAVE.abordage.visiere.essai, window.EPAVE.abordage.ab, ${JSON.stringify(a ?? null)})`);
const enPlan = (page) => page.waitForFunction(() => window.EPAVE.abordage.visiere.essai.CB.phase === 'plan', null, { timeout: 30000 });

if (PARTIE.includes('1')) try {
  const { ctx, page } = await ouvrir();
  await partir(page);
  const liste = await epaves(page);
  await aborder(page, liste[0]); await leger(page);
  let s = await E(page, (v, ab) => ({ x: v.S.x, z: v.S.z, d: v.N.depart, mobs: v.mobs.length, zones: Object.values(v.N.zones).map((z) => z.t).join(''), obj: v.objets.length, pv: ab.heros.pv, L: v.N.L, H: v.N.H }));
  ok(s.x === s.d.x && s.z === s.d.z, `entrée au sas (${s.L} × ${s.H} cases, ${s.zones}, ${s.mobs} créatures, ${s.obj} objets)`);
  await net(page, 'vv-1-sas');
  // Clavier : marche libre, tant que la touche est tenue.
  const x0 = await E(page, (v) => v.S.pos.x);
  await page.keyboard.down('KeyW');
  await page.waitForFunction((x) => { const v = window.EPAVE.abordage.visiere.essai; v.avancer(0.1); return Math.abs(v.S.pos.x - x) > 1.5; }, x0, { timeout: 20000 });
  await page.keyboard.up('KeyW');
  ok(true, 'avancer au clavier : marche libre vers la coursive');
  await page.keyboard.press('KeyR');
  const scan = await E(page, (v) => Object.keys(v.S.scanned).length);
  ok(scan >= 2, `résonateur : ${scan} pièces écoutées`);
  await net(page, 'vv-2-coursive');

  // Fouille au clic : une caisse d'une salle sans créature.
  const caisse = await E(page, (v) => { const occ = new Set(v.mobs.map((m) => m.zone)); const h = v.objets.find((o) => o.pose.genre === 'caisse' && !occ.has(o.zone) && v.R.chemin(v.S.x, v.S.z, ...o.cell)); if (!h) return null; v.regarder(...h.cell, h.pose.dir); return { id: h.id, zone: h.zone }; });
  if (caisse) {
    await page.waitForTimeout(1200);
    ok(await page.evaluate(() => window.EPAVE.abordage.visiere.essai.racine.getElementById('bUse').classList.contains('on')), 'le bouton propose ce qui est devant soi');
    await net(page, 'vv-3-caisse');
    await page.keyboard.press('KeyE'); await page.waitForTimeout(500);
    const r = await E(page, (v, ab, id) => ({ o: ab.ouverts.has(id), b: ab.butin.ferraille }), caisse.id);
    ok(r.o && r.b > 0, `caisse fouillée (touche E) : ${r.b} ferraille`);
    if (!r.o) await E(page, (v, ab, id) => v.agir(id), caisse.id);
  } else ok(false, 'aucune caisse atteignable');

  // Rechargement au milieu.
  const av = await E(page, (v, ab) => ({ x: v.S.x, z: v.S.z, dir: v.S.dir, f: ab.butin.ferraille }));
  await page.evaluate(() => window.EPAVE.partie.sauverMaintenant());
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer|Reprendre/ }).first().click();
  await page.waitForFunction(PRET, null, { timeout: 120000 }); await leger(page);
  const ap = await E(page, (v, ab) => ({ x: v.S.x, z: v.S.z, dir: v.S.dir, f: ab.butin.ferraille }));
  ok(JSON.stringify(av) === JSON.stringify(ap), `rechargé au milieu : même place, même butin (${JSON.stringify(ap)})`);

  // Embuscade.
  const occ = await E(page, (v) => { const m = v.mobs[0]; if (!m) return null; const z = v.N.zones[m.zone]; const porte = Object.values(v.R.portes).find((p) => !p.verrou && [p.a, p.b].some((c) => v.N.lab(...c) === m.zone)); const c = v.N.lab(...porte.a) === m.zone ? porte.a : porte.b; delete v.S.scanned[m.zone]; v.regarder(...c, 0); return { type: m.type, zone: z.nom, n: v.mobs.filter((k) => k.zone === m.zone).length }; });
  if (occ) {
    await enPlan(page);
    ok(true, `embuscade dans ${occ.zone} : ${occ.n} ${occ.type}`);
    ok(await page.evaluate(() => window.EPAVE.abordage.enCombat), 'la musique sait qu\'on se bat');
    const t0 = await page.evaluate(() => { const x = window.EPAVE.partie.etat.expedition; return [x.contamination, window.EPAVE.abordage.ab.heros.batterie]; });
    await page.waitForTimeout(1500);
    const t1 = await page.evaluate(() => { const x = window.EPAVE.partie.etat.expedition; return [x.contamination, window.EPAVE.abordage.ab.heros.batterie]; });
    ok(JSON.stringify(t0) === JSON.stringify(t1), 'temps figé : ni contamination, ni lampe');
    await net(page, 'vv-4-embuscade');
    let tours = 0;
    while (tours < 60) {
      const fini = await E(page, (v) => !v.CB.on || v.S.dead); if (fini) break;
      await enPlan(page);
      await E(page, (v, ab) => { ab.heros.pv = Math.max(ab.heros.pv, 60); const m = v.CB.mobs.find((q) => q.pv > 0 && v.R.tirable(q, v.sim())); if (m) v.agirCombat({ t: 'tir', cost: 1, m: m.id }); else v.finTour(); });
      tours++;
      if (tours === 1) { await page.waitForTimeout(900); await page.screenshot({ path: `${dossier}/vv-5-combat.png` }); }
      await page.waitForFunction(() => { const c = window.EPAVE.abordage.visiere.essai.CB; return !c.on || c.phase === 'plan'; }, null, { timeout: 60000 });
    }
    s = await E(page, (v, ab) => ({ on: v.CB.on, morts: v.mobs.filter((m) => m.state === 'mort').length, regles: ab.ennemis.filter((e) => e.mort).length }));
    ok(!s.on && s.morts > 0 && s.morts === s.regles, `combat gagné en ${tours} gestes : ${s.morts} morts, comptés par les règles`);
    await page.waitForTimeout(1500); await net(page, 'vv-6-apres');
  } else console.log('info : aucune créature dans cette épave');

  // Sortie par le sas.
  const av2 = await page.evaluate(() => ({ c: { ...window.EPAVE.partie.etat.expedition.cargaison }, b: window.EPAVE.abordage.ab.butin.ferraille }));
  await page.evaluate(() => { const v = window.EPAVE.abordage.visiere.essai, [x, z] = v.N.zones.S.cases[0]; v.regarder(x, z, 1); v.racine.getElementById('bExit').click(); });
  await page.waitForSelector('dialog.fenetre-abordage[open]', { timeout: 20000 });
  await page.screenshot({ path: `${dossier}/vv-7-sortie.png` });
  await page.locator('dialog[open] .bouton-principal').click();
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 60000 });
  const ap2 = await page.evaluate(() => ({ c: window.EPAVE.partie.etat.expedition.cargaison, a: window.EPAVE.partie.etat.expedition.abordage }));
  ok(ap2.a === null && ap2.c.ferraille === (av2.c.ferraille || 0) + av2.b, `sorti par le sas : +${av2.b} ferraille dans la cargaison`);

  ok(page.erreurs.length === 0, `aucune erreur dans la console${page.erreurs.length ? ` : ${page.erreurs.slice(0, 4).join(' | ')}` : ''}`);
  await ctx.close();
} catch (e) { ok(false, `essai interrompu : ${e.stack}`); }

if (PARTIE.includes('2')) try {
  const { ctx, page } = await ouvrir();
  await partir(page);
  const liste = await epaves(page);
  // Autres épaves : surprise, courant, captures, mémoire, chute.
  const mem = []; let surprise = false, retabli = false, chute = false;
  for (const p of liste.slice(1, 5)) {
    await aborder(page, p); await leger(page); await page.waitForTimeout(600);
    mem.push(await E(page, (v) => ({ ...v.memoire })));
    const i = mem.length;
    // Une vue par genre de salle.
    const salles = await E(page, (v) => { const occ = new Set(v.mobs.map((m) => m.zone)); return Object.values(v.N.zones).filter((z) => z.id[0] === 'r' && !occ.has(z.id)).map((z) => ({ id: z.id, t: z.t })); });
    for (const z of salles.slice(0, 2)) { await E(page, (v, ab, id) => { const c = v.N.zones[id].cases, q = c.reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] < a[0]) ? b : a)); v.S.scanned[id] = {}; v.regarder(q[0], q[1], c.some((k) => k[0] > q[0]) ? 1 : 0); }, z.id); await net(page, `vv-salle-${i}-${z.t}`); }
    if (!retabli && await E(page, (v) => Boolean(v.N.verrou))) {
      retabli = await E(page, (v, ab) => { const o = v.objets.find((h) => h.pose.genre === 'courant'); v.S.scanned[o.zone] = { danger: true }; v.regarder(...o.cell, o.pose.dir); v.agir(o.id); return ab.ouverts.has('k900') && Object.values(v.R.portes).every((d) => !d.verrou); });
      ok(retabli, 'courant rétabli : toutes les portes s\'ouvrent');
      await page.waitForTimeout(300); await net(page, 'vv-8-courant');
    }
    const libre = await E(page, (v) => (v.CB.on ? null : v.mobs.find((m) => m.state === 'dort')?.zone ?? null));
    if (!surprise && libre) {
      surprise = true;
      await E(page, (v, ab, z) => { const c = v.N.zones[z].cases.find((k) => !v.mobs.some((m) => m.x === k[0] && m.z === k[1])) || v.N.zones[z].cases[0]; v.S.scanned[z] = { k: 'orga', danger: true }; const m = v.mobs.find((q) => q.zone === z); v.regarder(c[0], c[1], Math.abs(m.x - c[0]) > 0 ? (m.x > c[0] ? 1 : 3) : m.z > c[1] ? 2 : 0); }, libre);
      ok(!(await E(page, (v) => v.CB.on)), 'écoutée d\'abord, la salle ne se réveille pas');
      await net(page, `vv-9-dort-${await E(page, (v, ab, z) => v.mobs.find((m) => m.zone === z).type, libre)}`);
      await E(page, (v, ab, z) => v.combat('surprise', z), libre); await enPlan(page);
      const d = await E(page, (v) => v.sim().degats);
      ok(d === 0, 'attaque par surprise : aucun coup reçu au premier tour');
    }
    if (p === liste.slice(1, 5).at(-1)) {
      // Chute.
      const c0 = await page.evaluate(() => { const x = window.EPAVE.partie.etat.expedition; return { ...x.cargaison }; });
      await page.evaluate(() => window.EPAVE.abordage.ab.essai.blesser(9999));
      await page.waitForSelector('dialog.fenetre-chute-heros[open]', { timeout: 30000 });
      chute = await page.evaluate((c) => window.EPAVE.partie.etat.expedition.cargaison.ferraille === c.ferraille && window.EPAVE.partie.etat.expedition.abordage === null, c0);
      ok(chute, 'chute : butin perdu, cargaison intacte, retour au vaisseau');
      await page.locator('dialog[open] .bouton-principal').click();
    } else {
      await page.evaluate(() => { const a = window.EPAVE.abordage; a.visiere.essai.CB.on = false; a.ab.main.arriver(a.epave.sas); a.ab.sortir(); });
      await page.waitForSelector('dialog.fenetre-abordage[open]'); await page.waitForTimeout(300);
      if (await page.evaluate(() => Boolean(document.pointerLockElement))) ok(false, 'souris rendue quand la fenêtre de retour s\'ouvre');
      await page.locator('dialog[open] .bouton-principal').click();
    }
    await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 60000 });
  }
  const g = mem.map((m) => m.geometries), t = mem.map((m) => m.textures);
  ok(Math.max(...t) - Math.min(...t) < 60 && g.at(-1) < g[0] * 1.8, `mémoire rendue d'une épave à l'autre (géométries ${g.join(', ')} ; textures ${t.join(', ')})`);
  ok(page.erreurs.length === 0, `aucune erreur dans la console${page.erreurs.length ? ` : ${page.erreurs.slice(0, 4).join(' | ')}` : ''}`);
  await ctx.close();
} catch (e) { ok(false, `essai interrompu : ${e.stack}`); }

// Téléphone couché, puis bascule en coupe au milieu.
if (PARTIE.includes('3')) try {
  const { ctx, page } = await ouvrir({ largeur: 844, hauteur: 390, tactile: true });
  await partir(page);
  const liste = await epaves(page);
  await aborder(page, liste[0]); await leger(page);
  await page.waitForTimeout(3000);
  await net(page, 'vv-tel-1');
  const chevauche = await page.evaluate(() => { const r = window.EPAVE.abordage.visiere.essai.racine, b = ['pad', 'acts', 'mapw', 'stats', 'bag', 'radio'].map((i) => [i, r.getElementById(i).getBoundingClientRect()]).filter(([, q]) => q.width); const l = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const [n, p] = b[i], [m, q] = b[j]; if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) l.push(`${n}/${m}`); } return l; });
  ok(chevauche.length === 0, `téléphone couché : rien ne se chevauche ${chevauche.join(', ')}`);
  await E(page, (v) => { const m = v.mobs[0]; if (m) v.combat('embuscade', m.zone); });
  if (await E(page, (v) => v.mobs.length > 0)) { await enPlan(page); await net(page, 'vv-tel-2'); }
  await page.evaluate(() => { window.EPAVE.partie.sauverMaintenant(); const o = JSON.parse(localStorage.getItem('epave.options')); o.vueEpave = 'coupe'; localStorage.setItem('epave.options', JSON.stringify(o)); });
  await page.reload(); await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: /Continuer|Reprendre/ }).first().click();
  await page.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 90000 });
  ok(await page.evaluate(() => !window.EPAVE.abordage.visiere && Boolean(window.EPAVE.abordage.rendu)), 'la même épave se continue en vue en coupe');
  ok(page.erreurs.length === 0, `téléphone : aucune erreur${page.erreurs.length ? ` : ${page.erreurs.slice(0, 4).join(' | ')}` : ''}`);
  await ctx.close();
} catch (e) { ok(false, `essai téléphone interrompu : ${e.stack}`); }

await navigateur.close(); serveur.close();
console.log(echecs ? `\n${echecs} échec(s).` : '\nTout est bon.');
process.exit(echecs ? 1 : 0);
