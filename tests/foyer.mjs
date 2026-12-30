// Les vaisseaux habités sont meublés (data/foyer.js), et on peut toujours y marcher : les cinq équipages l'un après l'autre.
// node tests/foyer.mjs [rang...]
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const { EQUIPAGES } = await import('../data/equipages.js'), { FOYER, AFFICHES } = await import('../data/foyer.js');
let ko = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) ko++; };
ok(EQUIPAGES.every((E) => FOYER[E.id]?.salles.length === E.salles.length), 'chaque équipage a ses meubles, salle par salle');
ok(Object.values(FOYER).flatMap((F) => [...F.salles.flatMap((s) => s.murs), ...F.coursive.murs]).filter((n) => n.startsWith('affiche:')).every((n) => AFFICHES[n.slice(8)]), 'chaque affiche existe');
const PORT = Number(process.env.EPAVE_PORT || 8876), serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = [];
const p = await (await nav.newContext({ viewport: { width: 640, height: 400 } })).newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /^Visière :/.test(m.text())) erreurs.push(m.text()); });
await p.addInitScript(() => localStorage.setItem('epave.options', JSON.stringify({ version: 2, champ: 1100, vueEpave: 'visiere' })));
const EN_VOL = () => window.EPAVE.expedition.pret && window.EPAVE.ecrans.actuel === 'expedition';
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 }); await p.getByRole('button', { name: 'Nouvelle partie' }).click(); await p.evaluate(() => window.EPAVE.partir(1063)); await p.waitForFunction(EN_VOL, null, { timeout: 90000 });
const rangs = process.argv.slice(2).map(Number).filter((n) => EQUIPAGES[n]); for (const r of rangs.length ? rangs : EQUIPAGES.keys()) {
  const E = EQUIPAGES[r], w = await p.evaluate((n) => { const x = window.EPAVE.expedition, v = x.etat.pois.find((q) => q.nom === n); x.teleporter(v.x + 160, v.y); x.combat?.essai?.vider?.(); x.combat.essai.invulnerable = 1e9; return { x: v.x, y: v.y }; }, E.nom);
  await p.waitForTimeout(700); const e = await p.evaluate((v) => window.EPAVE.expedition.versEcran(v.x, v.y), w); await p.mouse.click(e.x, e.y); await p.locator('dialog[open] button[data-id="aborder"]').click();
  await p.waitForFunction(() => window.EPAVE.abordage.pret && window.EPAVE.abordage.visiere?.essai.S.pos, null, { timeout: 90000 });
  const q = await p.evaluate(() => {
    const v = EPAVE.abordage.visiere.essai, M = v.monde, N = v.N, foyer = M.world.userData.foyer, pas = 0.16, ob = M.obstacles.map((o) => [o.x, o.z, o.r + 0.3]);
    const mur = (x, z, d) => v.R.arete(x, z, x + [0, 1, 0, -1][d], z + [-1, 0, 1, 0][d]);
    const libre = (x, z) => { const cx = Math.round(x / 4), cz = Math.round(z / 4), a = x - cx * 4, b = z - cz * 4; if (N.lab(cx, cz) === '.') return false; for (let d = 0; d < 4; d++) { const e = mur(cx, cz, d), k = [-b, a, b, -a][d], lat = d % 2 ? b : a; if (e === 'ouvert' || k < 1.46) continue; if (e === 'porte' && Math.abs(lat) < 0.46) continue; return false; } return ob.every(([ox, oz, r]) => Math.hypot(ox - x, oz - z) >= r); };
    const [sx, sz] = N.zones.S.cases[0], vu = new Set(), file = [], voir = (i, j) => { const k = `${i},${j}`; if (!vu.has(k) && libre(i * pas, j * pas)) { vu.add(k); file.push([i, j]); } };
    for (let i = -4; i <= 4 && !file.length; i++) for (let j = -4; j <= 4 && !file.length; j++) voir(Math.round(sx * 4 / pas) + i * 2, Math.round(sz * 4 / pas) + j * 2);
    while (file.length) { const [i, j] = file.pop(); voir(i + 1, j); voir(i - 1, j); voir(i, j + 1); voir(i, j - 1); }
    const P = [...vu].map((k) => k.split(',').map((n) => n * pas)), gens = v.objets.filter((h) => h.pose.genre === 'personne').map((h) => [h.pose.qui, Math.min(...P.map(([x, z]) => Math.hypot(x - h.o.position.x, z - h.o.position.z)))]);
    const cases = Object.values(N.zones).flatMap((z) => z.cases), loin = cases.filter(([x, z]) => !P.some(([a, b]) => Math.hypot(a - x * 4, b - z * 4) < 1.3)); return { foyer, gens, loin, n: cases.length };
  });
  const voulu = FOYER[E.id].salles.reduce((n, s) => n + s.murs.length + Object.keys(s.devant || {}).length, 0);
  ok(q.foyer?.meubles >= voulu * 0.8, `${E.nom} : meublé (${q.foyer?.meubles} meubles)`);
  ok(!q.loin.length && q.gens.every(([, d]) => d < 2), `${E.nom} : on va partout et on approche chacun (${q.gens.map(([g, d]) => `${g} ${d.toFixed(1)} m`).join(', ')}${q.loin.length ? ` ; hors d'atteinte : ${JSON.stringify(q.loin)}` : ''})`);
  for (let k = 0; k < 3 && !await p.evaluate(EN_VOL); k++) { await p.keyboard.press('KeyX'); await p.waitForTimeout(700); await p.keyboard.press('KeyX'); await p.waitForFunction(EN_VOL, null, { timeout: 8000 }).catch(() => {}); }
  await p.waitForFunction(EN_VOL, null, { timeout: 30000 });
}
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(ko ? 1 : 0);
