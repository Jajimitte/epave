// node maquettes/photos.mjs dossier : photos des maquettes (vaisseaux, ennemis).
import { writeFileSync, mkdirSync } from 'node:fs';
import { demarrerServeur } from '../tests/serveur.mjs';
import { lancerNavigateur } from '../tests/navigateur.mjs';
const D = process.argv[2] || 'captures'; mkdirSync(D, { recursive: true });
const srv = await demarrerServeur(8820), nav = await lancerNavigateur(), ctx = await nav.newContext({ viewport: { width: 1000, height: 700 } }), p = await ctx.newPage();
p.on('console', (m) => console.log(m.text().slice(0, 200))); p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.goto('http://localhost:8820/maquettes/index.html'); await p.waitForFunction(() => window.pret, null, { timeout: 60000 });
const prendre = async (n, f, opt) => writeFileSync(`${D}/${f}.png`, Buffer.from((await p.evaluate(([a, b]) => window.photo(a, b), [n, opt])).split(',')[1], 'base64'));
for (const v of ['actuel', 'rafistole', 'remorqueur', 'veilleur']) { await prendre(v, `v-${v}`, { d: 30, az: 0.75, el: 0.62 }); await prendre(v, `v-${v}-jeu`, { l: 300, h: 220, d: 44, az: Math.PI / 2, el: 0.93, faisceau: true }); }
for (const v of ['rejeton', 'equipage', 'abyssal', 'bernard', 'ombre']) { await prendre(v, `e-${v}`, { d: v === 'rejeton' ? 13 : 15, az: 0.75, el: 0.5, exp: 1.15 }); await prendre(v, `e-${v}-jeu`, { l: 200, h: 150, d: 24, az: Math.PI / 2, el: 0.93, exp: 1.15 }); }
await nav.close(); srv.close?.(); process.exit(0);
