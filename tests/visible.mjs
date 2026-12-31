// On voit venir les créatures : chacune, debout à 12 m au bout d'une coursive, se détache du décor malgré la poussière.
// La même image avec et sans elle ; on compte les points qui changent nettement. node tests/visible.mjs
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';
const PORT = Number(process.env.EPAVE_PORT || 8879), serveur = await demarrerServeur(PORT), nav = await lancerNavigateur(), erreurs = []; let echecs = 0;
const ok = (c, t) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${t}`); if (!c) echecs++; };
for (const destin of (process.argv[2] || 'abandon,froid,feu,chair').split(',')) {
// Un navigateur neuf à chaque fois : la finesse baisse toute seule sur une machine lente, et le jeu s'en souvient.
const p = await (await nav.newContext({ viewport: { width: 960, height: 540 } })).newPage(); p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await p.goto(`http://localhost:${PORT}/?essai=combat&destin=${destin}`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 90000 });
await p.evaluate(() => { ESSAI.visiere.image0 = ESSAI.visiere.image; ESSAI.visiere.image = () => {}; });
// Sans l'éclaircissement (`loin`), on mesurait 466, 298 et 201 points ; la sentinelle est la plus mince.
for (const type of ['rejeton', 'carcasse', 'sentinelle']) {
  const r = await p.evaluate((type) => {
    const v = ESSAI.visiere.essai, S = v.S, N = v.N, m = v.mobs.find((q) => q.type === type); let L = null;
    for (const id in N.zones) for (const [x, z] of N.zones[id].cases) for (const [d, [dx, dz]] of [[0, -1], [1, 0], [0, 1], [-1, 0]].entries()) { let n = 0; while (N.lab(x + dx * (n + 1), z + dz * (n + 1)) === id) n++; if (!L || n > L.n) L = { n, x, z, d, dx, dz }; }
    for (const o of v.mobs) if (o !== m) { o.state = 'dort'; o.pos.set(-400, 0, -400); o.tpos.copy(o.pos); o.mk.g.visible = false; }
    v.regarder(L.x, L.z, L.d); S.lamp = true; v.direct.reveiller([m]); const ici = [S.pos.x, S.pos.z, S.yaw];
    for (let i = 0; i < 40; i++) { ESSAI.ab.heros.pv = ESSAI.ab.heros.pvMax; m.state = 'combat'; m.pos.x = m.tpos.x = L.x * 4 + L.dx * 12; m.pos.z = m.tpos.z = L.z * 4 + L.dz * 12; v.avancer1(1 / 30); S.pos.x = ici[0]; S.pos.z = ici[1]; S.yaw = S.yawT = ici[2]; S.tang = -0.05; }
    m.pos.x = L.x * 4 + L.dx * 12; m.pos.z = L.z * 4 + L.dz * 12; m.mk.g.position.x = m.pos.x; m.mk.g.position.z = m.pos.z;
    const toile = v.moteur.renderer.domElement, c = document.createElement('canvas'); c.width = 960; c.height = 540; const g = c.getContext('2d', { willReadFrequently: true });
    const lire = () => { ESSAI.visiere.image0(0.0001, false); g.drawImage(toile, 0, 0, 960, 540); return g.getImageData(360, 170, 240, 200).data; };
    // Trois fois, et la valeur du milieu : un néon qui grésille entre les deux images change tout l'écran.
    const R = []; for (let k = 0; k < 3; k++) {
      m.mk.g.visible = true; const a = lire().slice(); m.mk.g.visible = false; const b = lire(); m.mk.g.visible = true;
      let n = 0, s = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d > 36) { n++; s += d / 3; } } R.push({ points: n, ecart: n ? s / n : 0 });
    }
    return R.sort((p, q) => p.points - q.points)[1];
  }, type);
  ok(r.points > (type === 'sentinelle' ? 350 : 700) && r.ecart > 34, `${destin}, ${type} : on le voit venir à 12 m (${r.points} points, écart ${r.ecart.toFixed(0)})`);
}
await p.close();
}
ok(!erreurs.length, `aucune erreur ${erreurs.slice(0, 3).join(' | ')}`); await nav.close(); serveur.close?.(); process.exit(echecs ? 1 : 0);
