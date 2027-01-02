// Essai de l'étape ES (son doux, riche, sans accroc) : node tests/es.mjs [dossier-captures] [--minutes=N]
// Joue vraiment, comme un joueur (Playwright, PC seulement : 1366 x 768 et 1920 x 1080) :
// - aucun son avant le premier geste ; bruitages calculés sans longue tâche ;
// - mixage : bus musique, effets, ambiance, interface et volume général, chacun son volume ;
//   compresseur et limiteur de sortie ; esquive de la musique sous un gros bruitage ;
// - Options : cinq curseurs sans défilement, touche M (lettre M) et N, sourdine onglet caché ;
// - interface : survol, clic, refus et achat au Chantier, fenêtre, crise ;
// - expédition : réacteur qui suit la vitesse, boost, distorsion (charge, départ, fin), tir
//   automatique (voix bornées, pas de mitraillette), impacts, morsures, explosions, saut ;
// - abordage : porte, pas, tir à pied, stimpak, ambiance de l'épave ;
// - Phare : ambiance de la station ;
// - écoute en temps réel pendant des changements d'écran rapides et des pauses (aucun clic,
//   aucune saturation), écoute hors temps réel de chaque bruitage (tests/es-page.js) ;
// - coût : temps du fil principal, images par seconde avec et sans son, mémoire ;
// - zéro erreur console. Compte les échecs.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { DETECTEUR } from './e12outils.mjs';
import { analyser, alertes } from './esoutils.mjs';
import { SONS, CONTINUS } from '../data/sons.js';

const args = process.argv.slice(2);
const dossier = args.find((a) => !a.startsWith('--')) || 'captures';
const minutes = Number((args.find((a) => a.startsWith('--minutes=')) || '').split('=')[1]) || 2;
mkdirSync(dossier, { recursive: true });
const PORT = Number(process.env.EPAVE_PORT) || 8798;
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
const etatSons = (page) => page.evaluate(() => window.EPAVE.sons.etat());
const joues = async (page, nom) => (await etatSons(page)).parNom[nom] || 0;
// Attend qu'un son ait été joué au moins une fois de plus qu'avant (avant = compte d'avant).
const entendu = (page, nom, avant = 0, ms = 4000) => page.waitForFunction(({ nom, avant }) => (window.EPAVE.sons.etat().parNom[nom] || 0) > avant, { nom, avant }, { timeout: ms }).then(() => true, () => false);
const gains = (page) => page.evaluate(() => {
  const a = window.EPAVE.audio;
  return { general: a.general.gain.value, maitre: a.maitre.gain.value, esquive: a.esquive.gain.value, contexte: a.contexte.state, ...Object.fromEntries(Object.entries(a.bus).map(([k, b]) => [k, b.gain.value])) };
});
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
const ips = (page, ms) => page.evaluate((ms) => new Promise((r) => {
  let n = 0; const t0 = performance.now();
  const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else r(n * 1000 / (performance.now() - t0)); };
  requestAnimationFrame(f);
}), ms);
// Écoute de la sortie (avant le compresseur) : craquements, crête.
const ecouter = (page) => page.evaluate((src) => {
  const det = eval(src);
  const a = window.EPAVE.audio.contexte.createAnalyser();
  a.fftSize = 32768;
  window.EPAVE.audio.maitre.connect(a);
  const x = new Float32Array(a.fftSize);
  window.__ecoute = { echantillons: 0, clics: 0, crete: 0, nan: 0, sature: 0, ou: [], voixMax: 0 };
  let lectures = 0;
  const tour = () => {
    a.getFloatTimeDomainData(x);
    if (++lectures > 2 && window.EPAVE.audio.contexte.state === 'running') det(x, window.__ecoute);
    window.__ecoute.voixMax = Math.max(window.__ecoute.voixMax, window.EPAVE.sons.etat().voix);
    window.__ecouteMinuteur = setTimeout(tour, 600);
  };
  tour();
}, DETECTEUR);
const finEcoute = (page) => page.evaluate(() => { clearTimeout(window.__ecouteMinuteur); return window.__ecoute; });

// --- 0. Calcul des bruitages seul : aucune longue tâche ----------------------------------------
{
  // Trois mesures dans des pages neuves : un à-coup de la machine d'essai (ramasse-miettes,
  // autre programme) peut tomber sur l'une ; deux sur trois doivent être propres.
  const essais = [];
  for (let k = 0; k < 3; k++) {
  const { ctx: c0, page: p0 } = await ouvrir();
  await p0.goto(`${URL}tests/vide.html`);
  const r = await p0.evaluate(async () => {
    // Le chargement du module et la naissance du contexte (déjà faite par le jeu au premier
    // geste) ne comptent pas : seul le calcul des bruitages est mesuré.
    // Le navigateur de l'essai démarre à froid : un premier rendu hors temps réel le réveille.
    const l = [];
    const { creerMoteurSons } = await import('/src/sons.js');
    const ctx = new AudioContext(), g = () => ctx.createGain();
    await new OfflineAudioContext(1, 4800, 48000).startRendering();
    await new Promise((f) => { setTimeout(f, 500); });
    new PerformanceObserver((x) => { for (const e of x.getEntries()) l.push(Math.round(e.duration)); }).observe({ type: 'longtask' });
    const t0 = performance.now();
    const m = creerMoteurSons(ctx, { effets: g(), ambiance: g(), interface: g(), espace: g() });
    const sync = performance.now() - t0;
    await m.pret;
    const total = performance.now() - t0;
    await new Promise((f) => { setTimeout(f, 300); });
    return { sync, total, l };
  });
  essais.push(r);
  await c0.close();
  }
  const propres = essais.filter((r) => r.l.every((d) => d < 60) && r.sync < 50).length;
  ok(propres >= 2, `bruitages calculés hors du fil principal (${propres} mesures propres sur 3) : ${essais.map((r) => `${Math.round(r.total)} ms, ${r.sync.toFixed(0)} ms d'un coup au départ, tâches longues ${JSON.stringify(r.l)}`).join(' ; ')}`);
}

// --- 1. Premier geste, bruitages prêts, Phare -------------------------------------------------
const { ctx, page } = await ouvrir();
{
  ok(await page.evaluate(() => window.EPAVE.audio.contexte === null && !window.EPAVE.sons.etat().pret), 'aucun son avant le premier geste du joueur');
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForFunction(() => window.EPAVE.sons.etat().pret, null, { timeout: 60000 });
  const e = await etatSons(page);
  ok(e.sons >= Object.keys(SONS).length, `${e.sons} bruitages prêts en ${Date.now() - t0} ms après le premier clic`);
  const g = await gains(page);
  ok(['musique', 'effets', 'ambiance', 'interface'].every((b) => g[b] > 0) && Math.abs(g.maitre - 1) < 0.01, `bus : musique ${g.musique.toFixed(2)}, effets ${g.effets.toFixed(2)}, ambiance ${g.ambiance.toFixed(2)}, interface ${g.interface.toFixed(2)}, général ${g.maitre.toFixed(2)}`);
  await page.waitForFunction(() => window.EPAVE.sons.etat().continusActifs.includes('station'), null, { timeout: 5000 }).catch(() => {});
  ok((await etatSons(page)).continusActifs.includes('station'), 'Phare : ambiance de la station');
  await ecouter(page);
}

// --- 2. Interface : survol, clic, fenêtre, Chantier (refus puis achat) -------------------------
{
  const s0 = await joues(page, 'survol');
  await page.getByRole('button', { name: 'Options' }).first().hover();
  ok(await entendu(page, 'survol', s0, 2000), 'survol d\'un bouton : petit son de console');
  const f0 = await joues(page, 'fenetre'), c0 = await joues(page, 'clic');
  await page.getByRole('button', { name: 'Options' }).first().click();
  ok(await entendu(page, 'clic', c0, 2000) && await entendu(page, 'fenetre', f0, 2000), 'clic et ouverture d\'une fenêtre');
  await page.locator('dialog[open] #opt-general').waitFor();
  ok((await defilements(page)).length === 0, `Options 1366 x 768 : cinq curseurs, rien ne défile ${JSON.stringify(await defilements(page))}`);
  await page.screenshot({ path: `${dossier}/es-1366-options.png` });
  for (const [id, cle, bus] of [['opt-general', 'volumeGeneral', 'maitre'], ['opt-ambiance', 'volumeAmbiance', 'ambiance'], ['opt-interface', 'volumeInterface', 'interface']]) {
    await page.locator(`#${id}`).fill('50');
    await page.locator(`#${id}`).dispatchEvent('input');
    const attendu = 0.25 * (bus === 'ambiance' ? 10 ** (-2 / 20) : bus === 'interface' ? 10 ** (-6 / 20) : 1);
    await page.waitForFunction(([b, x]) => Math.abs((b === 'maitre' ? window.EPAVE.audio.maitre : window.EPAVE.audio.bus[b]).gain.value - x) < 0.01, [bus, attendu], { timeout: 3000 }).catch(() => {});
    const g = await gains(page);
    const lu = await page.evaluate((cle) => JSON.parse(localStorage.getItem('epave.options'))[cle], cle);
    ok(lu === 50 && Math.abs(g[bus] - 0.25 * (bus === 'ambiance' ? 10 ** (-2 / 20) : bus === 'interface' ? 10 ** (-6 / 20) : 1)) < 0.01, `${cle} à 50 % (enregistré ${lu}) : gain ${g[bus].toFixed(3)}`);
  }
  for (const [id, v] of [['opt-general', 100], ['opt-ambiance', 70], ['opt-interface', 60]]) { await page.locator(`#${id}`).fill(String(v)); await page.locator(`#${id}`).dispatchEvent('input'); }
  // Touche M : lettre M (AZERTY ou QWERTY), même fenêtre ouverte (hors d'un curseur).
  await page.locator('dialog[open] h2').click();
  await page.keyboard.press('m');
  await attendre(400);
  let g = await gains(page);
  ok(g.general < 0.02 && await page.locator('#opt-son').getAttribute('aria-checked') === 'false', `touche M : son coupé en fondu (gain ${g.general.toFixed(3)})`);
  await page.keyboard.press('m');
  await attendre(400);
  g = await gains(page);
  ok(g.general > 0.98, 'touche M : son rétabli');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  // Chantier : refus (rien en réserve), puis achat.
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.ressources.ferraille = 0; e.ressources.minerai = 0; }));
  await page.getByRole('button', { name: /Chantier/ }).first().click({ timeout: 60000, noWaitAfter: true });
  if (await page.locator('.phare-base').count()) await page.locator('.base-entrer').click({ timeout: 60000, noWaitAfter: true });
  await page.waitForFunction(() => window.EPAVE.ecrans.actuel === 'chantier', null, { timeout: 30000 }).catch(async () => {
    await page.screenshot({ path: `${dossier}/es-chantier-echec.png` });
    console.log('DIAG', await page.evaluate(() => [window.EPAVE.ecrans.actuel, document.activeElement?.outerHTML.slice(0, 200), [...document.querySelectorAll('dialog[open]')].map((d) => d.className)]));
  });
  await page.locator('.ch-module[data-id="soute"] .ch-acheter').waitFor({ timeout: 60000 }).catch(async (x) => {
    await page.screenshot({ path: `${dossier}/es-chantier-echec.png` });
    console.log('DIAG', await page.evaluate(() => [window.EPAVE.ecrans.actuel, [...document.querySelectorAll('.ch-module')].map((e) => e.dataset.id + ':' + Boolean(e.querySelector('.ch-acheter')?.offsetParent)).join(','), [...document.querySelectorAll('dialog[open]')].map((d) => d.textContent.slice(0, 120))]));
    throw x;
  });
  const r0 = await joues(page, 'refus');
  await page.locator('.ch-module[data-id="soute"] .ch-acheter').click();
  ok(await entendu(page, 'refus', r0, 2000), 'achat refusé : son de refus, grave et bref');
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.ressources.ferraille = 999; e.ressources.minerai = 999; e.ressources.donnees = 99; }));
  await attendre(200);
  const a0 = await joues(page, 'achat');
  await page.locator('.ch-module[data-id="soute"] .ch-acheter').click();
  ok(await entendu(page, 'achat', a0, 2000), 'achat accepté : son de confirmation');
  await page.screenshot({ path: `${dossier}/es-1366-chantier.png` });
  await page.getByRole('button', { name: /Retour|Phare/ }).first().click().catch(() => page.keyboard.press('Escape'));
  // Crise à la base : alerte sobre.
  const k0 = await joues(page, 'crise');
  // Même exemplaire du module que le jeu (adresse avec sa version).
  await page.evaluate(async () => { const { ouvrirCrise } = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/crisesEcran.js')) || './src/crisesEcran.js').catch(() => ({})); window.__ouvrirCrise = ouvrirCrise; });
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.crise.active = { id: 'necrose', depuis: e.expeditions, vue: false, choix: null, attentes: 0, jusqua: 0, revenue: false, quete: null }; }));
  if (await page.evaluate(() => typeof window.__ouvrirCrise === 'function')) {
    await page.evaluate(() => window.__ouvrirCrise());
    ok(await entendu(page, 'crise', k0, 3000), 'écran de crise : alerte de console (deux tons, sans sirène)');
    await page.keyboard.press('Escape');
  } else info('écran de crise : ouverture directe indisponible, essayé par tests/e10.mjs');
  await page.evaluate(() => window.EPAVE.partie.modifier((e) => { e.crise.active = null; }));
}

// --- 3. Expédition : réacteur, boost, distorsion, combat --------------------------------------
const pos = () => page.evaluate(() => { const e = window.EPAVE.expedition.etat; return { x: e.x, y: e.y }; });
{
  await page.evaluate(() => window.EPAVE.partir(1063));
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 });
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
  await page.waitForFunction(() => window.EPAVE.sons.etat().continusActifs.includes('reacteur'), null, { timeout: 5000 }).catch(() => {});
  ok((await etatSons(page)).continusActifs.includes('reacteur'), 'expédition : le réacteur tourne');
  // Débranchée après max(repos, lissage x 8) secondes au niveau 0 (9,6 s pour la station,
  // data/sons.js) : 8 s ne suffisaient que si le chargement de l'expédition était lent.
  await page.waitForFunction(() => !window.EPAVE.sons.etat().continusActifs.includes('station'), null, { timeout: 15000 }).catch(() => {});
  ok(!(await etatSons(page)).continusActifs.includes('station'), 'l\'ambiance de la station s\'est effacée puis débranchée');
  const b0 = await joues(page, 'boost');
  await page.keyboard.down('KeyD');
  await attendre(600);
  await page.keyboard.down('ShiftLeft');
  ok(await entendu(page, 'boost', b0, 2000), 'boost (Maj) : souffle qui s\'ouvre');
  await attendre(1200);
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyD');
  const d0 = await joues(page, 'distorsion-charge'), d1 = await joues(page, 'distorsion-depart'), d2 = await joues(page, 'distorsion-fin');
  await page.keyboard.down('KeyD');
  await page.keyboard.press('KeyF');
  ok(await entendu(page, 'distorsion-charge', d0, 2000), 'distorsion : la charge monte');
  ok(await entendu(page, 'distorsion-depart', d1, 4000), 'distorsion : départ');
  await page.waitForFunction(() => window.EPAVE.sons.etat().continusActifs.includes('distorsion'), null, { timeout: 3000 }).catch(() => {});
  ok((await etatSons(page)).continusActifs.includes('distorsion'), 'distorsion : souffle tenu');
  await page.screenshot({ path: `${dossier}/es-1366-distorsion.png` });
  await attendre(1500);
  await page.keyboard.press('KeyF');
  ok(await entendu(page, 'distorsion-fin', d2, 3000), 'distorsion coupée : retombée');
  await page.keyboard.up('KeyD');
  await attendre(2500);

  // Combat : tir automatique sur un essaim, coups encaissés, explosions.
  await page.evaluate(() => { const x = window.EPAVE.expedition; x.teleporter(x.etat.x, x.etat.y); });
  const p = await pos();
  const avant = await etatSons(page);
  await page.evaluate((p) => { const c = window.EPAVE.expedition.combat; c.essai.invulnerable = 0; c.essai.ajouter('rejeton', p.x + 300, p.y, 6, true); }, p);
  const t0 = Date.now();
  let voixCanonMax = 0;
  while (Date.now() - t0 < 9000) {
    const e = await etatSons(page);
    voixCanonMax = Math.max(voixCanonMax, e.parSon.canon || 0);
    await attendre(150);
  }
  const apres = await etatSons(page);
  const canons = (apres.parNom.canon || 0) - (avant.parNom.canon || 0);
  ok(canons > 3, `tir automatique : ${canons} coups de canon entendus en 9 s`);
  ok(voixCanonMax <= SONS.canon.voix && canons / 9 <= 6, `pas de mitraillette : au plus ${voixCanonMax} voix de canon à la fois, ${(canons / 9).toFixed(1)} par seconde, plus doux dans une rafale`);
  for (const n of ['impact-ennemi', 'explosion']) ok((apres.parNom[n] || 0) > (avant.parNom[n] || 0), `combat : ${n} entendu`);
  ok(['impact-bouclier', 'impact-coque', 'morsure'].some((n) => (apres.parNom[n] || 0) > (avant.parNom[n] || 0)), 'coups encaissés : bouclier, coque ou morsure entendus');
  await page.screenshot({ path: `${dossier}/es-1366-combat.png` });
  await page.evaluate(() => { const c = window.EPAVE.expedition.combat; c.essai.vider(); c.essai.invulnerable = 1e9; c.essai.reparer?.(); });
  // Gros bruitage : la musique baisse un peu, puis remonte.
  await page.evaluate(() => window.EPAVE.audio.esquiver(-6));
  await attendre(300);
  const ge = (await gains(page)).esquive;
  ok(ge < 0.7 && ge > 0.3, `esquive : la musique baisse sous un gros bruitage (gain ${ge.toFixed(2)})`);
  await attendre(2600);
  ok((await gains(page)).esquive > 0.95, 'puis elle remonte doucement');
}

// --- 4. Changements d'écran rapides, pause, onglet caché ---------------------------------------
{
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'Options' }).first().click().catch(() => {});
    await attendre(120);
    await page.keyboard.press('Escape');
    await attendre(90);
  }
  // Onglet caché : sourdine en fondu, puis pause du contexte.
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await attendre(700);
  let g = await gains(page);
  ok(g.general < 0.02 && g.contexte === 'suspended', `onglet caché : sourdine (gain ${g.general.toFixed(3)}, contexte ${g.contexte})`);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await attendre(600);
  g = await gains(page);
  ok(g.general > 0.95 && g.contexte === 'running', 'onglet revenu : le son revient en fondu');
}

// --- 5. Saut par une vraie sortie --------------------------------------------------------------
{
  const s = (await page.evaluate(() => window.EPAVE.expedition.etat)).sorties[0];
  const nomSon = s.type === 'troudenoir' ? 'saut-trounoir' : s.type === 'porte' ? 'saut-porte' : 'saut-faille';
  const n0 = await joues(page, nomSon);
  await page.evaluate((s) => { const x = window.EPAVE.expedition; x.teleporter(s.x + 95, s.y); x.identifierPres(400); x.ajouter({ carburant: 4, donnees: 4 }); }, s);
  await page.waitForFunction(() => /^sortie/.test(window.EPAVE.expedition.etat.proche || ''), null, { timeout: 10000 });
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="sauter"]').waitFor({ timeout: 5000 });
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open] button[data-id="confirmer"]').click();
  ok(await entendu(page, nomSon, n0, 3000), `saut par ${s.type} : ${nomSon}`);
  await page.waitForFunction(() => window.EPAVE.expedition.etat && !window.EPAVE.expedition.etat.saut, null, { timeout: 60000 });
}

// --- 6. Écoute en temps réel : bilan ------------------------------------------------------------
{
  const cdp = await ctx.newCDPSession(page);
  const tas = async () => { await cdp.send('HeapProfiler.collectGarbage'); return page.evaluate(() => performance.memory.usedJSHeapSize); };
  const tas0 = await tas();
  // Quelques minutes de vie : combats qui vont et viennent, distorsion, fenêtres.
  const fin = Date.now() + minutes * 60000;
  let k = 0;
  while (Date.now() < fin) {
    const p = await pos();
    if (k % 3 === 0) await page.evaluate((p) => window.EPAVE.expedition.combat.essai.ajouter('rejeton', p.x + 320, p.y, 4, true), p);
    if (k % 3 === 1) await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
    if (k % 4 === 2) { await page.keyboard.press('KeyF'); await attendre(2500); await page.keyboard.press('KeyF'); }
    if (k % 5 === 3) { await page.getByRole('button', { name: 'Options' }).first().click().catch(() => {}); await attendre(500); await page.keyboard.press('Escape'); }
    k++;
    await attendre(Math.min(8000, Math.max(0, fin - Date.now())));
  }
  await page.evaluate(() => window.EPAVE.expedition.combat.essai.vider());
  await attendre(8000);
  const tas1 = await tas();
  const ec = await finEcoute(page);
  const e = await etatSons(page);
  info(`${minutes} min d'écoute en temps réel, ${(ec.echantillons / 1e6).toFixed(1)} M échantillons relus, ${e.joues} bruitages joués, ${e.sautes} sautés (trop proches)`);
  ok(ec.clics === 0 && ec.nan === 0, `aucun craquement (clics ${ec.clics} ${JSON.stringify(ec.ou)}), crête avant compresseur ${(20 * Math.log10(ec.crete || 1e-9)).toFixed(1)} dBFS`);
  ok(ec.voixMax <= 40, `voix de bruitages bornées (au plus ${ec.voixMax} à la fois)`);
  ok(e.voix <= 6, `au repos, presque plus de voix (${e.voix})`);
  ok(tas1 - tas0 < 8e6, `mémoire : ${(tas0 / 1e6).toFixed(1)} Mo -> ${(tas1 / 1e6).toFixed(1)} Mo`);
  const c = e.cout;
  // Médiane et 95e centile : une pause du ramasse-miettes (ou du WebGL logiciel de l'essai) peut
  // tomber au milieu d'un appel isolé sans que le son y soit pour rien.
  ok(c.mediane < 0.5 && c.p95 < 3, `fil principal : ${(c.ms / Math.max(1, c.appels)).toFixed(3)} ms en moyenne par bruitage joué, médiane ${c.mediane.toFixed(2)}, 95 % sous ${c.p95.toFixed(2)} ms, pire ${c.max.toFixed(1)} ms`);
}

// --- 7. Coût : images par seconde avec et sans son ---------------------------------------------
{
  await attendre(2000);
  const avec = await ips(page, 6000);
  await page.keyboard.press('KeyN');
  await attendre(800);
  const sans = await ips(page, 6000);
  await page.keyboard.press('KeyN');
  info(`images par seconde en exploration (WebGL logiciel de l'essai) : ${avec.toFixed(1)} avec son, ${sans.toFixed(1)} son coupé`);
  ok(avec >= sans * 0.9, `le son ne fait pas baisser les images par seconde (${avec.toFixed(1)} contre ${sans.toFixed(1)})`);
  ok(page.erreurs.length === 0, `console sans erreur ${JSON.stringify(page.erreurs.slice(0, 5))}`);
}
await ctx.close();

// --- 8. Abordage : porte, pas, combat à pied, stimpak, ambiance de l'épave ----------------------
{
  const { ctx: c4, page: p4 } = await ouvrir();
  await p4.getByRole('button', { name: 'Nouvelle partie' }).click();
  await p4.waitForFunction(() => window.EPAVE.sons.etat().pret, null, { timeout: 60000 });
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
  await p4.waitForFunction(() => window.EPAVE.sons.etat().continusActifs.includes('epave'), null, { timeout: 5000 }).catch(() => {});
  ok((await etatSons(p4)).continusActifs.includes('epave'), 'abordage : l\'air de l\'épave (souffle et bourdon)');
  const av = await etatSons(p4);
  const cible = await p4.evaluate(() => window.EPAVE.abordage.ab.ennemis.filter((e) => !e.mort).map((e) => e.seg)[0]);
  if (cible !== undefined) {
    await p4.evaluate((s) => window.EPAVE.abordage.ab.aller(s), cible);
    await p4.waitForFunction(() => window.EPAVE.abordage.ab.enCombat, null, { timeout: 60000 }).catch(() => {});
    await p4.waitForTimeout(4000);
    await p4.screenshot({ path: `${dossier}/es-1366-abordage.png` });
    const ap = await etatSons(p4);
    const plus = (n) => (ap.parNom[n] || 0) - (av.parNom[n] || 0);
    ok(plus('pas') + plus('pas-echelle') > 2, `pas du héros sur le caillebotis (${plus('pas')}) et aux échelles (${plus('pas-echelle')})`);
    ok(plus('porte') > 0, `portes franchies (${plus('porte')})`);
    ok(plus('tir-pied') > 0, `combat à pied : tirs du héros (${plus('tir-pied')})`);
    // Stimpak : santé baissée, bouton Stimpak.
    await p4.evaluate(() => { const h = window.EPAVE.abordage.ab.heros; h.pv = Math.max(1, h.pvMax * 0.3); });
    const st0 = await joues(p4, 'stimpak');
    await p4.locator('button', { hasText: /Stimpak/ }).first().click().catch(() => {});
    ok(await entendu(p4, 'stimpak', st0, 2000), 'stimpak : injection et confirmation');
  } else ok(false, 'épave sans ennemi : combat à pied non essayé');
  ok(p4.erreurs.length === 0, `console sans erreur (abordage) ${JSON.stringify(p4.erreurs.slice(0, 3))}`);
  await c4.close();
}

// --- 9. Écoute hors temps réel de chaque bruitage -----------------------------------------------
{
  const { ctx: c5, page: p5 } = await ouvrir();
  await p5.goto(`${URL}tests/vide.html`);
  const noms = [...Object.keys(SONS), ...Object.keys(CONTINUS)];
  const mauvais = [];
  const ecouter = async (nom) => {
    const r = await p5.evaluate(async (nom) => { const { rendreEcoute } = await import('/tests/es-page.js'); return rendreEcoute(nom, 12); }, nom);
    const a = analyser(Buffer.from(r.b64, 'base64'));
    // Voulu : les débris d'une explosion et un pas sur la grille, un verrou, une tôle qui se fend, un coup de feu ou un arc électrique crépitent, une fusée siffle. Et ce qui est à peine
    // audible (sous -36 dBFS : un clic de bouton, un néon) ne peut pas être agressif.
    const voulu = { crep: /^(explosion|boss-engage|boss-mort|roquette-impact|pas|faisceau|tir-pied|tir-cloueur|tir-arc|porte-coup|sn-menace|caisse|chargeur|culasse|fissure)/, siffle: /^fusee-main$/ };
    return alertes(a, { musique: false }).filter((x) => !(/craquement/.test(x) && voulu.crep.test(nom)) && !(/aigus|sifflant/.test(x) && (a.sonieMaxDb < -36 || voulu.siffle.test(nom))));
  };
  // Variante et hauteur sont tirées au sort : un son suspect est réécouté deux fois, il compte s'il l'est au moins deux fois sur trois.
  for (const nom of noms) {
    const l = await ecouter(nom); if (!l.length) continue;
    const encore = [await ecouter(nom), await ecouter(nom)].filter((x) => x.length);
    if (encore.length) mauvais.push(`${nom} : ${l.join(', ')}`); else console.log(`     (réécouté, rien de confirmé : ${nom}, ${l.join(', ')})`);
  }
  ok(mauvais.length === 0, `${noms.length} bruitages écoutés hors temps réel : aucun craquement, aucune saturation, rien de sifflant ni trop fort ${JSON.stringify(mauvais)}`);
  ok(p5.erreurs.length === 0, `console sans erreur (écoute) ${JSON.stringify(p5.erreurs.slice(0, 3))}`);
  await c5.close();
}

// --- 10. 1920 x 1080 : Options -----------------------------------------------------------------
{
  const { ctx: c3, page: p3 } = await ouvrir({ largeur: 1920, hauteur: 1080 });
  await p3.getByRole('button', { name: 'Options' }).first().click();
  await p3.locator('dialog[open] #opt-general').waitFor();
  ok((await defilements(p3)).length === 0, `Options 1920 x 1080 : rien ne défile ${JSON.stringify(await defilements(p3))}`);
  await p3.screenshot({ path: `${dossier}/es-1920-options.png` });
  ok(p3.erreurs.length === 0, `console sans erreur ${JSON.stringify(p3.erreurs.slice(0, 3))}`);
  await c3.close();
}

console.log(echecs ? `\n${echecs} échec(s).` : '\nTout est vert.');
await navigateur.close();
serveur.close();
process.exitCode = echecs ? 1 : 0;
