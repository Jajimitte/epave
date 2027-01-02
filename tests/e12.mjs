// Essai de l'étape E12 (musique : vrais instruments, assemblée en direct) : node tests/e12.mjs [dossier-captures] [--minutes=N] [--heure]
// - aucun son avant le premier geste ; timbres préparés sans longue tâche (pas d'image figée) ;
// - situations détectées depuis l'état du jeu : Phare, crise (à la base), exploration, combat
//   (et son maintien), boss, abordage (vrai abordage d'E5, combat à pied), saut (vrai saut
//   par une sortie), retour ;
// - fondus enchaînés : gains qui montent et descendent sans saut, morceau éteint libéré ;
// - Options : volumes de la musique et des effets séparés, coupure (interrupteur et touche N,
//   clics frénétiques), réglages gardés au rechargement, fenêtre sans défilement ;
// - coût : temps du fil principal, images par seconde avec et sans musique, vitesse de rendu ;
// - écoute en temps réel (N minutes, 2 par défaut ; 60 avec --heure) avec détecteur de
//   craquements et suivi de la mémoire et des voix ; une heure de musique rendue hors temps
//   réel (toutes les situations, détecteur de craquements, voix bornées) ;
// - zéro erreur console. PC seulement (1366 x 768 et 1920 x 1080). Compte les échecs.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { DETECTEUR } from './e12outils.mjs';
import { FONDUS, DETECTION, MIXAGE, SITUATIONS } from '../data/musique.js';

const args = process.argv.slice(2);
const dossier = args.find((a) => !a.startsWith('--')) || 'captures';
const heure = args.includes('--heure');
const minutes = Number((args.find((a) => a.startsWith('--minutes=')) || '').split('=')[1]) || (heure ? 60 : 2);
mkdirSync(dossier, { recursive: true });
const PORT = Number(process.env.EPAVE_PORT) || 8796; // ports libres : e10 a 8790, e7b 8791
const URL = `http://localhost:${PORT}/`;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
let echecs = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'ÉCHEC'} ${msg}`); if (!cond) echecs++; };
const info = (msg) => console.log(`     ${msg}`);
const bruitPilote = (t) => /GL Driver Message|GPU stall due to ReadPixels/.test(t);
const attendre = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function ouvrir({ largeur = 1366, hauteur = 768 } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur } });
  await ctx.addInitScript(() => {
    window.__longues = [];
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__longues.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); } catch { /* sans longtask */ }
  });
  const page = await ctx.newPage();
  page.erreurs = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !bruitPilote(m.text())) page.erreurs.push(m.text()); });
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.EPAVE?.pret);
  return { ctx, page };
}
const etatMusique = (page) => page.evaluate(() => window.EPAVE.musique.etat());
const situation = (page, s, timeout = 4000) => page.waitForFunction((s) => window.EPAVE.musique.etat().situation === s, s, { timeout }).then(() => true, () => false);
const gainBus = (page) => page.evaluate(() => {
  const a = window.EPAVE.audio;
  return { musique: a.bus.musique.gain.value, effets: a.bus.effets.gain.value, general: a.general.gain.value, contexte: a.contexte.state };
});
// Défilement dans la fenêtre ouverte, ou débordement hors de l'écran.
const defilements = (page) => page.evaluate(() => {
  const r = [];
  for (const e of document.querySelectorAll('dialog[open], dialog[open] *')) {
    const s = getComputedStyle(e);
    if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(s.overflowY)) r.push(e.className || e.tagName);
    const b = e.getBoundingClientRect();
    if (b.width && (b.bottom > innerHeight + 1 || b.right > innerWidth + 1)) r.push(`hors écran : ${e.className || e.tagName}`);
  }
  return r;
});
// Suit les gains des morceaux pendant `ms` (un relevé toutes les 250 ms).
async function suivreFondu(page, ms) {
  const releves = [];
  const fin = Date.now() + ms;
  while (Date.now() < fin) { releves.push((await etatMusique(page)).morceaux); await attendre(250); }
  return releves;
}
function monotone(releves, nom, sens) {
  const g = releves.map((l) => l.find((m) => m.nom === nom)?.gain).filter((x) => x !== undefined);
  for (let i = 1; i < g.length; i++) if (sens * (g[i] - g[i - 1]) < -0.002) return { ok: false, g };
  return { ok: true, g };
}

// --- 0. Le détecteur de craquements voit bien un craquement -----------------------------------
{
  const det = eval(DETECTEUR);
  const x = new Float32Array(44100), y = new Float32Array(44100);
  for (let i = 0; i < x.length; i++) { x[i] = 0.3 * Math.sin(i * 0.05); y[i] = x[i] + (i > 20000 ? 0.06 : 0); }
  const a = { echantillons: 0, clics: 0, crete: 0, nan: 0, sature: 0, ou: [] }, b = { ...a, ou: [] };
  det(x, a); det(y, b);
  ok(a.clics === 0 && b.clics >= 1, `détecteur de craquements : sinus propre ${a.clics} clic, saut de 0,06 trouvé (${b.clics})`);
}

// --- 0b. Fragments : tous présents, décodés sans figer le jeu ; un fichier absent n'arrête rien ---
{
  const { ctx: c0, page: p0 } = await ouvrir();
  const fichiers = [...new Set(Object.values(SITUATIONS).flatMap((s) => [...(s.blocs || []), ...(s.gestes || [])].flatMap((x) => x.fichiers)))];
  const absents = [];
  for (const f of fichiers) { const r = await p0.request.get(`${URL}assets/musique/${f}.mp3`); if (!r.ok()) absents.push(f); }
  ok(fichiers.length > 60 && !absents.length, `${fichiers.length} fragments de vrais instruments, tous présents ${JSON.stringify(absents)}`);
  await p0.goto(`${URL}tests/vide.html`);
  await p0.route('**/expl-metal3.mp3', (r) => r.fulfill({ status: 404, body: '' }));
  const r = await p0.evaluate(async () => {
    const l = [];
    new PerformanceObserver((x) => { for (const e of x.getEntries()) l.push(Math.round(e.duration)); }).observe({ type: 'longtask' });
    const { creerMoteurMusique } = await import('/src/musiqueMoteur.js');
    const ctx = new AudioContext(), t0 = performance.now(), m = creerMoteurMusique(ctx, ctx.destination, { graine: 5 });
    const sync = performance.now() - t0;
    await m.pret;
    const total = performance.now() - t0;
    for (const s of ['phare', 'crise', 'abordage', 'boss', 'exploration']) { m.changer(s); await m.charger(s); m.planifier(ctx.currentTime + 1.5); }
    await new Promise((f) => { setTimeout(f, 4500); }); // les fondus finissent : la mémoire se libère
    m.planifier(ctx.currentTime + 1.5);
    const e = m.etat(); m.liberer();
    return { sync, total, l, chargees: e.chargees, voix: e.voix };
  });
  ok(r.l.every((d) => d < 60) && r.sync < 30, `fragments décodés en ${Math.round(r.total)} ms hors du fil principal : ${r.sync.toFixed(0)} ms d'un coup au départ, tâches longues ${JSON.stringify(r.l)}`);
  ok(r.voix > 0 && r.chargees.includes('exploration'), `un fragment absent (404) : la musique joue sans lui (${r.voix} voix)`);
  ok(r.chargees.length <= MIXAGE.situationsGardees && r.chargees.includes('combat') && r.chargees.includes('saut'), `mémoire : ${r.chargees.length} situations gardées (${r.chargees.join(', ')}), combat et saut toujours prêts`);
  await c0.close();
}

const { ctx, page } = await ouvrir();

// --- 1. Premier geste, chargement des fragments, Phare ------------------------------------------
{
  ok(await page.evaluate(() => window.EPAVE.audio.contexte === null), 'aucun contexte audio avant le premier geste du joueur');
  const longuesAvant = (await page.evaluate(() => window.__longues)).length;
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForFunction(() => window.EPAVE.musique.etat().pret, null, { timeout: 30000 });
  const prep = Date.now() - t0;
  const longues = (await page.evaluate(() => window.__longues)).slice(longuesAvant);
  ok(prep < 15000, `fragments prêts ${prep} ms après le premier clic (décodés hors du fil principal)`);
  info(`tâches de plus de 50 ms après le premier clic, jeu compris : ${JSON.stringify(longues)}`);
  ok(await situation(page, 'phare'), 'Phare : musique de la base');
  const e = await etatMusique(page);
  ok(e.audio.contexte === 'running', `contexte audio en marche (${e.audio.contexte})`);
  await attendre(6000);
  const e2 = await etatMusique(page);
  ok(e2.voix > 0 && e2.voix <= MIXAGE.voixMax, `la base joue : ${e2.voix} voix (au plus ${MIXAGE.voixMax})`);
  const g = await gainBus(page);
  ok(Math.abs(g.musique - 0.49) < 0.02 && Math.abs(g.effets - 0.64) < 0.02, `volumes par défaut : musique 70 % (gain ${g.musique.toFixed(2)}), effets 80 % (gain ${g.effets.toFixed(2)})`);
}

// --- 2. Crise en cours à la base ---------------------------------------------------------------
{
  ok(await page.evaluate(() => window.EPAVE.partie.etat.crise?.active === null), 'nouvelle partie : aucune crise active');
  const active = (choix) => page.evaluate((choix) => window.EPAVE.partie.modifier((e) => {
    e.crise.active = { id: 'necrose', depuis: e.expeditions, vue: true, choix, attentes: choix === 'attente' ? 1 : 0, jusqua: choix === 'attente' ? e.expeditions + 3 : 0, revenue: false, quete: null };
  }), choix);
  await active(null);
  ok(await situation(page, 'crise', 5000), 'crise active (E10) : musique de crise à la base');
  await active('attente');
  ok(await situation(page, 'phare', 5000), 'crise mise en attente (gêne levée) : retour à la base');
  await active(null);
  ok(await situation(page, 'crise', 5000), 'crise de nouveau active : musique de crise');
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.crise.active = null; }));
  ok(await situation(page, 'phare', 5000), 'crise finie : retour à la musique de la base');
}

// --- 3. Options : son, volumes séparés, coupure -------------------------------------------------
{
  await page.getByRole('button', { name: 'Options' }).first().click();
  await page.locator('dialog[open] #opt-son').waitFor();
  ok((await defilements(page)).length === 0, `Options 1366 x 768 : rien ne défile ni ne déborde ${JSON.stringify(await defilements(page))}`);
  await page.screenshot({ path: `${dossier}/e12-1366-options.png` });
  ok(await page.locator('dialog[open] #opt-volume').count() === 1 && await page.locator('dialog[open] #opt-effets').count() === 1, 'deux curseurs : musique et effets');
  const aide = await page.locator('#opt-son-aide').textContent();
  ok(/N/.test(aide), `l'aide donne la touche de coupure : « ${aide} »`);
  await page.locator('#opt-volume').fill('30');
  await page.locator('#opt-volume').dispatchEvent('input');
  await attendre(400);
  let g = await gainBus(page);
  ok(Math.abs(g.musique - 0.09) < 0.01 && Math.abs(g.effets - 0.64) < 0.01, `musique à 30 % : gain musique ${g.musique.toFixed(3)}, effets inchangés ${g.effets.toFixed(3)}`);
  await page.locator('#opt-effets').fill('50');
  await page.locator('#opt-effets').dispatchEvent('input');
  await attendre(400);
  g = await gainBus(page);
  ok(Math.abs(g.effets - 0.25) < 0.01 && Math.abs(g.musique - 0.09) < 0.01, `effets à 50 % : gain effets ${g.effets.toFixed(3)}, musique inchangée ${g.musique.toFixed(3)}`);
  const sortie = await page.locator('dialog[open] output[for="opt-volume"]').textContent();
  ok(sortie.trim() === '30 %', `valeur affichée : ${sortie}`);
  // Coupure par l'interrupteur.
  await page.locator('#opt-son').click();
  await attendre(700);
  g = await gainBus(page);
  ok(g.general < 0.01 && g.contexte === 'suspended' && await page.locator('#opt-son').getAttribute('aria-checked') === 'false', `interrupteur : son coupé (gain ${g.general.toFixed(3)}, contexte ${g.contexte})`);
  await page.locator('#opt-son').click();
  await attendre(400);
  g = await gainBus(page);
  ok(g.general > 0.99 && g.contexte === 'running', `interrupteur : son rétabli (gain ${g.general.toFixed(3)}, contexte ${g.contexte})`);
  // Touche N pendant que la fenêtre est ouverte : l'interrupteur suit.
  await page.keyboard.press('KeyN');
  await attendre(300);
  ok(await page.locator('#opt-son').getAttribute('aria-checked') === 'false', 'touche N dans les Options : l\'interrupteur suit');
  await page.keyboard.press('KeyN');
  await page.screenshot({ path: `${dossier}/e12-1366-options-son.png` });
  await page.keyboard.press('Escape');
  // Commandes : la nouvelle ligne tient sans défilement.
  await page.getByRole('button', { name: 'Options' }).first().click();
  await page.getByRole('button', { name: 'Régler les touches' }).click();
  await page.waitForTimeout(300);
  const lignes = await page.locator('dialog[open]').last().textContent();
  ok(lignes.includes('Couper le son'), 'écran Commandes : « Couper le son » réattribuable');
  ok((await defilements(page)).length === 0, `écran Commandes 1366 x 768 : rien ne défile ${JSON.stringify(await defilements(page))}`);
  await page.screenshot({ path: `${dossier}/e12-1366-commandes.png` });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
}

// --- 4. Touche N, clics frénétiques, réglages gardés -------------------------------------------
{
  await page.keyboard.press('KeyN');
  await attendre(200);
  const annonce = await page.locator('#annonces').textContent();
  ok(annonce.includes('Son coupé'), `touche N : « Son coupé. » annoncé`);
  ok((await gainBus(page)).general < 0.05, 'touche N : son coupé en moins de 0,2 s');
  for (let i = 0; i < 11; i++) await page.keyboard.press('KeyN');
  await attendre(600);
  const g = await gainBus(page);
  ok(g.general > 0.99 && g.contexte === 'running' && !(await etatMusique(page)).audio.muet, `12 appuis frénétiques sur N : son rétabli, cohérent (contexte ${g.contexte})`);
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem('epave.options')));
  ok(r.volume === 30 && r.volumeEffets === 50 && r.muet === false, `réglages enregistrés (musique ${r.volume}, effets ${r.volumeEffets}, coupé ${r.muet})`);
  await page.evaluate(() => { window.EPAVE.partie.sauverMaintenant(); });
  await page.reload();
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForFunction(() => window.EPAVE.musique.etat().pret, null, { timeout: 30000 });
  const g2 = await gainBus(page);
  ok(Math.abs(g2.musique - 0.09) < 0.01 && Math.abs(g2.effets - 0.25) < 0.01, 'après rechargement : volumes gardés');
  await page.evaluate(async () => { const { reglages } = await import('./src/reglages.js'); reglages.changer('volume', 70); reglages.changer('volumeEffets', 80); });
}

// --- 5. Exploration, fondu enchaîné ------------------------------------------------------------
{
  ok(await situation(page, 'phare'), 'retour à la base après rechargement');
  await attendre(5000);
  await page.evaluate(() => window.EPAVE.partir(1063));
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
  const releves = await suivreFondu(page, (FONDUS.exploration.entree + 2) * 1000);
  const ph = monotone(releves, 'phare', -1), ex = monotone(releves, 'exploration', 1);
  ok(ph.ok && ex.ok, `fondu Phare > exploration : Phare descend (${ph.g.map((x) => x.toFixed(2)).join(' ')}), exploration monte (${ex.g.slice(0, 8).map((x) => x.toFixed(2)).join(' ')}...)`);
  ok(releves.some((l) => l.length === 2 && l.every((m) => m.gain > 0.05 && m.gain < 0.95)), 'les deux morceaux s\'entendent ensemble pendant le fondu');
  // Sur une machine chargée, le fondu commence plus tard (décodage) : on lui laisse le temps de finir.
  let e = await etatMusique(page);
  for (let k = 0; k < 16 && e.morceaux.length > 1; k++) { await attendre(500); e = await etatMusique(page); }
  ok(e.situation === 'exploration' && e.morceaux.length === 1 && e.morceaux[0].gain > 0.99, `fondu fini, morceau de la base libéré (${JSON.stringify(e.morceaux)})`);
}

// --- 6. Combat, maintien, retour ----------------------------------------------------------------
const pos = () => page.evaluate(() => { const e = window.EPAVE.expedition.etat; return { x: e.x, y: e.y }; });
{
  await attendre(4000);
  // Tir automatique coupé le temps de l'essai : les ennemis vivent jusqu'à ce qu'on les retire.
  await page.evaluate(async () => { const { reglages } = await import('./src/reglages.js'); reglages.changer('tirAuto', false); });
  const p = await pos();
  const t0 = Date.now();
  await page.evaluate((p) => { const c = window.EPAVE.expedition.combat; c.essai.invulnerable = 600; c.essai.ajouter('rejeton', p.x + 380, p.y, 4, true); }, p);
  ok(await situation(page, 'combat', 4000), `ennemis agressifs : musique de combat en ${Date.now() - t0} ms`);
  await page.screenshot({ path: `${dossier}/e12-1366-combat.png` });
  const releves = await suivreFondu(page, (FONDUS.combat.entree + 1) * 1000);
  ok(monotone(releves, 'combat', 1).ok && monotone(releves, 'exploration', -1).ok, 'fondu exploration > combat sans saut de volume');
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
  await attendre((DETECTION.combatMaintien - 2) * 1000);
  ok((await etatMusique(page)).situation === 'combat', `ennemis partis : le combat tient encore ${DETECTION.combatMaintien} s (pas de va-et-vient)`);
  ok(await situation(page, 'exploration', 6000), 'puis retour à l\'exploration');
  // Retour vers un morceau qui s'efface encore : il remonte au lieu d'en créer un autre.
  await page.evaluate((p) => window.EPAVE.expedition.combat.essai.ajouter('rejeton', p.x + 380, p.y, 3, true), await pos());
  ok(await situation(page, 'combat', 4000), 'nouveaux ennemis : de nouveau le combat');
  const e = await etatMusique(page);
  ok(e.morceaux.filter((m) => m.nom === 'combat').length === 1 && e.morceaux.length <= 2, `le morceau de combat qui s'effaçait remonte (${JSON.stringify(e.morceaux)})`);
}

// --- 7. Boss -----------------------------------------------------------------------------------
{
  await page.evaluate((p) => {
    const c = window.EPAVE.expedition.combat;
    const [id] = c.essai.ajouter('sentinelle', p.x + 500, p.y + 100, 1, true);
    c.ennemis.find((e) => e.id === id).boss = true;
  }, await pos());
  ok(await situation(page, 'boss', 4000), 'ennemi marqué boss (gardien, Source, nid-mère : E9) : musique de boss');
  await attendre(4000);
  const e = await etatMusique(page);
  ok(e.voix > 0 && e.voix <= MIXAGE.voixMax * e.morceaux.length, `le boss joue : ${e.voix} voix`);
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
  ok(await situation(page, 'exploration', (DETECTION.combatMaintien + 4) * 1000), 'boss vaincu : retour à l\'exploration');
  // Vrai boss (E9) : le nid-mère de la galaxie, engagé.
  const nid = await page.evaluate(() => window.EPAVE.expedition.etat.pois.find((p) => p.type === 'nidmere'));
  if (nid) {
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 900, p.y); x.identifierPres(1500); x.combat.essai.invulnerable = 1e9; x.combat.boss.engager(p.i); }, nid);
    ok(await situation(page, 'boss', 5000), `nid-mère engagé (E9) : musique de boss`);
    await page.screenshot({ path: `${dossier}/e12-1366-boss.png` });
    await page.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 60000, p.y); x.combat.essai.vider(); }, nid);
    ok(await situation(page, 'exploration', (DETECTION.combatMaintien + 8) * 1000), 'loin du nid-mère (il se replie) : retour à l\'exploration');
  } else ok(false, 'galaxie sans nid-mère : boss réel non essayé');
}

// --- 8. Abordage signalé et signaux frénétiques -----------------------------------------
{
  await page.evaluate(() => window.EPAVE.musique.signaler('abordage', true));
  ok(await situation(page, 'abordage', 3000), 'abordage signalé : drones et grincements');
  await attendre(3000);
  for (let i = 0; i < 20; i++) await page.evaluate((i) => window.EPAVE.musique.signaler('combat', i % 2 === 0), i);
  await attendre(1500);
  const e = await etatMusique(page);
  ok(e.situation === 'abordage' && e.morceaux.length <= 3, `20 signaux contradictoires en rafale : aucun va-et-vient, ${e.morceaux.length} morceau(x) (${e.situation})`);
  await page.evaluate(() => window.EPAVE.musique.signaler('abordage', false));
  ok(await situation(page, 'exploration', 3000), 'fin de l\'abordage : exploration');
}

// --- 9. Saut par une vraie sortie --------------------------------------------------------------
{
  const s = (await page.evaluate(() => window.EPAVE.expedition.etat)).sorties[0];
  await page.evaluate((s) => { const x = window.EPAVE.expedition; x.teleporter(s.x + 95, s.y); x.identifierPres(400); x.ajouter({ carburant: 4, donnees: 4 }); }, s);
  await page.waitForFunction(() => /^sortie/.test(window.EPAVE.expedition.etat.proche || ''), null, { timeout: 10000 });
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="sauter"]').waitFor({ timeout: 5000 });
  await page.keyboard.press('KeyE');
  const conf = page.locator('dialog[open] button[data-id="confirmer"]');
  await conf.waitFor();
  await conf.click();
  const t0 = Date.now();
  ok(await situation(page, 'saut', 2000), `saut : montée jouée ${Date.now() - t0} ms après la confirmation`);
  await page.waitForFunction(() => window.EPAVE.expedition.etat && !window.EPAVE.expedition.etat.saut, null, { timeout: 60000 });
  ok(await situation(page, 'exploration', 4000), 'arrivée : exploration de la nouvelle galaxie');
}

// --- 10. Coût processeur et fluidité -------------------------------------------------------------
{
  const ips = async (ms) => page.evaluate((ms) => new Promise((r) => {
    let n = 0; const t0 = performance.now();
    const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(n * 1000 / (performance.now() - t0)); };
    requestAnimationFrame(f);
  }), ms);
  await attendre(3000);
  const avec = await ips(6000);
  await page.keyboard.press('KeyN');
  await attendre(800);
  const sans = await ips(6000);
  await page.keyboard.press('KeyN');
  const c = (await etatMusique(page)).cout;
  info(`images par seconde en exploration (WebGL logiciel de l'essai) : ${avec.toFixed(1)} avec musique, ${sans.toFixed(1)} son coupé`);
  ok(avec >= sans * 0.9, `la musique ne fait pas baisser les images par seconde (${avec.toFixed(1)} contre ${sans.toFixed(1)})`);
  ok(c.ms / c.appels < 1 && c.max < 20, `fil principal : ${(c.ms / c.appels).toFixed(3)} ms par passage du planificateur (${(1000 / (MIXAGE.pas * 1000)).toFixed(0)} par seconde), pire ${c.max.toFixed(1)} ms`);
}

// --- 11. Écoute en temps réel : craquements, mémoire, voix --------------------------------------
{
  const cdp = await ctx.newCDPSession(page);
  const tas = async () => { await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => performance.memory.usedJSHeapSize); };
  await page.evaluate((src) => {
    const det = eval(src);
    const a = window.EPAVE.audio.contexte.createAnalyser();
    a.fftSize = 32768;
    window.EPAVE.audio.general.connect(a);
    const x = new Float32Array(a.fftSize);
    window.__ecoute = { echantillons: 0, clics: 0, crete: 0, nan: 0, sature: 0, ou: [], voixMax: 0, morceauxMax: 0 };
    let lectures = 0;
    const tour = () => {
      a.getFloatTimeDomainData(x);
      // Les deux premières lectures contiennent encore le silence d'avant le branchement.
      if (++lectures > 2) det(x, window.__ecoute);
      const e = window.EPAVE.musique.etat();
      window.__ecoute.voixMax = Math.max(window.__ecoute.voixMax, e.voix);
      window.__ecoute.morceauxMax = Math.max(window.__ecoute.morceauxMax, e.morceaux.length);
      window.__ecouteMinuteur = setTimeout(tour, 600);
    };
    tour();
  }, DETECTEUR);
  const tas0 = await tas();
  const ordre = ['combat', 'abordage', 'boss', null, 'crise', null];
  const fin = Date.now() + minutes * 60000;
  let k = 0;
  while (Date.now() < fin) {
    const s = ordre[k++ % ordre.length];
    await page.evaluate((s) => { for (const n of ['combat', 'abordage', 'boss', 'crise']) window.EPAVE.musique.signaler(n, n === s); }, s);
    await attendre(Math.min(20000, fin - Date.now()));
  }
  await page.evaluate(() => { for (const n of ['combat', 'abordage', 'boss', 'crise']) window.EPAVE.musique.signaler(n, false); });
  await attendre(8000);
  const tas1 = await tas();
  const ec = await page.evaluate(() => { clearTimeout(window.__ecouteMinuteur); return window.__ecoute; });
  const e = await etatMusique(page);
  info(`${minutes} min en temps réel, ${k} changements de situation, ${(ec.echantillons / 1e6).toFixed(1)} M échantillons relus`);
  ok(ec.clics === 0 && ec.nan === 0 && ec.sature === 0, `aucun craquement, aucune saturation (clics ${ec.clics} ${JSON.stringify(ec.ou)}, crête ${(20 * Math.log10(ec.crete || 1e-9)).toFixed(1)} dBFS)`);
  ok(ec.morceauxMax <= 3 && ec.voixMax <= MIXAGE.voixMax * 3, `voix bornées (au plus ${ec.voixMax} voix, ${ec.morceauxMax} morceaux à la fois)`);
  ok(e.morceaux.length === 1, `au repos, un seul morceau reste (${JSON.stringify(e.morceaux)})`);
  ok(tas1 - tas0 < 6e6, `mémoire : ${(tas0 / 1e6).toFixed(1)} Mo -> ${(tas1 / 1e6).toFixed(1)} Mo après ${minutes} min`);
  ok(page.erreurs.length === 0, `console sans erreur ${JSON.stringify(page.erreurs.slice(0, 5))}`);
}
await ctx.close();

// --- 12. Une heure de musique hors temps réel ---------------------------------------------------
{
  const { ctx: c2, page: p2 } = await ouvrir();
  const duree = heure ? 3600 : 600;
  const r = await p2.evaluate(async ({ duree, src, situations }) => {
    const det = eval(src);
    const { creerMoteurMusique } = await import('./src/musiqueMoteur.js');
    const sr = 22050;
    const o = new OfflineAudioContext(1, sr * duree, sr);
    const mot = creerMoteurMusique(o, o.destination, { graine: 99 });
    await mot.pret;
    let voixMax = 0, morceauxMax = 0, k = 0;
    const etape = (t) => {
      if (t % 90 === 0) mot.changer(situations[k++ % situations.length], t);
      mot.planifier(t + 1.5);
      const e = mot.etat();
      voixMax = Math.max(voixMax, e.voix); morceauxMax = Math.max(morceauxMax, e.morceaux.length);
      if (t + 0.5 < duree) o.suspend(t + 0.5).then(() => { etape(t + 0.5); o.resume(); });
    };
    etape(0);
    const t0 = performance.now();
    const rendu = await o.startRendering();
    const ms = performance.now() - t0;
    const etat = { echantillons: 0, clics: 0, crete: 0, nan: 0, sature: 0, ou: [] };
    const x = rendu.getChannelData(0);
    for (let i = 0; i < x.length; i += sr * 60) det(x.subarray(Math.max(0, i - 2), Math.min(x.length, i + sr * 60)), etat);
    const fin = mot.etat();
    mot.liberer();
    return { ms, etat, voixMax, morceauxMax, changements: k, finVoix: fin.voix };
  }, { duree, src: DETECTEUR, situations: ['phare', 'exploration', 'combat', 'exploration', 'abordage', 'boss', 'crise', 'saut', 'exploration'] });
  info(`${duree / 60} min de musique rendues en ${(r.ms / 1000).toFixed(0)} s (${r.changements} changements de situation)`);
  ok(r.etat.clics === 0 && r.etat.nan === 0 && r.etat.sature === 0, `${duree / 60} min : aucun craquement ni saturation (clics ${r.etat.clics} ${JSON.stringify(r.etat.ou.map((s) => (s / 22050).toFixed(1)))}, crête ${(20 * Math.log10(r.etat.crete)).toFixed(1)} dBFS)`);
  ok(r.voixMax <= MIXAGE.voixMax * 3 && r.morceauxMax <= 3, `${duree / 60} min : voix bornées (au plus ${r.voixMax}, ${r.morceauxMax} morceaux à la fois, ${r.finVoix} à la fin)`);
  ok(p2.erreurs.length === 0, `console sans erreur (rendu long) ${JSON.stringify(p2.erreurs.slice(0, 3))}`);
  await c2.close();
}

// --- 12b. Vrai abordage (E5) : drones, puis combat à pied --------------------------------------
{
  const { ctx: c4, page: p4 } = await ouvrir();
  await p4.getByRole('button', { name: 'Nouvelle partie' }).click();
  await p4.evaluate(() => window.EPAVE.partir(1063));
  await p4.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
  await p4.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
  const ep = await p4.evaluate(() => {
    const e = window.EPAVE.expedition.etat;
    return e.pois.filter((p) => p.type === 'epave').sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0];
  });
  await p4.evaluate((p) => { const x = window.EPAVE.expedition; x.teleporter(p.x + 160, p.y); x.identifierPres(500); x.combat.essai.vider(); x.combat.essai.invulnerable = 1e9; }, ep);
  await p4.waitForTimeout(250);
  const ecr = await p4.evaluate((p) => window.EPAVE.expedition.versEcran(p.x, p.y), ep);
  await p4.mouse.click(ecr.x, ecr.y);
  await p4.locator('dialog[open] button[data-id="aborder"]').click();
  await p4.waitForFunction(() => window.EPAVE.abordage.pret, null, { timeout: 60000 });
  ok(await situation(p4, 'abordage', 6000), "abordage d'une épave : drones, grincements, silence tendu");
  await p4.waitForTimeout(3000);
  await p4.screenshot({ path: `${dossier}/e12-1366-abordage.png` });
  const cible = await p4.evaluate(() => window.EPAVE.abordage.ab.ennemis.filter((e) => !e.mort).map((e) => e.seg)[0]);
  if (cible !== undefined) {
    await p4.evaluate((s) => window.EPAVE.abordage.ab.aller(s), cible);
    await p4.waitForFunction(() => window.EPAVE.abordage.ab.enCombat, null, { timeout: 60000 });
    ok(await situation(p4, 'combat', 4000), "combat à pied pendant l'abordage : musique de combat");
  } else ok(false, 'épave sans ennemi : combat à pied non essayé');
  ok(p4.erreurs.length === 0, `console sans erreur (abordage) ${JSON.stringify(p4.erreurs.slice(0, 3))}`);
  await c4.close();
}

// --- 13. 1920 x 1080 : Options -----------------------------------------------------------------
{
  const { ctx: c3, page: p3 } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await p3.getByRole('button', { name: 'Options' }).first().click();
  await p3.locator('dialog[open] #opt-son').waitFor();
  ok((await defilements(p3)).length === 0, `Options 1920 x 1080 : rien ne défile ${JSON.stringify(await defilements(p3))}`);
  await p3.screenshot({ path: `${dossier}/e12-1920-options.png` });
  ok(p3.erreurs.length === 0, `console sans erreur ${JSON.stringify(p3.erreurs.slice(0, 3))}`);
  await c3.close();
}

console.log(echecs ? `\n${echecs} échec(s).` : '\nTout est vert.');
await navigateur.close();
serveur.close();
process.exitCode = echecs ? 1 : 0;
