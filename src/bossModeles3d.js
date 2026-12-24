// Modèles des boss (refonte visuelle, 24 déc.) : les mêmes pièces que les ennemis
// (atelier et matière d'ennemis3d.js), en beaucoup plus grand et plus fouillé.
// - nid-mère : un cœur dans une couronne de côtes, des plaques d'os par-dessus, des poches
//   d'œufs, un morceau de vaisseau avalé, des casques pris dans la chair ;
// - vaisseau-ruche : un transport ouvert en deux par ce qu'il transportait ;
// - croiseur relevé : une carcasse de guerre éventrée, ses membrures, ses câbles ;
// - entité d'écho : des lames noires autour d'un vide ;
// - la Source : une fleur de chair fermée sur une lanterne, quarante casques dans la couronne.
//
// const F = creerModelesBoss(THREE, { outils, fusion }) (outils : creerModelesEnnemis) ;
// F[type]() -> modèle { g, etat, ... } animé par boss3d.js. etat = { uEtat, uAmp, uMort }
// (matiere d'ennemis3d.js). 1 unité de modèle = S unités du monde. Les géométries sont faites
// une fois par type et gardées (une galaxie après l'autre).

const S = 30;
const CARAPACE = [0.17, 0.075, 0.07], CHAIR = [0.36, 0.05, 0.05], OS = [0.62, 0.55, 0.42], POCHE = [0.42, 0.13, 0.07];
const NOIR = [0.03, 0.032, 0.035], ACIER = [0.3, 0.31, 0.32], ROUILLE = [0.34, 0.15, 0.06], ORANGE = [0.68, 0.25, 0.07], BLANC = [1.1, 1.08, 1], VISIERE = [1.5, 0.5, 0.06];
const OMBRE = [0.02, 0.018, 0.03];
const DUR = { metal: 1, sale: 0.6 };
const TOUR = Math.PI * 2;

const TEINTES = {
  nidmere: { bord: [0.4, 0.05, 0.035], lueur: [2.5, 0.26, 0.11] },
  ruche: { bord: [0.34, 0.1, 0.035], lueur: [2.5, 0.48, 0.1] },
  croiseur: { bord: [0.2, 0.28, 0.36], lueur: [2.2, 0.3, 0.1] },
  echo: { bord: [0.26, 0.2, 1.05], lueur: [0.8, 0.65, 2.8] },
  source: { bord: [0.34, 0.08, 0.04], lueur: [2.2, 0.42, 0.1] },
};

export function creerModelesBoss(THREE, { outils, fusion }) {
  const V3 = THREE.Vector3;
  const gardes = new Map();
  const garder = (cle, faire) => { if (!gardes.has(cle)) gardes.set(cle, faire()); return gardes.get(cle); };

  // Outils en plus de ceux de l'atelier.
  function atelier(graine) {
    const A = outils.atelier(graine);
    // Pose : le modèle regarde vers +x, puis tourne de « ang » et part à la distance r du centre.
    A.rayon = (g, r, ang, y = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(-ang).multiply(new THREE.Matrix4().makeTranslation(r, y, 0)));
    // Dent ou épine : base en p, pointe dans la direction d.
    A.pointe = (p, d, r, l, c = OS, o, n = 5) => {
      const g = new THREE.ConeGeometry(r, l, n); g.translate(0, l / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...d).normalize())); g.translate(...p); A.piece(g, c, o);
    };
    // Écaille bombée : longue de l vers +x, large de w, relevée au bout.
    A.ecaille = (l, w, e, poser, c = CARAPACE, o = { sale: 0.5 }) => {
      const g = new THREE.SphereGeometry(1, 14, 5, 0, TOUR, 0, 1.25), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x * l, p.getY(i) * e + Math.sin(z * 9 + x * 4) * 0.035 * e + Math.max(0, x) * e * 0.25, z * w * (1 - 0.35 * x)); }
      g.computeVertexNormals(); A.piece(poser(g), c, o);
    };
    // Tentacule armé : un tube souple et ses crochets, posés sur sa courbe.
    A.bras = (pts, r0, r1, c, souple, crochets, pas, forme) => {
      A.tube(pts, r0, r1, c, { lueur: 0.32, souple, sale: 0.5 }, pas, 8, forme);
      const courbe = new THREE.CatmullRomCurve3(pts.map((q) => new V3(...q)));
      for (let k = 0; k < crochets; k++) { const f = 0.14 + (k / crochets) * 0.72, q = courbe.getPointAt(f), d = courbe.getTangentAt(f), e = 1.15 - f; A.pointe([q.x, q.y + (r0 + (r1 - r0) * f) * 0.75, q.z], [d.x * 0.8, 0.9, d.z * 0.8], r0 * 0.26 * e, r0 * 1.35 * e, OS, { souple: souple * f * f }, 4); }
    };
    // Casque de récupérateur pris dans la chair : ceux d'avant.
    A.casque = (x, y, z, r, ang, allume = false) => {
      const g = new THREE.SphereGeometry(r, 12, 9); g.translate(x, y, z); A.piece(g, BLANC, { sale: 0.4, metal: 1 });
      const v = new THREE.SphereGeometry(r * 0.86, 10, 7); v.scale(1, 0.66, 1); v.rotateZ(0.62); v.translate(r * 0.24, r * 0.3, 0); v.rotateY(-ang); v.translate(x, y, z);
      A.piece(v, VISIERE, { lueur: allume ? 1.4 : 0.12, sale: 0.1, metal: 1 });
      const t = new THREE.TorusGeometry(r * 0.95, r * 0.14, 5, 12); t.rotateX(Math.PI / 2); t.translate(x, y - r * 0.45, z); A.piece(t, CHAIR, { lueur: 0.35 });
    };
    // Petites pièces de machine éparpillées sur une surface plate.
    A.bric = (n, x0, x1, z0, z1, y, h = 0.2, e = 1) => { for (let i = 0; i < n; i++) A.boite((0.15 + A.a() * 0.5) * e, h * (0.5 + A.a()), (0.12 + A.a() * 0.4) * e, i % 4 ? (i % 2 ? NOIR : ACIER) : ROUILLE, x0 + A.a() * (x1 - x0), y, z0 + A.a() * (z1 - z0), i % 3 ? 0 : A.a() * 0.4, 0, DUR); };
    return A;
  }
  const bosse = (v, k, a) => Math.sin(v.x * k + v.z * k * 0.7 + a) * Math.cos(v.y * k * 1.3 - v.z * k * 0.4);

  // Un boss : un groupe au repère du monde, un sous-groupe à l'échelle du modèle.
  function monter(type, corps) {
    const etat = { uEtat: { value: new V3(0, 0, 1) }, uAmp: { value: 1 }, uMort: { value: 0 } };
    const g = new THREE.Group(), m = new THREE.Group(); m.scale.setScalar(S); g.add(m);
    const mat = outils.matiere(TEINTES[type], false, etat);
    m.add(new THREE.Mesh(garder(type, corps), mat));
    return { g, m, mat, etat, piece: (cle, faire, parent = m, matiere = mat) => { const x = new THREE.Mesh(garder(`${type}/${cle}`, faire), matiere); parent.add(x); return x; } };
  }

  // --- Nid-mère ------------------------------------------------------------------------------
  function nidmere() {
    const M = monter('nidmere', () => {
      const A = atelier(101);
      A.ovoide(CHAIR, (v) => { const y = v.y; v.multiplyScalar(5 * (1 + bosse(v, 3.1, 1.3) * 0.09 + bosse(v, 7.3, 4) * 0.04)); v.y *= 0.46; if (y > 0) v.y -= Math.exp(-(v.x * v.x + v.z * v.z) / 3) * 1.1; }, { lueur: 0.34 }, 56);
      // Bourrelets de chair qui descendent du sommet.
      for (let i = 0; i < 14; i++) { const t = (i / 14) * TOUR + 0.1, w = 0.25 * Math.sin(i * 2.7), c = Math.cos, s = Math.sin; A.tube([[c(t) * 1.7, 1.9, s(t) * 1.7], [c(t + w) * 3.2, 1.95, s(t + w) * 3.2], [c(t + w * 2) * 4.7, 0.9, s(t + w * 2) * 4.7], [c(t + w) * 5.6, -0.5, s(t + w) * 5.6]], 0.42, 0.2, CHAIR, { lueur: 0.45 }, 12, 7); }
      // Couronne de côtes : elles partent du sol et se referment vers le cœur.
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * TOUR + 0.17, g = i % 3 === 0 ? 1.25 : 0.85 + (i % 2) * 0.12, c = Math.cos(t), s = Math.sin(t);
        A.tube([[c * 5.1, -0.9, s * 5.1], [c * 6.2 * (0.9 + g * 0.1), 0.9 * g, s * 6.2 * (0.9 + g * 0.1)], [c * 5.4, 2.6 * g, s * 5.4], [c * 3.9, 3.5 * g, s * 3.9]], 0.36 * g, 0.03, OS, { sale: 0.5 }, 12, 7, (k) => 1 + 0.25 * Math.pow(Math.abs(Math.cos(k * 9)), 4));
        if (i % 3 === 0) for (const k of [0.35, 0.6]) A.pointe([c * (6.1 - k), 0.6 + k * 2.2, s * (6.1 - k)], [c, 0.55, s], 0.13, 0.9);
      }
      // Écailles basses, en trois rangs qui se recouvrent.
      for (let j = 0; j < 3; j++) for (let i = 0; i < 19 - j * 3; i++) {
        const n = 19 - j * 3, t = (i / n) * TOUR + j * 0.4; if (A.a() < 0.18) continue;
        A.ecaille(0.95 - j * 0.1, 0.72, 0.42, (g) => { g.rotateZ(-0.85 + j * 0.3); return A.rayon(g, 5.05 - j * 0.75, t, 0.35 + j * 0.62); });
      }
      // Poches d'œufs : grappes tièdes, dans les creux.
      for (let i = 0; i < 7; i++) { const t = i * 0.93 + 0.4; for (let k = 0; k < 6; k++) { const u = t + (A.a() - 0.5) * 0.34, r = 4.7 + A.a() * 1.1, q = 0.24 + A.a() * 0.28; A.boule(q, POCHE, Math.cos(u) * r, 0.75 - (r - 4.7) * 0.6 + q * 0.4, Math.sin(u) * r, 1, 1.2, 1, { lueur: 1.1, sale: 0.15 }, 9); } }
      // Puits du cœur : deux rangs de dents tournées vers l'intérieur.
      for (let j = 0; j < 2; j++) for (let i = 0; i < 22; i++) { const t = ((i + j * 0.5) / 22) * TOUR, r = 2.05 + j * 0.42; A.pointe([Math.cos(t) * r, 1.62 + j * 0.2, Math.sin(t) * r], [-Math.cos(t) * 0.8, 1, -Math.sin(t) * 0.8], 0.12, 0.7 + (i % 3) * 0.2); }
      // Un morceau de vaisseau avalé, planté de travers.
      const q = 2.35, dir = [Math.cos(q), Math.sin(q)];
      const pose = (g) => { g.rotateZ(0.42); g.rotateY(-q); g.translate(dir[0] * 5.6, 1.5, dir[1] * 5.6); return g; };
      const bo = (l, h, p, c, x, y, z) => { const g = new THREE.BoxGeometry(l, h, p); g.translate(x, y, z); A.piece(pose(g), c, DUR); };
      bo(4.6, 0.9, 1.9, ACIER, 0, 0, 0); bo(2, 0.35, 1.5, ROUILLE, 0.6, 0.55, 0.1); bo(1.1, 0.12, 1.96, ORANGE, 1.6, 0.42, 0); bo(1.4, 0.7, 0.8, NOIR, -0.8, 0.7, -0.2); bo(0.16, 0.6, 0.16, NOIR, 2.2, 0.2, 0.7);
      for (let i = 0; i < 26; i++) bo(0.12 + A.a() * 0.4, 0.14, 0.1 + A.a() * 0.3, i % 3 ? NOIR : ACIER, -2 + A.a() * 4.2, 0.5, -0.85 + A.a() * 1.7);
      for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(0.95, 0.07, 4, 16, Math.PI * 1.3); g.rotateY(Math.PI / 2); g.translate(2.5 + i * 0.4, 0, 0); A.piece(pose(g), i % 2 ? ROUILLE : ACIER, DUR); }
      for (let i = 0; i < 5; i++) A.fil([[dir[0] * 4.2 + (i - 2) * 0.4, 0.9, dir[1] * 4.2], [dir[0] * 5.4 + (i - 2) * 0.7, 2.3, dir[1] * 5.4 - 0.4], [dir[0] * 6.4 + (i - 2) * 0.5, 1.6, dir[1] * 6.4]], 0.2, 0.5, 0);
      for (const [t, r, y] of [[0.5, 4.3, 1.35], [3.6, 4.1, 1.5], [4.5, 4.6, 1.1], [5.6, 4.2, 1.4], [1.35, 4.4, 1.3]]) A.casque(Math.cos(t) * r, y, Math.sin(t) * r, 0.42, t, r > 4.5);
      // Tentacules : la pointe ondule, des crochets d'os le long.
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * TOUR + 0.26, L = 10.5 + (i % 3) * 1.9, w = 0.28 * (i % 2 ? 1 : -1), pt = (k, r, y) => [Math.cos(t + w * k) * r, y, Math.sin(t + w * k) * r];
        A.bras([pt(0, 4.2, 0), pt(0.4, 6.4, 0.35), pt(1.1, 8.6, -0.2), pt(1.2, L, 0.15)], 0.75, 0.04, i % 4 ? CHAIR : CARAPACE, 1.7, 9, 20, (k) => 1 + 0.12 * Math.sin(k * 40));
      }
      return A.fin(false);
    });
    // Le cœur : son état à lui (il bat plus fort que le reste).
    const etatCoeur = { uEtat: { value: new V3(0, 0, 1) }, uAmp: { value: 0 }, uMort: { value: 0 } };
    const matCoeur = outils.matiere({ bord: [1.3, 0.2, 0.12], lueur: [3.2, 0.3, 0.16] }, false, etatCoeur);
    const coeur = M.piece('coeur', () => {
      const A = atelier(103);
      A.ovoide(CHAIR, (v) => { const x = v.x; v.multiplyScalar(1.55 * (1 + bosse(v, 4, 2) * 0.08)); if (x > 0) v.z *= 1 - x * 0.25; }, { lueur: 1 }, 30);
      for (let i = 0; i < 9; i++) { const t = i * 0.7; A.tube([[Math.cos(t) * 0.3, 1.6, Math.sin(t) * 0.3], [Math.cos(t + 0.4) * 1.25, 1.1, Math.sin(t + 0.4) * 1.25], [Math.cos(t + 0.3) * 1.65, 0, Math.sin(t + 0.3) * 1.65]], 0.15, 0.05, CARAPACE, { lueur: 1.2 }, 9, 6); }
      for (const [x, z, h] of [[0.5, 0.2, 1.1], [-0.35, 0.45, 0.9], [-0.1, -0.5, 1]]) A.tube([[x * 0.6, 1.2, z * 0.6], [x, 1.7, z], [x * 2.4, 1.5 + h * 0.4, z * 2.4], [x * 4, 0.9, z * 4]], 0.32, 0.18, CHAIR, { lueur: 0.6 }, 10, 8);
      return A.fin(false);
    }, M.m, matCoeur);
    coeur.position.y = 1.55;
    // Carapace : douze plaques qui tombent une à une.
    const plaques = [];
    for (let k = 0; k < 12; k++) {
      const dedans = k < 6, ang = (k / 6) * TOUR + (dedans ? 0 : 0.52);
      const p = M.piece(dedans ? 'plaque1' : 'plaque2', () => {
        const A = atelier(dedans ? 105 : 106), l = dedans ? 1.75 : 1.6, w = dedans ? 1.15 : 1.5, tourner = (g) => g.rotateZ(dedans ? -0.28 : -0.62);
        A.ecaille(l, w, 0.75, tourner, OS, { sale: 0.55 });
        A.ecaille(l * 0.72, w * 0.66, 0.6, (g) => tourner(g.translate(-0.15, 0.32, 0)), CARAPACE);
        for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(0.15 - i * 0.02, 0.95 - i * 0.13, 5); g.rotateZ(-0.5); g.translate(0.9 - i * 0.62, 1.05 - Math.abs(i - 1.5) * 0.08, 0); A.piece(tourner(g), OS); }
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const g = new THREE.ConeGeometry(0.11, 0.7, 5); g.rotateX(s * 1.2); g.translate(0.5 - i * 0.55, 0.42, s * w * 0.82); A.piece(tourner(g), OS); }
        return A.fin(false);
      });
      p.position.set(Math.cos(ang) * (dedans ? 1.55 : 3.15), dedans ? 2.75 : 2.05, Math.sin(ang) * (dedans ? 1.55 : 3.15));
      p.rotation.y = -ang; p.userData.base = p.position.clone(); p.userData.ang = ang;
      plaques.push(p);
    }
    const events = [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * TOUR; return new V3(Math.cos(a) * 125, 70, Math.sin(a) * 125); });
    return { ...M, coeur, etatCoeur, plaques, events, haut: 120 };
  }

  // --- Vaisseau-ruche --------------------------------------------------------------------------
  function ruche() {
    const M = monter('ruche', () => {
      const A = atelier(111);
      // Le transport : trois tronçons de tôle, écartés par la chair.
      const caisson = (x, l, h, p, c) => { A.plaque([[x - l / 2, -p * 0.8], [x - l * 0.4, -p], [x + l * 0.4, -p], [x + l / 2, -p * 0.75], [x + l / 2, p * 0.75], [x + l * 0.4, p], [x - l * 0.4, p], [x - l / 2, p * 0.8]], h, c, -h / 2, DUR); };
      caisson(-5.4, 3, 2.3, 2, ACIER); caisson(-1.2, 3.4, 1.9, 2.25, ACIER); caisson(3.4, 3, 1.7, 1.9, ACIER);
      for (const [x, l, p, y] of [[-5.4, 2.4, 1.4, 1.2], [-1.3, 2.7, 1.7, 1], [3.4, 2.3, 1.4, 0.9]]) {
        for (const s of [-1, 1]) { A.boite(l, 0.22, p * 0.52, s > 0 ? ROUILLE : ACIER, x, y, s * p * 0.72, 0.03 * s, 0.03, DUR); A.boite(l * 0.42, 0.06, p * 0.5, ORANGE, x + l * 0.2, y + 0.13, s * p * 0.72, 0.03 * s, 0.03, DUR); }
        A.bric(34, x - l / 2, x + l / 2, -p, p, y + 0.12, 0.22);
        for (let i = 0; i < 6; i++) A.boite(0.1, 0.9, 0.1, NOIR, x - l / 2 + (i / 5) * l, 0.3, p + 0.42, 0, 0, DUR);
      }
      // Membrures arrachées, là où la coque s'est ouverte.
      for (const x of [-3.7, -3.3, 1, 1.45, 5.1]) { const g = new THREE.TorusGeometry(1.75, 0.11, 5, 18, Math.PI * 1.25); g.rotateZ(-0.4); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); A.piece(g, ROUILLE, DUR); }
      // La chair : elle pousse par les ouvertures.
      for (const [x, y, z, sx, sy, sz, g] of [[-3.5, 0.5, 0, 1.5, 1.25, 2.1, 1], [1.2, 0.5, 0.1, 1.7, 1.25, 2.3, 2], [5.3, 0, 0, 1.9, 0.95, 1.6, 3], [-1.4, 1, -0.3, 1.6, 0.6, 1, 4]])
        A.ovoide(CHAIR, (v) => { v.multiplyScalar(1 + bosse(v, 4.2, g) * 0.12); v.set(v.x * sx + x, v.y * sy + y, v.z * sz + z); }, { lueur: 0.5 }, 26);
      // Échine : vertèbres et grandes épines, de la poupe à la proue.
      for (let i = 0; i < 13; i++) {
        const x = -6.2 + i * 0.95, y = 1.55 - Math.abs(x) * 0.07, h = 1.1 + Math.sin(i * 1.3 + 1) * 0.35 + (i % 3 === 0 ? 0.9 : 0);
        A.boule(0.36, OS, x, y, 0, 1.1, 0.8, 1.3, { sale: 0.5 }, 8); A.pointe([x, y + 0.1, 0], [-0.75, 1, 0], 0.2, h);
        for (const s of [-1, 1]) A.pointe([x, y, s * 0.3], [-0.3, 0.35, s], 0.13, 0.9);
      }
      // Côtes : elles serrent la coque.
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -5.6 + i * 1.25, w = 2.75 - Math.abs(x) * 0.06; A.tube([[x, 1.6, s * 0.3], [x + 0.2, 1.95, s * w * 0.62], [x + 0.35, 0.8, s * (w + 0.2)], [x + 0.75, -0.7, s * w * 0.92]], 0.21, 0.04, OS, { sale: 0.5 }, 9, 6); }
      // Quatre hangars : gueules rougeoyantes, bordées de dents.
      for (const [x, s] of [[-2, 1], [1.33, 1], [-2, -1], [1.33, -1]]) {
        A.boite(1.7, 0.95, 0.5, NOIR, x, 0.1, s * 2.35, 0, 0, DUR); A.boule(0.62, POCHE, x, 0.12, s * 2.42, 1.2, 0.6, 0.55, { lueur: 1.6 }, 10);
        for (let i = 0; i < 7; i++) { A.pointe([x - 0.8 + i * 0.27, 0.72, s * 2.5], [0, -1, s * 0.5], 0.1, 0.5 + (i % 2) * 0.16); A.pointe([x - 0.7 + i * 0.25, -0.5, s * 2.5], [0, 1, s * 0.5], 0.09, 0.42); }
        A.boite(2, 0.16, 0.3, ORANGE, x, 0.72, s * 2.4, 0, 0, DUR);
      }
      // Proue : la mâchoire, sous les restes de la passerelle.
      A.boite(1.5, 0.8, 1.3, NOIR, 4.6, 1.15, 0, 0.1, -0.12, DUR); A.boite(0.12, 0.3, 1, [0.6, 0.3, 0.1], 5.36, 1.2, 0, 0, 0, { lueur: 0.6 });
      A.boule(0.85, POCHE, 6.5, 0, 0, 0.9, 0.55, 1.1, { lueur: 1.3 }, 12);
      for (const s of [-1, 1]) {
        A.patte([[5.2, 0.1, s * 1.1], [7.1, 0.35, s * 1.9], [8.6, 0.05, s * 1.15], [9.3, -0.1, s * 0.25]], 0.42, OS);
        A.patte([[5, 0.5, s * 0.7], [6.6, 1.35, s * 1], [8, 0.8, s * 0.55]], 0.26, CARAPACE);
        for (let i = 0; i < 6; i++) A.pointe([6 + i * 0.42, 0.3, s * (1.25 - i * 0.02)], [0.25, 0, -s], 0.1, 0.65);
        // Bras qui traînent le long de la coque.
        for (let i = 0; i < 3; i++) { const x = 3.6 - i * 3.3; A.tube([[x, -0.3, s * 1.8], [x - 0.4, 0.2, s * 3.4], [x - 2, -0.1, s * 4.3], [x - 3.9, 0, s * 3.9]], 0.36, 0.03, CHAIR, { lueur: 0.35, souple: 1 }, 14, 7); }
      }
      // Poupe : trois tuyères, une bouchée par la chair.
      for (const [z, r] of [[-1.15, 0.72], [0, 0.95], [1.15, 0.72]]) { A.cylX(r, r * 0.78, 1.3, NOIR, -7.3, 0, z, 16, DUR); A.anneau(r * 1.03, 0.1, ROUILLE, -7.95, 0, z, TOUR, DUR); A.anneau(r * 0.86, 0.07, ACIER, -7.5, 0, z, TOUR, DUR); }
      A.boule(0.72, CHAIR, -7.7, 0.1, 1.15, 0.8, 1, 1, { lueur: 0.7 }, 10);
      for (let i = 0; i < 9; i++) A.fil([[-7, 0.3, (i - 4) * 0.35], [-9, 0.4, (i - 4) * 0.55], [-11 - (i % 3), 0, (i - 4) * 0.8]], 0.24, 0.5, 1.2);
      for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) A.boule(0.2 + A.a() * 0.2, POCHE, -3.9 + i * 1.7 + A.a() * 0.7, 1.35, (A.a() - 0.5) * 2.6, 1, 1.1, 1, { lueur: 1, sale: 0.15 }, 8);
      A.casque(2.1, 1.55, -1.1, 0.34, -0.6); A.casque(-3.2, 1.6, 1.1, 0.34, 1.2, true);
      return A.fin(false);
    });
    const hangars = [[-60, 76], [40, 72], [-60, -76], [40, -72]].map(([x, z]) => new V3(x, 18, z));
    return { ...M, hangars, proue: new V3(210, 10, 0), poupe: new V3(-240, 0, 0), haut: 70 };
  }

  // --- Croiseur relevé -------------------------------------------------------------------------
  function croiseur() {
    const M = monter('croiseur', () => {
      const A = atelier(121);
      // Silhouette de guerre, en cinq tronçons mal alignés ; entre eux, les membrures à nu.
      const T = [[-13.4, -9, 2.1, 2.5], [-8.5, -4.2, 2.6, 2.7], [-3.4, 3.3, 2.75, 2.75], [4, 8.3, 2.6, 2.2], [9, 12.6, 2, 1.35]];
      T.forEach(([x0, x1, w0, w1], k) => {
        const dz = [0, 0.18, 0, -0.16, 0.1][k], l = x1 - x0, n = 4, bord = (s) => { const r = []; for (let i = 0; i <= n; i++) { const t = i / n; r.push([x0 + t * l, dz + s * (w0 + (w1 - w0) * t) * (i === 0 || i === n ? 0.86 + A.a() * 0.1 : 1)]); } return r; };
        A.plaque([...bord(-1), ...bord(1).reverse()], 1.7, ACIER, -0.85, DUR);
        // Second pont, plus étroit, puis ses plaques de blindage dépareillées.
        A.plaque([[x0 + 0.35, dz - w0 * 0.62], [x1 - 0.35, dz - w1 * 0.6], [x1 - 0.5, dz + w1 * 0.6], [x0 + 0.35, dz + w0 * 0.62]], 0.5, NOIR, 0.9, DUR);
        const np = Math.max(2, Math.round(l / 1.5));
        for (let i = 0; i < np; i++) for (const s of [-1, 1]) {
          const t = (i + 0.5) / np, x = x0 + t * l, w = w0 + (w1 - w0) * t; if (A.a() < 0.16) continue;
          A.boite(l / np - 0.14, 0.2, w * 0.34, A.a() < 0.25 ? ROUILLE : ACIER, x, 0.98, dz + s * w * 0.8, 0, (A.a() - 0.5) * 0.05, DUR);
          if (A.a() < 0.3) A.boite(l / np * 0.7, 0.06, 0.16, ORANGE, x, 1.11, dz + s * w * 0.74, 0, 0, DUR);
          // Flancs : panneaux, sabords, une fenêtre encore allumée de temps en temps.
          A.boite(l / np - 0.2, 0.85, 0.14, i % 2 ? NOIR : ACIER, x, 0.05, dz + s * (w + 0.03), 0, 0, DUR);
          for (let j = 0; j < 4; j++) A.boite(0.16, 0.1, 0.08, [0.6, 0.4, 0.2], x - 0.45 + j * 0.3, 0.25, dz + s * (w + 0.13), 0, 0, { lueur: A.a() < 0.35 ? 0.9 : 0, metal: 1 });
        }
        A.bric(Math.round(l * 11), x0 + 0.4, x1 - 0.4, dz - w1 * 0.55, dz + w1 * 0.55, 1.5, 0.28, 0.9);
        for (const z of [-0.42, 0, 0.42]) A.cylX(0.07, 0.07, l - 0.6, z ? ROUILLE : NOIR, (x0 + x1) / 2, 1.62, dz + z * w1 * 0.7, 6, DUR);
      });
      // Les brèches : couples de la coque, poutres tordues, câbles.
      for (const x of [-8.75, -3.8, 3.65, 8.65]) {
        for (let i = 0; i < 2; i++) { const g = new THREE.TorusGeometry(2.1 - i * 0.15, 0.1, 4, 18, Math.PI * (1.2 + A.a() * 0.5)); g.scale(1, 0.55, 1); g.rotateY(Math.PI / 2); g.rotateX(A.a() * 2); g.translate(x - 0.15 + i * 0.35, 0.1, 0); A.piece(g, ROUILLE, DUR); }
        for (let i = 0; i < 5; i++) { const z = -1.8 + i * 0.9; A.boite(1.1 + A.a() * 0.5, 0.12, 0.12, i % 2 ? NOIR : ACIER, x, -0.2 + A.a() * 0.9, z, (A.a() - 0.5) * 0.7, (A.a() - 0.5) * 0.5, DUR); }
        for (let i = 0; i < 6; i++) { const z = -2 + A.a() * 4; A.tube([[x - 0.6, 0.8, z], [x, 0.2 + A.a() * 1.3, z + A.a() - 0.5], [x + 0.6, 0.8, z + (A.a() - 0.5) * 1.4]], 0.06, 0.05, i % 2 ? NOIR : ORANGE, { souple: 0.12 }, 8, 4); }
      }
      // Proue éventrée : un éperon, des plaques qui bâillent.
      A.plaque([[12.4, -1.3], [15, -0.75], [17.6, -0.1], [16.2, 0.25], [16.6, 0.6], [14.6, 0.85], [12.4, 1.3]], 1.1, ACIER, -0.5, DUR);
      A.plaque([[12.5, -1.55], [14.4, -1.5], [15.6, -1.05], [13.6, -0.8]], 0.2, ROUILLE, 0.75, DUR); A.plaque([[12.6, 0.7], [15.2, 0.9], [14.1, 1.75], [12.8, 1.6]], 0.2, ORANGE, 0.6, DUR);
      for (let i = 0; i < 7; i++) A.pointe([14.6 + i * 0.36, 0.4, -0.7 + i * 0.16], [1, (i % 3) * 0.3 - 0.2, (i - 3) * 0.25], 0.09, 1.1, i % 2 ? NOIR : ROUILLE, DUR, 4);
      // Passerelle : étages, vitres mortes, mâts.
      A.boite(3, 1, 2.3, ACIER, -8.4, 1.85, 0, 0, 0, DUR); A.boite(2.2, 0.8, 1.8, NOIR, -8.6, 2.7, 0, 0, 0, DUR); A.boite(1.3, 0.55, 2.3, ACIER, -8.3, 3.3, 0, 0, 0, DUR); A.boite(0.1, 0.22, 1.9, [0.5, 0.35, 0.2], -7.62, 3.34, 0, 0, 0, { lueur: 0.5 });
      A.bric(30, -9.8, -7, -1, 1, 2.42, 0.3); for (const [x, z, h] of [[-9, 0.5, 2.6], [-8.4, -0.7, 1.7], [-9.5, -0.2, 1.4]]) { A.boite(0.08, h, 0.08, NOIR, x, 3.3 + h / 2, z, 0, 0.12, DUR); A.boite(0.08, 0.06, 0.9, NOIR, x - 0.1, 3.5 + h * 0.6, z, 0.3, 0, DUR); }
      const par = new THREE.SphereGeometry(0.7, 12, 5, 0, TOUR, 0, 1.1); par.rotateZ(1.9); par.translate(-9.9, 3.2, 0.8); A.piece(par, BLANC, DUR);
      // Poupe : quatre réacteurs froids.
      for (const [z, y, r] of [[-1.3, 0.35, 0.85], [1.3, 0.35, 0.85], [-0.45, -0.5, 0.55], [0.5, -0.5, 0.55]]) { A.cylX(r, r * 0.8, 1.8, NOIR, -14.1, y, z, 16, DUR); for (let i = 0; i < 3; i++) A.anneau(r * 1.03, 0.07, i % 2 ? ROUILLE : ACIER, -13.6 - i * 0.5, y, z, TOUR, DUR); }
      // Affûts des quatre tourelles.
      for (const f of [-0.34, -0.12, 0.12, 0.34]) { const x = f * 820 / S; A.piece(new THREE.CylinderGeometry(1.05, 1.25, 0.6, 16).translate(x, 1.55, 0), NOIR, DUR); for (let i = 0; i < 12; i++) { const t = (i / 12) * TOUR; A.boite(0.14, 0.14, 0.14, ORANGE, x + Math.cos(t) * 1.12, 1.85, Math.sin(t) * 1.12, -t, 0, DUR); } }
      // Cuve du réacteur, au milieu.
      A.piece(new THREE.CylinderGeometry(1.75, 1.95, 0.7, 20, 1, true).translate(0, 1.5, 0), ACIER, DUR); for (let i = 0; i < 16; i++) { const t = (i / 16) * TOUR; A.boite(0.5, 0.5, 0.16, i % 4 ? NOIR : ORANGE, Math.cos(t) * 1.95, 1.55, Math.sin(t) * 1.95, -t, 0, DUR); }
      // La chair, partout où la coque a cédé ; des filaments d'une brèche à l'autre.
      for (const [x, y, z, r] of [[-3.8, 0.7, 1, 1.25], [3.7, 0.7, -1.1, 1.35], [8.6, 0.6, 0.6, 1.15], [-8.8, 0.8, -1.6, 1.1], [-11.8, 0.9, 1.2, 1], [6.4, 1, 1.6, 0.9], [12.6, 0.4, -0.2, 0.9]]) {
        A.ovoide(CHAIR, (v) => { v.multiplyScalar(r * (1 + bosse(v, 4, x) * 0.16)); v.set(v.x * 1.25 + x, v.y * 0.7 + y, v.z + z); }, { lueur: 0.6 }, 20);
        for (let i = 0; i < 6; i++) { const t = A.a() * TOUR, l = r * (1.7 + A.a() * 1.1); A.tube([[x, y + 0.4, z], [x + Math.cos(t) * l * 0.6, y + 0.7, z + Math.sin(t) * l * 0.5], [x + Math.cos(t) * l * 1.3, y + 0.35, z + Math.sin(t) * l * 0.75]], 0.24, 0.04, CHAIR, { lueur: 0.55 }, 9, 6); }
        for (let i = 0; i < 4; i++) A.boule(0.16 + A.a() * 0.16, POCHE, x + (A.a() - 0.5) * r * 1.6, y + r * 0.62, z + (A.a() - 0.5) * r, 1, 1.1, 1, { lueur: 1.1, sale: 0.15 }, 8);
      }
      A.casque(-4.4, 1.6, 0.6, 0.34, 0.8); A.casque(8.9, 1.4, 0.2, 0.34, -0.5, true);
      return A.fin(false);
    });
    const matReacteur = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.6, 1.8) });
    const reacteur = M.piece('reacteur', () => new THREE.IcosahedronGeometry(1.35, 3), M.m, matReacteur); reacteur.position.y = 1.35;
    const capots = [-1, 1].map((s) => {
      const c = M.piece('capot', () => { const A = atelier(123); A.boite(3.7, 0.4, 2.1, ACIER, 0, 0, 0, 0, 0, DUR); A.boite(3.3, 0.14, 0.5, ORANGE, 0, 0.25, 0.6, 0, 0, DUR); A.boite(2.4, 0.3, 0.7, NOIR, 0.2, 0.3, -0.35, 0, 0, DUR); A.bric(24, -1.7, 1.7, -0.9, 0.9, 0.28, 0.2, 0.8); return A.fin(false); });
      c.position.set(0, 2.35, s * 1.15); c.rotation.y = s < 0 ? Math.PI : 0; return c;
    });
    const tourelles = [-0.34, -0.12, 0.12, 0.34].map((f) => {
      const t = new THREE.Group(); t.position.set(f * 820 / S, 1.9, 0); M.m.add(t);
      const tete = M.piece('tourelle', () => {
        const A = atelier(124);
        A.plaque([[-1, -0.75], [0.7, -0.85], [1.25, -0.4], [1.25, 0.4], [0.7, 0.85], [-1, 0.75]], 0.62, ACIER, 0.05, DUR); A.boite(1, 0.2, 1, ROUILLE, -0.35, 0.82, 0, 0, 0, DUR); A.boite(0.5, 0.07, 1.4, ORANGE, 0.55, 0.76, 0, 0, 0, DUR);
        for (const z of [-0.36, 0.36]) { A.cylX(0.16, 0.2, 2.4, NOIR, 2, 0.42, z, 10, DUR); A.cylX(0.26, 0.26, 0.45, ACIER, 3.1, 0.42, z, 10, DUR); A.cylX(0.27, 0.27, 0.3, ROUILLE, 1.5, 0.42, z, 10, DUR); }
        A.bric(9, -0.9, 0.2, -0.6, 0.6, 0.95, 0.2, 0.6);
        return A.fin(false);
      }, t);
      return { t, tete };
    });
    return { ...M, reacteur, matReacteur, capots, tourelles, haut: 90 };
  }

  // --- Entité d'écho -----------------------------------------------------------------------------
  function echo() {
    const lame = (A, p, d, l, r, c = OMBRE, o = { lueur: 0.12 }) => {
      const g = new THREE.OctahedronGeometry(1, 0); g.scale(r, l / 2, r * 0.42); g.translate(0, l * 0.32, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...d).normalize())); g.translate(...p); A.piece(g, c, o);
    };
    const M = monter('echo', () => {
      const A = atelier(131);
      // Des lames noires, en éventail autour d'un vide ; aucune ne touche le centre.
      for (let i = 0; i < 46; i++) {
        const y = 1 - (2 * (i + 0.5)) / 46, r = Math.sqrt(1 - y * y), t = i * 2.39996, d = [Math.cos(t) * r, y, Math.sin(t) * r], k = 0.8 + A.a() * 0.5;
        lame(A, d.map((q) => q * 1.55 * k), d, 1.6 + A.a() * 2.2, 0.32 + A.a() * 0.25);
      }
      for (let i = 0; i < 7; i++) { const t = (i / 7) * TOUR; lame(A, [Math.cos(t) * 2, 0.2, Math.sin(t) * 2], [Math.cos(t), 0.18, Math.sin(t)], 5.4 + (i % 2) * 1.3, 0.55); }
      // Coutures de lumière froide entre les lames.
      for (let i = 0; i < 9; i++) { const t = i * 0.7, r = 1.45; A.tube([[Math.cos(t) * r, -1.2, Math.sin(t) * r], [Math.cos(t + 0.6) * r * 1.2, 0, Math.sin(t + 0.6) * r * 1.2], [Math.cos(t + 1.3) * r * 0.8, 1.4, Math.sin(t + 1.3) * r * 0.8]], 0.05, 0.03, [0.3, 0.25, 0.8], { lueur: 1.6 }, 9, 4); }
      return A.fin(false);
    });
    const noyau = M.piece('noyau', () => { const A = atelier(132); A.ovoide([0.01, 0.01, 0.015], (v) => { v.multiplyScalar(1.15 + bosse(v, 5, 1) * 0.05); }, { lueur: 0.5 }, 26); return A.fin(false); });
    const additif = (c, op) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const matAnneau = additif([0.55, 0.6, 1.5], 0.9), matEclat = additif([0.5, 0.45, 1.3], 0.75);
    // Anneaux gradués, brisés : ce qu'il reste d'un balayage de radar.
    const anneaux = [0, 1, 2].map((k) => {
      const a = M.piece(`anneau${k}`, () => {
        const R = 3.7 + k * 0.9, L = [], al = outils.atelier(140 + k).a;
        for (let i = 0; i < 9; i++) { const t0 = (i / 9) * TOUR + al() * 0.2, arc = 0.25 + al() * 0.42; const g = new THREE.TorusGeometry(R, 0.05, 4, 14, arc); g.rotateZ(t0); L.push(g.toNonIndexed()); }
        for (let i = 0; i < 72; i++) { if (al() < 0.35) continue; const g = new THREE.BoxGeometry(i % 6 ? 0.16 : 0.42, 0.035, 0.035); g.translate(R - 0.25, 0, 0); g.rotateZ((i / 72) * TOUR); L.push(g.toNonIndexed()); }
        return fusion(L, false);
      }, M.m, matAnneau);
      a.rotation.set(Math.PI / 2 + k * 0.5, k * 0.9, 0); return a;
    });
    const eclats = M.piece('eclats', () => { const L = [], al = outils.atelier(150).a; for (let k = 0; k < 34; k++) { const t = (k / 34) * TOUR, r = 4.4 + al() * 1.7, g = new THREE.TetrahedronGeometry(0.14 + al() * 0.34, 0); g.scale(1, 1.8, 0.6); g.rotateX(al() * 6); g.rotateZ(al() * 6); g.translate(Math.cos(t) * r, (al() - 0.5) * 2, Math.sin(t) * r); L.push(g); } return fusion(L, false); }, M.m, matEclat);
    return { ...M, noyau, anneaux, matAnneau, eclats, matEclat, haut: 120 };
  }

  // --- La Source ---------------------------------------------------------------------------------
  function source() {
    const M = monter('source', () => {
      const A = atelier(161), couronne = new THREE.TorusGeometry(5.8, 2.5, 18, 64), p = couronne.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + bosse(v, 0.9, 0.7) * 0.07 + bosse(v, 2.6, 2) * 0.025); v.z *= 0.62; p.setXYZ(i, v.x, v.y, v.z); }
      couronne.rotateX(-Math.PI / 2); couronne.computeVertexNormals(); A.piece(couronne, CHAIR, { lueur: 0.36 });
      const c = Math.cos, s = Math.sin;
      // Muscles tressés tout autour.
      for (let i = 0; i < 26; i++) { const t = (i / 26) * TOUR, w = 0.55; A.tube([[c(t) * 3.7, 0.6, s(t) * 3.7], [c(t + w * 0.4) * 5.2, 1.75, s(t + w * 0.4) * 5.2], [c(t + w * 0.8) * 7, 1.2, s(t + w * 0.8) * 7], [c(t + w) * 8.4, -0.4, s(t + w) * 8.4]], 0.34, 0.24, i % 3 ? CHAIR : CARAPACE, { lueur: 0.5 }, 12, 6); }
      for (let i = 0; i < 24; i++) { const t = (i / 24) * TOUR + 0.1; if (i % 5 === 4) continue; A.ecaille(1.25, 0.95, 0.5, (g) => { g.rotateZ(-0.75); return A.rayon(g, 7.6, t, 0.75); }); }
      // Les quarante voix : les casques de ceux qui sont venus avant, tournés vers la lanterne.
      for (let i = 0; i < 40; i++) { const t = (i / 40) * TOUR + (i % 2) * 0.05, r = i % 2 ? 6.35 : 5.2; A.casque(c(t) * r, 1.72 + (i % 2 ? -0.12 : 0.02), s(t) * r, 0.36, t + Math.PI, i % 7 === 3); }
      // Racines : les pointes se soulèvent avant de frapper.
      for (let i = 0; i < 15; i++) {
        const t = (i / 15) * TOUR + (i % 2) * 0.1, L = 17 + (i % 4) * 1.9, w = i % 2 ? 0.2 : -0.17, pt = (k, r, y) => [c(t + w * k) * r, y, s(t + w * k) * r];
        A.bras([pt(0, 6.6, 0), pt(0.7, 9.6, 0.6), pt(-0.2, 13, -0.2), pt(0.9, L, 0.1)], 1.05, 0.05, i % 3 ? CHAIR : CARAPACE, 1.9, 11, 26, (k) => 1 + 0.13 * s(k * 46));
        for (const e of [-1, 1]) A.tube([pt(0.3, 9 + e, 0.3), pt(0.3 + e * 0.9, 11 + e, 0.2), pt(0.2 + e * 1.5, 13.4 + e, 0)], 0.34, 0.03, CHAIR, { lueur: 0.35, souple: 0.7 }, 12, 6);
      }
      return A.fin(false);
    });
    // Lanterne du premier phare : galerie, montants, barreaux, coupole ouverte.
    const lanterne = new THREE.Group(); lanterne.position.y = 0.55; M.m.add(lanterne);
    M.piece('lanterne', () => {
      const A = atelier(163), cyl = (r1, r2, h, y, k, n = 8, ouvert = false) => A.piece(new THREE.CylinderGeometry(r1, r2, h, n, 1, ouvert).translate(0, y, 0), k, DUR);
      cyl(2.5, 2.85, 0.8, 0, NOIR); cyl(2.95, 2.95, 0.14, 0.45, ROUILLE, 16); cyl(2.2, 2.4, 0.3, 0.62, ACIER);
      for (let k = 0; k < 8; k++) { const t = (k / 8) * TOUR; A.boite(0.2, 3.1, 0.2, ACIER, Math.cos(t) * 2.13, 1.9, Math.sin(t) * 2.13, -t, 0, DUR); for (const y of [1.2, 2.6]) A.boite(0.07, 0.08, 1.6, NOIR, Math.cos(t + 0.39) * 1.97, y, Math.sin(t + 0.39) * 1.97, -t - 0.39, 0, DUR); }
      for (let k = 0; k < 24; k++) { const t = (k / 24) * TOUR; A.boite(0.06, 0.55, 0.06, NOIR, Math.cos(t) * 2.85, 0.75, Math.sin(t) * 2.85, -t, 0, DUR); }
      for (const [r, y, e, k] of [[2.85, 1.05, 0.05, ROUILLE], [2.13, 3.45, 0.2, ACIER], [1.6, 4, 0.1, NOIR]]) { const g = new THREE.TorusGeometry(r, e, 6, 24); g.rotateX(Math.PI / 2); g.translate(0, y, 0); A.piece(g, k, DUR); }
      for (let k = 0; k < 8; k++) { const t = (k / 8) * TOUR; A.tube([[Math.cos(t) * 2.13, 3.5, Math.sin(t) * 2.13], [Math.cos(t) * 1.6, 4, Math.sin(t) * 1.6], [Math.cos(t) * 0.5, 4.35, Math.sin(t) * 0.5]], 0.09, 0.06, k % 3 ? ACIER : ROUILLE, DUR, 5, 5); }
      return A.fin(false);
    }, lanterne);
    const matVerre = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.5, 0.16), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    const verre = M.piece('verre', () => new THREE.CylinderGeometry(2, 2, 2.9, 8, 1, true), lanterne, matVerre); verre.position.y = 1.9;
    const matCoeur = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.2, 0.4) });
    // Lentille à étages, comme dans un vrai phare.
    const coeur = M.piece('coeur', () => { const L = []; for (let i = -3; i <= 3; i++) { const r = 1.05 - Math.abs(i) * 0.2, g = new THREE.CylinderGeometry(r * 0.86, r, 0.2, 14); g.translate(0, i * 0.3, 0); L.push(g.toNonIndexed()); } return fusion(L, false); }, lanterne, matCoeur); coeur.position.y = 2;
    // Quatre pétales de chair, bardés d'écailles, dentés sur les bords.
    const etatValve = M.etat, matValve = outils.matiere(TEINTES.source, false, etatValve); matValve.side = THREE.DoubleSide;
    const valves = [0, 1, 2, 3].map((k) => {
      const pivot = new THREE.Group(); pivot.rotation.y = (k / 4) * TOUR; M.m.add(pivot);
      const petale = M.piece('valve', () => {
        const A = atelier(164), R = 5, sur = (a, h, r = R) => [-Math.cos(a) * Math.sin(h) * r, Math.cos(h) * r * 0.95, Math.sin(a) * Math.sin(h) * r];
        const g = new THREE.SphereGeometry(R, 18, 12, 0, Math.PI / 2, 0, Math.PI / 2), p = g.attributes.position, v = new V3();
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + bosse(v, 1.5, 2.2) * 0.05); p.setXYZ(i, v.x, v.y * 0.95, v.z); }
        g.computeVertexNormals(); A.piece(g, CHAIR, { lueur: 0.5 });
        for (let j = 0; j < 4; j++) { const n = j + 2; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * (Math.PI / 2), h = 0.42 + j * 0.31, q = sur(a, h, R * 1.02), nrm = new V3(...q).normalize(); A.ecaille(0.98, 0.86, 0.4, (e) => { e.applyMatrix4(new THREE.Matrix4().makeBasis(new V3(-Math.cos(a) * Math.cos(h), -Math.sin(h), Math.sin(a) * Math.cos(h)), nrm, new V3(-Math.cos(a) * Math.cos(h), -Math.sin(h), Math.sin(a) * Math.cos(h)).cross(nrm))); return e.translate(...q); }); } }
        for (const a of [0.02, Math.PI / 2 - 0.02]) for (let i = 0; i < 8; i++) { const h = 0.18 + i * 0.17, q = sur(a, h, R * 1.03); A.pointe(q, [a > 1 ? -0.5 : q[0] * 0.2, q[1] * 0.25 + 0.4, a > 1 ? q[2] * 0.2 : -0.5], 0.17, 0.95 + (i % 2) * 0.35); }
        A.tube([sur(0.78, 1.5, 5.1), sur(0.78, 1, 5.5), sur(0.78, 0.5, 5.6), sur(0.78, 0.1, 6.2)], 0.36, 0.05, OS, { sale: 0.5 }, 12, 7);
        for (let i = 0; i < 4; i++) { const q = sur(0.78, 0.45 + i * 0.26, 5.6); A.pointe(q, [q[0], q[1] + 2, q[2]], 0.17, 1.2); }
        return A.fin(false);
      }, pivot, matValve);
      return petale;
    });
    return { ...M, matValve, lanterne, matCoeur, matVerre, valves, ouvert: 0, haut: 150 };
  }

  return { nidmere, ruche, croiseur, echo, source };
}
