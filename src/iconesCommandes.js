// Icônes des commandes en relief (24 déc., « plus proche de StarCraft ») : chaque touche montre un
// vrai petit objet 3D photographié une fois (src/studio3d.js), teinté comme un écran de bord.
// - poserIcones(grille) : remplace les traits des boutons [data-id] par leur image (garde le trait
//   si WebGL manque). Rien n'est fait à chaque image.

import * as THREE from 'three';
import { photographier, studioDisponible } from './studio3d.js';

const TAILLE = 128, photos = new Map();
let M = null;
function matieres() {
  if (M) return M;
  const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide, ...o }), lum = (r, v, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, v, b) });
  M = { clair: std(0xb9c0bb, 0.7, 0.36), moyen: std(0x6d7672, 0.75, 0.42), sombre: std(0x23292a, 0.7, 0.5), orange: std(0xb8622a, 0.4, 0.5), vert: lum(0.9, 3, 1.5), feu: lum(4, 2, 0.6), blanc: lum(4, 3.6, 2.8), verre: std(0x1f5a44, 0.2, 0.08, { transparent: true, opacity: 0.55, emissive: 0x1d8a5a, emissiveIntensity: 0.7 }) };
  return M;
}
const TOUR = Math.PI * 2;
function objet(id) {
  const m = matieres(), g = new THREE.Group();
  const p = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  const cyl = (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n), boite = (a, b, c) => new THREE.BoxGeometry(a, b, c), tore = (r, t, arc = TOUR, n = 48) => new THREE.TorusGeometry(r, t, 12, n, arc);
  const forme = (pts, e = 0.3, b = 0.06) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), q = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }); q.translate(0, 0, -e / 2); return q; };
  const poly = (n, r, d = 0) => Array.from({ length: n }, (_, k) => [Math.cos(k / n * TOUR + d) * r, Math.sin(k / n * TOUR + d) * r]);
  if (id === 'deplacer') {
    // Trois chevrons de métal qui filent, le dernier allumé.
    [[-1.1, 0.62, m.sombre], [-0.2, 0.8, m.moyen], [0.75, 1, m.clair]].forEach(([x, e, mat], i) => { const q = p(forme([[-0.75, 1.25], [0.1, 1.25], [1, 0], [0.1, -1.25], [-0.75, -1.25], [0.1, 0]].map(([a, b]) => [a * e, b * e]), 0.4), mat, x, 0, i * 0.2); if (i === 2) p(forme([[-0.3, 0.85], [-0.08, 0.85], [0.62, 0], [-0.08, -0.85], [-0.3, -0.85], [0.34, 0]], 0.06, 0.01), m.vert, x, 0, q.position.z + 0.3); });
    g.rotation.set(-0.25, -0.45, 0.32);
  } else if (id === 'stop') {
    p(forme(poly(8, 1.6, Math.PI / 8), 0.35, 0.12), m.moyen); p(forme(poly(8, 1.32, Math.PI / 8), 0.1, 0.03), m.sombre, 0, 0, 0.27);
    for (const s of [-1, 1]) p(boite(1.9, 0.44, 0.3), m.clair, 0, 0, 0.45, 0, 0, s * Math.PI / 4); for (const [x, y] of poly(8, 1.5, 0)) p(cyl(0.08, 0.08, 0.12, 8), m.clair, x, y, 0.32, Math.PI / 2); g.rotation.set(-0.3, 0.42, 0);
  } else if (id === 'interagir') {
    // Grappin : câble, moyeu, trois griffes.
    p(cyl(0.1, 0.1, 1.4), m.sombre, 0, 1.55, 0); p(cyl(0.5, 0.62, 0.5, 8), m.moyen, 0, 0.75, 0); p(cyl(0.66, 0.66, 0.14, 24), m.orange, 0, 0.5, 0); p(cyl(0.3, 0.3, 0.3), m.vert, 0, 0.36, 0);
    for (let k = 0; k < 3; k++) { const h = new THREE.Group(), a = k / 3 * TOUR + 0.5; h.rotation.y = a; const c = new THREE.CatmullRomCurve3([[0.4, 0.6, 0], [1.25, 0.35, 0], [1.4, -0.6, 0], [0.75, -1.4, 0]].map((v) => new THREE.Vector3(...v))); h.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.17, 8), m.clair)); const j = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), m.moyen); j.position.set(1.25, 0.3, 0); h.add(j); const o = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 8), m.clair); o.position.set(0.58, -1.58, 0); o.rotation.z = -2.4; h.add(o); g.add(h); }
    g.rotation.set(0.3, 0, 0.18);
  } else if (id === 'radar') {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1.7, 40, 20, 0, TOUR, 0, 0.95), m.clair); d.rotation.set(-1.9, 0, 0.5); d.position.set(-0.75, 1.15, -1.15); d.castShadow = d.receiveShadow = true; g.add(d);
    p(cyl(0.05, 0.05, 1.5, 8), m.sombre, 0.15, 0.4, 0.55, 1.2, 0, -0.35); p(new THREE.SphereGeometry(0.2, 16, 12), m.vert, 0.4, 0.62, 1.15); p(cyl(0.16, 0.3, 1.2, 12), m.moyen, -0.2, -0.95, -0.2); p(cyl(0.9, 1.05, 0.3, 8), m.sombre, -0.2, -1.55, -0.2); p(cyl(0.7, 0.7, 0.1, 24), m.orange, -0.2, -1.36, -0.2);
  } else if (id === 'distorsion') {
    p(tore(1.5, 0.22), m.moyen); p(tore(1.5, 0.08), m.vert, 0, 0, 0.2); for (let k = 0; k < 8; k++) { const a = k / 8 * TOUR; p(boite(0.42, 0.62, 0.5), k % 2 ? m.sombre : m.clair, Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0, 0, 0, a); }
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 0.25 + (k % 7) * 0.15, l = 1 + (k % 5) * 0.5; p(cyl(0.012, 0.035, l, 5), k % 3 ? m.vert : m.blanc, Math.cos(a) * r, Math.sin(a) * r, 0.5 + l / 2 - (k % 4) * 0.5, Math.PI / 2); } p(new THREE.SphereGeometry(0.22, 16, 12), m.blanc, 0, 0, -0.6);
    g.rotation.set(-0.15, 0.7, 0);
  } else if (id === 'zoomPlus' || id === 'zoomMoins') {
    p(tore(1.12, 0.2), m.clair, -0.3, 0.3, 0); p(tore(1.12, 0.06), m.orange, -0.3, 0.3, 0.2); p(cyl(1.08, 1.08, 0.08, 40), m.verre, -0.3, 0.3, 0, Math.PI / 2); p(cyl(0.24, 0.24, 0.5), m.moyen, 0.72, -0.72, 0, 0, 0, Math.PI / 4); p(cyl(0.3, 0.26, 1.2), m.sombre, 1.28, -1.28, 0, 0, 0, Math.PI / 4);
    p(boite(1.15, 0.26, 0.16), m.vert, -0.3, 0.3, 0.16); if (id === 'zoomPlus') p(boite(0.26, 1.15, 0.16), m.vert, -0.3, 0.3, 0.16); g.rotation.set(-0.2, 0.3, 0);
  } else if (id === 'rentrer') {
    // Le Phare : fût, galerie, lanterne allumée, rocher.
    p(new THREE.IcosahedronGeometry(1.1, 1), m.sombre, 0, -1.9, 0); p(cyl(0.42, 0.72, 2.1, 12), m.clair, 0, -0.4, 0); p(cyl(0.53, 0.6, 0.4, 12), m.orange, 0, -0.35, 0); p(cyl(0.72, 0.6, 0.2, 12), m.moyen, 0, 0.72, 0); p(tore(0.7, 0.04), m.sombre, 0, 0.98, 0, Math.PI / 2); p(cyl(0.34, 0.34, 0.6, 12), m.blanc, 0, 1.1, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TOUR; p(cyl(0.035, 0.035, 0.62, 6), m.sombre, Math.cos(a) * 0.42, 1.1, Math.sin(a) * 0.42); } p(new THREE.ConeGeometry(0.62, 0.5, 12), m.orange, 0, 1.66, 0);
    const r = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.5), transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }); for (const s of [-1, 1]) p(new THREE.ConeGeometry(0.62, 2.6, 24, 1, true), r, s * 1.5, 1.1 + s * 0.12, 0, 0, 0, s * (Math.PI / 2 + 0.09)); g.rotation.set(0.12, 0.4, 0); g.scale.setScalar(0.92);
  } else if (id === 'tir') {
    // Tourelle double, bouches qui flambent.
    p(cyl(1, 1.2, 0.4, 12), m.sombre, -0.7, -1, 0); p(cyl(0.95, 0.95, 0.1, 24), m.orange, -0.7, -0.76, 0); p(forme([[-1, -0.6], [0.5, -0.6], [1, -0.1], [0.6, 0.5], [-0.7, 0.6], [-1.1, 0.1]], 1.1, 0.12), m.moyen, -0.7, -0.1, 0); p(boite(0.7, 0.12, 0.7), m.clair, -0.9, 0.62, 0);
    for (const z of [-0.36, 0.36]) { p(cyl(0.17, 0.2, 1.9, 16), m.clair, 0.95, 0.02, z, 0, 0, -Math.PI / 2); p(cyl(0.25, 0.25, 0.4, 16), m.sombre, 1.75, 0.02, z, 0, 0, -Math.PI / 2); p(new THREE.ConeGeometry(0.24, 0.9, 12), m.feu, 2.3, 0.02, z, 0, 0, -Math.PI / 2); p(new THREE.SphereGeometry(0.2, 12, 10), m.blanc, 2.0, 0.02, z); }
    g.rotation.set(0.3, -0.55, 0.2); g.position.x = -0.45; g.scale.setScalar(0.88);
  } else return null;
  const hote = new THREE.Group(); hote.add(g); return hote;
}
function icone(id) {
  if (photos.has(id)) return photos.get(id);
  const o = objet(id); if (!o) return null;
  const im = photographier(THREE, o, { largeur: TAILLE * 2, hauteur: TAILLE * 2, lumieres: 'passerelle', exposition: 1.25, camera: { position: [0, 0.4, 9.2], cible: [0, 0, 0], fov: 25 } });
  const c = document.createElement('canvas'); c.width = c.height = TAILLE; const x = c.getContext('2d'), chaud = id === 'rentrer'; x.imageSmoothingQuality = 'high';
  // L'objet, puis sa teinte d'écran (la couleur seule change), puis sa lueur par-dessous.
  x.drawImage(im, 0, 0, TAILLE, TAILLE); x.globalCompositeOperation = 'source-atop'; x.fillStyle = chaud ? 'rgba(255,170,80,.16)' : 'rgba(110,255,170,.2)'; x.fillRect(0, 0, TAILLE, TAILLE);
  x.globalCompositeOperation = 'destination-over'; x.filter = 'blur(7px) brightness(1.5)'; x.globalAlpha = 0.55; x.drawImage(im, 0, 0, TAILLE, TAILLE);
  const u = c.toDataURL('image/png'); photos.set(id, u); return u;
}
export function poserIcones(grille) {
  if (!grille || grille.dataset.relief || !studioDisponible()) return;
  grille.dataset.relief = '1';
  // Une par une, entre deux images : le jeu ne s'arrête pas.
  const file = [...grille.querySelectorAll('.cmd-bouton')];
  const suivante = () => {
    const b = file.shift(); if (!b) return;
    try { const u = icone(b.dataset.id), s = b.querySelector('svg'); if (u && s) { const i = new Image(); i.src = u; i.alt = ''; i.className = 'cmd-relief'; i.draggable = false; s.replaceWith(i); } } catch (e) { console.warn('Icône en relief', e); }
    setTimeout(suivante, 40);
  };
  suivante();
}
