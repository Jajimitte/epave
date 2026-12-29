// Articulations des créatures (src/visiereArticule.js) : node tests/articule.mjs captures
// Les membres plient, une balle touche le membre là où il est dessiné, et les corps restent sur le plancher.
import { readFileSync } from 'node:fs';
import { demarrerServeur } from './serveur.mjs';
import { lancerNavigateur } from './navigateur.mjs';

const PORT = Number(process.env.EPAVE_PORT || 8791); let echecs = 0;
const dire = (ok, quoi, detail = '') => { if (!ok) echecs++; console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${quoi} ${detail}`); };
const POSER = /const POSER = `([\s\S]*?)`;\n/.exec(readFileSync(new URL('./direct.mjs', import.meta.url), 'utf8'))[1];
await demarrerServeur(PORT); const n = await lancerNavigateur(), p = await (await n.newContext({ viewport: { width: 700, height: 500 } })).newPage(), erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text().slice(0, 200)); });
await p.goto(`http://localhost:${PORT}/?essai=combat`); await p.waitForFunction(() => window.ESSAI); await p.click('button[data-mode="direct"]'); await p.waitForFunction(() => window.ESSAI.visiere?.essai.S.pos, null, { timeout: 60000 }); await p.waitForTimeout(1200);
await p.evaluate(() => { ESSAI.visiere.image = () => {}; });
for (const t of ['rejeton', 'carcasse', 'sentinelle']) {
  await p.evaluate(`(${POSER})(ESSAI.visiere.essai, ESSAI.ab, ['${t}', 2.4])`);
  const r = await p.evaluate(() => {
    const e = ESSAI.visiere.essai, T = ESSAI.visiere.atelier.THREE, m = window.M; for (let i = 0; i < 3; i++) e.avancer1(0.05);
    if (m.liens) m.haut = 0; m.eveil = 1; m.state = 'combat'; m.ia.mode = 'prepare'; m.ia.k = 0.9; for (let i = 0; i < 40; i++) e.creatures.animer(m, 1 / 60, i / 60, m); m.mk.g.updateMatrixWorld(true);
    const souples = []; m.mk.g.traverse((o) => { if (o.isSkinnedMesh) souples.push(o); });
    // Le bout du dernier os, tel qu'il est dessiné, doit être sous la balle qui le vise.
    const v = new T.Vector3(), w = new T.Vector3(), r = new T.Raycaster(); let vises = 0, touches = 0, plis = 0;
    for (const s of souples) {
      plis = Math.max(plis, ...s.skeleton.bones.slice(1).map((b) => Math.abs(b.rotation.x) + Math.abs(b.rotation.z)));
      const G = s.geometry.userData.segments; G.forEach((g, k) => { const l = g.index; for (let q = 0; q < l.count; q += Math.max(3, Math.floor(l.count / 18) * 3)) {
        v.set(0, 0, 0); let net = true; for (let i = 0; i < 3; i++) { const j = l.getX(q + i); if (s.geometry.attributes.skinWeight.getComponent(j, k) < 0.999) net = false; w.fromBufferAttribute(s.geometry.attributes.position, j); v.add(s.applyBoneTransform(j, w)); }
        if (!net) continue; v.multiplyScalar(1 / 3); s.localToWorld(v); const o = v.clone().add(new T.Vector3(0.7, 0.9, 0.5).normalize().multiplyScalar(3)); r.set(o, v.clone().sub(o).normalize()); vises++; if (r.intersectObject(s, false).some((h) => h.distance < 3.02 && h.object === s)) touches++; } });
    }
    m.state = 'mort'; m.dieT = 0; m.tpos.copy(m.pos); if (m.type !== 'sentinelle') { m.mk.b.position.set(0, 0, 0); m.mk.b.rotation.set(0, 0, 0); } for (let i = 0; i < 90; i++) e.creatures.animer(m, 1 / 30, i / 30, m); m.mk.g.updateMatrixWorld(true);
    let ab = 0, tout = 0; m.mk.g.traverse((o) => { if (!o.isMesh || o.name === 'liens') return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i += 23) { w.fromBufferAttribute(a, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, w); o.localToWorld(w); if (w.y > 2.2) continue; tout++; if (w.y < -0.03) ab++; } });
    return { souples: souples.length, plis: +plis.toFixed(2), vises, touches, enfoui: Math.round(ab / tout * 100) };
  });
  dire(r.souples > 0 && r.plis > 0.25, `${t} : les membres plient`, JSON.stringify(r)); dire(r.vises > 10 && r.touches === r.vises, `${t} : la balle touche le membre là où il est dessiné`, `${r.touches}/${r.vises}`); dire(r.enfoui < 30, `${t} : le corps reste sur le plancher`, `${r.enfoui} % dessous`);
}
dire(!erreurs.length, 'console sans erreur', JSON.stringify(erreurs)); console.log(echecs ? `${echecs} échec(s).` : 'Tout est bon.'); await n.close(); process.exit(echecs ? 1 : 0);
