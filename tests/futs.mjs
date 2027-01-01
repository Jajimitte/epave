// Les fûts de carburant des épaves : node tests/futs.mjs [dossier]. Vrai navigateur, vrai clic.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { genererEpave } from '../src/abordageGen.js';
import { creerNiveau } from '../src/visiereNiveau.js';
const dossier = process.argv[2] || 'captures', PORT = Number(process.env.EPAVE_PORT) || 8884; mkdirSync(dossier, { recursive: true }); let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
{ let n = 0; const T = 300, sans = (N) => JSON.stringify(N.poses.filter((p) => p.genre === 'fut')); let memes = true, murs = true;
  for (let g = 1; g <= T; g++) { const a = creerNiveau(genererEpave(g, 1), []), b = creerNiveau(genererEpave(g, 1), []), f = a.poses.filter((p) => p.genre === 'fut'); n += f.length; memes &&= sans(a) === sans(b); const pris = a.poses.filter((p) => p.dir !== undefined).map((p) => `${p.x},${p.z},${p.dir}`); murs &&= new Set(pris).size === pris.length; }
  ok(n / T > 1.5 && n / T < 4 && memes, `quelques fûts par épave, toujours les mêmes (${(n / T).toFixed(1)})`); ok(murs, 'jamais deux objets sur le même pan de mur'); }
const serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = [], p = await (await nav.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', (e) => erreurs.push(e.stack || e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) erreurs.push(m.text()); });
const E = (f, a) => p.evaluate(`(${f})(ESSAI.visiere.essai, ESSAI.ab, ${JSON.stringify(a ?? null)})`), av = (s) => E((v, ab, s) => { for (let t = 0; t < s; t += 1 / 30) v.avancer1(1 / 30); }, s), photo = async (n) => { await p.evaluate('ESSAI.visiere.image0(0.0001, false)'); await p.screenshot({ path: `${dossier}/futs-${n}.png` }); };
await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 }); await p.waitForFunction(() => window.ESSAI.visiere.essai.prise, null, { timeout: 15000 }).catch(() => {});
await p.evaluate(() => { const v = ESSAI.visiere; v.image0 = v.image; v.image = () => {}; });
// Devant un fût, à d mètres, dans sa salle ; n créatures posées à côté de lui.
const DEVANT = (v, ab, [i, d, n]) => {
  const M = v.monde, f = M.FUTS[i], S = v.S, [cx, cz] = f.cell, dx = cx * 4 - f.x, dz = cz * 4 - f.z, l = Math.hypot(dx, dz), C = v.N.zones[f.zone].cases, ux = dx / l, uz = dz / l;
  let px = f.x + ux * d, pz = f.z + uz * d; if (!C.some(([x, z]) => x === Math.round(px / 4) && z === Math.round(pz / 4))) { const o = C.find(([x, z]) => Math.abs(x - cx) + Math.abs(z - cz) === 1) || f.cell, a = [o[0] * 4 - f.x, o[1] * 4 - f.z], q = Math.hypot(...a); px = f.x + a[0] / q * Math.min(d, q); pz = f.z + a[1] / q * Math.min(d, q); }
  S.pos.set(px, 0, pz); S.x = Math.round(px / 4); S.z = Math.round(pz / 4); S.mt = 1; S.zone = f.zone; S.yaw = S.yawT = Math.atan2(px - f.x, pz - f.z); S.tang = Math.atan2(0.45 - 1.62 + v.direct.yeux, Math.hypot(px - f.x, pz - f.z)); v.direct.essai.P.tangRecul = 0; v.direct.essai.P.tir = 0; ab.heros.pv = ab.heros.pvMax;
  const ms = v.mobs.filter((m) => m.state !== 'mort').slice(0, n); for (const m of v.mobs) if (!ms.includes(m) && m.state !== 'mort' && Math.hypot(m.pos.x - f.x, m.pos.z - f.z) < 9) { m.state = 'mort'; m.mk.g.visible = false; }
  ms.forEach((m, k) => { const s = k % 2 ? 1 : -1; m.pos.set(f.x + ux * 0.6 - uz * s * 1.15, 0, f.z + uz * 0.6 + ux * s * 1.15); m.tpos.copy(m.pos); m.x = Math.round(m.pos.x / 4); m.z = Math.round(m.pos.z / 4); m.e.pv = m.e.pvMax; }); window.MS = ms; window.F = f; return { types: ms.map((m) => m.type), d: Math.hypot(px - f.x, pz - f.z) };
};
const nF = await E((v) => v.monde.FUTS.length); ok(nF > 0, `cette épave a des fûts (${nF})`);
const o = await E((v) => { const f = v.monde.FUTS; let m = [0, 0]; f.forEach((q, i) => { const n = v.N.zones[q.zone].cases.length; if (n > m[1]) m = [i, n]; }); return m[0]; });
const a = await E(DEVANT, [o, 5, 2]); await av(0.1); ok(await E((v) => /carburant/.test(v.racine.querySelector('#conseil').textContent)), 'au premier fût en vue, on vous dit à quoi il sert'); await photo('1-devant');
const avant = await E((v, ab) => ({ pv: MS.map((m) => m.e.pv), heros: ab.heros.pv, obst: v.monde.obstacles.length })); await p.mouse.down(); await p.mouse.up(); await av(0.1); await photo('2-explosion'); await av(0.3); await photo('2b'); await av(0.2);
const r = await E((v, ab) => ({ pv: MS.map((m) => m.e.pv), heros: ab.heros.pv, saute: F.saute, vu: F.o.visible, note: ab.ouverts.has(F.id), obst: v.monde.obstacles.length, impacts: v.direct.essai.P.balles })); ok(r.saute && !r.vu && r.note && r.obst < avant.obst, 'une balle : il saute, on ne bute plus dedans, et la sauvegarde le sait');
ok(r.pv.every((q, i) => q < avant.pv[i] * 0.55), `les créatures à côté prennent cher (${a.types} : ${avant.pv.map(Math.round)} -> ${r.pv.map(Math.round)})`); ok(a.d < 3.2 || r.heros === avant.heros, `à ${a.d.toFixed(1)} m, rien pour vous`); await av(0.6); await photo('3-apres'); await av(2);
// Trop près : ça fait mal, sans tuer. Une esquive au bon moment protège.
const pres = await E((v, ab, i) => { const f = v.monde.FUTS[i]; f.saute = false; const S = v.S; S.pos.set(f.x + (f.cell[0] * 4 - f.x) * 0.95, 0, f.z + (f.cell[1] * 4 - f.z) * 0.95); ab.heros.pv = ab.heros.pvMax; v.direct.essai.P.invul = 0; v.direct.essai.sauter(f); const a = ab.heros.pv / ab.heros.pvMax; f.saute = false; ab.heros.pv = ab.heros.pvMax; v.direct.essai.P.invul = 0.3; v.direct.essai.sauter(f); return [a, ab.heros.pv / ab.heros.pvMax]; }, o); ok(pres[0] < 0.93 && pres[0] > 0.7, `trop près : il reste ${Math.round(pres[0] * 100)} % de vie`); ok(pres[1] === 1, 'une esquive au bon moment protège');
// Un fût à côté d'un autre suit.
const chaine = await E((v, ab, i) => { const F = v.monde.FUTS, f = F[i], g = { id: 'k999', o: { visible: true }, x: f.x + (f.cell[0] * 4 - f.x), z: f.z + (f.cell[1] * 4 - f.z), cell: f.cell, zone: f.zone, saute: false }; F.push(g); f.saute = false; v.direct.essai.P.invul = 9; v.direct.essai.sauter(f); const tout = g.saute; for (let t = 0; t < 0.6; t += 1 / 30) v.avancer1(1 / 30); return [tout, g.saute]; }, o); ok(!chaine[0] && chaine[1], 'le fût voisin suit, un instant après');
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
