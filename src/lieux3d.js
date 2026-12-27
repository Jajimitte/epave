// Les lieux de l'espace (refonte du 27 déc.) : sculptés et peints sous Blender
// (art/blender/vaisseaux/lieux.py, chargés par coques3d.js). Ici : leurs lampes, leurs étincelles et
// ce qui bouge.
//
// const L = creerLieux({ THREE, glow }) ;
// L.epave(sorte) : 0 croiseur brisé, 1 porte-conteneurs, 2 vaisseau-anneau ;
// L.debris(sorte) : 0 convoi broyé, 1 station éventrée, 2 avant-poste mort ;
// L.marchand(), L.signal(), L.nid(mere), L.gardien() -> Group ; L.anneauPorte() -> Mesh à plat.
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

  return {
    epave: (sorte) => epaviste(`epave${sorte}`),
    debris: (sorte) => epaviste(`debris${sorte}`),
    marchand() { const g = lieu('marchand'); g.userData.tourne = [{ objet: g, axe: 'y', vitesse: 0.03 }]; return g; },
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
