// Chez nous, vu du poste : l'astéroïde d'où l'on part, avec les bâtiments que le joueur a vraiment bâtis
// (assets/modeles/base, lumière déjà peinte), la faille qui rougeoie derrière et deux navettes qui vont et viennent.
// creerChezNous(A, E, batiments) -> Promise<{ image(dt, t), liberer() }> ; batiments : [[nom du modèle, terrain]].
import { CHEZ_NOUS as C } from '../data/cockpit.js';
import { TERRAINS } from '../data/base.js';
import { piece, matiere, pret } from './coques3d.js';
import { charger } from './baseFormes.js';
import { creerAlea } from './alea.js';

export async function creerChezNous(A, E, batiments) {
  const { THREE } = A, { glow, detail } = E.outils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), h = creerAlea(77), R = C.rayon;
  const [modeles] = await Promise.all([Promise.all(batiments.map(([nom, t]) => charger(nom).then((P) => ({ P, t })).catch(() => null))), pret('rocher')]);
  const g = new THREE.Group(), roche = detail(matiere('rocher', 'cockpit'), 12, 0), jetables = [], blocs = []; roche.color.set(0x8a7464); jetables.push(roche);
  // Un gros corps aplati pour la terrasse, deux épaules derrière : la faille passe entre elles.
  for (const [x, y, z, a, b, c, t] of C.blocs) { const m = new THREE.Mesh(piece('rocher', 'corps').geo, roche); m.position.set(x, y, z); m.scale.set(a, b, c); m.rotation.y = t; g.add(m); blocs.push(m); }
  g.position.set(...C.pos); g.rotation.set(C.penche, C.tour, 0); g.updateMatrixWorld(true); E.scene.add(g);
  const rc = new THREE.Raycaster(), haut = V(0, 1, 0).transformDirection(g.matrixWorld), sol = (x, z) => { const p = g.localToWorld(V(x, R * 3, z)); rc.set(p, haut.clone().negate()); const u = rc.intersectObjects(blocs, false)[0]; return u ? g.worldToLocal(u.point.clone()).y : null; };
  const feux = [], feu = (x, y, z, taille, couleur, ph = 0) => { const s = glow(couleur, taille, 0.9); s.position.set(x, y, z); g.add(s); feux.push({ s, ph }); return s; };
  for (const M of modeles) {
    if (!M) continue; const [x, z] = TERRAINS[M.t], y = [[0, 0], [-5, 0], [5, 0], [0, 5], [0, -5]].reduce((m, [a, b]) => Math.min(m, sol(x + a, z + b) ?? m), Infinity); if (!Number.isFinite(y)) continue;
    const tex = M.P.tex.clone(); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; const mat = new THREE.MeshBasicMaterial({ map: tex, color: C.teinte }); jetables.push(tex, mat);
    const m = new THREE.Mesh(M.P.geo, mat); m.position.set(x, y - 0.6, z); g.add(m); feu(x + 3, y + M.P.h + 0.8, z, 3.2, 0xffb060, h() * 6);
  }
  // La faille : ce qui bat au fond déborde entre les deux épaules, et lèche la terrasse.
  const coeur = glow(0xffa252, C.lueur, 0.5), lampe = new THREE.PointLight(0xffb070, C.force, 190, 1.5); coeur.position.set(...C.coeur); lampe.position.set(C.coeur[0], C.coeur[1] + 8, C.coeur[2] + 14); const projecteur = new THREE.PointLight(0xffe0b8, C.terrasse, 170, 1.4); projecteur.position.set(-6, 46, 46); g.add(coeur, lampe, projecteur); // les lampadaires de la terrasse
  for (const [x, z] of C.balises) { const y = sol(x, z); if (y !== null) feu(x, y + 2, z, 2.6, 0xff5a34, h() * 6); }
  const navettes = [0, 0.5].map((k) => { const a = glow(0xffe2b8, 3, 1), b = glow(0xff5a34, 1.8, 1); g.add(a, b); return { a, b, k }; }), p = V(), q = V();
  for (const b of blocs) E.rochers.push({ p: b.getWorldPosition(V()), r: Math.max(b.scale.x, b.scale.z) * 0.92, i: -1 });
  const ou = (k, v) => { const a = k * 6.283; return v.set(Math.cos(a) * 78, 34 + Math.sin(a * 2) * 9, Math.sin(a) * 52 + 12); };
  return {
    image(dt, t) {
      const bat = 0.5 + 0.5 * Math.sin(t * 0.9); coeur.material.opacity = 0.26 + 0.16 * bat; lampe.intensity = C.force * (0.7 + 0.3 * bat);
      for (const f of feux) f.s.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 + f.ph)) ** 4;
      for (const n of navettes) { const k = (t * 0.011 + n.k) % 1; n.a.position.copy(ou(k, p)); n.b.position.copy(ou(k - 0.006, q)); n.b.material.opacity = Math.sin(t * 7) > 0.4 ? 1 : 0.1; }
    },
    liberer() { jetables.forEach((x) => x.dispose()); },
  };
}
