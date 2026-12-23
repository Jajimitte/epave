// node maquettes/ui.mjs dossier : photos des trois interfaces (images copiées dans maquettes/img).
import { writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { demarrerServeur } from '../tests/serveur.mjs';
import { lancerNavigateur } from '../tests/navigateur.mjs';
const D = process.argv[2]; mkdirSync('maquettes/img', { recursive: true }); for (const f of ['jeu-nu', 'heros']) copyFileSync(`${D}/${f}.png`, `maquettes/img/${f}.png`);
const srv = await demarrerServeur(8822), nav = await lancerNavigateur(), ctx = await nav.newContext({ viewport: { width: 1600, height: 900 } }), p = await ctx.newPage(); p.on('pageerror', (e) => console.log(e.message));
await p.goto('http://localhost:8822/maquettes/index.html'); await p.waitForFunction(() => window.pret, null, { timeout: 60000 });
for (const [n, f, o] of [['rafistole', 'ui-vaisseau', { l: 600, h: 440, d: 30, az: 1.05, el: 0.93, fond: false }], ['equipage', 'ui-equipage', { l: 500, h: 360, d: 15, az: 1.2, el: 0.9, fond: false }]]) writeFileSync(`maquettes/img/${f}.png`, Buffer.from((await p.evaluate(([a, b]) => window.photo(a, b), [n, o])).split(',')[1], 'base64'));
for (const v of 'abc') { await p.goto(`http://localhost:8822/maquettes/ui.html?v=${v}`); await p.waitForTimeout(400); await p.screenshot({ path: `${D}/ui-${v}.png` }); }
await nav.close(); srv.close?.(); process.exit(0);
