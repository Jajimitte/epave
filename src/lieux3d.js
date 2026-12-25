// Les lieux de l'espace en tôle usée (refonte visuelle, 24 déc.) : trois épaves qui ne se
// ressemblent pas, le comptoir du marchand, la balise et la porte ancienne. Même matière et mêmes
// petites pièces que les vaisseaux (tolerie.js), fondues en un dessin par morceau (couches.js).
//
// const L = creerLieux(O) ; O = outils d'objets3d.js { THREE, plaque, boite, cylindreX, glow, m,
//   matiereMetal, uvModele, fusion, fondre, sommet }.
// L.epave(sorte, graine) : 0 croiseur brisé, 1 cargo à conteneurs, 2 vaisseau-anneau ;
// L.debris(sorte, graine) : 0 convoi broyé, 1 station éventrée, 2 avant-poste mort ;
// L.marchand(), L.signal(), L.anneauPorte(). userData : voir objets3d.js (rayon, haut, lampes, tourne,
// etincelles, onde).
//
// Une épave se construit tronçon par tronçon (troncon) : bardé de tôles dépareillées, ou « à nu »
// (membrures, planchers, câbles, une braise au fond). Rien n'est créé pendant le jeu.

import { amalgamer } from './couches.js';
import { creerAlea } from './alea.js';
import { creerTolerie } from './tolerie.js';

const TOUR = Math.PI * 2;

export function creerLieux(O) {
  const { THREE, glow, m, sommet } = O;
  // Une matière pour la tôle, puis un dessin par autre matière (vitres, lampes, trous noirs).
  const souder = (g) => { amalgamer(g, O); g.traverse((q) => { if (q.children.length) O.fondre(q); }); };
  const T = creerTolerie(O), { M, P, B, C, tuyau, details } = T;
  const uv = (q, cote) => { O.uvModele(q.geometry, cote); return q; };
  const G = 21; // côté d'une tôle sur ces grosses coques

  const lampe = (g, lampes, al, x, y, z, couleur = 0xff9a30, taille = 5, opt = {}) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), m.lampe); l.position.set(x, y, z); g.add(l);
    const s = glow(couleur, taille, 0.8); s.position.set(x, y, z); g.add(s);
    lampes.push({ sprite: s, base: 0.8, ph: al() * 10, ...opt });
  };
  const debout = (r1, r2, h, mat, x, y, z, n = 14) => { const q = uv(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), mat), 8); q.position.set(x, y, z); return q; };
  const barre = (a, b, r, mat) => {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat);
    c.position.copy(p).add(q).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return c;
  };

  // Un tronçon de coque de x0 à x1 (demi-largeurs w0, w1, hauteur h, posé autour de y = 0).
  function troncon(g, al, x0, x1, w0, w1, h, nu, braises) {
    const trap = (k, d = 0) => [[x0 + d, -w0 * k], [x1 - d, -w1 * k], [x1 - d, w1 * k], [x0 + d, w0 * k]];
    const l = x1 - x0, w = (w0 + w1) / 2, au = () => [M.a, M.b, M.c, M.a, M.b][(al() * 5) | 0];
    const pl = (pts, e, mat, y, b) => { const q = P(pts, e, mat, y, b); return uv(q, G); };
    g.add(pl(trap(0.62), h * 0.34, M.noir, -h * 0.62, 0.3));
    if (nu) {
      // À nu : plancher, membrures en arceaux, lisses, cloison, câbles qui pendent, braise.
      g.add(pl(trap(0.8), 0.3, M.noir, -h * 0.12, 0));
      const n = Math.max(3, Math.round(l / 1.9));
      for (let i = 0; i <= n; i++) {
        const x = x0 + (l * i) / n, ww = w0 + ((w1 - w0) * i) / n, casse = al() < 0.35, haut = h * (0.5 + al() * 0.12);
        const arc = [[x, -h * 0.35, -ww * 0.92], [x, h * 0.12, -ww], [x + (al() - 0.5) * 0.7, haut, -ww * 0.62]];
        if (!casse) arc.push([x, haut * 1.08, 0], [x, haut, ww * 0.62], [x, h * 0.12, ww], [x, -h * 0.35, ww * 0.92]);
        g.add(tuyau(arc, 0.2, i % 2 ? M.noir : M.c));
        if (casse) g.add(tuyau([[x, -h * 0.35, ww * 0.92], [x, h * 0.15, ww], [x + (al() - 0.5) * 2, h * 0.42, ww * 0.8]], 0.2, M.c));
      }
      for (const s of [-1, 1]) { g.add(barre([x0, h * 0.12, s * w0], [x1, h * 0.12, s * w1], 0.16, M.noir)); g.add(barre([x0, -h * 0.3, s * w0 * 0.93], [x1, -h * 0.3, s * w1 * 0.93], 0.2, M.c)); }
      for (let i = 0; i < 5; i++) { const z = (al() - 0.5) * w * 1.3; g.add(tuyau([[x0, h * 0.1, z], [x0 + l * 0.35, -h * 0.05 + al(), z + al() * 2 - 1], [x0 + l * 0.7, h * 0.05, z + al() * 2 - 1], [x1, h * 0.12, z * 0.7]], 0.1 + al() * 0.12, al() < 0.35 ? M.cuivre : M.cable)); }
      for (let i = 0; i < 6; i++) g.add(B(0.8 + al() * 1.6, 0.5 + al() * 1.1, 0.6 + al() * 1.3, al() < 0.5 ? M.noir : au(), x0 + al() * l, 0.1, (al() - 0.5) * w * 1.3, al() * 3, 0, al() * 0.5));
      for (let i = 0; i < 2; i++) { const b = glow(0xff5a18, w * 1.1, 0.42); b.position.set(x0 + l * (0.3 + 0.4 * i), 0.4, (al() - 0.5) * w * 0.7); g.add(b); }
      braises?.push(new THREE.Vector3((x0 + x1) / 2, 1, 0));
      return;
    }
    // Bardé : flancs, ventre et dos en trois étages, tôles de rechange par-dessus.
    g.add(pl(trap(0.97), h * 0.52, au(), -h * 0.3, 0.28));
    g.add(pl(trap(0.78, 0.1), h * 0.26, au(), h * 0.24, 0.35));
    g.add(pl(trap(0.42, 0.25), h * 0.09, al() < 0.3 ? M.noir : au(), h * 0.52, 0.12));
    for (const s of [-1, 1]) {
      const n = Math.max(1, Math.round(l / 2.6));
      for (let i = 0; i < n; i++) {
        const x = x0 + (l * (i + 0.5)) / n, ww = w0 + ((w1 - w0) * (i + 0.5)) / n, t = al(), pente = -Math.atan2(w1 - w0, l) * s;
        if (t < 0.7) g.add(uv(B(l / n - 0.25, h * (0.25 + al() * 0.2), 0.3, au(), x, -0.02 * h, s * (ww + 0.24), pente), G));
        else { g.add(B(l / n - 0.5, h * 0.24, 0.12, m.noir, x, 0, s * (ww + 0.3), pente)); for (let k = 0; k < 3; k++) g.add(B(0.12, h * 0.26, 0.2, M.noir, x - l / n / 3 + (k * l) / n / 3, 0, s * (ww + 0.32), pente)); }
        if (al() < 0.4) g.add(uv(B(l / n - 0.4, 0.22, w * 0.18, au(), x, h * 0.53, s * ww * 0.6, pente), G));
      }
      g.add(barre([x0, h * 0.27, s * w0 * 0.9], [x1, h * 0.27, s * w1 * 0.9], 0.13, al() < 0.4 ? M.cuivre : M.noir));
    }
    details(g, al, Math.round(l * w * 0.32), [x0 + 0.6, x1 - 0.6], [-w * 0.7, w * 0.7], (x, z) => (Math.abs(z) < w * 0.4 ? h * 0.66 : h * 0.55), 1.7);
    if (al() < 0.55) T.plaie(g, x0 + l * (0.3 + al() * 0.4), h * 0.66, (al() - 0.5) * w * 0.6, Math.min(3.4, l * 0.5), Math.min(2.4, w * 0.4));
  }
  // Bord déchiré : tôles tordues et poutres arrachées au bout d'un tronçon.
  function dechirure(g, al, x, w, h, sens) {
    for (let i = 0; i < 13; i++) {
      const z = -w + (2 * w * i) / 12, y = -h * 0.4 + al() * h * 0.9, L = 1.2 + al() * 3.4;
      if (i % 3) g.add(barre([x, y, z], [x + sens * L, y + (al() - 0.5) * 1.8, z + (al() - 0.5) * 1.4], 0.1 + al() * 0.12, al() < 0.6 ? M.noir : M.c));
      else g.add(uv(B(L, 0.16, 1.1 + al(), al() < 0.5 ? M.a : M.c, x + sens * L * 0.4, y, z, (al() - 0.5) * 0.6, (al() - 0.5) * 1.2, (al() - 0.5) * 1.1), G));
    }
  }
  function tourelle(g, x, y, z, angle, r, tordue) {
    const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = angle; if (tordue) t.rotation.z = 0.25;
    t.add(debout(r * 1.15, r * 1.3, r * 0.5, M.noir, 0, 0, 0, 16)); t.add(P([[-r, -r * 0.8], [r * 0.5, -r * 0.9], [r * 1.1, -r * 0.4], [r * 1.1, r * 0.4], [r * 0.5, r * 0.9], [-r, r * 0.8]], r * 0.55, M.b, r * 0.3, 0.12));
    for (const s of [-1, 1]) { t.add(C(r * 0.13, r * 0.13, r * 3, M.noir, r * 2.4, r * 0.62, s * r * 0.35, 8)); t.add(C(r * 0.2, r * 0.2, r * 0.8, M.c, r * 1.5, r * 0.62, s * r * 0.35, 8)); }
    t.add(B(r * 0.5, r * 0.2, r * 0.5, M.livree, -r * 0.4, r * 1.0, 0)); g.add(t);
  }
  function tuyere(g, x, y, z, r) {
    g.add(C(r * 0.8, r, r * 1.6, M.noir, x, y, z, 20)); g.add(C(r * 1.08, r * 1.08, r * 0.24, M.c, x - r * 0.3, y, z, 20));
    g.add(C(r * 1.2, r * 0.82, r * 1.3, M.b, x - r * 1.3, y, z, 20)); g.add(C(r * 0.95, r * 0.95, 0.05, m.noir, x - r * 1.98, y, z, 20));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TOUR; g.add(barre([x + r, y + Math.cos(a) * r * 0.86, z + Math.sin(a) * r * 0.86], [x - r * 1.7, y + Math.cos(a) * r * 1.16, z + Math.sin(a) * r * 1.16], 0.09, k % 2 ? M.cuivre : M.noir)); }
  }
  // Débris qui dérivent : un nuage par groupe, qui tourne lentement sur lui-même.
  function nuage(g, tourne, al, x, z, etendue, n, vitesse) {
    const q = new THREE.Group(); q.position.set(x, 0, z);
    for (let i = 0; i < n; i++) {
      const a = al() * TOUR, d = etendue * Math.sqrt(al()), px = Math.cos(a) * d, pz = Math.sin(a) * d, py = (al() - 0.5) * 6, e = 0.3 + al() ** 2 * 1.9, mat = [M.a, M.b, M.c, M.noir, M.noir][(al() * 5) | 0];
      if (al() < 0.7) q.add(uv(B(e * (1 + al() * 2), e * 0.18, e * (0.7 + al()), mat, px, py, pz, al() * 6, al() * 3, al() * 3), G)); else q.add(barre([px, py, pz], [px + (al() - 0.5) * 4, py + (al() - 0.5) * 3, pz + (al() - 0.5) * 4], 0.08 + al() * 0.12, mat));
    }
    g.add(q); tourne.push({ objet: q, axe: 'y', vitesse });
  }
  function finir(g, donnees) {
    souder(g);
    g.rotation.z = -0.06; g.rotation.x = 0.05;
    g.userData = { derive: 0.004, ...donnees, haut: sommet(g) };
    return g;
  }

  // 0. Croiseur : une lame blindée cassée en deux, la poupe arrachée et tordue.
  function croiseur(al) {
    const g = new THREE.Group(), lampes = [], tourne = [], et = [];
    const S = [[-16, 7.4], [-11, 8], [-5, 8.4], [1, 8], [7, 7.6], [12, 8.8], [17, 9], [22, 7.6], [27, 5.4], [32, 3], [35.5, 1]], nus = new Set([0, 4]);
    for (let i = 0; i < S.length - 1; i++) troncon(g, al, S[i][0], S[i + 1][0], S[i][1], S[i + 1][1], 7.2 - Math.max(0, i - 6) * 0.95, nus.has(i), et);
    dechirure(g, al, -16, 7, 7, -1);
    // Joues blindées à l'avant, livrée écaillée, éperon.
    for (const s of [-1, 1]) { g.add(uv(P([[11, s * 8.6], [24, s * 7.4], [27, s * 9.4], [23, s * 11.6], [12, s * 11]], 2.6, M.a, -1.6, 0.4), G)); g.add(uv(P([[17, s * 9], [21, s * 8.6], [22.4, s * 11], [18, s * 10.8]], 0.25, M.livree, 1.35, 0.1), G)); g.add(C(1.1, 1.3, 9, M.noir, 17, -1.4, s * 11.8, 14)); }
    g.add(B(9, 0.5, 0.7, M.c, 36, 1.4, 0, 0, 0, -0.06));
    // Château : trois étages, vitres mortes, mât plié et radar.
    g.add(uv(P([[-9, -3.4], [2, -3], [5.4, -1.4], [5.4, 1.4], [2, 3], [-9, 3.4]], 2, M.b, 4.4, 0.35), G)); g.add(uv(P([[-7, -2.4], [0, -2.2], [3, -1], [3, 1], [0, 2.2], [-7, 2.4]], 1.7, M.a, 6.7, 0.3), G)); g.add(P([[-5.4, -1.7], [-0.6, -1.5], [0.8, 0], [-0.6, 1.5], [-5.4, 1.7]], 1.3, M.noir, 8.7, 0.2));
    for (let i = 0; i < 6; i++) g.add(B(0.7, 0.5, 0.1, i % 4 ? m.noir : M.verre, -5.6 + i * 1.1, 7.6, 2.66)); g.add(B(1.6, 0.5, 0.12, M.verre, 1.3, 9.3, 0.9, 0.85));
    g.add(tuyau([[-3, 9.8, 0], [-3, 12.4, 0.2], [-2, 14.4, 1], [0.4, 15, 2.2]], 0.2, M.noir)); for (const y of [11, 12.4]) g.add(B(0.18, 0.18, 3.4, M.c, -3, y, 0.1)); g.add(debout(1.6, 0.4, 0.5, M.a, -5, 10.8, 0.6));
    tourelle(g, 9.5, 5, 0, 0.25, 1.7); tourelle(g, 16.5, 4.9, 0, -0.35, 1.9); tourelle(g, 24, 3.8, 0, 0.9, 1.2, true); tourelle(g, -12.5, 5, 3, 2.7, 1.2); tourelle(g, -12.5, 5, -3, 3.6, 1.2, true);
    // Poupe arrachée.
    const p = new THREE.Group(); p.position.set(-31, -1.5, (al() - 0.5) * 5); p.rotation.set((al() - 0.5) * 0.3, 0.32 + al() * 0.2, 0.12);
    troncon(p, al, -9, -3, 5.2, 7, 6.2, false, null); troncon(p, al, -3, 2.5, 7, 7.4, 6.6, false, null); troncon(p, al, 2.5, 6.5, 7.4, 7, 6.6, true, null); dechirure(p, al, 6.5, 7, 6.6, 1);
    for (const s of [-1, 1]) { tuyere(p, -10, 0, s * 3, 2.3); p.add(uv(P([[-10, s * 6], [-1, s * 7.4], [-3, s * 13], [-9, s * 14.4]], 0.7, M.b, -0.3, 0.2), G)); p.add(uv(P([[-8, s * 8], [-4, s * 8.4], [-5, s * 11], [-8, s * 11.6]], 0.2, M.livree, 0.7, 0.06), G)); }
    g.add(p);
    for (const q of [[-14, 1, 3], [-2, 8, 3.6], [9, 4.6, 6], [21, 4, -5], [33, 1.6, 0], [-31, 3.4, 0]]) lampe(g, lampes, al, ...q);
    nuage(g, tourne, al, -22, 0, 10, 26, 0.02); nuage(g, tourne, al, 8, 0, 26, 24, -0.012);
    return finir(g, { rayon: 40, lampes, tourne, etincelles: [et[0], et[1]] });
  }

  // 1. Cargo : une longue poutre, ses rangées de conteneurs éventrées, la passerelle à l'avant.
  function cargo(al) {
    const g = new THREE.Group(), lampes = [], tourne = [], et = [];
    for (const y of [-1.6, 1.6]) for (const z of [-1.8, 1.8]) g.add(barre([-24, y, z], [22, y, z], 0.42, M.noir));
    for (let i = 0; i <= 20; i++) { const x = -24 + i * 2.3, s = i % 2 ? 1 : -1; g.add(B(0.4, 3.6, 4, M.noir, x, 0, 0)); if (i < 20) { g.add(barre([x, 1.6, -1.8 * s], [x + 2.3, 1.6, 1.8 * s], 0.2, M.c)); for (const z of [-1.8, 1.8]) g.add(barre([x, 1.6 * s, z], [x + 2.3, -1.6 * s, z], 0.2, M.noir)); } }
    for (const z of [-0.8, 0, 0.7]) g.add(tuyau([[-24, 2.1, z], [-8, 2.3, z + 0.3], [6, 2, z - 0.3], [22, 2.2, z]], 0.24, z ? M.cuivre : M.cable));
    const tole = [M.livree, M.a, M.b, M.c, M.toile, M.c];
    const conteneur = (h, x, y, z, ry, rx, rz, mat, ouvert) => {
      const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.set(rx, ry, rz);
      q.add(uv(B(8, 3.6, 4, ouvert ? m.noir : mat, 0, 0, 0), G)); for (let k = 0; k < 11; k++) { const u = -3.6 + k * 0.72; q.add(uv(B(0.3, 0.22, 3.8, mat, u, 1.88, 0), G)); for (const s of [-1, 1]) q.add(uv(B(0.3, 3.3, 0.22, mat, u, 0, s * 2.06), G)); }
      for (const u of [-4, 4]) for (const s of [-1, 1]) { q.add(B(0.36, 4, 0.36, M.noir, u, 0, s * 2)); q.add(B(0.4, 0.36, 4.2, M.noir, u, s * 1.9, 0)); }
      if (ouvert) { q.add(uv(B(8, 0.2, 2.6, mat, 0.4, 2.7, 1.4, 0, 0.7, 0.1), G)); for (let k = 0; k < 5; k++) q.add(B(1.1, 1, 1.1, k % 2 ? M.toile : M.livree, -3 + k * 1.4, 1.5, -0.6 + (k % 3) * 0.5, k)); }
      h.add(q); souder(q); const seul = q.children[0]; if (q.children.length === 1 && seul.isMesh) { q.updateMatrix(); seul.applyMatrix4(q.matrix); h.remove(q); h.add(seul); }
    };
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      if (al() < 0.24 || (i === 1 && s > 0)) continue;
      conteneur(g, -15.4 + i * 8.9 + (al() - 0.5) * 0.4, 0.3 + (al() - 0.5) * 0.3, s * (4.4 + k * 4.5 + (al() < 0.25 ? 0.8 : 0)), (al() - 0.5) * (k ? 0.2 : 0.05), 0, 0, tole[(al() * 6) | 0], al() < 0.22);
    }
    for (let i = 0; i < 4; i++) { const x = -19.9 + i * 8.9; g.add(B(0.6, 0.6, 21, M.noir, x, -2.2, 0)); g.add(B(0.5, 3.4, 0.5, M.livree, x, -0.6, 10.3)); g.add(B(0.5, 3.4, 0.5, M.livree, x, -0.6, -10.3)); }
    // Le trou dans la rangée : portique plié, câbles, conteneurs partis à la dérive.
    g.add(tuyau([[-6, 2, 2], [-6.6, 5, 5], [-5, 6.4, 9], [-2, 4.6, 12.6]], 0.34, M.livree)); for (let i = 0; i < 4; i++) g.add(tuyau([[-9 + i * 2, 1, 2], [-8 + i * 2, -1, 5 + al() * 3], [-9 + i * 2.4, 0.5, 8 + al() * 3], [-7 + i * 2, -1.5, 11 + al() * 4]], 0.12, i % 2 ? M.cable : M.cuivre));
    const e1 = new THREE.Vector3(-7, 1, 2.6); et.push(e1); const b1 = glow(0xff5a18, 9, 0.5); b1.position.copy(e1); g.add(b1);
    for (const [x, z, v] of [[-8, 19, 0.03], [6, 21, -0.025], [-20, -20, 0.02]]) { const d = new THREE.Group(); d.position.set(x, -1, z); conteneur(d, 0, 0, 0, al() * 3, al() * 0.9, al() * 0.8, tole[(al() * 4) | 0], al() < 0.4); g.add(d); tourne.push({ objet: d, axe: 'y', vitesse: v }); }
    // Passerelle, à l'avant.
    troncon(g, al, 21, 26, 6.4, 7.4, 6.4, false, null); troncon(g, al, 26, 31, 7.4, 5.8, 6, false, null); troncon(g, al, 31, 35, 5.8, 2.6, 5, true, et); dechirure(g, al, 35, 2.8, 4, 1);
    g.add(uv(P([[21.6, -4.6], [27, -4], [28.6, -2], [28.6, 2], [27, 4], [21.6, 4.6]], 3, M.a, 4, 0.4), G)); g.add(uv(P([[22.4, -3.4], [26.4, -3], [27.4, 0], [26.4, 3], [22.4, 3.4]], 2, M.b, 7.4, 0.3), G)); for (let i = 0; i < 6; i++) g.add(B(0.14, 0.9, 0.8, i === 2 || i === 4 ? M.verre : m.noir, 27.6 - Math.abs(i - 2.5) * 0.3, 8.6, -2.5 + i)); g.add(debout(0.16, 0.22, 5, M.noir, 23.4, 11.6, 1.4)); g.add(debout(0.12, 0.16, 3.6, M.noir, 24.2, 11, -1.6)); g.add(uv(B(4, 0.2, 2, M.livree, 24.4, 9.6, 0), G));
    // Machines, à l'arrière.
    troncon(g, al, -33, -24, 6.4, 7, 7, false, null); for (const [y, z, r] of [[0.6, -4.2, 2.1], [0.6, 4.2, 2.1], [1.4, 0, 2.6]]) tuyere(g, -34, y, z, r); for (const s of [-1, 1]) { g.add(debout(1.5, 1.7, 4, M.noir, -28, 5.4, s * 2.8, 18)); g.add(debout(1.7, 1.7, 0.5, M.livree, -28, 7.2, s * 2.8, 18)); g.add(C(1.7, 1.7, 7, M.c, -28, 0, s * 8.4, 18)); g.add(C(1.85, 1.85, 0.4, M.noir, -26.4, 0, s * 8.4, 18)); g.add(C(1.85, 1.85, 0.4, M.noir, -29.6, 0, s * 8.4, 18)); }
    for (const q of [[25, 10, 0], [21, 4.6, 6], [-9, 2.6, 0], [10, 3.2, 0], [-26, 4.6, 5], [-26, 4.6, -5]]) lampe(g, lampes, al, ...q);
    nuage(g, tourne, al, -4, 10, 16, 26, 0.015); nuage(g, tourne, al, 34, 0, 9, 14, -0.02);
    return finir(g, { rayon: 38, lampes, tourne, etincelles: [et[0], et[1]] });
  }

  // 2. Vaisseau-anneau : un anneau d'habitation brisé autour d'un long fuseau.
  function anneau(al) {
    const g = new THREE.Group(), lampes = [], tourne = [], et = [], R = 20;
    // Fuseau.
    troncon(g, al, -28, -18, 4, 5.4, 6, false, null); troncon(g, al, -18, -9, 5.4, 4.2, 6, false, null); troncon(g, al, -9, -3, 4.2, 4.6, 5.4, true, et); troncon(g, al, -3, 6, 5.6, 5.6, 7, false, null); troncon(g, al, 6, 15, 4.4, 4, 5.6, false, null); troncon(g, al, 15, 25, 4, 3, 5, false, null);
    g.add(debout(5, 5.6, 2.2, M.b, 1.5, 4.4, 0, 24)); g.add(debout(3.6, 4.4, 1.6, M.noir, 1.5, 6.2, 0, 24)); g.add(debout(3.2, 3.4, 0.4, M.livree, 1.5, 7.1, 0, 24)); const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 8, 0, TOUR, 0, Math.PI / 2), M.verre); dome.position.set(1.5, 7.2, 0); g.add(dome); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; g.add(tuyau([[1.5 + Math.cos(a) * 2.7, 7.2, Math.sin(a) * 2.7], [1.5 + Math.cos(a) * 1.9, 9.1, Math.sin(a) * 1.9], [1.5, 9.9, 0], [1.5 - Math.cos(a) * 1.9, 9.1, -Math.sin(a) * 1.9], [1.5 - Math.cos(a) * 2.7, 7.2, -Math.sin(a) * 2.7]], 0.12, M.noir)); }
    for (const [y, z] of [[1.4, 0], [-1, -2.6], [-1, 2.6]]) tuyere(g, -29, y, z, 1.9);
    // Anneau : 26 voussoirs ; quelques-uns à nu, une brèche, un morceau parti.
    const N = 26, part = TOUR / N, pose = (hote, k, nu, cx = 0) => {
      const a = k * part, q = new THREE.Group(), l = 2 * R * Math.tan(part / 2) * 1.02; q.position.set(cx + Math.cos(a) * R, 0, Math.sin(a) * R); q.rotation.y = -a + Math.PI / 2;
      troncon(q, al, -l / 2, l / 2, 3, 3, 4.6, nu, null); if (!nu) { for (let i = 0; i < 3; i++) q.add(B(0.7, 0.55, 0.12, al() < 0.3 ? M.verre : m.noir, -l / 3 + (i * l) / 3, 0.9, (al() < 0.5 ? 1 : -1) * 3.42)); if (k % 4 === 0) q.add(uv(B(l * 0.7, 0.18, 2, M.livree, 0, 3.1, 0), G)); }
      q.add(B(0.5, 5, 6.7, M.noir, l / 2, -0.2, 0)); souder(q); q.updateMatrix(); for (const c of [...q.children]) { c.updateMatrix(); c.matrix.premultiply(q.matrix); c.matrix.decompose(c.position, c.quaternion, c.scale); hote.add(c); }
    };
    const vides = new Set([3, 4, 5, 6, 7]), nus = new Set([2, 8, 15, 21]);
    for (let k = 0; k < N; k++) if (!vides.has(k)) pose(g, k, nus.has(k), 1.5);
    const mo = new THREE.Group(); mo.position.set(9, -2, 9); mo.rotation.set(0.35, 0.25, 0.2); for (const k of [4, 5, 6]) pose(mo, k, k === 5, 0); g.add(mo);
    for (let k = 0; k < 4; k++) { // rayons : tunnels et haubans, un arraché
      const a = (k / 4) * TOUR + 0.86, c = Math.cos(a), s = Math.sin(a), fin = k === 0 ? 11 : R - 2; for (const d of [-1, 1]) for (const y of [-0.9, 0.9]) g.add(barre([1.5 + c * 5 - s * d, y, s * 5 + c * d], [1.5 + c * fin - s * d, y, s * fin + c * d], 0.26, M.noir)); g.add(barre([1.5 + c * 5, 0, s * 5], [1.5 + c * fin, 0, s * fin], 0.95, k % 2 ? M.a : M.b)); for (let i = 1; i < 6; i++) { const d = 5 + ((fin - 5) * i) / 6; g.add(barre([1.5 + c * (d - 0.2), 0, s * (d - 0.2)], [1.5 + c * (d + 0.2), 0, s * (d + 0.2)], 1.25, i === 3 ? M.livree : M.noir)); }
    }
    // Panneaux de lumière, cassés, et proue à antennes.
    for (const s of [-1, 1]) { g.add(barre([19, 1, 0], [19, 1, s * 14], 0.3, M.noir)); for (let i = 0; i < 4; i++) { if (s > 0 && i === 2) continue; g.add(uv(B(5.4, 0.16, 2.5, M.b, 19, 1.2 + (s > 0 && i === 3 ? 0.9 : 0), s * (4.4 + i * 2.8), 0, s > 0 && i === 3 ? 0.5 : 0), G)); g.add(B(5.6, 0.26, 0.2, M.c, 19, 1.2, s * (5.8 + i * 2.8))); g.add(B(0.2, 0.26, 2.6, M.c, 19, 1.26, s * (4.4 + i * 2.8))); } }
    dechirure(g, al, 25, 3, 4, 1); g.add(barre([24, 1, 0], [35, 2, 1], 0.24, M.noir)); g.add(barre([24, 0, -1], [31, 0, -3], 0.16, M.c)); g.add(debout(2.6, 0.5, 0.9, M.a, 21.5, 4.6, 0, 20));
    for (const q of [[1.5, 10.4, 0], [1.5, 3.6, -R], [-18, 3.4, 5], [-16, 3.4, -12], [21, 3, 3], [34, 2.6, 1]]) lampe(g, lampes, al, ...q);
    nuage(g, tourne, al, 12, 18, 11, 30, 0.02); nuage(g, tourne, al, 0, 0, 30, 18, -0.01);
    et.push(new THREE.Vector3(1.5 + Math.cos(8 * part) * R, 1, Math.sin(8 * part) * R));
    return finir(g, { rayon: 36, lampes, tourne, etincelles: et.slice(0, 2) });
  }

  // --- Champs de débris (24 déc., à la place des planètes) : trois sortes, ce qui reste de gens ---
  // Le caillou de l'avant-poste : bosses en ondes, creux plus sombres.
  let roche = null;
  function rocher(r, graine, detail) {
    roche ||= new THREE.MeshStandardMaterial({ color: 0x5d564c, vertexColors: true, roughness: 0.96, metalness: 0.04 });
    const q = new THREE.IcosahedronGeometry(1, detail), p = q.attributes.position, v = new THREE.Vector3(), c = new Float32Array(p.count * 3), on = (x, y, z, f, d) => Math.sin(x * f + d) * Math.cos(z * f * 0.9 - d * 1.7) + Math.sin(y * f * 1.1 + x * f * 0.6 + d * 2.3) * 0.7;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const { x, y, z } = v; let h = 0.13 * on(x, y, z, 2.1, graine) + 0.07 * on(y, z, x, 4.7, graine + 3) + 0.035 * on(z, x, y, 11, graine) + 0.018 * on(x, z, y, 23, graine) + 0.01 * on(y, x, z, 47, graine);
      const cr = Math.sin(x * 7.3 + graine) * Math.sin(y * 6.1 + 2) * Math.sin(z * 6.7 + 1); if (cr > 0.45) h -= (cr - 0.45) * 0.4;
      const k = Math.max(0.16, Math.min(1, 0.62 + h * 2.3 + 0.12 * on(x, y, z, 31, 5))); c.set([k, k * 0.95, k * 0.88], i * 3); v.multiplyScalar(r * (1 + h)); v.y *= 0.62; p.setXYZ(i, v.x, v.y, v.z);
    }
    q.setAttribute('color', new THREE.BufferAttribute(c, 3)); q.computeVertexNormals();
    // Normales adoucies entre facettes voisines : la rondeur vient de la lumière, pas du nombre de facettes.
    const n = q.attributes.normal, somme = new Map(), cle = (i) => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    for (let i = 0; i < p.count; i++) { const k = cle(i), s = somme.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); somme.set(k, s); }
    for (let i = 0; i < p.count; i++) { const s = somme.get(cle(i)), l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
    return new THREE.Mesh(q, roche);
  }
  const caisson = (x, y, z, ry, rx, rz, mat, e = 1) => {
    const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.scale.setScalar(e);
    q.add(uv(B(6, 2.7, 3, mat, 0, 0, 0), G)); for (let k = 0; k < 9; k++) { const u = -2.6 + k * 0.65; q.add(uv(B(0.24, 0.18, 2.9, mat, u, 1.42, 0), G)); for (const s of [-1, 1]) q.add(uv(B(0.24, 2.4, 0.18, mat, u, 0, s * 1.55), G)); }
    for (const u of [-3, 3]) for (const s of [-1, 1]) q.add(B(0.3, 3, 0.3, M.noir, u, 0, s * 1.5)); return q;
  };

  // 0. Convoi broyé : deux morceaux de coque retenus par leurs câbles, conteneurs éparpillés.
  function convoi(al) {
    const g = new THREE.Group(), lampes = [], tourne = [], et = [];
    const a = new THREE.Group(); a.position.set(-6.5, 0.5, -3); a.rotation.set(0.18, 0.7, -0.1); troncon(a, al, -5, 1, 3.2, 4, 4.4, false, null); troncon(a, al, 1, 5, 4, 3.8, 4.4, true, null); dechirure(a, al, 5, 3.6, 4, 1); dechirure(a, al, -5, 3, 4, -1); a.add(uv(B(3.4, 0.16, 1.6, M.livree, -2, 2.4, 0.6), G)); g.add(a);
    const b = new THREE.Group(); b.position.set(7, -1, 4.5); b.rotation.set(-0.25, 2.5, 0.16); troncon(b, al, -4, 3, 3.4, 2.4, 3.8, false, null); dechirure(b, al, -4, 3.2, 3.6, -1); tuyere(b, 4.6, 0, 0, 1.5); g.add(b);
    for (let i = 0; i < 5; i++) g.add(tuyau([[-3, 0.6, -1 + i * 0.5], [-0.5 + al() * 2, -1.6 + al() * 2, al() * 3], [2 + al() * 2, 1 + al(), 1.5 + al() * 2], [5, -0.6, 3 + i * 0.4]], 0.09 + al() * 0.07, i % 2 ? M.cable : M.cuivre));
    [[-1, 1.6, 8.5, 0.4, M.livree], [3.5, -1.5, -8, 1.9, M.a], [-12, -1, 6.5, 2.6, M.c], [11, 1, -5, 0.9, M.toile], [0.5, -2, 1, 1.2, M.b]].forEach(([x, y, z, r, mt], i) => { const h = new THREE.Group(); h.position.set(x, y, z); h.add(caisson(0, 0, 0, r, al() * 0.8, al() * 0.6, mt, 0.85)); souder(h); g.add(h); tourne.push({ objet: h, axe: 'y', vitesse: (i % 2 ? -1 : 1) * (0.02 + al() * 0.03) }); });
    et.push(new THREE.Vector3(-3, 1.5, -1), new THREE.Vector3(4.4, 0.4, 3)); const br = glow(0xff5a18, 6, 0.4); br.position.copy(et[0]); g.add(br);
    for (const q of [[-9, 3, -5], [8, 1.6, 6]]) lampe(g, lampes, al, ...q, 0xff9a30, 3.6);
    nuage(g, tourne, al, 0, 0, 14, 34, 0.02); return finir(g, { rayon: 16, lampes, tourne, etincelles: et });
  }

  // 1. Station éventrée : un moyeu, la moitié de son anneau, ses panneaux solaires brisés.
  function station(al) {
    const g = new THREE.Group(), lampes = [], tourne = [], et = [], R = 10.5, N = 18, d = TOUR / N;
    g.add(debout(2.6, 3, 5, M.a, 0, 0, 0, 18)); g.add(debout(3.3, 3.3, 0.6, M.noir, 0, 1.2, 0, 18)); g.add(debout(3.2, 2.4, 1.3, M.b, 0, 3, 0, 18)); g.add(debout(1.6, 1.9, 0.9, M.noir, 0, 4, 0, 14)); g.add(debout(2.65, 2.65, 0.35, M.livree, 0, 2.1, 0, 18)); details(g, al, 14, [-2, 2], [-2, 2], 3.7, 0.6);
    for (let k = 0; k < 12; k++) if (k % 5) { const a = (k / 12) * TOUR; g.add(B(0.6, 0.45, 0.12, k % 4 === 1 ? M.verre : m.noir, Math.cos(a) * 2.78, 0.2, Math.sin(a) * 2.78, -a + Math.PI / 2)); }
    for (let k = 0; k < N; k++) {
      if (k > 9 && k < 16) continue; const nu = k === 9 || k === 16 || k === 4, a = k * d, l = 2 * R * Math.tan(d / 2) * 1.03, q = new THREE.Group(); q.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); q.rotation.y = -a + Math.PI / 2;
      troncon(q, al, -l / 2, l / 2, 1.7, 1.7, 2.6, nu, null); if (!nu) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) q.add(B(0.45, 0.36, 0.1, al() < 0.16 ? M.verre : m.noir, -1 + i, 0.5, s * 1.94)); if (k % 3 === 0 && !nu) q.add(uv(B(l * 0.7, 0.14, 1.2, M.livree, 0, 1.76, 0), G)); q.add(B(0.3, 2.9, 3.8, M.noir, l / 2, -0.1, 0)); g.add(q);
    }
    for (const [a, f] of [[0.2, 9], [1.9, 9], [3.05, 9], [4.4, 5.4]]) { const c = Math.cos(a), s = Math.sin(a); for (const e of [-0.5, 0.5]) for (const y of [-0.4, 0.4]) g.add(barre([c * 2.6 - s * e, y, s * 2.6 + c * e], [c * f - s * e, y, s * f + c * e], 0.14, M.noir)); for (let i = 0; i < 5; i++) { const r = 3 + ((f - 3) * i) / 5; g.add(barre([c * r - s * 0.5, 0.4, s * r + c * 0.5], [c * (r + 1) + s * 0.5, -0.4, s * (r + 1) - c * 0.5], 0.08, M.c)); } }
    for (const [x, z, r, n] of [[8, -10.5, 0.5, 4], [-3.5, -13, -0.4, 3]]) { const h = new THREE.Group(); h.position.set(x, 0.4, z); h.rotation.set(0.25, r, 0.12); h.add(barre([-4.4, 0, 0], [4.4, 0, 0], 0.16, M.noir)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { if (al() < 0.2) continue; const w = al() < 0.25 ? 0.5 : 0; h.add(uv(B(1.9, 0.1, 2.6, M.b, -3.3 + i * 2.1, w * 0.4, s * 1.6, 0, w), G)); h.add(B(0.08, 0.14, 2.6, M.c, -3.3 + i * 2.1, w * 0.4 + 0.04, s * 1.6, 0, w)); } souder(h); g.add(h); tourne.push({ objet: h, axe: 'y', vitesse: 0.012 }); }
    for (let i = 0; i < 4; i++) { const a = 9 * d + 0.15; g.add(tuyau([[Math.cos(a) * R, 0.3, Math.sin(a) * R], [Math.cos(a) * R + al() * 2 - 2.4, -1 + al(), Math.sin(a) * R - 2 - al()], [Math.cos(a) * R + 0.4 + al() * 2, -1.8 + al() * 2, Math.sin(a) * R - 4 - al() * 2]], 0.09, i % 2 ? M.cable : M.cuivre)); }
    et.push(new THREE.Vector3(Math.cos(9 * d) * R, 0.6, Math.sin(9 * d) * R), new THREE.Vector3(Math.cos(16 * d) * R, 0.6, Math.sin(16 * d) * R)); for (const e of et) { const b = glow(0xff5a18, 4.6, 0.4); b.position.copy(e); g.add(b); }
    g.add(debout(0.1, 0.16, 3.6, M.noir, 0.5, 6, 0)); lampe(g, lampes, al, 0.5, 8, 0, 0xff4a2a, 4.4); lampe(g, lampes, al, R, 2.1, 0, 0xff9a30, 3.4);
    nuage(g, tourne, al, -4, -8, 8, 26, 0.025); nuage(g, tourne, al, 0, 0, 15, 14, -0.015); return finir(g, { rayon: 17, lampes, tourne, etincelles: et });
  }

  // 2. Avant-poste mort : un caillou percé, sa foreuse, ses cuves et trois baraques boulonnées.
  function avantPoste(al) {
    const g = new THREE.Group(), lampes = [], tourne = [], et = [], r = rocher(9.5, 3.1, 15); r.position.y = -5.6; g.add(r);
    const y = 0.3; g.add(uv(P([[-6.4, -3.6], [2, -4.4], [5.6, -2.4], [6, 2.6], [1, 4.8], [-5.6, 3.8]], 0.6, M.noir, y - 0.7, 0.15), G)); g.add(uv(P([[-6, -3.2], [1.8, -4], [5.1, -2.1], [5.5, 2.3], [0.8, 4.3], [-5.2, 3.4]], 0.25, M.b, y - 0.1, 0.08), G)); details(g, al, 24, [-5, 4.4], [-2.8, 3], y + 0.24, 0.8);
    for (const [x, z] of [[-5.6, -3], [4.6, -2.4], [4.8, 2.6], [-5, 3.4], [0, 4.4], [0, -4]]) g.add(barre([x, y - 0.2, z], [x * 1.35, y - 4.4, z * 1.5], 0.24, M.c));
    // Foreuse : portique, tige, trépan, treuil.
    for (const s of [-1, 1]) for (const e of [-1, 1]) { g.add(barre([1.6 + e * 1.5, y, s * 1.5], [1.6 + e * 0.4, 8, s * 0.4], 0.17, M.livree)); for (let i = 0; i < 3; i++) { const k = i / 3, q = (i + 1) / 3, w = 1.5 - 1.1 * k, v = 1.5 - 1.1 * q; g.add(barre([1.6 + e * w, y + 7.7 * k, -s * w], [1.6 + e * v, y + 7.7 * q, s * v], 0.08, M.noir)); } }
    g.add(debout(0.7, 0.7, 0.8, M.noir, 1.6, 8.2, 0, 14)); g.add(debout(0.24, 0.24, 9, M.c, 1.6, 4, 0, 10)); g.add(debout(0.8, 0.5, 1.2, M.b, 1.6, 2.6, 0, 12)); g.add(C(0.8, 0.8, 1.8, M.cuivre, 1.6, 1.1, 3, 18));
    for (const [x, z] of [[-4.4, -1.6], [-2.4, -1.9]]) { g.add(debout(0.95, 0.95, 2.6, M.a, x, 1.6, z, 20)); g.add(debout(0.98, 0.98, 0.24, M.livree, x, 2.2, z, 20)); g.add(debout(0.4, 0.95, 0.4, M.noir, x, 3.1, z, 20)); } g.add(tuyau([[-4.4, 3.2, -1.6], [-3.4, 4, -1.8], [-2.4, 3.2, -1.9]], 0.12, M.cuivre)); g.add(tuyau([[-2.4, 0.8, -1.9], [-0.6, 0.7, -2], [0.4, 0.9, -1], [1.2, 1.4, -0.4]], 0.14, M.cable));
    [[-3.4, 1.9, 0.1, M.c], [-0.2, 3, -0.15, M.toile]].forEach(([x, z, ry, mt]) => { const c = caisson(x, 1.3, z, ry, 0, 0, mt, 0.5); c.add(B(1.2, 0.8, 0.14, M.verre, 1.4, 0.3, 1.6)); c.add(B(1.2, 0.8, 0.14, m.noir, -1.2, 0.3, 1.6)); g.add(c); }); g.add(uv(B(2.4, 0.16, 1.8, M.b, 4.6, 1.4, 1.2, 0.3, 0.5, 0.2), G));
    // La galerie : un trou étayé, une braise au fond.
    const t = new THREE.Group(); t.position.set(-1, -3.4, 8.2); t.rotation.x = 0.5; t.add(new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), m.noir)); const col = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.24, 8, 24), M.livree); t.add(col); for (let k = 0; k < 6; k++) { const a = (k / 6) * TOUR; t.add(B(0.4, 0.4, 0.8, M.noir, Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0)); } const f = glow(0xff7a28, 4, 0.5); f.position.z = 0.2; t.add(f); g.add(t);
    for (let i = 0; i < 5; i++) { const a = al() * TOUR, c = new THREE.Group(), q = rocher(0.7 + al() * 1.3, i * 2.7, 5); c.position.set(Math.cos(a) * (12 + al() * 4), -3 + al() * 3, Math.sin(a) * (12 + al() * 4)); c.add(q); g.add(c); tourne.push({ objet: c, axe: 'y', vitesse: 0.05 - al() * 0.1 }); }
    lampe(g, lampes, al, 1.6, 8.9, 0, 0xff4a2a, 4.4); lampe(g, lampes, al, -5.4, 1.4, 3.2, 0xffc070, 4); lampe(g, lampes, al, 4.8, 1.4, -2, 0xffc070, 4);
    nuage(g, tourne, al, 0, 0, 15, 14, 0.02); return finir(g, { rayon: 15, lampes, tourne, etincelles: et });
  }
  const debris = (sorte, graine) => { const g = [convoi, station, avantPoste][sorte](creerAlea(graine)), k = 2, u = g.userData; g.scale.setScalar(k); u.rayon *= k; u.haut *= k; return g; };

  // Le comptoir du marchand : une vieille plate-forme à trois quais, habitée, éclairée.
  function marchand() {
    const g = new THREE.Group(), al = creerAlea(404), lampes = [], poly = (r, n, d = 0) => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TOUR + d) * r, Math.sin((k / n) * TOUR + d) * r]);
    g.add(uv(P(poly(8.6, 12), 1, M.noir, -1.4, 0.3), 16)); g.add(uv(P(poly(9, 12), 0.7, M.a, -0.2, 0.2), 16)); g.add(uv(P(poly(5.4, 8, 0.2), 1.6, M.b, 0.7, 0.25), 16)); g.add(uv(P(poly(4.2, 8, 0.2), 1.3, M.a, 2.5, 0.2), 16)); g.add(uv(P(poly(2.9, 8, 0.2), 1.2, M.noir, 4, 0.15), 16));
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TOUR + 0.2; g.add(B(0.5, 0.45, 0.1, al() < 0.75 ? M.verre : m.noir, Math.cos(a) * (k % 2 ? 5.36 : 4.2), k % 2 ? 1.5 : 3.1, Math.sin(a) * (k % 2 ? 5.36 : 4.2), -a + Math.PI / 2)); }
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TOUR; g.add(B(0.1, 0.8, 0.1, M.c, Math.cos(a) * 8.8, 0.9, Math.sin(a) * 8.8)); } const lisse = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.07, 5, 48), M.c); lisse.rotation.x = Math.PI / 2; lisse.position.y = 1.3; g.add(lisse);
    details(g, al, 26, [-3.4, 3.4], [-3.4, 3.4], 5.3, 0.6); details(g, al, 46, [-7.4, 7.4], [-7.4, 7.4], 0.65, 1.1);
    for (let k = 0; k < 3; k++) {
      const q = new THREE.Group(); q.rotation.y = (k / 3) * TOUR + 0.3;
      q.add(uv(P([[8, -1.5], [16, -1.2], [16.6, 0], [16, 1.2], [8, 1.5]], 0.6, M.b, -0.6, 0.15), 16)); q.add(B(7.6, 0.08, 0.28, M.danger, 12, 0.18, 1.15)); q.add(B(7.6, 0.08, 0.28, M.danger, 12, 0.18, -1.15)); for (const s of [-1, 1]) q.add(barre([8, -1.6, s * 0.6], [16, -0.7, s * 0.8], 0.16, M.noir));
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) if (al() < 0.8) { const mt = [M.livree, M.a, M.c, M.toile][(al() * 4) | 0]; q.add(uv(B(2.2, 1.2, 1.4, mt, 10 + i * 2.5, 0, s * 2.35), 11)); for (let n = 0; n < 5; n++) q.add(uv(B(0.12, 0.1, 1.4, mt, 9.1 + i * 2.5 + n * 0.45, 0.65, s * 2.35), 11)); }
      if (k === 0) { q.add(P([[12, -5.6], [15.4, -5.4], [17, -4.4], [15.4, -3.4], [12, -3.2], [11.4, -4.4]], 0.9, M.livree, -0.3, 0.2)); q.add(B(1, 0.4, 0.8, M.verre, 15.3, 0.9, -4.4)); for (const s of [-1, 1]) q.add(C(0.42, 0.5, 1.5, M.noir, 11.6, 0.2, -4.4 + s * 0.9, 12)); }
      q.add(barre([9, 0.3, 0], [10, 4.6, 0], 0.16, M.livree)); q.add(barre([10, 4.6, 0], [14.6, 3.4, 0], 0.13, M.livree)); q.add(barre([14.4, 3.5, 0], [14.4, 1.6, 0], 0.04, M.cable));
      g.add(q); souder(q); const a = q.rotation.y; lampe(g, lampes, al, Math.cos(a) * 17, 0.6, -Math.sin(a) * 17, 0x62e36c, 4, { doux: true });
    }
    g.add(debout(0.12, 0.2, 3.4, M.noir, -1.2, 7, 0.8)); g.add(debout(1.5, 0.3, 0.5, M.a, 1.1, 6, -0.7, 20)); g.add(barre([1.1, 6, -0.7], [1.3, 7.2, -0.6], 0.07, M.c)); g.add(tuyau([[4, 2.6, 0], [6, 2.8, 1], [7.4, 1, 1.4], [8, -0.6, 1.8]], 0.2, M.cuivre)); g.add(tuyau([[-4, 2.6, 1], [-6, 2.4, 2], [-7.4, 1, 2.4], [-8, -0.6, 2.4]], 0.24, M.cable));
    // Auvents du marché, lampions chauds.
    for (let k = 0; k < 7; k++) { const a = 0.5 + k * 0.84; g.add(uv(B(1.8, 0.08, 1.5, k % 2 ? M.toile : M.livree, Math.cos(a) * 7.1, 1.7, Math.sin(a) * 7.1, -a, 0, -0.16), 11)); if (k % 2 === 0) { const s = glow(0xffb060, 3.4, 0.6); s.position.set(Math.cos(a) * 7.1, 1.2, Math.sin(a) * 7.1); g.add(s); } }
    const fanal = glow(0x7dff8a, 7, 0.8); fanal.position.set(-1.2, 8.8, 0.8); g.add(fanal); const bo = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), m.vert); bo.position.copy(fanal.position); g.add(bo); lampes.push({ sprite: fanal, base: 0.8, ph: 0, doux: true });
    souder(g);
    g.userData = { rayon: 18, haut: sommet(g), tourne: [{ objet: g, axe: 'y', vitesse: 0.05 }], lampes };
    return g;
  }

  // La balise : un vieux relais sur trois pieds, panneaux brûlés, parabole, feu qui bat.
  function signal() {
    const g = new THREE.Group(), al = creerAlea(88);
    g.add(debout(2, 2.5, 2.6, M.a, 0, -3.6, 0, 8)); g.add(debout(2.6, 2.6, 0.5, M.noir, 0, -4.8, 0, 8)); g.add(debout(1.5, 1.9, 1.2, M.noir, 0, -1.8, 0, 8)); g.add(debout(1.7, 1.7, 0.3, M.livree, 0, -1.1, 0, 8));
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TOUR + 0.4, c = Math.cos(a), s = Math.sin(a); g.add(barre([c * 1.4, -3, s * 1.4], [c * 5, -6.6, s * 5], 0.2, M.b)); g.add(barre([c * 1.4, -4.6, s * 1.4], [c * 4.2, -5.8, s * 4.2], 0.12, M.noir)); g.add(debout(0.7, 0.8, 0.3, M.noir, c * 5, -6.7, s * 5, 10)); }
    for (let i = 0; i < 6; i++) { const y = -0.9 + i * 1.7, r = 0.8 - i * 0.09, q = r - 0.09; for (let k = 0; k < 3; k++) { const a = (k / 3) * TOUR, b = ((k + 1) / 3) * TOUR; g.add(barre([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * q, y + 1.7, Math.sin(a) * q], 0.1, M.noir)); g.add(barre([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * q, y + 1.7, Math.sin(b) * q], 0.06, M.c)); } }
    for (const s of [-1, 1]) { g.add(barre([0, 1.6, 0], [0, 1.6, s * 5.6], 0.11, M.noir)); for (let i = 0; i < 2; i++) { if (s > 0 && i) continue; g.add(uv(B(2.6, 0.12, 1.7, M.b, 0, 1.7, s * (2.4 + i * 2), 0, 0, 0.35), 5)); g.add(B(2.7, 0.18, 0.1, M.c, 0, 1.7, s * (3.35 + i * 2), 0, 0, 0.35)); } }
    const par = new THREE.Mesh(new THREE.SphereGeometry(2, 20, 8, 0, TOUR, 0, 0.9), M.a.clone()); par.material.side = THREE.DoubleSide; par.rotation.set(Math.PI - 0.9, 0, 0.5); par.position.set(1.6, 5.8, 0.6); g.add(par); g.add(barre([0.2, 5, 0], [1.7, 4.4, 1.2], 0.1, M.noir)); g.add(barre([1.7, 4.4, 1.2], [1.2, 5.6, 2.2], 0.07, M.cuivre));
    g.add(tuyau([[0.6, 8, 0], [1.2, 3, 0.9], [1.7, -1, 0.6], [2.2, -3.4, 0.2]], 0.1, M.cable)); details(g, al, 7, [-1.2, 1.2], [-1.2, 1.2], -0.9, 0.7);
    const feu = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), m.lampe); feu.position.y = 10; g.add(feu); g.add(debout(0.6, 0.6, 0.16, M.noir, 0, 9.4, 0, 10));
    const f = glow(0xffc060, 9, 1); f.position.y = 10; g.add(f);
    const onde = new THREE.Mesh(new THREE.RingGeometry(5.35, 5.6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.1, 0.35), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    onde.rotation.x = -Math.PI / 2; g.add(onde);
    souder(g);
    g.userData = { rayon: 10, haut: sommet(g), lampes: [{ sprite: f, base: 1, ph: 0, clignote: true }], onde };
    return g;
  }

  // La couronne de la porte ancienne (dans le plan du sol) : voussoirs, joints, quatre verrous.
  function anneauPorte() {
    const g = new THREE.Group(), al = creerAlea(612), N = 32;
    const arc = (r0, r1, a0, a1, n = 3) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([Math.cos(a) * r1, Math.sin(a) * r1]); } for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; p.push([Math.cos(a) * r0, Math.sin(a) * r0]); } return p; };
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TOUR, d = TOUR / N, e = al() < 0.16; // e : voussoir usé, plus bas
      g.add(uv(P(arc(20.2, 24.4, a + 0.008, a + d - 0.008), e ? 2.2 : 3.4, k % 2 ? M.noir : M.b, e ? -1.2 : -1.7, 0.18), 16)); if (!e) { g.add(uv(P(arc(21, 23.4, a + 0.03, a + d - 0.03), 0.4, k % 4 ? M.a : M.c, 1.95, 0.12), 16)); g.add(P(arc(21.8, 22.5, a + 0.06, a + d - 0.06), 0.12, k % 4 === 1 ? M.cuivre : M.noir, 2.5, 0.05)); }
      g.add(uv(P(arc(24.4, 25.5, a + d * 0.3, a + d * 0.7), 1.6, M.c, -0.8, 0.12), 16));
    }
    for (let k = 0; k < 4; k++) {
      const q = new THREE.Group(); q.rotation.y = (k / 4) * TOUR + 0.39;
      q.add(uv(P([[19.4, -2], [24, -3.2], [28, -2.2], [29.6, 0], [28, 2.2], [24, 3.2], [19.4, 2]], 4.6, M.b, -2.3, 0.4), 16)); q.add(uv(P([[21, -1.2], [27, -1.6], [28, 0], [27, 1.6], [21, 1.2]], 0.8, M.noir, 2.7, 0.2), 16)); q.add(B(4, 0.2, 0.5, M.livree, 24.4, 3.8, 0)); for (const s of [-1, 1]) q.add(tuyau([[25, 2.4, s * 3], [25.6, 2.8, s * 5], [24.8, 2.2, s * 7.4], [23.4, 1.6, s * 9]], 0.3, s > 0 ? M.cable : M.cuivre)); details(q, al, 9, [21, 27], [-1.4, 1.4], 3.7, 1);
      g.add(q); souder(q);
    }
    souder(g);
    return g;
  }

  return { debris, epave: (sorte, graine) => [croiseur, cargo, anneau][sorte](creerAlea(graine)), marchand, signal, anneauPorte };
}
