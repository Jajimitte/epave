// Astéroïdes : ceux qui sont hors de l'écran ne sont pas dessinés, et aucun de ceux qu'on voit, même
// d'un seul sommet au bord, n'est écarté ; à plusieurs endroits et à plusieurs zooms. node tests/rochers.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const PORT = Number(process.env.EPAVE_PORT) || 8851, serveur = await demarrerServeur(PORT), nav = await lancerNavigateur();
let ko = 0; const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) ko++; }, erreurs = [];
const p = await (await nav.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); p.on('pageerror', (e) => erreurs.push(e.message));
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.EPAVE?.pret, null, { timeout: 60000 });
await p.getByRole('button', { name: 'Nouvelle partie' }).click(); await p.evaluate(() => window.EPAVE.partir(1063, 10));
await p.waitForFunction(() => window.EPAVE.expedition.pret, null, { timeout: 120000 }); await p.evaluate(() => { window.EPAVE.expedition.fluiditeAuto = false; }); await p.waitForTimeout(1500);
// Tous les rochers sont dessinés le temps d'une image ; on note le verdict du tri pour chacun, puis on
// projette chaque sommet à l'écran. Le tri passe avant ceux de Three.js : ses n premiers verdicts sont les bons.
const controle = () => p.evaluate(() => {
  const x = window.EPAVE.expedition, I = x.rendu.interne, T = I.THREE, P = T.Frustum.prototype, vrai = P.intersectsSphere, verdict = [];
  P.intersectsSphere = function (b) { verdict.push(vrai.call(this, b)); return true; }; x.mesurerImage(); P.intersectsSphere = vrai;
  const m = I.rochers, n = m.count, pos = m.geometry.attributes.position, M = new T.Matrix4(), v = new T.Vector3(); let gardes = 0, fautes = 0;
  for (let k = 0; k < n; k++) {
    if (verdict[k]) { gardes++; continue; } m.getMatrixAt(k, M); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let j = 0; j < pos.count; j++) { v.fromBufferAttribute(pos, j).applyMatrix4(M).project(I.camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    if (x1 > -1 && x0 < 1 && y1 > -1 && y0 < 1) fautes++;
  }
  return { zoom: I.zoom, n, gardes, fautes };
});
const l = [], note = async () => { const r = await controle(); l.push(r); console.log(`     zoom ${r.zoom.toFixed(2)} : ${r.gardes} dessinés sur ${r.n}, ${r.fautes} à tort`); };
await note();
for (const t of ['KeyT', 'KeyT', 'KeyR', 'KeyR', 'KeyR', 'KeyR', 'KeyR']) { await p.keyboard.press(t); await p.waitForTimeout(1800); await note(); }
for (const [x, y] of [[9000, 2000], [-6000, 8000], [3000, -9000]]) { await p.evaluate(([x, y]) => window.EPAVE.expedition.teleporter(x, y), [x, y]); await p.waitForTimeout(1500); await note(); }
ok(new Set(l.map((r) => r.zoom.toFixed(2))).size >= 4, 'plusieurs zooms essayés');
ok(l.every((r) => r.fautes === 0), 'aucun astéroïde visible n\'est écarté');
const n = l.reduce((a, r) => a + r.n, 0), g = l.reduce((a, r) => a + r.gardes, 0);
ok(g > 0 && g < n * 0.6, `ceux qui sont hors de l'écran ne sont plus dessinés (${g} sur ${n})`);
ok(!erreurs.length, `aucune erreur ${erreurs.join(' | ')}`);
await nav.close(); serveur.close?.(); process.exit(ko ? 1 : 0);
