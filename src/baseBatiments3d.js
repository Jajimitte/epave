// Les bâtiments de la base, en 3D : un modèle par métier et par niveau (1 à 3), plus le phare.
// Une unité = un mètre ; chaque bâtiment tient dans un disque de rayon 7,5 autour de (0, 0, 0),
// posé sur sa dalle. Les pièces d'un même matériau sont fondues : 5 à 9 dessins par bâtiment.
//
// creerBatiments(modele) -> { construire(id, n), dalle(), phare(n), M, O } ; construire renvoie un
// THREE.Group ; userData : { h (hauteur), tourne: [{ objet, axe, v }], fumees: [[x, y, z]] }.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { outils } from './forgeConsole.js';
import { creerAlea } from './alea.js';

const T2 = Math.PI * 2;

export function creerBatiments(modele) {
  const { O, mats } = outils();
  const o = O.outils;
  const peint = (graine, p, m) => new THREE.MeshStandardMaterial({ ...o.matiereMetal(graine, p), bumpScale: 1.6, metalness: 0.5, roughness: 0.58, envMapIntensity: 0.5, ...m });
  const lum = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  const M = {
    fond: mats.fond, joint: mats.joint, cable: mats.cable, boulon: mats.boulon, cuivre: mats.cuivre, danger: mats.danger,
    tole: peint(201, { rouille: 3, base: 92, plaque: 128, teinte: [4, 5, 5] }),
    acier: peint(202, { rouille: 3, base: 58, plaque: 128, teinte: [0, 4, 7] }),
    orange: peint(203, { rouille: 4, base: 92, plaque: 128, teinte: [92, -14, -62] }, { metalness: 0.3 }),
    blanc: peint(204, { rouille: 3, base: 136, plaque: 128, teinte: [8, 4, -6] }, { metalness: 0.25 }),
    vert: peint(205, { rouille: 4, base: 62, plaque: 128, teinte: [-22, 14, -10] }, { metalness: 0.3 }),
    fenetre: lum(1.9, 0.86, 0.2), cuve: lum(0.1, 0.72, 0.2), froid: lum(0.16, 0.72, 0.98), braise: lum(2.2, 0.4, 0.04), croix: lum(1.7, 0.09, 0.05), feu: lum(4.2, 2.5, 0.95),
    verre: new THREE.MeshStandardMaterial({ color: 0x7fa89c, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.24, depthWrite: false }),
    plante: new THREE.MeshStandardMaterial({ color: 0x3f7a30, roughness: 0.9, emissive: 0x0c1c07 }),
    toile: new THREE.MeshStandardMaterial({ color: 0xb5562a, roughness: 0.95, side: THREE.DoubleSide }),
  };

  // --- Boîte à outils : chaque pièce est rangée par matériau, puis tout est fondu ----------------
  function atelier(graine = 5) {
    const g = new THREE.Group(), tas = new Map(), al = creerAlea(graine), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    g.userData = { h: 0, tourne: [], fumees: [] };
    const range = (geo, mat, cible = tas) => {
      const G = geo.index ? geo.toNonIndexed() : geo;
      for (const n of Object.keys(G.attributes)) if (!['position', 'normal', 'uv'].includes(n)) G.deleteAttribute(n);
      if (!cible.has(mat)) cible.set(mat, []);
      cible.get(mat).push(G);
    };
    let sortie = tas;
    const poser = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      o.uvModele(geo, 11);
      geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      range(geo, mat, sortie);
    };
    // Bloc debout, y = son pied ; coins coupés et arêtes cassées : elles prennent la lumière.
    const bloc = (w, h, d, mat, x = 0, y = 0, z = 0, ry = 0, c = Math.min(w, d) * 0.12) => {
      const a = w / 2, b = d / 2, bi = Math.min(0.14, h * 0.2, w * 0.2, d * 0.2);
      const s = new THREE.Shape([[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]].map(([u, v]) => new THREE.Vector2(u, v)));
      const geo = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bi, bevelEnabled: true, bevelSize: bi, bevelThickness: bi, bevelOffset: -bi, bevelSegments: 1 });
      geo.rotateX(-Math.PI / 2); geo.translate(0, bi, 0);
      poser(geo, mat, x, y, z, 0, ry);
    };
    const boite = (w, h, d, mat, x, y, z, ry = 0) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(0, h / 2, 0); poser(b, mat, x, y, z, 0, ry); };
    const cyl = (r0, r1, h, mat, x = 0, y = 0, z = 0, n = 28) => { const c = new THREE.CylinderGeometry(r0, r1, h, n); c.translate(0, h / 2, 0); poser(c, mat, x, y, z); };
    const barre = (a, b, r, mat, n = 8) => {
      const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), c = new THREE.CylinderGeometry(r, r, d.length(), n);
      o.uvModele(c, 11); c.translate(0, d.length() / 2, 0);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); c.translate(...a); range(c, mat, sortie);
    };
    const tuyau = (pts, r, mat) => range(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2), pts.length * 7, r, 8), mat, sortie);
    const anneau = (R, r, mat, x, y, z, rx = Math.PI / 2, n = 40) => poser(new THREE.TorusGeometry(R, r, 8, n), mat, x, y, z, rx);
    const dome = (r, mat, x, y, z, k = 1, n = 28) => { const s = new THREE.SphereGeometry(r, n, 12, 0, T2, 0, Math.PI / 2); s.scale(1, k, 1); poser(s, mat, x, y, z); };
    // Rangée de fenêtres sur une façade (dir : 0 = face au joueur, 1 = côté droit, -1 = côté gauche).
    const fenetres = (n, x0, x1, y, z, mat = M.fenetre, w = 0.42, h = 0.3, dir = 0) => {
      for (let i = 0; i < n; i++) {
        const u = n < 2 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1), mt = mat === M.fenetre && al() < 0.22 ? M.joint : mat;
        if (dir) boite(0.1, h, w, mt, z, y, u); else boite(w, h, 0.1, mt, u, y, z);
      }
    };
    const poutre = (a, b, l, mat, pas = 1.4) => { // treillis de section carrée
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.normalize();
      const h = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = h.clone().cross(d).normalize().multiplyScalar(l / 2), v = d.clone().cross(u).normalize().multiplyScalar(l / 2);
      const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => u.clone().multiplyScalar(i).add(v.clone().multiplyScalar(j)));
      const pt = (k, t) => A.clone().addScaledVector(d, t).add(c[k & 3]).toArray(), n = Math.max(1, Math.round(L / pas));
      for (let k = 0; k < 4; k++) { barre(pt(k, 0), pt(k, L), 0.09, mat, 6); for (let i = 0; i < n; i++) barre(pt(k + (i & 1), (L * i) / n), pt(k + 1 - (i & 1), (L * (i + 1)) / n), 0.055, mat, 5); }
    };
    const halo = (x, y, z, c, t, op = 0.5) => { const s = o.glow(c, t, op); s.position.set(x, y, z); g.add(s); };
    const garde = (R, y, x = 0, z = 0, n = 18) => { for (let i = 0; i < n; i++) { const a = (i / n) * T2; barre([x + Math.cos(a) * R, y, z + Math.sin(a) * R], [x + Math.cos(a) * R, y + 0.8, z + Math.sin(a) * R], 0.04, M.boulon, 5); } anneau(R, 0.05, M.boulon, x, y + 0.8, z); };
    const fondre = (t, parent) => {
      for (const [mat, l] of t) {
        const m = new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], mat), clair = mat.isMeshBasicMaterial || mat.transparent;
        if (l.length > 1) for (const x of l) x.dispose();
        m.castShadow = !clair; m.receiveShadow = !clair; parent.add(m);
      }
    };
    // Pièce mobile : fn pose ses pièces autour de l'origine d'un groupe à part.
    const mobile = (x, y, z, fn, axe = 'y', v = 0) => { const t = new Map(), gr = new THREE.Group(); sortie = t; fn(); sortie = tas; fondre(t, gr); gr.position.set(x, y, z); g.add(gr); if (v) g.userData.tourne.push({ objet: gr, axe, v }); return gr; };
    const finir = (h) => { fondre(tas, g); g.userData.h = h; return g; };
    return { g, al, poser, bloc, boite, cyl, barre, tuyau, anneau, dome, fenetres, poutre, halo, garde, mobile, finir };
  }

  // --- Les bâtiments ------------------------------------------------------------------------------
  const B = {
    // Cale sèche : le vaisseau piloté entre deux bras, puis un pont roulant, puis une vraie halle.
    chantier(k, n) {
      const { bloc, boite, barre, poutre, cyl, fenetres, halo, g } = k;
      bloc(13, 0.7, 8.6, M.acier, 0, 0, 0.4); for (const z of [-3.2, 4]) boite(12.4, 0.12, 0.35, M.danger, 0, 0.7, z);
      for (const x of [-3, 3]) { cyl(0.4, 0.7, 1.5, M.fond, x, 0.7, 0.4); bloc(1.4, 0.4, 3.2, M.orange, x, 2.1, 0.4); }
      const v = O.vaisseau(modele), bt = new THREE.Box3().setFromObject(v), t = bt.getSize(new THREE.Vector3()), s = (n > 1 ? 11 : 9.6) / Math.max(t.x, t.z);
      const gr = new THREE.Group(); v.position.copy(bt.getCenter(new THREE.Vector3())).multiplyScalar(-1); gr.add(v); gr.scale.setScalar(s); gr.position.set(0, 2.6 + (t.y * s) / 2, 0.4); gr.rotation.y = -0.16; g.add(gr);
      v.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
      bloc(3.4, 3.2, 3, M.tole, -5, 0, -4.6); fenetres(4, -6.2, -3.8, 1.9, -3.06); bloc(3.7, 0.3, 3.3, M.orange, -5, 3.2, -4.6);
      if (n === 1) { poutre([5.6, 0, -4.4], [5.6, 6.4, -4.4], 0.7, M.orange); poutre([5.6, 6.2, -4.4], [0.4, 6.8, -1.4], 0.5, M.orange); barre([0.8, 6.5, -1.6], [0.8, 5, -1.6], 0.05, M.cable); }
      if (n > 1) {
        for (const x of [-5.6, 5.6]) { for (const z of [-3.6, 4.4]) poutre([x, 0.6, z], [x, 8.2, z], 0.7, M.orange); poutre([x, 8.2, -4], [x, 8.2, 4.8], 0.8, M.acier); }
        k.mobile(0, 8.6, 0.6, () => { poutre([-6, 0, 0], [6, 0, 0], 0.9, M.orange); bloc(1.8, 1, 1.6, M.tole, 1.4, -0.4, 0); boite(1.5, 0.12, 0.1, M.fenetre, 1.4, 0, 0.83); });
        barre([1.4, 8.2, 0.6], [1.4, 5.6, 0.6], 0.06, M.cable); halo(0, 7.4, 1.6, 0xffd9a0, 9, 0.3);
      }
      if (n > 2) {
        for (let i = 0; i < 4; i++) { const z = -5 + i * 0.1, x = -5.6 + i * 3.73; barre([x, 8.4, z], [x, 11, -2.4], 0.16, M.acier); barre([x, 11, -2.4], [x, 11.6, 1.6], 0.16, M.acier); }
        for (let i = 0; i < 3; i++) { const t2 = new THREE.BoxGeometry(3.5, 0.16, 4.2); k.poser(t2, i === 1 ? M.orange : M.tole, -3.73 + i * 3.73, 11.4, -0.4, -0.15); }
        bloc(3, 9.6, 2.6, M.tole, 5.2, 0, -5.8); for (let y = 2; y < 9; y += 1.5) fenetres(3, 4.3, 6.1, y, -4.46); cyl(0.05, 0.08, 3, M.boulon, 5.2, 9.6, -5.8); boite(0.3, 0.3, 0.3, M.croix, 5.2, 12.6, -5.8);
        for (const x of [-4.4, 4.4]) halo(x, 7.6, 3.6, 0xffc070, 4, 0.5);
      }
      return n === 1 ? 7 : n === 2 ? 9.6 : 12.4;
    },
    // Forge : la gueule du four, une cheminée de plus par niveau, une grue, un marteau-pilon.
    atelier(k, n) {
      const { bloc, boite, cyl, fenetres, poutre, barre, halo, tuyau, g } = k, h = 3.4 + n * 0.9;
      bloc(9, h, 6.4, M.tole, -0.6, 0, -0.6); bloc(9.5, 0.45, 6.9, M.acier, -0.6, h, -0.6); bloc(9.2, 0.35, 6.6, M.orange, -0.6, h * 0.62, -0.6);
      bloc(4.2, 2.6, 0.7, M.fond, -1.6, 0, 2.7); boite(3.3, 1.9, 0.2, M.braise, -1.6, 0.3, 3); for (let i = 0; i < 6; i++) boite(0.12, 2, 0.12, M.joint, -3 + i * 0.56, 0.3, 3.16); halo(-1.6, 1.4, 4, 0xff7a2a, 8, 0.6);
      fenetres(3, 1.8, 3.4, 1.7, 2.66); fenetres(6, -4.4, 3.2, h * 0.8, 2.66);
      const ch = [[-3.4, -2, 1.05], [-0.6, -2.4, 0.85], [2.2, -2, 1.05]];
      for (let i = 0; i < n; i++) { const [x, z, r] = ch[i], H = 3.4 + n * 1.3 - i * 0.7; cyl(r * 0.72, r, H, M.acier, x, h, z); cyl(r * 0.92, r * 0.92, 0.4, M.orange, x, h + H - 0.9, z); cyl(r * 0.8, r * 0.8, 0.3, M.fond, x, h + H, z); cyl(r * 0.55, r * 0.55, 0.06, M.braise, x, h + H + 0.3, z, 16); g.userData.fumees.push([x, h + H + 0.6, z]); }
      for (let i = 0; i < 3 + n; i++) bloc(1.3, 1, 1.3, [M.vert, M.orange, M.acier][i % 3], 5.6 - (i % 2) * 1.4, i < 4 ? 0 : 1, 4.6 - (i >> 1) * 1.5 + (i > 3 ? 3 : 0), i * 0.3);
      tuyau([[-5.1, 1, -2], [-6.2, 1.2, -2], [-6.3, 0.3, 1.6], [-4.2, 0.4, 3.6]], 0.22, M.cuivre);
      if (n > 1) { poutre([5.4, 0, -2.6], [5.4, 9, -2.6], 0.8, M.orange); k.mobile(5.4, 9.2, -2.6, () => { poutre([2.2, 0, 0], [-6.4, 0.5, 0], 0.7, M.orange); bloc(1.6, 1, 1.4, M.acier, 1.9, -0.7, 0); barre([-5.4, 0.4, 0], [-5.4, -2.6, 0], 0.05, M.cable); bloc(0.7, 0.6, 0.7, M.danger, -5.4, -3.1, 0); }, 'y', 0).rotation.y = -0.7; }
      if (n > 2) { bloc(4.4, 3.4, 4, M.acier, 3, h, -0.4); fenetres(5, 1.4, 4.6, h + 2, 1.66); bloc(4.7, 0.3, 4.3, M.orange, 3, h + 3.4, -0.4); cyl(1.3, 1.6, 3.4, M.cuivre, -5.9, 0, -3.6); k.anneau(1.55, 0.12, M.boulon, -5.9, 2.2, -3.6); }
      return n === 1 ? 9 : 10.4 + n;
    },
    // Labo : des cuves éclairées de l'intérieur, une verrière, une tour de distillation.
    labo(k, n) {
      const { bloc, cyl, fenetres, dome, tuyau, halo, anneau, garde } = k;
      const cuve = (x, z, r, h) => { cyl(r * 1.15, r * 1.25, 0.6, M.fond, x, 0, z); cyl(r * 0.8, r * 0.8, h, M.cuve, x, 0.6, z); cyl(r, r, h, M.verre, x, 0.6, z); for (let i = 0; i < 5; i++) { const a = (i / 5) * T2 + 0.3; cyl(0.09, 0.09, h, M.acier, x + Math.cos(a) * r, 0.6, z + Math.sin(a) * r, 6); } cyl(r * 0.7, r * 1.15, 0.7, M.tole, x, 0.6 + h, z); k.poser(new THREE.SphereGeometry(r * 0.42, 12, 8).scale(1, 1.7, 1), M.joint, x, 0.6 + h * 0.5, z); halo(x, 0.6 + h / 2, z + r, 0x6cf090, r * 4.4, 0.34); };
      bloc(8.6, 3.2, 5, M.blanc, -0.8, 0, -2.8); bloc(8.9, 0.35, 5.3, M.vert, -0.8, 3.2, -2.8); fenetres(6, -4.2, 2.6, 1.8, -0.26, M.cuve);
      cuve(-3.4, 2.6, 1.25, 3); if (n > 1) { cuve(0.2, 3, 1.25, 3); cuve(3.8, 2.4, 1.25, 3); } if (n > 2) { cuve(6, -1, 1.1, 3.8); cuve(-6, -0.4, 1.1, 3.8); }
      for (const [i, x] of [-3.4, 0.2, 3.8].entries()) if (i === 0 || n > 1) tuyau([[x, 4.4, 2.6], [x, 5, 1], [x * 0.9, 4.6, -1], [x * 0.8, 3.5, -1.6]], 0.16, M.cuivre);
      if (n > 1) { cyl(2.4, 2.4, 0.5, M.acier, -1.6, 3.5, -2.8); dome(2.2, M.verre, -1.6, 4, -2.8, 0.9); dome(1.3, M.plante, -1.6, 4, -2.8, 0.8, 9); }
      if (n > 2) { cyl(1.5, 1.9, 8, M.blanc, 2.8, 0, -3.6); for (const y of [4.4, 6, 7.4]) anneau(1.75, 0.16, M.vert, 2.8, y, -3.6); cyl(2.1, 2.1, 0.25, M.acier, 2.8, 8, -3.6); garde(2, 8.2, 2.8, -3.6); dome(1.5, M.verre, 2.8, 8.2, -3.6); cyl(0.8, 0.8, 1, M.cuve, 2.8, 8.2, -3.6); halo(2.8, 9, -2.6, 0x6cf090, 6, 0.4); }
      return [5, 7, 10.4][n - 1];
    },
    // Marché : conteneurs dépareillés, auvents de toile, lampions ; un vrai comptoir au dernier niveau.
    marche(k, n) {
      const { bloc, boite, barre, fenetres, halo, al, tuyau, cyl, g } = k, C = [M.orange, M.vert, M.tole, M.acier, M.blanc];
      const cont = (x, y, z, i, ry = 0) => { bloc(4.4, 2.1, 2.2, C[i % 5], x, y, z, ry, 0.08); if (!ry) for (let j = 0; j < 8; j++) boite(0.12, 1.7, 0.08, M.fond, x - 1.8 + j * 0.51, y + 0.2, z + 1.12); };
      cont(-3.6, 0, -3.4, 0); cont(1.2, 0, -3.6, 1); cont(5, 0, -0.6, 2, Math.PI / 2); if (n > 1) { cont(-3, 2.1, -3.6, 3); cont(1.8, 2.1, -3.4, 4); cont(-5.4, 0, 0.8, 1, Math.PI / 2); } if (n > 2) { cont(-0.6, 4.2, -3.5, 0); cont(5, 2.1, -0.8, 0, Math.PI / 2); cont(-5.4, 2.1, 0.6, 2, Math.PI / 2); }
      for (let i = 0; i < 1 + n; i++) { // étals
        const x = -3.6 + i * 2.7, z = 2.4 + (i % 2) * 1.4; boite(2, 0.9, 1, M.fond, x, 0, z); for (const s of [-1, 1]) for (const q of [-0.8, 0.9]) barre([x + s * 1.1, 0, z + q], [x + s * 1.1, q < 0 ? 2.8 : 2.2, z + q], 0.06, M.boulon, 6);
        const t = new THREE.PlaneGeometry(2.7, 2.3, 6, 1); k.poser(t, i % 2 ? M.blanc : M.toile, x, 2.5, z + 0.05, -Math.PI / 2 + 0.34); for (let j = 0; j < 4; j++) boite(0.32, 0.3, 0.3, [M.cuve, M.orange, M.cuivre][Math.floor(al() * 3)], x - 0.7 + j * 0.45, 0.9, z); halo(x, 1.8, z + 0.6, 0xffb860, 3, 0.45);
      }
      for (const [a, b] of [[[-6.4, 4.6, 4.8], [6, 4.6, 4.8]], [[-6.4, 4.6, 4.8], [3, 4.4, -2.2]], [[6, 4.6, 4.8], [-2, 4.4, -2.2]]].slice(0, n)) { const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.9, a[2] + (b[2] - a[2]) * t]); } tuyau(p, 0.03, M.cable); for (const q of p.slice(1, -1)) k.poser(new THREE.SphereGeometry(0.16, 8, 6), M.fenetre, q[0], q[1] - 0.18, q[2]); }
      for (const x of [-6.4, 6]) barre([x, 0, 4.8], [x, 4.8, 4.8], 0.1, M.acier);
      if (n > 2) { bloc(3.4, 2.4, 2.8, M.tole, -0.6, 6.3, -3.5); fenetres(4, -1.8, 0.6, 7.4, -2.06); cyl(0.06, 0.1, 3.4, M.boulon, 0.4, 8.7, -3.8); boite(2.6, 1.1, 0.15, M.braise, -0.6, 8.9, -2.6); halo(-0.6, 9.4, -2.2, 0xff8a3a, 6, 0.45); }
      void g; return [3.4, 5.4, 10][n - 1];
    },
    // Cartographie : une parabole qui tourne, plus grande à chaque niveau, sur sa salle ronde.
    cartographie(k, n) {
      const { cyl, garde, fenetres, barre, poutre, halo, boite, bloc } = k, r = 2.7 + n * 1.05, R = 3 + n * 0.6, h = 2 + n * 1.1;
      cyl(R, R * 1.1, h, M.tole, 0, 0, 0, 36); cyl(R * 1.06, R * 1.06, 0.35, M.orange, 0, h * 0.62, 0, 36); cyl(R * 1.14, R * 1.1, 0.4, M.acier, 0, h, 0, 36); garde(R * 1.08, h + 0.4, 0, 0, 22);
      for (let i = 0; i < 11; i++) { const a = -0.2 + (i / 10) * (Math.PI + 0.4), y = h * 0.34; const b = new THREE.BoxGeometry(0.5, 0.42, 0.12); k.poser(b, i % 4 === 2 ? M.joint : M.froid, Math.cos(a) * R * 1.07, y, Math.sin(a) * R * 1.07, 0, Math.PI / 2 - a); }
      cyl(0.7, 1.2, 1.6, M.fond, 0, h + 0.4, 0);
      k.mobile(0, h + 2.4 + r * 0.42, 0, () => {
        bloc(1.6, 1.4, 1.4, M.acier, 0, -r * 0.42 - 0.6, -0.2); const pt = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pt.push(new THREE.Vector2(t * r, t * t * r * 0.34)); } const tilt = 0.95;
        const L = new THREE.LatheGeometry(pt, 44); L.rotateX(tilt); k.poser(L, coque, 0, 0, 0); const bord = new THREE.TorusGeometry(r, 0.12, 8, 56); bord.rotateX(Math.PI / 2 + tilt); const ax = new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)); k.poser(bord, M.orange, 0, ax.y * r * 0.34, ax.z * r * 0.34);
        const f = ax.clone().multiplyScalar(r * 0.85); for (let i = 0; i < 3; i++) { const a = (i / 3) * T2 + 0.5, p = new THREE.Vector3(Math.cos(a) * r * 0.9, r * 0.28, Math.sin(a) * r * 0.9).applyAxisAngle(new THREE.Vector3(1, 0, 0), tilt); barre(p.toArray(), f.toArray(), 0.07, M.boulon, 6); } k.poser(new THREE.SphereGeometry(0.36, 12, 8), M.froid, f.x, f.y, f.z);
      }, 'y', 0.12);
      if (n > 1) { poutre([-5.6, 0, -3.4], [-5.6, 9, -3.4], 0.6, M.acier); boite(0.25, 0.25, 0.25, M.croix, -5.6, 9.1, -3.4); for (const y of [5.4, 7.2]) { cyl(0.8, 0.8, 0.3, M.blanc, -5.6, y, -2.8); } }
      if (n > 2) { poutre([5.8, 0, -3.2], [5.8, 11.5, -3.2], 0.7, M.orange); for (const y of [5, 7.5, 10]) { k.poser(new THREE.CylinderGeometry(0.9, 0.9, 0.25, 20), M.blanc, 5.8, y, -2.6, Math.PI / 2); } boite(0.28, 0.28, 0.28, M.croix, 5.8, 11.6, -3.2); bloc(3, 2.2, 2.4, M.acier, 5, 0, 2.6); fenetres(3, 4.1, 5.9, 1.2, 3.86, M.froid); }
      halo(0, h * 0.4, R + 1, 0x7fd8ff, 6, 0.22);
      return h + 3 + r;
    },
    // Archives : des tours de mémoire, trois de plus par niveau, leurs voyants froids.
    archives(k, n) {
      const { bloc, boite, al, tuyau, fenetres, halo, cyl } = k;
      const P = [[-2.6, -1.6, 5], [0.2, -2.6, 7], [3, -1.4, 4.4], [-5, -3.6, 6], [2.6, -4.6, 8.4], [5.4, -3, 5.6], [-2.2, -4.8, 9.6], [0.4, -5, 11.4], [5.2, 0.6, 6.8]].slice(0, n * 3);
      for (const [i, [x, z, h]] of P.entries()) {
        const H = h * (0.8 + n * 0.08); bloc(2.2, H, 2, i % 3 === 1 ? M.acier : M.tole, x, 0, z); boite(2.35, 0.18, 2.15, M.orange, x, H * 0.9, z);
        boite(1.5, H * 0.74, 0.1, M.joint, x, H * 0.1, z + 1); for (let y = 0.8; y < H * 0.8; y += 0.42) for (const u of [-0.5, 0, 0.5]) if (al() < 0.62) boite(0.26, 0.1, 0.06, al() < 0.12 ? M.fenetre : M.froid, x + u, y, z + 1.06);
      }
      bloc(7.6, 2.3, 3.4, M.blanc, -0.4, 0, 2.6); bloc(7.9, 0.3, 3.7, M.acier, -0.4, 2.3, 2.6); fenetres(6, -3.4, 2.6, 1.2, 4.36, M.froid); boite(1.2, 1.7, 0.12, M.fenetre, 4.2 - 1.6, 0, 4.36);
      for (let i = 0; i < 3; i++) tuyau([[-3 + i * 2.6, 0.2, -0.6], [-3 + i * 2.6, 0.6, 0.4], [-2.6 + i * 2.2, 2.5, 1.2]], 0.15, M.cable);
      if (n > 1) { cyl(0.05, 0.1, 3.4, M.boulon, 0.2, 7 * (0.8 + n * 0.08), -2.6); boite(0.24, 0.24, 0.24, M.croix, 0.2, 7 * (0.8 + n * 0.08) + 3.4, -2.6); } halo(0, 3.6, 1, 0x7fd8ff, 9, 0.2);
      return [6.4, 9.4, 12.4][n - 1];
    },
    // Infirmerie : coque claire et croix rouge ; une aile, puis une aire d'atterrissage.
    infirmerie(k, n) {
      const { bloc, boite, fenetres, halo, cyl, anneau, poser } = k, h = 3.2;
      const croix = (x, y, z, t) => { boite(t * 0.34, t, 0.12, M.croix, x, y - t / 2, z); boite(t, t * 0.34, 0.12, M.croix, x, y - t * 0.17, z); halo(x, y, z + 0.6, 0xff4a30, t * 2.6, 0.35); };
      bloc(8, h, 5.4, M.blanc, 0, 0, -1.6); bloc(8.3, 0.35, 5.7, M.orange, 0, h, -1.6); boite(1.5, 2.1, 0.14, M.fenetre, 0, 0, 1.14); fenetres(3, -3.2, -1.6, 1.7, 1.12); fenetres(3, 1.6, 3.2, 1.7, 1.12);
      bloc(3, 1.9, 0.6, M.acier, 0, h + 0.3, 0.6); croix(0, h + 1.25, 0.98, 1.4);
      const caisson = (x) => { const c = new THREE.CapsuleGeometry(0.9, 2.2, 6, 20); c.rotateX(Math.PI / 2); poser(c, M.verre, x, 1.3, 3.8); boite(1.1, 0.3, 2.6, M.blanc, x, 0.8, 3.8); boite(1.5, 0.8, 3, M.acier, x, 0, 3.8); boite(0.8, 0.1, 2, M.cuve, x, 1.12, 3.8); };
      caisson(-3.2); if (n > 1) { caisson(3.2); bloc(6.4, 2.6, 4.2, M.blanc, -0.6, h + 0.35, -2.4); bloc(6.7, 0.3, 4.5, M.orange, -0.6, h + 2.95, -2.4); fenetres(5, -3, 1.8, h + 1.9, -0.26); bloc(2.6, 4.4, 3.6, M.tole, 5.4, 0, -2); fenetres(3, -3.2, -0.8, 2.6, 6.74, M.fenetre, 0.42, 0.3, 1); }
      if (n > 2) { const y = h + 4.2; for (const a of [0.6, 2.2, 3.8, 5.4]) k.barre([-0.6 + Math.cos(a) * 1.6, h + 3, -2.4 + Math.sin(a) * 1.4], [-0.6 + Math.cos(a) * 3, y, -2.4 + Math.sin(a) * 3], 0.16, M.acier); cyl(4, 3.8, 0.4, M.acier, -0.6, y, -2.4, 36); anneau(3.5, 0.09, M.croix, -0.6, y + 0.45, -2.4); boite(0.7, 0.06, 2.6, M.blanc, -0.6, y + 0.4, -2.4); boite(2.6, 0.06, 0.7, M.blanc, -0.6, y + 0.4, -2.4); cyl(0.9, 1.1, 2.4, M.blanc, 5.4, 4.4, -2.4); }
      return [5.6, 7, 9][n - 1];
    },
    // Baie d'expédition : une rampe de lancement de plus par niveau, une navette sur chacune.
    baie(k, n) {
      const { bloc, boite, poser, barre, fenetres, halo, poutre, anneau, cyl } = k;
      bloc(5, 3, 4, M.tole, -3.6, 0, -3.4); bloc(5.3, 0.3, 4.3, M.orange, -3.6, 3, -3.4); fenetres(5, -5.6, -1.6, 1.8, -1.36);
      const rampe = (x) => {
        const inc = 0.5, dir = [0, Math.sin(inc), -Math.cos(inc)], P = (t, y = 0) => [x, 1 + t * dir[1] + y * dir[2] * -1, 4.6 + t * dir[2] + y * dir[1]];
        for (const s of [-0.7, 0.7]) { const a = P(0), b = P(9.6); poutre([a[0] + s, a[1], a[2]], [b[0] + s, b[1], b[2]], 0.4, M.acier); } for (const t of [2.5, 6, 9.2]) { const p = P(t); for (const s of [-0.9, 0.9]) barre([x + s, 0, p[2]], [x + s, p[1], p[2]], 0.12, M.orange); }
        const c = P(4.2, 1.1), f = new THREE.CapsuleGeometry(0.72, 2.8, 6, 18); poser(f, M.blanc, ...c, inc - Math.PI / 2); const nz = new THREE.ConeGeometry(0.5, 1, 14); poser(nz, M.orange, ...P(6.6, 1.1), inc - Math.PI / 2);
        for (const s of [-1, 1]) { const w = new THREE.BoxGeometry(1.1, 1.6, 0.14); poser(w, M.acier, c[0] + s * 1, c[1] - 0.4, c[2] + 0.7, inc - Math.PI / 2); } const q = P(1.9, 1.1); poser(new THREE.CylinderGeometry(0.42, 0.5, 0.3, 14), M.braise, ...q, inc - Math.PI / 2); halo(q[0], q[1], q[2] + 0.4, 0xff9a40, 3, 0.5); boite(2.4, 0.5, 1, M.danger, x, 0, 5.2);
      };
      rampe(1.2); if (n > 1) rampe(4.8); if (n > 2) { rampe(-2.4); }
      if (n > 1) { cyl(1.2, 1.5, 5.4, M.tole, -4.6, 3.2, -3.8); cyl(2, 1.6, 1.3, M.acier, -4.6, 8.6, -3.8); anneau(1.86, 0.2, M.fenetre, -4.6, 9.3, -3.8); cyl(2.1, 2, 0.3, M.orange, -4.6, 9.9, -3.8); cyl(0.05, 0.08, 2.4, M.boulon, -4.6, 10.2, -3.8); }
      if (n > 2) { for (const x of [-0.6, 3]) poutre([x, 0, -5.4], [x, 10, -5.4], 0.6, M.orange); poutre([-1, 10, -5.4], [3.4, 10, -5.4], 0.6, M.orange); boite(3, 0.9, 0.2, M.braise, 1.2, 8.6, -5.1); }
      return [6.6, 12, 12.4][n - 1];
    },
    // Serre : des voûtes de verre, ce qui y pousse dépasse un peu plus à chaque niveau.
    serre(k, n) {
      const { bloc, poser, boite, al, halo, cyl, dome, anneau } = k;
      const voute = (x, z, r, l) => {
        const g = new THREE.CylinderGeometry(r, r, l, 28, 1, true, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); poser(g, M.verre, x, 0.7, z); bloc(r * 2.2, 0.7, l + 0.3, M.blanc, x, 0, z, 0, 0.2);
        for (let i = 0; i <= 5; i++) { const t = new THREE.TorusGeometry(r, 0.09, 6, 24, Math.PI); poser(t, M.acier, x, 0.7, z - l / 2 + (l * i) / 5); } boite(0.14, 0.14, l, M.fenetre, x, r * 0.84 + 0.7, z);
        for (let i = 0; i < 26; i++) { const u = (al() - 0.5) * r * 1.5, s = 0.3 + al() * 0.55; poser(new THREE.IcosahedronGeometry(s, 1).scale(1, 0.8 + al(), 1), M.plante, x + u, 0.8 + s * 0.5, z + (al() - 0.5) * (l - 1)); } halo(x, 1.8, z + l / 2, 0xb8f090, r * 4, 0.28);
      };
      voute(-2.8, 0.6, 2.3, 8); bloc(2.4, 2.8, 2.6, M.tole, 1.6, 0, -4.4); if (n > 1) voute(2.8, 1, 2.3, 7.4); else { cyl(1.1, 1.2, 3, M.acier, 3.6, 0, 0.6); cyl(1.1, 1.2, 2.4, M.cuivre, 3.8, 0, 3.4); }
      if (n > 2) { cyl(3, 3.2, 3, M.blanc, 0, 0, -4.2, 32); anneau(3.05, 0.14, M.orange, 0, 2.6, -4.2); dome(3, M.verre, 0, 3, -4.2, 1.5); for (let i = 0; i < 7; i++) { const a = (i / 7) * T2; poser(new THREE.TorusGeometry(3, 0.07, 6, 20, Math.PI / 2).scale(1, 1.5, 1), M.acier, 0, 3, -4.2, 0, a); } cyl(0.25, 0.4, 3.4, M.cuivre, 0, 3, -4.2); for (let i = 0; i < 16; i++) poser(new THREE.IcosahedronGeometry(0.6 + al() * 0.5, 1), M.plante, (al() - 0.5) * 3, 5 + al() * 1.6, -4.2 + (al() - 0.5) * 3); halo(0, 5, -2, 0xb8f090, 9, 0.35); }
      return [3.8, 3.8, 7.8][n - 1];
    },
    'bloc-medical'(k, n) {
      const { cyl, bloc, boite, fenetres, dome, halo, anneau, garde } = k, h = 2.6 + n * 1.5;
      cyl(3.9, 4.1, h, M.blanc, 0, 0, -1, 36); for (let i = 1; i <= n; i++) { anneau(3.98, 0.16, M.orange, 0, (h * i) / (n + 0.4), -1); } for (let q = 0; q < n; q++) for (let i = 0; i < 9; i++) { const a = 0.25 + (i / 8) * 2.64, b = new THREE.BoxGeometry(0.5, 0.45, 0.12); k.poser(b, M.fenetre, Math.cos(a) * 4.05, 1.2 + q * 1.6, -1 + Math.sin(a) * 4.05, 0, Math.PI / 2 - a); }
      cyl(4.2, 4.2, 0.35, M.acier, 0, h, -1, 36); dome(2.8, M.verre, 0, h + 0.35, -1, 0.7); cyl(1.6, 1.6, 0.4, M.froid, 0, h + 0.4, -1); halo(0, h + 1.4, 0, 0xbfeaff, 9, 0.4);
      bloc(3, 2.2, 3, M.tole, 0, 0, 3.8); boite(1.4, 1.7, 0.12, M.fenetre, 0, 0, 5.32); boite(0.26, 0.9, 0.1, M.croix, 0, 2.3, 4.6); boite(0.9, 0.26, 0.1, M.croix, 0, 2.62, 4.6);
      if (n > 1) { bloc(3, 3.4, 4, M.blanc, -5, 0, -1); fenetres(3, -6, -4, 2, 1.04); bloc(3.2, 0.3, 4.2, M.orange, -5, 3.4, -1); garde(4, h + 0.35, 0, -1, 22); } if (n > 2) { bloc(3, 5, 4, M.blanc, 5, 0, -1.4); fenetres(3, 4, 6, 2, 0.64); fenetres(3, 4, 6, 3.6, 0.64); bloc(3.2, 0.3, 4.2, M.orange, 5, 5, -1.4); }
      return h + 2.8;
    },
    // Générateur : un cœur dans son anneau, des tours de refroidissement, des bobines.
    generateur(k, n) {
      const { cyl, anneau, bloc, tuyau, halo, boite, mobile, g } = k, r = 1.7 + n * 0.35, y = 3 + n * 0.6;
      cyl(3.4, 4, 1.4, M.acier, 0, 0, 0.6, 32); anneau(3.6, 0.18, M.orange, 0, 1.3, 0.6); cyl(0.9, 1.3, y - r * 0.5, M.fond, 0, 0.8, 0.6); k.poser(new THREE.SphereGeometry(r * 0.72, 24, 16), M.braise, 0, y + 1, 0.6); halo(0, y + 1, 1.4, 0xff9a3a, r * 6.5, 0.6);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * T2 + 0.78; tuyau([[Math.cos(a) * 3.2, 1.2, 0.6 + Math.sin(a) * 3.2], [Math.cos(a) * 3.3, y, 0.6 + Math.sin(a) * 3.3], [Math.cos(a) * r * 0.9, y + 1 + r * 0.9, 0.6 + Math.sin(a) * r * 0.9]], 0.24, M.tole); }
      for (let i = 0; i < n; i++) mobile(0, y + 1, 0.6, () => { anneau(r * (1.15 + i * 0.22), 0.16, i % 2 ? M.orange : M.cuivre, 0, 0, 0, Math.PI / 2 + 0.5 - i * 0.8); }, 'y', (i % 2 ? -1 : 1) * (0.7 - i * 0.15));
      const tour = (x, z, h, R) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push(new THREE.Vector2(R * (1 - 0.42 * Math.sin(t * 2.3)) , t * h)); } k.poser(new THREE.LatheGeometry(p, 28), M.blanc2, x, 0, z); anneau(R * (1 - 0.42 * Math.sin(2.3)), 0.12, M.orange, x, h, z); g.userData.fumees.push([x, h + 0.3, z]); };
      bloc(3, 2.4, 2.4, M.tole, 5, 0, 3.6); boite(2, 0.4, 0.1, M.fenetre, 5, 1.3, 4.82); if (n > 1) tour(-4.6, -4, 7, 2.1); if (n > 2) { tour(0, -5.4, 8.4, 2.1); tour(4.6, -4, 7, 2.1); }
      return [6.4, 7.8, 9][n - 1];
    },
    // Quai : des bras d'amarrage tournés vers le vide et l'émetteur du rayon.
    'rayon-tracteur'(k, n) {
      const { bloc, cyl, poutre, anneau, halo, fenetres, boite, mobile } = k;
      bloc(5, 2.6, 4, M.tole, -3, 0, -3); fenetres(5, -5, -1, 1.5, -0.96); bloc(5.3, 0.3, 4.3, M.orange, -3, 2.6, -3); cyl(1.8, 2.2, 1.6, M.acier, 1.6, 0, 1.2);
      mobile(1.6, 3.4, 1.2, () => { bloc(2, 1.8, 2, M.orange, 0, -1.6, 0); for (let i = 0; i < 2 + n; i++) anneau(1.5 - i * 0.16, 0.16, i % 2 ? M.cuivre : M.acier, 0.6 + i * 0.75, 0.3 + i * 0.35, 0, 0); k.poser(new THREE.CylinderGeometry(0.5, 0.8, 1 + n * 0.8, 18), M.fond, 1.2 + n * 0.25, 0.6 + n * 0.15, 0, 0, 0, -1.13); k.poser(new THREE.SphereGeometry(0.55, 14, 10), M.froid, 1.8 + n * 0.8, 0.95 + n * 0.32, 0); }); halo(3.6 + n * 0.8, 4.6 + n * 0.3, 1.2, 0x8fe0ff, 5 + n, 0.55);
      for (let i = 0; i < n; i++) { const z = 5 - i * 4.6; poutre([1.5, 1, z], [7.6, 1.6, z], 0.6, M.orange); bloc(0.8, 1.6, 1.6, M.danger, 7.6, 0.9, z); boite(0.3, 0.3, 0.3, M.croix, 7.6, 2.5, z); }
      if (n > 1) { poutre([-4.6, 2.8, -3.4], [-4.6, 9, -3.4], 0.7, M.acier); boite(0.3, 0.3, 0.3, M.croix, -4.6, 9.1, -3.4); } if (n > 2) { bloc(3, 2.4, 2.8, M.blanc, -2.4, 2.9, -3); fenetres(4, -3.4, -1.4, 4.2, -1.56); bloc(3.2, 0.3, 3, M.orange, -2.4, 5.3, -3); }
      return [5.4, 9.2, 9.6][n - 1];
    },
  };
  M.blanc2 = M.blanc.clone(); M.blanc2.side = THREE.DoubleSide;
  const coque = M.blanc2;

  // La dalle d'un terrain : acier, bande de danger, quatre bornes ; sans bâtiment, sa trappe se voit.
  function dalle() {
    const k = atelier(77); k.cyl(8, 8.7, 1.1, M.acier, 0, -0.95, 0, 8); k.cyl(7.5, 7.7, 0.16, M.fond, 0, 0.1, 0, 8); k.anneau(7.1, 0.07, M.orange, 0, 0.27, 0, Math.PI / 2, 8);
    k.boite(8, 0.05, 0.1, M.joint, 0, 0.25, 0); k.boite(0.1, 0.05, 8, M.joint, 0, 0.25, 0); for (let i = 0; i < 4; i++) { const a = (i / 4) * T2 + Math.PI / 8 * 3; k.cyl(0.24, 0.34, 0.7, M.orange, Math.cos(a) * 7.3, 0.2, Math.sin(a) * 7.3, 8); k.cyl(0.18, 0.18, 0.2, M.fenetre, Math.cos(a) * 7.3, 0.9, Math.sin(a) * 7.3, 8); }
    return k.finir(0.3);
  }

  // Le phare. n : 1, ou 2 une fois la grande lentille montée.
  function phare(n = 1) {
    const k = atelier(31), { cyl, bloc, anneau, garde, dome, fenetres, tuyau, halo, boite, barre } = k, H = 25;
    cyl(8.6, 9.6, 1.6, M.acier, 0, -0.6, 0, 40); cyl(8.2, 8.4, 0.2, M.fond, 0, 1, 0, 40); garde(8, 1.2, 0, 0, 34); for (let i = 0; i < 6; i++) { const a = (i / 6) * T2 + 0.52; bloc(2, 4.6, 2.6, i % 2 ? M.tole : M.acier, Math.cos(a) * 5, 1.1, Math.sin(a) * 5, -a); bloc(2.1, 0.3, 2.7, M.orange, Math.cos(a) * 5, 5.7, Math.sin(a) * 5, -a); barre([Math.cos(a) * 4.8, 5.8, Math.sin(a) * 4.8], [Math.cos(a) * 3, 11, Math.sin(a) * 3], 0.3, M.acier); }
    const R = (y) => 4.1 - (y / H) * 1.5, N = 7; for (let i = 0; i < N; i++) { const y = 1 + (i * (H - 1)) / N, h = (H - 1) / N; cyl(R(y + h), R(y), h - 0.3, i % 2 ? M.orange : M.blanc, 0, y + 0.15, 0, 36); cyl(R(y + h) + 0.28, R(y + h) + 0.28, 0.42, M.fond, 0, y + h - 0.2, 0, 36); for (let q = 0; q < 5; q++) { const a = 0.35 + q * 0.61; if ((q + i) % 3) k.poser(new THREE.BoxGeometry(0.5, 0.9, 0.16), M.fenetre, Math.cos(a) * (R(y + h / 2) + 0.03), y + h / 2, Math.sin(a) * (R(y + h / 2) + 0.03), 0, Math.PI / 2 - a); } }
    boite(1.8, 2.6, 0.3, M.fenetre, 0, 1.2, 4.15); bloc(2.8, 0.4, 1.6, M.orange, 0, 3.9, 4.6); tuyau([[3.6, 1.4, 1.6], [3.4, 9, 1.4], [2.9, 18, 1.2], [2.6, H, 1]], 0.2, M.cuivre); tuyau([[-3.6, 1.4, 1.8], [-3.3, 10, 1.6], [-2.6, H, 1.2]], 0.16, M.cable);
    const y = H, r = n > 1 ? 2.9 : 2.3; cyl(4.6, 2.8, 1.5, M.acier, 0, y, 0, 36); cyl(4.8, 4.8, 0.3, M.orange, 0, y + 1.5, 0, 36); garde(4.6, y + 1.8, 0, 0, 26); cyl(r + 0.3, r + 0.5, 0.7, M.fond, 0, y + 1.8, 0, 32);
    for (let i = -3; i <= 3; i++) { const q = 1 - Math.abs(i) * 0.14; cyl(r * 0.6 * q, r * 0.66 * q, 0.42, M.feu, 0, y + 4.3 + i * 0.52, 0, 26); } cyl(r, r, 4.2, M.verre, 0, y + 2.5, 0, 32); for (let i = 0; i < 10; i++) { const a = (i / 10) * T2; cyl(0.1, 0.1, 4.2, M.acier, Math.cos(a) * r, y + 2.5, Math.sin(a) * r, 6); }
    cyl(r + 0.5, r + 0.3, 0.6, M.fond, 0, y + 6.7, 0, 32); dome(r + 0.35, M.orange, 0, y + 7.3, 0, 0.75); cyl(0.07, 0.12, 4, M.boulon, 0, y + 9.2, 0); boite(0.3, 0.3, 0.3, M.croix, 0, y + 13.2, 0); halo(0, y + 4.4, 0, 0xffd090, 24, 0.75); halo(0, y + 4.4, 0, 0xffb050, 60, 0.22);
    const g = k.finir(y + 12); g.userData.feu = y + 4.4; return g;
  }

  // Les épaves légendaires à quai : coque de 16 de long, proue vers +x, leur feu encore allumé.
  const EPAVES = {
    veuve(k, feu) { k.bloc(15, 1, 1.6, M.acier, 0, 0, 0); for (let i = 0; i < 4; i++) k.bloc(2.7, 2, 2.6, [M.tole, M.orange, M.acier, M.tole][i], -2.6 + i * 2.9, 0.8 - (i & 1) * 0.3, 0); k.bloc(2.6, 3.4, 3, M.tole, -6.4, 0.4, 0); k.fenetres(3, -7.2, -5.6, 2.8, 1.52, feu); k.poutre([-7, 0.2, 0], [7.4, 0.2, 0], 1.9, M.boulon, 1.8); },
    cathedrale(k, feu) { k.bloc(14, 2.2, 3.4, M.acier, -1, 0, 0); k.bloc(5, 1.4, 2, M.tole, 7, 0.3, 0); for (let i = 0; i < 5; i++) { const h = [3.4, 5.4, 6.6, 4.8, 3][i]; k.bloc(1.5, h, 1.8, i & 1 ? M.tole : M.acier, -6 + i * 2.4, 2, 0); k.cyl(0.05, 0.4, 2, M.boulon, -6 + i * 2.4, 2 + h, 0, 6); k.fenetres(1, -6 + i * 2.4, 0, 3.4, 0.95, feu, 0.4, 1.2); } for (const s of [-1, 1]) k.barre([-6, 2, s * 2.6], [6, 1, s * 1.6], 0.3, M.tole); },
    muette(k, feu) { k.cyl(1.7, 1.7, 0.1, M.joint, 0, 0, 0); k.bloc(13, 3, 3.6, M.blanc, 0, 0, 0); k.bloc(3, 2, 2.6, M.blanc, 7.2, 0.4, 0); k.anneau(4.2, 0.5, M.tole, -1, 1.5, 0, 0, 30); k.bloc(1.4, 0.5, 0.2, M.croix, 2.6, 1.6, 1.85); k.bloc(0.5, 1.4, 0.2, M.croix, 2.6, 1.15, 1.85); k.fenetres(5, -5.5, -1, 2, 1.85, feu); },
    aube(k, feu) { k.bloc(8, 2.6, 3.6, M.acier, -4, 0, 0); k.bloc(4, 1.6, 2.4, M.tole, -4.4, 2.6, 0); k.barre([-3, 1.5, 0], [10, 1.5, 0], 0.75, M.tole, 14); for (const x of [2, 5, 8]) k.barre([x, 1.5, 0], [x + 0.9, 1.5, 0], 1.15, M.orange, 14); k.fenetres(4, -7, -2, 1.6, 1.85, feu); },
  };
  function epave(id, couleur) {
    const k = atelier(id.length * 17 + 3), feu = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(1.5) }); EPAVES[id]?.(k, feu);
    k.bloc(0.6, 1, 1.6, feu, -8, 0.6, 0); k.halo(-8.4, 1.1, 0, new THREE.Color(couleur).getHex(), 9, 0.5); return k.finir(6);
  }

  return {
    M, O, dalle, phare, epave,
    piloter(m) { modele = m; }, // le vaisseau montré au Chantier
    construire(id, n = 1) { const k = atelier(id.length * 31 + 7); return k.finir(B[id](k, n)); },
  };
}
