// Les lieux de l'espace (refonte du 27 déc.) : sculptés et peints sous Blender
// (art/blender/vaisseaux/lieux.py, chargés par coques3d.js). Ici : leurs lampes, leurs étincelles et
// ce qui bouge.
//
// const L = creerLieux({ THREE, glow }) ;
// L.epave(sorte) : 0 croiseur brisé, 1 porte-conteneurs, 2 vaisseau-anneau ;
// L.debris(sorte) : 0 convoi broyé, 1 station éventrée, 2 avant-poste mort ;
// L.marchand(id) : id d'une station (data/equipages.js, data/stations.js) ; chacune a sa silhouette ; L.signal(), L.nid(mere), L.gardien() -> Group ; L.anneauPorte() -> Mesh à plat.
// userData : voir objets3d.js (rayon, haut, lampes, tourne, etincelles, pulse, onde).
// HAUT : sommet de chaque modèle, donné ici parce que la coque peut arriver après.

import { piece, matiere, LUEUR } from './coques3d.js';

const AMBRE = 0xff9a30, ROUGE = 0xff4a2a, VERT = 0x62e36c, CHAUD = 0xffb060;
// lampes : [x, y, z, taille, couleur] ; etincelles : [x, y, z]
const LIEUX = {
  epave0: { rayon: 40, haut: 13, lampes: [[-27.4, 11, -1.6, 4], [6, 0.4, 0, 3], [36, 1.5, -4, 3], [-15, 0, 2, 5, ROUGE], [23, 3.6, 2, 3]], etincelles: [[-9, 0.6, 1], [5, 0.6, 0]] },
  epave1: { rayon: 38, haut: 10.4, lampes: [[29.4, 9.8, -4.8, 4.4], [31, 3.4, -1, 3], [-26, 4.6, 4, 3], [-3, 0, 0, 4, ROUGE]], etincelles: [[-5, 0.4, 0], [3, 0.4, 0]] },
  epave2: { rayon: 36, haut: 13, lampes: [[0, 13, 0, 5, ROUGE], [34.5, 1.8, 0, 3.4], [-20, 3, 2, 3], [4, 3, 20, 3]], etincelles: [[15.6, 1, -12.6], [-12, 1, 16]] },
  debris0: { rayon: 16, haut: 5, lampes: [[-9, 2.6, -5, 3], [9.4, 1.6, 1, 3]], etincelles: [[-3, 0.6, 3], [2, 0.6, 1]] },
  debris1: { rayon: 17, haut: 8, lampes: [[0.6, 8, 0, 4, ROUGE], [10.4, 2, 0, 3]], etincelles: [[-8, 0.6, 6], [2, 0.6, 10]] },
  debris2: { rayon: 15, haut: 9.4, lampes: [[1.8, 9.2, -0.6, 4, ROUGE], [-5, 1.6, 4.2, 3, CHAUD], [4.4, 1.8, 1.6, 3, CHAUD]], etincelles: [[3, 2.4, 1.4]] },
  marchand: { rayon: 18, haut: 11, lampes: [[-4.6, 11.2, -0.6, 6, VERT, 1], ...[50, 130, 230, 310].map((a, i) => { const r = (i % 3 ? 15 : 16) + 1.2, q = (a * Math.PI) / 180; return [Math.cos(q) * r, 0.2, -Math.sin(q) * r, 3.4, VERT, 1]; }), [3.4, 3.2, 2.6, 4, CHAUD, 1], [6.4, 3.2, 0, 4, CHAUD, 1]] },
  signal: { rayon: 10, haut: 8.6 },
};

export function creerLieux({ THREE, glow }) {
  const corps = (id, m = matiere(id)) => { const p = piece(id, 'corps'), g = new THREE.Mesh(p.geo, m); g.add(new THREE.Mesh(p.lueurs, LUEUR)); return g; };
  function lieu(id, plus = {}) {
    const D = LIEUX[id], g = new THREE.Group(), lampes = []; g.add(corps(id));
    for (const [x, y, z, t, c = AMBRE, doux] of D.lampes || []) { const s = glow(c, t, 0.7); s.position.set(x, y, z); g.add(s); lampes.push({ sprite: s, base: 0.7, ph: (x * 7.3 + z * 3.1) % 10, doux: Boolean(doux) }); }
    g.userData = { rayon: D.rayon, haut: D.haut, lampes, ...plus };
    if (D.etincelles) g.userData.etincelles = D.etincelles.map((p) => new THREE.Vector3(...p));
    return g;
  }
  const epaviste = (id) => { const g = lieu(id, { derive: 0.004 }); g.rotation.set(0.05, 0, -0.06); return g; };
  const anneauOnde = (r, e, c) => { const o = new THREE.Mesh(new THREE.RingGeometry(r, r + e, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, side: THREE.DoubleSide, depthWrite: false })); o.rotation.x = -Math.PI / 2; return o; };

  // Ce qui vit : la chair rougeoie dans les fentes, plus ou moins fort (pulse).
  function vivant(id, { rayon, haut, base, vitesse, lueurs }) {
    const g = new THREE.Group(), m = matiere(id, 'vivant'), lampes = []; g.add(corps(id, m));
    for (const [y, t, c, op, ph] of lueurs) { const s = glow(c, t, op); s.position.y = y; g.add(s); lampes.push({ sprite: s, base: op, ph, doux: true }); }
    g.userData = { rayon, haut, pulse: [{ materiau: m, base, vitesse }], lampes };
    return g;
  }

  // Ce qui s'ajoute au corps commun des stations. Toujours au-dessus, au-dessous ou derrière : devant, c'est le quai.
  const metal = (c, r = 0.62, m = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: false });
  const poser = (g, o, x, y, z, e = 1, ry = 0, rx = 0, rz = 0) => { o.position.set(x, y, z); o.scale.setScalar(e); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const feu = (g, x, y, z, t, c) => { const s = glow(c, t, 0.7); s.position.set(x, y, z); g.add(s); g.userData.lampes.push({ sprite: s, base: 0.7, ph: (x * 7.3 + z * 3.1) % 10, doux: true }); };
  const tube = (g, m, r0, r1, h, x, y, z, rx = 0, rz = 0, n = 20) => poser(g, new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m), x, y, z, 1, 0, rx, rz);
  const STATIONS_3D = {
    // Un silo à grain : quatre cuves cerclées, une passerelle, et des vaisseaux serrés autour.
    halles(g) {
      const t = metal(0x7d6a4c, 0.75, 0.35), c = metal(0x3b352c);
      for (const [x, z] of [[-4.4, -5], [4.4, -5], [-4.4, -13], [4.4, -13]]) {
        tube(g, t, 3.9, 3.9, 15, x, 8, z, 0, 0, 28); tube(g, c, 1, 3.9, 2.6, x, 16.8, z, 0, 0, 28); tube(g, c, 3.9, 1.2, 3, x, -1, z, 0, 0, 28);
        for (const y of [2.5, 6, 9.5, 13]) poser(g, new THREE.Mesh(new THREE.TorusGeometry(3.98, 0.16, 6, 32), c), x, y, z, 1, 0, Math.PI / 2);
      }
      const p = new THREE.Mesh(new THREE.BoxGeometry(15, 0.7, 2), c); poser(g, p, 0, 15.6, -9);
      for (const [n, x, y, z, ry, e] of [['cargo', -17, 3, -4, 1.2, 1], ['minier', 17.5, 1, -6, -1.9, 0.9], ['epave', 15, 9, -12, 2.4, 0.8], ['cargo', -15, 10, -13, 0.5, 0.75]]) poser(g, corps(n), x, y, z, e, ry);
      [0xffb060, 0xffe0a0, 0xff8a50, 0x9fd0a0, 0xffd080, 0xff9a70].forEach((q, i) => { const a = (i / 6) * Math.PI * 2; feu(g, Math.cos(a) * 9, 14.4, -9 + Math.sin(a) * 9, 3, q); });
      g.userData.haut = 18;
    },
    // Une vieille mine : le quai sort d'un rocher, deux cheminées, la coulée qu'on voit par les puits.
    barbe(g) {
      const roc = matiere('rocher'), c = metal(0x2e2925, 0.8, 0.5), chaud = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.42, 0.06) });
      for (const [x, y, z, e, r, s] of [[0, 1, -15, 15, 0.4, 1.15], [-11, -6, -9, 9, 2.1, 1], [12, -4, -11, 10, 4, 0.9], [3, 12, -19, 9, 1.3, 1]]) { const o = poser(g, new THREE.Mesh(piece('rocher', 'corps').geo, roc), x, y, z, e, r, r * 0.3); o.scale.x *= s; }
      for (const [x, z, h] of [[-7, -11, 15], [-2.6, -13, 19]]) { tube(g, c, 1.1, 1.6, h, x, 6 + h / 2, z); tube(g, chaud, 0.9, 0.9, 0.3, x, 6 + h + 0.1, z); feu(g, x, 7.6 + h, z, 9, 0xff6a28); for (let k = 1; k < 4; k++) poser(g, new THREE.Mesh(new THREE.TorusGeometry(1.5 - k * 0.08, 0.14, 6, 20), c), x, 6 + h * k / 4, z, 1, 0, Math.PI / 2); }
      for (const [x, y, z, r] of [[8.5, 6.4, -4.6, 1.5], [12.6, 3, -3.2, 1.1], [-12, 0.4, -2.2, 1.2]]) { poser(g, new THREE.Mesh(new THREE.CircleGeometry(r, 24), chaud), x, y, z); poser(g, new THREE.Mesh(new THREE.TorusGeometry(r * 1.1, 0.24, 6, 24), c), x, y, z); feu(g, x, y, z + 0.6, r * 5, 0xff6a28); }
      g.userData.haut = 26;
    },
    // Une coupole de verre au bout d'un mât, des paraboles autour.
    belvedere(g) {
      const c = metal(0x5f6a70, 0.5, 0.65), cl = metal(0xb9b3a2, 0.55, 0.35), verre = new THREE.MeshStandardMaterial({ color: 0x9fc4c8, emissive: 0x6b6a45, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
      tube(g, c, 1.5, 2.3, 22, 0, 12, -3); for (const y of [10, 14, 18]) poser(g, new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.2, 6, 24), cl), 0, y, -3, 1, 0, Math.PI / 2);
      tube(g, cl, 8.4, 6, 1.6, 0, 23.4, -3, 0, 0, 40); poser(g, new THREE.Mesh(new THREE.SphereGeometry(8, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), verre), 0, 24.2, -3);
      for (let k = 0; k < 8; k++) { const a = poser(g, new THREE.Mesh(new THREE.TorusGeometry(8.02, 0.12, 6, 32, Math.PI / 2), c), 0, 24.2, -3, 1, (k / 8) * Math.PI * 2); a.castShadow = true; } for (const [h, r] of [[2.6, 7.58], [5.4, 5.9]]) poser(g, new THREE.Mesh(new THREE.TorusGeometry(r, 0.1, 6, 40), c), 0, 24.2 + h, -3, 1, 0, Math.PI / 2);
      const vert = metal(0x3f5a34, 0.95, 0); for (const [x, z, e] of [[-3, -5, 1.5], [2.6, -6, 1.9], [4, -1, 1.2], [-4.4, -0.6, 1.1], [0, -3, 1.7]]) poser(g, new THREE.Mesh(piece('rocher', 'corps').geo, vert), x, 24.6 + e * 0.5, z, e, x);
      const bol = new THREE.SphereGeometry(3.4, 28, 10, 0, Math.PI * 2, 0, 0.95); for (const [x, y, z, ry, rx, e] of [[-9, 13, -5, 0.6, -0.9, 1], [9.4, 15.4, -6, -0.8, -1, 1.25], [-7.6, 18.6, -7, 2.4, -0.7, 0.7]]) { const b = new THREE.Group(), m = new THREE.Mesh(bol, cl); m.material.side = THREE.DoubleSide; m.rotation.x = Math.PI; m.position.y = 3.4; b.add(m); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), c); t.position.y = 1.7; b.add(t); poser(g, b, x, y, z, e, ry, rx); const l = Math.hypot(x, z + 3), q = new THREE.Mesh(new THREE.BoxGeometry(l, 0.35, 0.35), c); poser(g, q, x / 2, y - 0.3, (z - 3) / 2, 1, Math.atan2(-(z + 3), x)); }
      feu(g, 0, 33, -3, 4, 0xffe2b0); feu(g, 0, 26, -3, 15, 0xffd69a); feu(g, -9, 14, -5, 2.4, VERT); feu(g, 9.4, 17, -6, 2.4, VERT); g.userData.haut = 33;
    },
  };

  return {
    epave: (sorte) => epaviste(`epave${sorte}`),
    debris: (sorte) => epaviste(`debris${sorte}`),
    marchand(id) { const g = lieu('marchand'); STATIONS_3D[id]?.(g); g.userData.tourne = [{ objet: g, axe: 'y', vitesse: 0.03 }]; return g; },
    signal() {
      const g = lieu('signal'), f = glow(0xff5a30, 8, 1); f.position.y = 4.6; g.add(f);
      const onde = anneauOnde(5.35, 0.25, [1.8, 0.9, 0.3]); g.add(onde);
      Object.assign(g.userData, { lampes: [{ sprite: f, base: 1, ph: 0, clignote: true }], onde });
      return g;
    },
    nid: (mere) => (mere
      ? vivant('nidmere', { rayon: 20, haut: 14, base: 1.5, vitesse: 1.6, lueurs: [[10, 15, 0xff5a20, 0.8, 1], [-4, 64, 0xa01c0c, 0.35, 2]] })
      : vivant('nid', { rayon: 12, haut: 9, base: 1.2, vitesse: 2.1, lueurs: [[6, 8, 0xff5a20, 0.8, 1]] })),
    gardien() {
      const g = vivant('gardien', { rayon: 24, haut: 8, base: 1.3, vitesse: 1.3, lueurs: [[2, 60, 0xa01c0c, 0.35, 1]] });
      for (const s of [-1, 1]) { const o = glow(0xff5a20, 4, 0.9); o.position.set(9.6, 2.6, s * 1.5); g.add(o); g.userData.lampes.push({ sprite: o, base: 0.9, ph: 0, doux: true }); }
      const onde = anneauOnde(22, 1.2, [2.2, 0.6, 0.25]); g.add(onde); g.userData.onde = onde;
      return g;
    },
    anneauPorte: () => corps('porte'),
  };
}
