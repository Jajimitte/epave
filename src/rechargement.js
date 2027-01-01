// Recharger se voit : l'arme bascule, la main gauche retire le chargeur (ou le tambour, la bouteille, les
// condensateurs), en rapporte un plein et l'enclenche. Les modèles sont d'un seul tenant : on retrouve ici la pièce
// et le gant parmi leurs morceaux, sans refaire les fichiers. Repères et rythme : data/combatDirect.js, RECHARGE.
import { RECHARGE } from '../data/combatDirect.js';

const doux = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// Les morceaux d'un maillage : les triangles qui se touchent. Rend pour chacun ses triangles et sa boîte.
function morceaux(g) {
  const P = g.attributes.position, I = g.index.array, pere = new Int32Array(P.count), vus = new Map();
  for (let i = 0; i < P.count; i++) { const c = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`; if (vus.has(c)) pere[i] = vus.get(c); else { vus.set(c, i); pere[i] = i; } }
  const tete = (i) => { while (pere[i] !== i) { pere[i] = pere[pere[i]]; i = pere[i]; } return i; };
  for (let i = 0; i < I.length; i += 3) { const a = tete(I[i]), b = tete(I[i + 1]); pere[b] = a; pere[tete(I[i + 2])] = a; }
  const l = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const c = tete(I[i]); let m = l.get(c); if (!m) l.set(c, m = { t: [], min: [9e9, 9e9, 9e9], max: [-9e9, -9e9, -9e9] }); m.t.push(i);
    for (let j = 0; j < 3; j++) { const v = I[i + j], q = [P.getX(v), P.getY(v), P.getZ(v)]; for (let a = 0; a < 3; a++) { m.min[a] = Math.min(m.min[a], q[a]); m.max[a] = Math.max(m.max[a], q[a]); } }
  }
  return [...l.values()];
}
function extraire(THREE, g, liste) { const n = new THREE.BufferGeometry(), I = g.index.array, t = []; for (const m of liste) for (const i of m.t) t.push(I[i], I[i + 1], I[i + 2]); for (const a in g.attributes) n.setAttribute(a, g.attributes[a]); n.setIndex(t); return n; }

// enMain : le groupe qui porte l'arme ; ses maillages sont à l'échelle 6 (art/blender/decor/objets.py).
export function creerRechargement({ THREE, enMain }) {
  const ECH = 6, tri = new Map(), depart = new THREE.Vector3(...RECHARGE.loin), v = new THREE.Vector3(); let courant = null, pose = 0;
  function trier(g, nom) {
    let r = tri.get(g); if (r) return r; const b = RECHARGE.pieces[nom].boite, piece = [], main = [], reste = [];
    for (const m of morceaux(g)) {
      const a = m.min.map((x) => x / ECH), z = m.max.map((x) => x / ECH);
      if (a.every((x, i) => x >= b[i][0] && z[i] <= b[i][1])) piece.push(m); else reste.push(m);
      // le gant et la manche : derrière et sous l'arme, sauf la poignée, droite et fine
      if ((a[2] + z[2]) / 2 > 0.1 && (a[1] + z[1]) / 2 < -0.045 && !(z[1] - a[1] > 0.1 && z[0] - a[0] < 0.05)) main.push(m);
    }
    r = { piece: extraire(THREE, g, piece), main: extraire(THREE, g, main), reste: extraire(THREE, g, reste) }; tri.set(g, r); return r;
  }
  function preparer() {
    const kit = enMain.children[0]; if (!kit || kit === courant?.kit) return courant; const m = kit.children.find((o) => o.isMesh && o.geometry.index.count > 9000); courant = { kit }; if (!m) return courant;
    const nom = m.material.name in RECHARGE.pieces ? m.material.name : 'arme', r = trier(m.geometry, nom), mk = (g) => { const o = new THREE.Mesh(g, m.material); o.scale.copy(m.scale); o.frustumCulled = false; return o; };
    const piece = new THREE.Group(), main = new THREE.Group(), gant = mk(r.main); gant.scale.x *= -1; main.add(gant); piece.add(mk(r.piece)); m.geometry = r.reste; kit.add(piece, main); main.visible = false;
    return Object.assign(courant, { piece, main, R: RECHARGE.pieces[nom] });
  }
  return {
    // t : 0 à 1 pendant qu'on recharge, 0 sinon. Rend de combien l'arme bascule, et la secousse du moment.
    jouer(t) {
      const c = preparer(); if (!c?.piece) return { incline: 0, choc: 0 }; if (t <= 0 || t >= 1) { if (pose) { pose = 0; c.piece.position.set(0, 0, 0); c.piece.rotation.set(0, 0, 0); c.main.visible = false; } return { incline: 0, choc: 0 }; }
      pose = 1; const sorti = doux(0.2, 0.37, t) * (1 - doux(0.38, 0.52, t)), main = 1 - doux(0.03, 0.17, t) + doux(0.58, 0.76, t), { sort, prise } = c.R, tire = Math.min(1, sorti * 3.2), suite = sorti * sorti;
      // d'abord dans l'axe du logement, ensuite vers le bas, hors de vue
      c.piece.position.set(sort[0] * tire - 0.10 * suite, sort[1] * tire - 0.30 * suite, sort[2] * tire + 0.10 * suite); c.piece.rotation.set(0.5 * suite, 0, 0.35 * suite);
      c.main.visible = main < 0.99; c.main.position.set(...prise).add(c.piece.position).add(v.copy(depart).multiplyScalar(main)); c.main.rotation.set(0.35 * suite, 0, 0.2 * suite);
      const coup = (a, d) => (t > a ? Math.exp(-(t - a) * d) : 0); return { incline: doux(0, 0.16, t) * (1 - doux(0.86, 1, t)), choc: coup(0.52, 26) * 0.8 + coup(0.82, 24), retrait: coup(0.22, 30) * 0.4 };
    },
    get essai() { return preparer(); },
  };
}
