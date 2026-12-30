// La finesse d'image trouvée dans l'épave est gardée d'une visite à l'autre, et le compteur
// d'images se voit (la règle elle-même : tests/fluidite.mjs) : node tests/finesse.mjs [dossier-captures]
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const P = Number(process.env.EPAVE_PORT || 8980), dossier = process.argv[2] || '.';
let echecs = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };
const serveur = await demarrerServeur(P), nav = await lancerNavigateur();
const ctx = await nav.newContext({ viewport: { width: 960, height: 540 } }), p = await ctx.newPage(); const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load/.test(m.text())) erreurs.push(m.text()); });
// Figée : la mesure de fluidité se tait quand l'onglet est caché ; on lit ce que la note a donné, pas la suite.
const entrer = async (figee) => {
  await p.evaluate((f) => { if (f) sessionStorage.setItem('fige', '1'); }, figee).catch(() => {});
  await p.goto(`http://localhost:${P}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]');
  await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 60000 });
  return p.evaluate(() => ESSAI.visiere.atelier.renderer.getPixelRatio());
};
const gardee = () => p.evaluate(() => JSON.parse(localStorage.getItem('epave.finesse') || 'null'));
await p.addInitScript(() => { if (sessionStorage.getItem('fige')) Object.defineProperty(document, 'hidden', { get: () => true }); if (!localStorage.getItem('epave.options')) localStorage.setItem('epave.options', JSON.stringify({ version: 2, ips: true })); });

const debut = await entrer(); ok(debut === 1, `première visite : pleine finesse (${debut})`);
await p.waitForFunction(() => JSON.parse(localStorage.getItem('epave.finesse') || 'null')?.cran >= 4, null, { timeout: 90000 });
const g = await gardee(), lue = await p.evaluate(() => { const e = ESSAI.visiere.atelier.racine.getElementById('ips'), r = e.getBoundingClientRect(); return { t: e.textContent, vu: r.width > 20 && r.top >= 0 }; });
ok(g.cran >= 4, `l'ordinateur peine : la finesse baisse et reste notée (cran ${g.cran})`); ok(/^\d+ i\/s · finesse \d+ %$/.test(lue.t) && lue.vu, `compteur visible : ${lue.t}`);
await p.screenshot({ path: `${dossier}/finesse.png` });
await p.evaluate(() => localStorage.setItem('epave.finesse', JSON.stringify({ cran: 4, le: Date.now() })));
ok(await entrer(true) === 0.8, 'rechargé : tout de suite à la bonne finesse');
await p.evaluate(() => localStorage.setItem('epave.finesse', JSON.stringify({ cran: 4, le: Date.now() - 2 * 864e5 })));
ok(await entrer(true) === 0.95, 'deux jours après : un cran de mieux est retenté');
await p.evaluate(() => localStorage.setItem('epave.finesse', '{cassé'));
ok(await entrer(true) === 1, 'note illisible : pleine finesse, sans erreur');
const noms = await p.evaluate(async () => { const m = await import('./src/fluidite.js'); return m.nomCarte(); }); ok(typeof noms === 'string' && noms.length > 2, `carte : ${noms}`);
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`);
await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
