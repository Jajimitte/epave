// Les quatre armes de l'atelier, en main dans une épave : node tests/armes-epave.mjs [dossier]. Vrai navigateur, vrai clic.
import { mkdirSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { ARME, ARMES } from '../data/combatDirect.js';
import { EQUIPEMENT } from '../data/heros.js';
const dossier = process.argv[2] || 'captures', PORT = Number(process.env.EPAVE_PORT) || 8889, QUOI = process.argv[3]; mkdirSync(dossier, { recursive: true }); let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
// Chaque arme plus chère vaut mieux que la précédente, sans écraser le jeu (dégâts d'un héros neuf, rechargement compris, sur une créature à trois mètres).
{ const l = EQUIPEMENT.filter((e) => e.emplacement === 'arme').map((e) => { const a = { ...ARME, ...ARMES[e.id] }, d = (10 + e.stats.degats) * a.force * (a.eventail ? 3 : 1); return d * a.chargeur / (a.chargeur * a.cadence + a.recharge); });
  ok(l.length === 4 && l.every((v, i) => !i || (v > l[i - 1] * 1.03 && v < l[i - 1] * 2)), `chaque arme vaut mieux que la précédente (${l.map((v) => v.toFixed(0)).join(', ')} dégâts par seconde)`); }
const serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = [], p = await (await nav.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', (e) => erreurs.push(e.stack || e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) erreurs.push(m.text()); });
const E = (f, a) => p.evaluate(`(${f})(ESSAI.visiere.essai, ESSAI.ab, ${JSON.stringify(a ?? null)})`), av = (s) => E((v, ab, s) => { for (let t = 0; t < s; t += 1 / 30) v.avancer1(1 / 30); }, s), photo = async (n) => { await p.evaluate('ESSAI.visiere.image0(0.0001, false)'); await p.screenshot({ path: `${dossier}/arme-${n}.png` }); };
// Le héros dans la plus longue salle, les créatures posées devant lui : [en avant, sur le côté].
const PLACER = (v, ab, ou) => {
  let m = null; for (const id in v.N.zones) { const C = v.N.zones[id].cases, a = (x, z) => C.some((c) => c[0] === x && c[1] === z); for (const [x, z] of C) for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { let n = 1; while (a(x + dx * n, z + dz * n)) n++; if (!m || n > m.n) m = { n, x, z, dx, dz, id }; } }
  const S = v.S, px = m.x * 4 - m.dx * 1.2, pz = m.z * 4 - m.dz * 1.2; S.pos.set(px, 0, pz); S.x = m.x; S.z = m.z; S.mt = 1; S.zone = m.id; S.yaw = S.yawT = Math.atan2(-m.dx, -m.dz); S.tang = 0; ab.heros.pv = ab.heros.pvMax; for (const f of v.monde.FUTS) f.saute = true;
  const P = v.direct.essai.P; P.tangRecul = P.tir = P.recharge = P.disp = 0; P.invul = 99; P.balles = v.direct.chargeur; const ms = v.mobs.filter((q) => q.type === 'carcasse').slice(0, ou.length); for (const q of v.mobs) if (!ms.includes(q)) { q.state = 'mort'; q.mk.g.visible = false; }
  ms.forEach((q, i) => { const [l, c] = ou[i]; q.pos.set(px + m.dx * l - m.dz * c, 0, pz + m.dz * l + m.dx * c); q.tpos.copy(q.pos); q.x = Math.round(q.pos.x / 4); q.z = Math.round(q.pos.z / 4); q.zone = m.id; q.e.pv = q.e.pvMax = 400; q.e.mort = false; q.state = 'dort'; }); window.MS = ms; return { n: ms.length, salle: m.n };
};
const PV = () => E(() => MS.map((m) => Math.round(400 - m.e.pv)));
// Le regard sur la première créature, à cette hauteur.
const VISER = (v, ab, h) => { const S = v.S, m = MS[0], dx = m.pos.x - S.pos.x, dz = m.pos.z - S.pos.z; S.yaw = S.yawT = Math.atan2(-dx, -dz); S.tang = Math.atan2(h - 1.62, Math.hypot(dx, dz)); v.direct.essai.P.tangRecul = 0; v.direct.essai.P.tir = 0; };
const placer = async (l) => { const r = await E(PLACER, l); await av(0.07); return r; }, viser = async (h) => { await E(VISER, h); await av(0.03); await E(() => { for (const m of MS) m.mk.g.updateWorldMatrix(true, true); }); }, clic = async () => { await p.mouse.down(); await p.mouse.up(); await av(0.05); };
// À l'accueil de l'essai, on choisit la sienne ; tout tient à l'écran.
if (!QUOI) { await p.goto(`http://localhost:${PORT}/?essai=cockpit`); await p.waitForSelector('.armes'); const a = await p.textContent('.armes p'); await p.click('.armes label:nth-child(4)'); const r = await p.evaluate(() => [document.querySelector('.armes :checked').value, document.querySelector('.armes p').textContent, document.querySelector('.carte').scrollHeight <= innerHeight, Math.min(...[...document.querySelectorAll('.armes label')].map((l) => l.offsetHeight))]); ok(r[0] === 'lancearc' && r[1] !== a && r[2] && r[3] >= 44, `l'accueil de l'essai laisse choisir son arme (${r})`); }
for (const id of ['pistolet', 'cloueur', 'decoupeuse', 'lancearc']) {
  if (QUOI && QUOI !== id) continue; const A = { ...ARME, ...ARMES[id] };
  await p.goto(`http://localhost:${PORT}/?essai=combat&destin=feu&arme=${id}`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 }); await p.waitForFunction(() => window.ESSAI.visiere.essai.prise, null, { timeout: 15000 }).catch(() => {});
  await p.evaluate(() => { const v = ESSAI.visiere; v.image0 = v.image; v.image = () => {}; }); await av(0.1);
  const t = await E((v) => ({ modele: v.direct.essai.modele(), balles: v.direct.essai.P.balles, tout: v.S.munitions })); ok(t.modele.includes(A.modele || 'arme') && t.balles === A.chargeur && t.tout === A.munitions, `${id} : en main, ${t.balles} coups sur ${t.tout} (${t.modele})`);
  await placer([[3, -0.7], [3.4, 1.3], [3.6, -2.2]].slice(0, 3)); await av(0.05); await photo(`${id}-1`);
  if (id === 'pistolet') { await placer([[3, 0], [4.4, 0]]); await viser(1.65); await clic(); const d = await PV(); ok(d[0] > 0 && !d[1], `pistolet : la balle s'arrête dans la première (${d})`); await photo(`${id}-2`); }
  if (id === 'cloueur') { await placer([[2.6, 0], [4, 0]]); await viser(1.65); const a = await E(() => MS[0].pos.toArray()); await clic(); const d = await PV(), b = await E(() => MS[0].pos.toArray()); await photo(`${id}-2`); ok(d[0] > 0 && d[1] > 0, `cloueur : le rivet traverse (${d})`); ok(Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.15, 'et il repousse'); }
  if (id === 'decoupeuse') {
    await placer([[2.4, 0], [2.6, 1.5]]); await viser(0.45); await p.mouse.down(); await p.mouse.up(); await av(0.03); await photo(`${id}-2`); let n = 1; while (n < 12 && await E(() => !MS[0].ia.jambes)) { await viser(0.45); await clic(); n++; await E((v) => { const P = v.direct.essai.P; P.balles = 6; P.recharge = 0; v.S.munitions = 36; }); } ok(n < 12, `découpeuse : les jambes tranchées en ${n} coups`);
    const l = await placer([[10.5, 0]]); if (l.salle >= 3) { await viser(1.65); await clic(); const u = await E((v) => [400 - MS[0].e.pv, MS[0].pos.distanceTo(v.S.pos), MS[0].type]); ok(u[0] === 0, `découpeuse : trop loin, elle ne porte pas (${u})`); } }
  if (id === 'lancearc') { await placer([[2.8, 0], [3.4, 1.4], [3.8, -1.5]]); await viser(1.65); await p.mouse.down(); await p.mouse.up(); await av(0.03); await photo(`${id}-2`); await av(0.25); const d = await PV(); ok(d.filter((q) => q > 0).length === d.length && d[1] < d[0], `lance-arc : l'arc saute d'une créature à l'autre (${d})`); }
  const r = await E((v) => { const D = v.direct, P = D.essai.P; P.balles = 1; P.tir = P.recharge = 0; v.S.munitions = 20; D.essai.recharger(); const t = P.recharge; for (let i = 0; i < 75; i++) v.avancer1(1 / 30); const a = v.S.munitions, c = D.trouver(); return { t, b: P.balles, n: c.n, texte: c.texte, a, apres: v.S.munitions }; }); ok(r.t === A.recharge && r.b === A.chargeur && A.caisse.includes(r.n), `${id} : il se recharge, une caisse rend ${r.texte}`);
}
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
