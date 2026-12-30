// Les pièces d'une épave vues de près : la lumière du casque sur ce qui est collé, les plaques des casiers,
// le plafond qui ne perce pas les murs. node tests/pieces.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
import { marche } from './marche.mjs';
const PORT = Number(process.env.EPAVE_PORT || 8871), serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = []; let echecs = 0;
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };
const p = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 });
await p.evaluate(() => { ESSAI.visiere.image = () => {}; const v = ESSAI.visiere.essai; let r = v.objets[0].o; while (r.parent) r = r.parent; window.SC = r; });

const lum = await p.evaluate(() => {
  const v = ESSAI.visiere.essai, S = v.S, m = v.mobs.find((q) => q.type === 'carcasse'), C = v.N.zones[m.zone].cases, [c, o] = C.flatMap((a) => C.filter((b) => Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) === 1).map((b) => [a, b]))[0];
  let casque = null, lampe = null; SC.traverse((x) => { if (x.isPointLight && x.distance === 7 && x.decay === 1.8) casque = x; if (x.isSpotLight && x.angle < 0.7 && x.distance === 26) lampe = x; });
  const voir = (d) => { v.regarder(...o, 0); S.lamp = true; const dx = o[0] - c[0], dz = o[1] - c[1]; for (let i = 0; i < 24; i++) { ESSAI.ab.heros.pv = ESSAI.ab.heros.pvMax; m.state = 'dort'; m.pos.set(c[0] * 4, 0, c[1] * 4); m.tpos.copy(m.pos); m.mk.g.position.copy(m.pos); S.pos.set(m.pos.x + dx * d, 0, m.pos.z + dz * d); S.yaw = S.yawT = Math.atan2(dx, dz); S.tang = 0; v.avancer1(1 / 30); } return [casque.intensity, lampe.intensity]; };
  return { loin: voir(3.4), pres: voir(0.6) };
});
ok(lum.pres[0] < lum.loin[0] * 0.2 && lum.pres[1] < lum.loin[1] * 0.35, `une créature collée au visage n'est pas brûlée de blanc (casque ${lum.loin[0].toFixed(2)} -> ${lum.pres[0].toFixed(2)}, lampe ${lum.loin[1].toFixed(1)} -> ${lum.pres[1].toFixed(1)})`);

const cas = await p.evaluate(() => { const v = ESSAI.visiere.essai, l = v.objets.filter((h) => h.pose.modele === 'casier').map((h) => { let q = null; h.o.traverse((x) => { if (x.geometry?.parameters?.width === 0.4 && x.geometry.parameters.height === 0.33) q = x.geometry.uuid; }); return q; }); return l; });
ok(cas.length > 1 && cas.every(Boolean) && new Set(cas).size === cas.length, `chaque casier a sa plaque (${cas.length}, ${new Set(cas).size} noms)`);

// Le bas du plafond, là où il touche les murs, reste au-dessus du haut de leurs plaques inclinées (2,93 m).
const bas = await p.evaluate(() => { let y = 9; const m = []; SC.traverse((x) => { if (!x.isInstancedMesh || x.material.name !== 'sols') return; x.geometry.computeBoundingBox(); if (x.geometry.boundingBox.min.y < 2) return; const P = x.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.abs(P.getX(i)), b = Math.abs(P.getZ(i)), h = P.getY(i); if (Math.max(a, b) < 1.86 && Math.min(a, b) > 1.25 && Math.min(a, b) < 1.36) y = Math.min(y, h + x.instanceMatrix.array[13]); } }); return y; });
ok(bas > 2.93 && bas < 3.1, `le plafond ne perce pas les murs (${bas.toFixed(2)} m)`);
// Un brancard de l'infirmerie : on ne passe pas au travers, rien n'est posé dedans, et il ne bouche rien. Trois épaves qui en ont.
for (const g of [11, 14, 15]) {
  await p.unroute('**/src/essaiCombat.js*'); await p.route('**/src/essaiCombat.js*', async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace(/epaves: \[[^\]]*\]/, `epaves: [${g}]`) }); });
  await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 });
  await p.evaluate(`window.marche = ${marche}`); const q = await p.evaluate(() => {
    ESSAI.visiere.image = () => {}; const v = ESSAI.visiere.essai, M = v.monde, { P, loin, n } = marche(v), dist = (x, z) => Math.min(...P.map(([a, b]) => Math.hypot(a - x, b - z)));
    const bouts = M.brancards.flatMap((b) => b.bouts), dedans = M.obstacles.filter((o) => o.r !== 0.36 && bouts.some(([x, z]) => Math.hypot(x - o.x, z - o.z) < 0.5)).length;
    return { n: M.brancards.length, travers: Math.min(...bouts.map(([x, z]) => dist(x, z))), dedans, loin, cases: n, fouille: v.objets.filter((h) => !h.dyn && dist(h.o.position.x, h.o.position.z) > 2).map((h) => h.pose.genre) };
  });
  ok(q.n && q.travers > 0.6 && !q.dedans, `épave ${g} : ${q.n} brancards solides, rien dedans (${q.travers.toFixed(2)} m, ${q.dedans})`);
  ok(!q.loin.length && !q.fouille.length, `épave ${g} : on va partout (${q.cases} cases) et on atteint tout ${JSON.stringify([q.loin, q.fouille])}`);
}
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
