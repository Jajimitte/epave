// Mesures de fluidité de l'exploration (E2e) : node tests/perf.mjs [etiquette] [--detail]
// E2e.1 : une seule qualité (Haute), rendu pixelisé au premier cran (allègement coupé).
// Pour chaque écran (une page chacun) : zoom normal, distorsion et zoom le plus large, processeur normal puis
// ralenti 4 fois (CDP) : intervalle moyen entre deux images (i/s), coût JS d'une image de jeu
// (logique, interface, envoi de la scène) et nombre d'appels de dessin (renderer.info, toutes
// passes du bloom comprises). --detail : coût de chaque couche (on la retire
// et on compare). Rendu WebGL logiciel (SwiftShader) : le « GPU » est le processeur, donc
// les temps sont bien plus longs que sur une vraie carte graphique, mais ils montrent ce qui
// coûte (les shaders qui calculent beaucoup par pixel pèsent ici comme sur un GPU modeste).
import { writeFileSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const etiquette = process.argv[2] || 'mesure';
const detail = process.argv.includes('--detail');
const PORT = 8779;
const serveur = await demarrerServeur(PORT);
const navigateur = await lancerNavigateur();
const VITRINE = 1063;
const s1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-');

async function ouvrir(largeur, hauteur, echelle, tactile) {
  const ctx = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: echelle, hasTouch: tactile, isMobile: tactile });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('epave.options', JSON.stringify({ version: 2, qualite: 'haute' })));
  page.erreurs = [];
  page.on('pageerror', (e) => page.erreurs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|ReadPixels/.test(m.text())) page.erreurs.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => window.EPAVE?.pret);
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.evaluate((g) => window.EPAVE.partir(g), VITRINE);
  await page.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 60000 });
  // L'allègement automatique fausserait la comparaison : coupé ici.
  await page.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; });
  return { ctx, page, cdp: await ctx.newCDPSession(page) };
}

async function vitrine(page) {
  await page.evaluate(() => {
    const x = window.EPAVE.expedition;
    const e = x.etat;
    const tn = e.sorties.find((s) => s.type === 'troudenoir');
    const d = (p) => Math.hypot(p.x - tn.x, p.y - tn.y);
    const ep = e.pois.filter((p) => p.type === 'epave').sort((a, b) => d(a) - d(b))[0];
    const pl = e.pois.filter((p) => p.type === 'planete').sort((a, b) => d(a) - d(b))[0];
    x.teleporter((tn.x + ep.x + pl.x) / 3, (tn.y + ep.y + pl.y) / 3 + 120);
    x.revelerTout(); x.identifierPres(5000);
  });
  await page.waitForTimeout(600);
}

// Une mesure : rAF pendant ms, puis 20 images de jeu calculées à la main (coût JS) avec le
// compteur d'appels de dessin cumulé sur toutes les passes.
async function mesurer(page, ms) {
  const t = await page.evaluate((ms) => new Promise((fin) => {
    const l = []; let prec = performance.now(); const debut = prec;
    const f = (now) => { l.push(now - prec); prec = now; if (now - debut < ms) requestAnimationFrame(f); else fin(l); };
    requestAnimationFrame(f);
  }), ms);
  t.shift();
  t.sort((a, b) => a - b);
  const moy = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
  const c = await page.evaluate(() => new Promise((fin) => {
    const r = window.EPAVE.expedition.rendu;
    const ren = r._debug.renderer;
    const m = []; let n = 0, appels = 0, tri = 0;
    const f = () => {
      ren.info.autoReset = false; ren.info.reset();
      const t0 = performance.now(); window.EPAVE.expedition.mesurerImage(); m.push(performance.now() - t0);
      appels += ren.info.render.calls; tri += ren.info.render.triangles;
      ren.info.autoReset = true;
      if (++n < 20) requestAnimationFrame(f); else fin({ js: m.reduce((a, b) => a + b, 0) / m.length, appels: appels / n, tri: tri / n, pixel: r.pixel ?? 1 / r.densite });
    };
    requestAnimationFrame(f);
  }));
  return { image: moy, ips: 1000 / moy, p90: t[Math.floor(t.length * 0.9)] || 0, ...c };
}

const lignes = [];
function noter(m) {
  lignes.push(m);
  console.log(`${m.ecran.padEnd(14)} ${m.cas.padEnd(11)} x${m.cpu}  ${s1(m.image).padStart(7)} ms ${s1(m.ips).padStart(6)} i/s  JS ${s1(m.js).padStart(6)} ms  appels ${String(Math.round(m.appels)).padStart(4)}  tri ${String(Math.round(m.tri / 1000)).padStart(5)}k  pixel ${s1(m.pixel)} px CSS`);
}

// 1912x986 à 100 % : l'écran d'Andreas (vidéo du 5 décembre).
for (const [l, h, dpr, tactile] of [[1912, 986, 1, false], [1366, 768, 1.5, false], [390, 844, 3, true]]) {
  {
    const { ctx, page, cdp } = await ouvrir(l, h, dpr, tactile);
    // Zoom normal, distorsion, puis le zoom le plus large (boutons de zoom, comme un joueur).
    for (const cas of ['normal', 'distorsion', 'large']) {
      if (cas === 'large') {
        for (let i = 0; i < 12; i++) await page.evaluate(() => document.querySelector('.cmd-bouton[data-id=zoomMoins]').click());
        await page.waitForTimeout(1500);
      }
      await vitrine(page);
      if (cas === 'distorsion') {
        await page.evaluate(() => window.EPAVE.expedition.basculerDistorsion());
        await page.waitForFunction(() => window.EPAVE.expedition.etat.distorsion === 'active', null, { timeout: 20000 }).catch(() => {});
      }
      await page.waitForTimeout(800);
      for (const cpu of [1, 4]) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
        const m = await mesurer(page, cpu === 1 ? 2000 : 3000);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        noter({ ecran: `${l}x${h}@${dpr}`, cas, cpu, ...m });
      }
    }
    if (page.erreurs.length) console.log('Erreurs :', page.erreurs.join(' | '));
    await ctx.close();
  }
  if (detail && !tactile) {
    // Coût de chaque couche (zoom normal, processeur normal).
    const { ctx, page } = await ouvrir(l, h, dpr, tactile);
    await vitrine(page);
    for (const nom of ['aucune', 'ciel', 'planete', 'bloom', 'voile']) {
      await page.evaluate((nom) => {
        const r = window.EPAVE.expedition.rendu; const d = r._debug;
        d.scene.traverse((o) => { if (o.userData.__cache) { o.visible = true; delete o.userData.__cache; } });
        const f = { aucune: () => {}, ciel: () => d.scene.children.filter((o) => o.renderOrder === -10).forEach((o) => { o.visible = false; o.userData.__cache = 1; }),
          planete: () => { d.planete.visible = false; d.atmo.visible = false; d.planete.userData.__cache = 1; d.atmo.userData.__cache = 1; },
          bloom: () => { if (d.composer) { d.composer.__render = d.composer.render; d.composer.render = () => d.renderer.render(d.scene, d.camera); } },
          voile: () => { d.voile.visible = false; d.voile.userData.__cache = 1; } };
        if (d.composer?.__render) { d.composer.render = d.composer.__render; delete d.composer.__render; }
        f[nom]();
      }, nom);
      await page.waitForTimeout(500);
      const m = await mesurer(page, 2000);
      noter({ ecran: `${l}x${h}@${dpr}`, cas: `sans ${nom}`, cpu: 1, ...m });
    }
    if (page.erreurs.length) console.log('Erreurs :', page.erreurs.join(' | '));
    await ctx.close();
  }
}
writeFileSync(`perf-${etiquette}.json`, JSON.stringify(lignes, null, 1));
await navigateur.close();
serveur.close();
