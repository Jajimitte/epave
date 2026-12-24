// node maquettes/photos.mjs dossier [noms...] : photos des vrais modèles, de près et comme en jeu.
import { writeFileSync, mkdirSync } from 'node:fs';
import { demarrerServeur } from '../tests/serveur.mjs';
import { lancerNavigateur } from '../tests/navigateur.mjs';
const D = process.argv[2] || 'captures'; mkdirSync(D, { recursive: true });
const NOMS = process.argv.length > 3 ? process.argv.slice(3) : ['canonniere', 'cargo', 'intercepteur', 'minier', 'epave', ...['essaim', 'squatteurs', 'abyssaux', 'ombres'].flatMap((e) => [`${e}/essaim`, `${e}/garde`])];
const srv = await demarrerServeur(8820), nav = await lancerNavigateur(), ctx = await nav.newContext({ viewport: { width: 1000, height: 700 } }), p = await ctx.newPage();
p.on('console', (m) => console.log(m.text().slice(0, 600))); p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.goto('http://localhost:8820/maquettes/index.html'); await p.waitForFunction(() => window.pret, null, { timeout: 60000 });
const prendre = async (n, f, opt) => writeFileSync(`${D}/${f}.png`, Buffer.from((await p.evaluate(([a, b]) => window.photo(a, b), [n, opt])).split(',')[1], 'base64'));
for (const v of NOMS) {
  const e = v.includes('/'), f = v.replace('/', '-');
  if (v.startsWith('boss/')) { const q = { nidmere: 34, ruche: 36, croiseur: 52, echo: 24, source: 46 }[v.slice(5)]; await prendre(v, f, { l: 960, h: 690, d: q, az: 0.9, el: 0.93, exp: 1.1 }); continue; }
  if (/^(poi|sortie):/.test(v)) { await prendre(v, f.replace(/:/g, '-'), { l: 640, h: 460, d: +process.env.D || 60, az: 1.2, el: 0.93, exp: 1.2 }); continue; }
  await prendre(v, f, { l: 640, h: 460, d: e ? (v.endsWith('garde') ? 23 : 18) : 33, az: 0.75, el: 0.72 });
  await prendre(v, `${f}-jeu`, { l: 170, h: 130, d: e ? 28 : 44, az: Math.PI / 2, el: 0.93 });
}
console.log(JSON.stringify(await p.evaluate(() => window.tris)));
await nav.close(); srv.close?.(); process.exit(0);
