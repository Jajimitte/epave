// Visuels du héros (étape EV, contrat commun) : le récupérateur en 3D, fait en code.
// Combinaison de vide usée (toile rapiécée, coutures, crasse), casque à visière ambrée, lampe
// d'épaule, sac de survie, tuyaux, sangles et plaques ; l'équipement (data/heros.js d'E8)
// change ce qu'on voit : l'armure (combinaison, gilet lesté, plaques de coque, exo-armure),
// l'arme tenue en main, l'outil porté (dos, ceinture, cuisse, avant-bras) et la lampe d'épaule.
//
// - creerModeleHeros(equipement) -> THREE.Group, pieds à y = 0, regard vers +x, 1,85 de haut.
//   equipement = { arme, armure, outil, lampe } (identifiants d'E8 ; inconnu ou absent : objet
//   de départ). userData : { jambeG, jambeD (pivots des hanches), bras (pivot de l'épaule du
//   bras armé : rotation.z = 1,45 vise devant), lampe (lentille), hauteur: 1.85 } (comme la
//   silhouette provisoire de l'abordage, qui l'anime).
// - dessinerPortrait(canvas, equipement, { fond: true }) : portrait en buste (casque, visière,
//   épaules ; fond: false = sans fond ni vignette, pour l'écran titre), même
//   modèle photographié par src/studio3d.js, posé sur un fond sombre ; à la taille affichée du
//   canvas (x densité de l'écran). Sans WebGL, un dessin 2D sobre le remplace. Les photos sont
//   gardées par équipement et par taille : redessiner coûte une copie d'image.
// - APPARENCE : ce que chaque objet d'E8 montre (data, à compléter quand E8 ajoute un objet).
// Ce module importe Three.js : les écrans qui n'en ont pas déjà besoin le chargent à la
// demande (import('./heros3d.js')).

import * as THREE from 'three';
import { photographier, studioDisponible } from './studio3d.js';

// Ce que chaque objet montre. Un objet inconnu prend l'apparence du premier de son emplacement.
export const APPARENCE = {
  armure: { combinaison: 'combinaison', gilet: 'gilet', plaques: 'plaques', exo: 'exo' },
  arme: { pistolet: 'pistolet', cloueur: 'cloueur', decoupeuse: 'decoupeuse', lancearc: 'lancearc' },
  outil: { pince: 'pince', multitesteur: 'multitesteur', foreuse: 'foreuse', scanner: 'scanner' },
  lampe: { frontale: 'frontale', torche: 'torche', projecteur: 'projecteur', phareportatif: 'phare' },
};
const DEFAUT = { armure: 'combinaison', arme: 'pistolet', outil: 'pince', lampe: 'frontale' };

function apparence(equipement) {
  const e = equipement || {};
  const a = {};
  for (const k of Object.keys(DEFAUT)) {
    const id = typeof e[k] === 'object' && e[k] ? e[k].id : e[k];
    a[k] = APPARENCE[k][id] || DEFAUT[k];
  }
  return a;
}

// --- Textures procédurales (une fois) -------------------------------------------------------
let M = null;
function toile(taille, dessin, rep = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = taille;
  dessin(cv.getContext('2d'), taille);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}
function materiaux() {
  if (M) return M;
  let graine = 7331;
  const a = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  const salir = (g, t, n, coul) => {
    for (let k = 0; k < n; k++) {
      const x = a() * t, y = a() * t, r = 6 + a() * t * 0.18;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, coul); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  // Toile de la combinaison : trame, coutures, pièces rapportées, crasse.
  const tissu = toile(256, (g, t) => {
    g.fillStyle = '#5a605b'; g.fillRect(0, 0, t, t);
    for (let k = 0; k < 2600; k++) { const v = 70 + a() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v - 8},.25)`; g.fillRect(a() * t, a() * t, 1 + a() * 3, 1); }
    for (let k = 0; k < 4; k++) {
      const x = a() * t, y = a() * t, w = 30 + a() * 50, h = 24 + a() * 40;
      g.fillStyle = k % 2 ? '#4f5249' : '#6a5a45'; g.fillRect(x, y, w, h);
      g.setLineDash([4, 3]); g.strokeStyle = 'rgba(20,18,14,.8)'; g.lineWidth = 1.5; g.strokeRect(x + 3, y + 3, w - 6, h - 6); g.setLineDash([]);
    }
    g.setLineDash([5, 4]); g.strokeStyle = 'rgba(25,24,20,.7)'; g.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) { const y = a() * t; g.beginPath(); g.moveTo(0, y); g.lineTo(t, y + a() * 10 - 5); g.stroke(); }
    g.setLineDash([]);
    salir(g, t, 26, 'rgba(25,20,14,.45)');
    salir(g, t, 8, 'rgba(90,40,16,.35)');
  });
  // Plaques peintes rouille, écaillées jusqu'à l'acier sur les bords et par endroits.
  const plaques = toile(256, (g, t) => {
    g.fillStyle = '#6b3d26'; g.fillRect(0, 0, t, t);
    for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${a() * 0.12})`; g.fillRect(a() * t, a() * t, 2 + a() * 6, 1 + a() * 2); }
    for (let k = 0; k < 70; k++) {
      const x = a() * t, y = a() * t;
      g.fillStyle = '#80878b'; g.beginPath();
      g.moveTo(x, y); for (let i = 0; i < 6; i++) g.lineTo(x + (a() - 0.5) * 18, y + (a() - 0.5) * 12); g.fill();
    }
    g.strokeStyle = 'rgba(190,196,200,.5)'; g.lineWidth = 1;
    for (let k = 0; k < 40; k++) { const x = a() * t, y = a() * t; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (a() - 0.5) * 50, y + (a() - 0.5) * 20); g.stroke(); }
    salir(g, t, 20, 'rgba(20,14,10,.5)');
  });
  // Casque : peinture claire fatiguée, éraflures, numéro au pochoir.
  const casque = toile(256, (g, t) => {
    g.fillStyle = '#9ea3a2'; g.fillRect(0, 0, t, t);
    for (let k = 0; k < 1200; k++) { g.fillStyle = `rgba(0,0,0,${a() * 0.08})`; g.fillRect(a() * t, a() * t, 2 + a() * 8, 1); }
    g.strokeStyle = 'rgba(40,44,46,.55)'; g.lineWidth = 1;
    for (let k = 0; k < 60; k++) { const x = a() * t, y = a() * t; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (a() - 0.5) * 30, y + (a() - 0.5) * 14); g.stroke(); }
    g.fillStyle = '#c8642c'; g.fillRect(0, t * 0.44, t, t * 0.05);
    g.fillStyle = 'rgba(30,30,30,.75)'; g.font = '700 34px sans-serif'; g.fillText('07', t * 0.62, t * 0.36);
    salir(g, t, 16, 'rgba(30,24,18,.45)');
  });
  // Visière : verre ambré sombre en bas, plus chaud en haut, un reflet net en biais.
  const vitre = toile(256, (g, t) => {
    const d = g.createLinearGradient(0, 0, 0, t);
    d.addColorStop(0, '#b8741e'); d.addColorStop(0.45, '#5a3008'); d.addColorStop(1, '#1a0c02');
    g.fillStyle = d; g.fillRect(0, 0, t, t);
    g.save(); g.translate(t * 0.42, t * 0.3); g.rotate(-0.5);
    const r = g.createLinearGradient(0, -14, 0, 14);
    r.addColorStop(0, 'rgba(255,236,200,0)'); r.addColorStop(0.5, 'rgba(255,236,200,.85)'); r.addColorStop(1, 'rgba(255,236,200,0)');
    g.fillStyle = r; g.fillRect(-t * 0.22, -14, t * 0.44, 28);
    g.fillStyle = 'rgba(255,236,200,.35)'; g.fillRect(-t * 0.12, 22, t * 0.24, 6);
    g.restore();
  });
  vitre.wrapS = vitre.wrapT = THREE.ClampToEdgeWrapping;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  M = {
    tissu: std({ map: tissu, bumpMap: tissu, bumpScale: 0.6, roughness: 0.92, metalness: 0.05 }),
    tissuSombre: std({ map: tissu, color: 0x8a8a84, bumpMap: tissu, bumpScale: 0.5, roughness: 0.95, metalness: 0.05, side: THREE.DoubleSide }),
    plaques: std({ map: plaques, color: 0xb49488, bumpMap: plaques, bumpScale: 0.4, roughness: 0.55, metalness: 0.55, side: THREE.DoubleSide }),
    casque: std({ map: casque, roughness: 0.45, metalness: 0.35 }),
    acier: std({ color: 0x59636a, roughness: 0.38, metalness: 0.85 }),
    sombre: std({ color: 0x24292d, roughness: 0.55, metalness: 0.75 }),
    caoutchouc: std({ color: 0x161819, roughness: 0.85, metalness: 0.1 }),
    sangle: std({ color: 0x2e2a22, roughness: 0.9, metalness: 0.05 }),
    cuivre: std({ color: 0x9a5a2c, roughness: 0.4, metalness: 0.9 }),
    visiere: std({ map: vitre, emissiveMap: vitre, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.4, envMapIntensity: 2 }),
    // Verre de lampe : ampoule brûlée au centre, réflecteur cannelé, bord qui s'éteint.
    lentille: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.75, 1), map: toile(128, (g, t) => {
      const d = g.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
      d.addColorStop(0, '#fff'); d.addColorStop(0.2, '#fff'); d.addColorStop(0.32, '#a08d70'); d.addColorStop(0.7, '#57482f'); d.addColorStop(0.9, '#2a2014'); d.addColorStop(1, '#0c0906');
      g.fillStyle = d; g.fillRect(0, 0, t, t);
      g.strokeStyle = 'rgba(255,240,210,.22)'; g.lineWidth = 2;
      for (let k = 0; k < 18; k++) { const w = k / 18 * Math.PI * 2; g.beginPath(); g.moveTo(t / 2 + Math.cos(w) * t * 0.2, t / 2 + Math.sin(w) * t * 0.2); g.lineTo(t / 2 + Math.cos(w) * t * 0.44, t / 2 + Math.sin(w) * t * 0.44); g.stroke(); }
    }) }),
    vert: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 0.7) }),
    plasma: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.6, 0.5) }),
    arc: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 1.9, 3.4) }),
    ambreFaible: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.9, 0.3) }),
  };
  return M;
}

// --- Construction ----------------------------------------------------------------------------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mettre = (parent, enfant) => { parent.add(enfant); return enfant; };
function maille(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const boite = (l, h, p, mat, x, y, z) => maille(new THREE.BoxGeometry(l, h, p), mat, x, y, z);
const capsule = (r, l, mat, x, y, z) => maille(new THREE.CapsuleGeometry(r, l, 6, 14), mat, x, y, z);
const cylindre = (r1, r2, h, mat, x, y, z, n = 16) => maille(new THREE.CylinderGeometry(r1, r2, h, n), mat, x, y, z);
const sphere = (r, mat, x, y, z) => maille(new THREE.SphereGeometry(r, 20, 14), mat, x, y, z);
function tuyau(points, r, mat) {
  const courbe = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
  return maille(new THREE.TubeGeometry(courbe, 24, r, 8, false), mat);
}
// Tuyau annelé : un tube et des bagues régulières.
function tuyauAnnele(groupe, points, r, mat, bague) {
  const courbe = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
  groupe.add(maille(new THREE.TubeGeometry(courbe, 24, r, 8, false), mat));
  const geo = new THREE.TorusGeometry(r * 1.15, r * 0.35, 5, 10);
  for (let k = 1; k < 9; k++) {
    const t = k / 9, p = courbe.getPoint(t), d = courbe.getTangent(t);
    const b = maille(geo, bague, p.x, p.y, p.z);
    b.quaternion.setFromUnitVectors(V(0, 0, 1), d);
    groupe.add(b);
  }
}
// Plaque bombée : morceau de cylindre vertical (rayon r, hauteur h, angle ang centré sur +x).
function coque(r, h, ang, mat, y, ep = 0.02) {
  const geo = new THREE.CylinderGeometry(r, r * 0.96, h, 18, 1, true, -ang / 2 + Math.PI / 2, ang);
  const m = maille(geo, mat, 0, y, 0);
  m.scale.set(1, 1, 1 + ep);
  return m;
}

function jambe(A, X, z) {
  const j = new THREE.Group();
  j.position.set(0, 0.93, z);
  j.add(capsule(0.1, 0.3, X.tissu, 0, -0.22, 0));                                   // cuisse
  j.add(sphere(0.085, X.caoutchouc, 0.01, -0.46, 0));                               // genou
  j.add(capsule(0.083, 0.3, X.tissu, 0, -0.66, 0));                                 // tibia
  // Botte : tige, semelle épaisse, coque de bout.
  j.add(cylindre(0.095, 0.1, 0.16, X.caoutchouc, 0.0, -0.81, 0));
  j.add(boite(0.3, 0.07, 0.15, X.caoutchouc, 0.06, -0.895, 0));
  j.add(boite(0.13, 0.08, 0.14, X.caoutchouc, 0.15, -0.85, 0));
  j.add(boite(0.08, 0.025, 0.155, X.sangle, -0.02, -0.76, 0));                       // sangle de botte
  // Genouillère selon l'armure.
  if (A.armure === 'combinaison') j.add(boite(0.05, 0.11, 0.12, X.tissuSombre, 0.085, -0.46, 0));
  else mettre(j, maille(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI), X.plaques, 0.02, -0.46, 0)).rotation.y = -Math.PI / 2;
  if (A.armure === 'plaques' || A.armure === 'exo') {
    const tib = coque(0.095, 0.26, 2.2, X.plaques, -0.66, 0.06); j.add(tib);
    const cui = coque(0.11, 0.24, 2.0, X.plaques, -0.2, 0.06); j.add(cui);
  }
  if (A.armure === 'exo') {
    for (const dz of [-0.11, 0.11]) {
      j.add(cylindre(0.018, 0.018, 0.4, X.acier, -0.02, -0.22, dz, 8));
      j.add(cylindre(0.024, 0.024, 0.36, X.sombre, -0.02, -0.66, dz, 8));
      mettre(j, cylindre(0.035, 0.035, 0.05, X.cuivre, -0.02, -0.46, dz, 10)).rotation.x = Math.PI / 2;
    }
  }
  return j;
}

function arme(A, X) {
  const g = new THREE.Group();
  const id = A.arme;
  if (id === 'cloueur') {
    g.add(boite(0.26, 0.11, 0.08, X.sombre, 0.1, 0, 0));
    mettre(g, cylindre(0.03, 0.03, 0.2, X.acier, 0.3, 0.01, 0, 10)).rotation.z = Math.PI / 2;
    g.add(boite(0.1, 0.12, 0.06, X.plaques, 0.02, -0.1, 0));                       // chargeur de rivets
    for (let k = 0; k < 4; k++) g.add(cylindre(0.012, 0.012, 0.05, X.cuivre, -0.0 + k * 0.025, -0.17, 0, 6));
    g.add(boite(0.05, 0.1, 0.05, X.caoutchouc, -0.02, -0.06, 0));
  } else if (id === 'decoupeuse') {
    g.add(boite(0.3, 0.1, 0.09, X.sombre, 0.12, 0, 0));
    mettre(g, cylindre(0.045, 0.03, 0.22, X.acier, 0.36, 0, 0, 12)).rotation.z = Math.PI / 2;
    const bout = cylindre(0.022, 0.022, 0.03, X.plasma, 0.485, 0, 0, 10); bout.rotation.z = Math.PI / 2; g.add(bout);
    g.add(cylindre(0.05, 0.05, 0.12, X.plaques, 0.0, 0.08, 0, 12));                 // bonbonne
    g.add(boite(0.05, 0.1, 0.05, X.caoutchouc, -0.02, -0.07, 0));
  } else if (id === 'lancearc') {
    mettre(g, cylindre(0.035, 0.035, 0.7, X.sombre, 0.22, 0, 0, 10)).rotation.z = Math.PI / 2;
    for (let k = 0; k < 4; k++) {
      const b = maille(new THREE.TorusGeometry(0.06, 0.014, 6, 14), X.arc, 0.3 + k * 0.08, 0, 0);
      b.rotation.y = Math.PI / 2; g.add(b);
    }
    g.add(boite(0.2, 0.12, 0.1, X.plaques, -0.02, 0.02, 0));
    g.add(sphere(0.035, X.arc, 0.6, 0, 0));
    g.add(boite(0.05, 0.11, 0.05, X.caoutchouc, -0.05, -0.08, 0));
  } else {
    // Pistolet de bord.
    g.add(boite(0.2, 0.07, 0.05, X.sombre, 0.08, 0, 0));
    mettre(g, cylindre(0.017, 0.017, 0.08, X.acier, 0.21, 0.01, 0, 8)).rotation.z = Math.PI / 2;
    mettre(g, boite(0.05, 0.1, 0.045, X.caoutchouc, 0.0, -0.06, 0)).rotation.z = 0.25;
  }
  return g;
}

export function creerModeleHeros(equipement) {
  const X = materiaux();
  const A = apparence(equipement);
  const h = new THREE.Group();
  const lourd = A.armure === 'exo' ? 1.08 : 1;

  // Jambes (pivots des hanches).
  const jambeG = jambe(A, X, 0.11), jambeD = jambe(A, X, -0.11);
  h.add(jambeG, jambeD);

  // Bassin et ceinture à poches.
  mettre(h, cylindre(0.17, 0.15, 0.16, X.tissu, 0, 0.97, 0, 18)).scale.set(1, 1, 1.15);
  mettre(h, cylindre(0.178, 0.178, 0.05, X.sangle, 0, 1.02, 0, 18)).scale.set(1, 1, 1.15);
  h.add(boite(0.05, 0.05, 0.08, X.acier, 0.175, 1.02, 0));                          // boucle
  for (const [x, z] of [[0.11, 0.15], [0.02, 0.2], [-0.12, 0.16], [0.1, -0.16]]) h.add(boite(0.08, 0.08, 0.05, X.tissuSombre, x, 0.98, z));

  // Torse : combinaison, plastron selon l'armure.
  const torse = capsule(0.2, 0.26, X.tissu, 0, 1.28, 0);
  torse.scale.set(0.95 * lourd, 1, 1.32 * lourd);
  h.add(torse);
  h.add(boite(0.03, 0.34, 0.02, X.caoutchouc, 0.18, 1.27, 0.02));                  // fermeture
  // Sangles du harnais (croisées sur la poitrine).
  for (const s of [-1, 1]) {
    const st = boite(0.03, 0.5, 0.045, X.sangle, 0.17, 1.27, s * 0.06);
    st.rotation.x = s * 0.42; h.add(st);
  }
  if (A.armure === 'gilet') {
    const gilet = coque(0.215, 0.34, 2.6, X.tissuSombre, 1.27, 0.0); gilet.scale.z = 1.25; h.add(gilet);
    for (const [y, z] of [[1.33, 0.09], [1.33, -0.09], [1.2, 0.09], [1.2, -0.09]]) h.add(boite(0.04, 0.1, 0.12, X.plaques, 0.205, y, z));
  } else if (A.armure === 'plaques' || A.armure === 'exo') {
    const pl = coque(0.22, 0.36, 2.4, X.plaques, 1.29, 0.0); pl.scale.z = 1.28; h.add(pl);
    h.add(boite(0.04, 0.12, 0.3, X.plaques, 0.19, 1.07, 0));                        // tassette
    for (let k = 0; k < 4; k++) h.add(sphere(0.012, X.acier, 0.225, 1.42 - k * 0.08, 0.17));
  } else {
    h.add(boite(0.04, 0.16, 0.2, X.tissuSombre, 0.185, 1.34, 0));                    // pièce de poitrine
    h.add(boite(0.02, 0.05, 0.07, X.vert, 0.205, 1.38, -0.05));                       // témoin d'oxygène
  }
  // Boîtier de survie sur la poitrine : voyants, molettes, tuyau annelé vers le casque.
  h.add(boite(0.07, 0.11, 0.17, X.sombre, 0.21, 1.2, -0.06));
  h.add(boite(0.01, 0.016, 0.016, X.vert, 0.247, 1.235, -0.11));
  h.add(boite(0.01, 0.016, 0.016, X.ambreFaible, 0.247, 1.235, -0.08));
  for (const z of [-0.03, 0.0]) mettre(h, cylindre(0.014, 0.014, 0.02, X.acier, 0.252, 1.19, z, 10)).rotation.z = Math.PI / 2;
  tuyauAnnele(h, [[0.23, 1.22, 0.02], [0.27, 1.34, 0.06], [0.22, 1.5, 0.1], [0.1, 1.62, 0.15]], 0.017, X.caoutchouc, X.acier);
  // Poche de cuisse et étui.
  h.add(boite(0.07, 0.12, 0.05, X.tissuSombre, 0.03, 0.74, 0.21));
  // Col de casque (bague de jonction).
  const col = maille(new THREE.TorusGeometry(0.14, 0.035, 10, 24), X.acier, 0, 1.53, 0);
  col.rotation.x = Math.PI / 2; h.add(col);

  // Sac de survie : caisson, deux bouteilles, radiateur, tuyaux annelés vers le casque.
  const sac = new THREE.Group();
  sac.add(boite(0.18, 0.46, 0.38, X.sombre, -0.27, 1.3, 0));
  sac.add(boite(0.02, 0.4, 0.32, X.plaques, -0.365, 1.3, 0));
  for (const z of [-0.1, 0.1]) {
    sac.add(cylindre(0.07, 0.07, 0.42, X.acier, -0.39, 1.28, z, 14));
    sac.add(cylindre(0.035, 0.035, 0.06, X.cuivre, -0.39, 1.52, z, 10));
  }
  for (let k = 0; k < 5; k++) sac.add(boite(0.01, 0.2, 0.3, X.caoutchouc, -0.36 - k * 0.0, 1.06 + k * 0.0, 0));
  for (const s of [-1, 1]) tuyauAnnele(sac, [[-0.3, 1.5, s * 0.14], [-0.22, 1.62, s * 0.2], [-0.05, 1.6, s * 0.19], [0.03, 1.55, s * 0.13]], 0.022, X.caoutchouc, X.sombre);
  h.add(sac);
  if (A.armure === 'exo') {
    // Cadre d'exo : épine dorsale, arceaux d'épaule, vérins.
    h.add(boite(0.04, 0.62, 0.06, X.acier, -0.2, 1.2, 0));
    for (const s of [-1, 1]) {
      h.add(tuyau([[-0.2, 1.5, 0], [-0.08, 1.56, s * 0.18], [0.06, 1.48, s * 0.27]], 0.022, X.acier));
      h.add(cylindre(0.025, 0.025, 0.36, X.sombre, -0.18, 1.03, s * 0.12, 8));
    }
  }

  // Épaulières.
  for (const s of [-1, 1]) {
    if (A.armure === 'combinaison') {
      h.add(sphere(0.09, X.tissuSombre, 0, 1.47, s * 0.29));
    } else {
      const ep = maille(new THREE.SphereGeometry(0.11 * lourd, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), X.plaques, 0, 1.45, s * 0.3);
      ep.rotation.x = s * 0.5; h.add(ep);
    }
  }

  // Bras armé (pivot de l'épaule, côté +z) et arme en main.
  const bras = new THREE.Group();
  bras.position.set(0.02, 1.45, 0.3);
  bras.rotation.z = 0.22; // au repos, un peu en avant (l'abordage l'anime)
  bras.add(capsule(0.07, 0.2, X.tissu, 0, -0.15, 0));
  bras.add(sphere(0.065, X.caoutchouc, 0, -0.3, 0));
  bras.add(capsule(0.062, 0.2, X.tissu, 0, -0.44, 0));
  bras.add(cylindre(0.072, 0.066, 0.06, X.sangle, 0, -0.53, 0));                      // manchette
  bras.add(boite(0.11, 0.1, 0.11, X.caoutchouc, 0.01, -0.61, 0));                    // gant
  if (A.armure !== 'combinaison') bras.add(coque(0.075, 0.16, 2.4, X.plaques, -0.44, 0.08));
  if (A.armure === 'exo') bras.add(cylindre(0.018, 0.018, 0.42, X.acier, -0.06, -0.3, 0.06, 8));
  const a = arme(A, X);
  a.position.set(0.04, -0.62, 0);
  a.rotation.z = -Math.PI / 2;
  bras.add(a);
  h.add(bras);
  if (A.arme === 'decoupeuse') h.add(tuyau([[-0.3, 1.12, 0.12], [-0.1, 0.95, 0.3], [0.1, 1.0, 0.33]], 0.014, X.caoutchouc));

  // Autre bras, légèrement plié, outil selon l'équipement.
  const autre = new THREE.Group();
  autre.position.set(0.02, 1.45, -0.3);
  autre.rotation.z = 0.35;
  autre.add(capsule(0.07, 0.2, X.tissu, 0, -0.15, 0));
  autre.add(sphere(0.065, X.caoutchouc, 0, -0.3, 0));
  const avant = new THREE.Group();
  avant.position.y = -0.3; avant.rotation.z = 0.55;
  avant.add(capsule(0.062, 0.2, X.tissu, 0, -0.14, 0));
  avant.add(cylindre(0.072, 0.066, 0.06, X.sangle, 0, -0.23, 0));
  avant.add(boite(0.11, 0.1, 0.11, X.caoutchouc, 0.01, -0.31, 0));
  if (A.outil === 'scanner') {
    avant.add(boite(0.08, 0.14, 0.1, X.sombre, 0.0, -0.14, -0.04));
    avant.add(boite(0.01, 0.09, 0.07, X.vert, 0.045, -0.14, -0.04));
  }
  if (A.armure !== 'combinaison') avant.add(coque(0.075, 0.16, 2.4, X.plaques, -0.14, 0.08));
  autre.add(avant);
  h.add(autre);
  if (A.outil === 'pince') {
    const p = boite(0.035, 0.75, 0.035, X.plaques, -0.4, 1.25, 0.12);
    p.rotation.x = 0.55; h.add(p);
    const bec = boite(0.035, 0.1, 0.035, X.acier, -0.4, 1.6, 0.32); bec.rotation.x = -0.6; h.add(bec);
  } else if (A.outil === 'multitesteur') {
    h.add(boite(0.07, 0.1, 0.05, X.sombre, 0.07, 0.94, -0.21));
    h.add(boite(0.005, 0.05, 0.035, X.vert, 0.105, 0.95, -0.21));
    h.add(tuyau([[0.07, 0.99, -0.21], [0.12, 1.02, -0.16], [0.16, 0.98, -0.12]], 0.007, X.cuivre));
  } else if (A.outil === 'foreuse') {
    const f = new THREE.Group();
    f.position.set(0.04, 0.72, -0.21);
    f.add(boite(0.16, 0.08, 0.06, X.plaques, 0, 0, 0));
    f.add(maille(new THREE.ConeGeometry(0.03, 0.14, 10), X.acier, 0, -0.1, 0));
    h.add(f);
  }

  // Casque : coque, visière ambrée bombée, oreillettes, crête, antenne.
  const tete = new THREE.Group();
  tete.position.set(0.02, 1.7, 0);
  // Coque allongée d'avant en arrière ; visière bombée qui en entoure l'avant (centrée sur +x),
  // cadre sombre en haut et en bas, mentonnière.
  const forme = new THREE.Group();
  forme.scale.set(1.1, 1.04, 0.94);
  tete.add(forme);
  forme.add(sphere(0.155, X.casque, 0, 0, 0));
  const L = Math.PI * 0.8;
  forme.add(maille(new THREE.SphereGeometry(0.161, 40, 16, Math.PI - L / 2, L, Math.PI * 0.33, Math.PI * 0.27), X.visiere));
  for (const [t0, dt] of [[0.31, 0.03], [0.6, 0.035]]) {
    forme.add(maille(new THREE.SphereGeometry(0.165, 40, 4, Math.PI - L / 2 - 0.08, L + 0.16, Math.PI * t0, Math.PI * dt), X.sombre));
  }
  const menton = maille(new THREE.CylinderGeometry(0.11, 0.09, 0.08, 18, 1, false, Math.PI / 2 - 1.1, 2.2), X.casque, 0.025, -0.12, 0);
  tete.add(menton);
  for (const s of [-1, 1]) {
    const o = cylindre(0.05, 0.055, 0.04, X.sombre, -0.01, -0.01, s * 0.165, 16); o.rotation.x = Math.PI / 2; tete.add(o);
    const v = cylindre(0.02, 0.02, 0.02, X.cuivre, -0.01, -0.01, s * 0.19, 10); v.rotation.x = Math.PI / 2; tete.add(v);
  }
  tete.add(boite(0.22, 0.03, 0.04, X.sombre, -0.03, 0.17, 0));                       // crête
  tete.add(cylindre(0.006, 0.006, 0.22, X.acier, -0.09, 0.22, -0.1, 6));               // antenne
  tete.add(sphere(0.012, X.ambreFaible, -0.09, 0.33, -0.1));
  tete.add(boite(0.05, 0.04, 0.09, X.sombre, 0.125, -0.13, 0));                         // respirateur
  for (let k = 0; k < 3; k++) tete.add(boite(0.005, 0.008, 0.07, X.caoutchouc, 0.152, -0.142 + k * 0.012, 0));
  h.add(tete);

  // Lampe d'épaule (côté du bras armé), selon la lampe équipée.
  const lampe = new THREE.Group();
  lampe.position.set(0.0, 1.56, 0.29);
  let lentille;
  if (A.lampe === 'phare') {
    lampe.add(cylindre(0.012, 0.012, 0.16, X.acier, -0.02, 0.06, 0, 8));
    const corpsL = cylindre(0.07, 0.085, 0.16, X.plaques, 0.03, 0.15, 0, 18); corpsL.rotation.z = Math.PI / 2; lampe.add(corpsL);
    for (let k = 0; k < 3; k++) { const b = cylindre(0.09, 0.09, 0.012, X.sombre, -0.02 + k * 0.04, 0.15, 0, 18); b.rotation.z = Math.PI / 2; lampe.add(b); }
    lentille = cylindre(0.065, 0.065, 0.01, X.lentille, 0.115, 0.15, 0, 18);
  } else if (A.lampe === 'projecteur') {
    lampe.add(boite(0.12, 0.08, 0.1, X.sombre, 0.02, 0.06, 0));
    for (let k = 0; k < 3; k++) lampe.add(boite(0.008, 0.07, 0.1, X.acier, 0.085, 0.06 - 0.025 + k * 0.025, 0));
    lentille = boite(0.006, 0.07, 0.085, X.lentille, 0.08, 0.06, 0);
  } else if (A.lampe === 'torche') {
    const c = cylindre(0.035, 0.045, 0.16, X.sombre, 0.04, 0.06, 0, 40); c.rotation.z = Math.PI / 2; lampe.add(c);
    lentille = cylindre(0.04, 0.04, 0.008, X.lentille, 0.123, 0.06, 0, 40);
  } else {
    const c = cylindre(0.03, 0.035, 0.09, X.sombre, 0.03, 0.05, 0, 40); c.rotation.z = Math.PI / 2; lampe.add(c);
    lentille = cylindre(0.028, 0.028, 0.008, X.lentille, 0.078, 0.05, 0, 40);
  }
  lentille.rotation.z = Math.PI / 2;
  lampe.add(lentille);
  lampe.add(boite(0.05, 0.02, 0.06, X.sangle, -0.01, 0.0, 0));
  h.add(lampe);

  h.userData = { tete, jambeG, jambeD, bras, lampe: lentille, hauteur: 1.85, apparence: A };
  return h;
}

// --- Portrait ---------------------------------------------------------------------------------
const photos = new Map(); // `${clé d'apparence}|${l}x${h}` -> canvas
const modeles = new Map(); // clé d'apparence -> Group

function fondPortrait(x, l, h) {
  const f = x.createRadialGradient(l * 0.55, h * 0.32, 2, l * 0.5, h * 0.45, h * 0.95);
  f.addColorStop(0, '#3a240f'); f.addColorStop(0.45, '#140c06'); f.addColorStop(1, '#030303');
  x.fillStyle = f; x.fillRect(0, 0, l, h);
}

function portrait2D(x, l, h) {
  // Sans WebGL : casque sombre et visière ambrée, rien de plus.
  x.fillStyle = '#2b3136'; x.beginPath(); x.ellipse(l * 0.5, h * 0.45, l * 0.28, h * 0.3, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#ffb347'; x.fillRect(l * 0.3, h * 0.38, l * 0.4, h * 0.1);
  x.fillStyle = '#1a1d20'; x.fillRect(l * 0.1, h * 0.8, l * 0.8, h * 0.2);
}

export function dessinerPortrait(canvas, equipement, { fond = true } = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const l = Math.max(32, Math.round((canvas.clientWidth || Number(canvas.getAttribute('width')) || 120) * dpr));
  const h = Math.max(32, Math.round((canvas.clientHeight || Number(canvas.getAttribute('height')) || 150) * dpr));
  if (canvas.width !== l) canvas.width = l;
  if (canvas.height !== h) canvas.height = h;
  const x = canvas.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  if (fond) fondPortrait(x, l, h); else x.clearRect(0, 0, l, h);
  if (!studioDisponible()) { if (fond) portrait2D(x, l, h); return; }
  const A = apparence(equipement);
  const cle = `${A.armure}.${A.arme}.${A.outil}.${A.lampe}`;
  const cleP = `${cle}|${l}x${h}`;
  let photo = photos.get(cleP);
  if (!photo) {
    let m = modeles.get(cle);
    if (!m) { m = creerModeleHeros(equipement); modeles.set(cle, m); }
    const aspect = l / h;
    // Buste de trois quarts : casque et épaules, la lampe d'épaule dans le champ.
    // Cadre étroit (console) : on garde la largeur du champ, le buste descend un peu.
    const fov = aspect > 1 ? 34 : aspect >= 0.72 ? 40 : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) * 0.72 / aspect));
    const camera = { position: [1.05, 1.78, 0.62 + (aspect > 1 ? 0.2 : 0)], cible: [0, 1.56 - (aspect < 0.72 ? 0.06 : 0), 0.04], fov };
    photo = photographier(THREE, m, { largeur: l, hauteur: h, lumieres: 'portrait', exposition: 1.05, camera });
    if (photos.size > 24) photos.clear();
    photos.set(cleP, photo);
  }
  x.drawImage(photo, 0, 0);
  if (!fond) return;
  // Vignette sombre sur les bords, comme un écran de console.
  const v = x.createRadialGradient(l / 2, h / 2, Math.min(l, h) * 0.35, l / 2, h / 2, Math.max(l, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.65)');
  x.fillStyle = v; x.fillRect(0, 0, l, h);
}

// --- Portrait vivant (console de l'expédition) ------------------------------------------------
// La gueule de Kael en gros plan (src/visages.js) : il respire, cligne, regarde ses écrans, parle
// dans son micro, encaisse les coups. Des photos prises une à une sans bloquer le jeu, puis
// rejouées (un simple collage d'image, dix fois par seconde).
const CADENCE_PORTRAIT = 95;
const boucles = new Map(); // clé -> { calme: [canvas], parle: [...], douleur: [...] }
const pause = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const POSES = {
  // Une boucle de 4,5 s : regard vers la carte, retour, clin d'œil, coup d'œil aux écrans du bas.
  calme: Array.from({ length: 48 }, (_, i) => {
    const t = i / 48, g = pause(t, 0.12, 0.17) - pause(t, 0.36, 0.41), bas = pause(t, 0.62, 0.66) - pause(t, 0.82, 0.86), s = Math.sin(t * Math.PI * 4);
    const cil = [4, 20, 21, 34].includes(i) ? 0.95 : [5, 22, 33, 35].includes(i) ? 0.4 : 0;
    return { regardX: -0.36 * g + 0.2 * bas, regardY: 0.26 * bas, teteY: -0.2 * g + 0.08 * bas, teteX: 0.05 * bas + s * 0.008, teteZ: 0.03 * g, souffle: s, paupieres: cil, sourcilsBas: 0.45 + 0.25 * bas, serre: 0.25 * g, plisse: 0.15 * bas };
  }),
  parle: [[0.1, 0, 0.3], [0.42, 0.1, 0.4], [0.2, 0.7, 0], [0.5, 0, 0.2], [0.08, 0.2, 0.1], [0.3, 0.55, 0], [0.36, 0, 0.7], [0.14, 0, 0]].map(([bouche, levres, large], i) => ({ bouche, levres, large, sourcilsBas: 0.7 - (i % 3) * 0.25, teteX: 0.02 + (i % 2) * 0.02, teteY: 0.05 - (i % 4) * 0.02, regardX: 0.06, paupieres: i === 4 ? 0.9 : 0 })),
  douleur: [[1, -0.3, 0.12], [0.8, -0.2, 0.09], [0.45, -0.1, 0.05], [0.2, -0.04, 0.02]].map(([f, y, z]) => ({ grimace: f, plisse: f, sourcilsBas: 0.5 + 0.5 * f, large: 0.75 * f, bouche: 0.26 * f, teteY: y, teteZ: z, teteX: 0.06 * f, alerte: f })),
};
const ORDRE = ['calme', 'douleur', 'parle'];
let reaction = null; // { nom, fin } : partagé, il n'y a qu'un Kael à l'écran
// nom : 'parle' (duree en ms) ou 'douleur'. Sans effet si le portrait n'est pas affiché.
export function reagir(nom, duree = 380) {
  const t = performance.now();
  if (reaction && reaction.nom === 'douleur' && nom !== 'douleur' && reaction.fin > t) return;
  reaction = { nom, debut: t, fin: t + duree };
}
export async function photographierVisage(visage, l, h, pose, zoom = 1) {
  const V = await import('./visages.js');
  return tirerVisage(V, visage, l, h, pose, zoom);
}
function tirerVisage(V, visage, l, h, pose, zoom = 1) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; const q = c.getContext('2d'), camera = { ...V.CAMERA }, aspect = l / h;
  // On garde la largeur du visage quand le cadre est étroit.
  const demi = Math.tan(THREE.MathUtils.degToRad(V.CAMERA.fov / 2)) / zoom * Math.max(1, 0.72 / aspect); camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(demi));
  const e = h < 700 ? 2 : 1.5;
  visage.poser(pose); visage.relief(h * e / (2 * Math.hypot(...camera.position) * demi));
  V.fondPasserelle(q, l, h, pose.alerte || 0);
  q.imageSmoothingQuality = 'high';
  q.drawImage(photographier(THREE, visage.groupe, { largeur: Math.round(l * e), hauteur: Math.round(h * e), lumieres: 'passerelle', exposition: 1.15, camera }), 0, 0, l, h);
  const v = q.createRadialGradient(l / 2, h * 0.45, Math.min(l, h) * 0.45, l / 2, h / 2, Math.max(l, h) * 0.78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); q.fillStyle = v; q.fillRect(0, 0, l, h);
  if (pose.alerte) { q.fillStyle = `rgba(190,30,15,${0.16 * pose.alerte})`; q.fillRect(0, 0, l, h); }
  return c;
}
// Un visage posé (fiche du héros, survivants) ; repli : le portrait en combinaison, ou rien pour un autre que Kael.
export function dessinerVisage(canvas, equipement, nom = 'kael') {
  const repli = () => { if (nom === 'kael') dessinerPortrait(canvas, equipement); else canvas.remove(); };
  if (!studioDisponible()) { repli(); return; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2), l = Math.max(32, Math.round((canvas.clientWidth || canvas.width) * dpr)), h = Math.max(32, Math.round((canvas.clientHeight || canvas.height) * dpr));
  const cle = `visage.${nom}|${l}x${h}`, coller = (p) => { if (canvas.width !== l) canvas.width = l; if (canvas.height !== h) canvas.height = h; canvas.getContext('2d').drawImage(p, 0, 0); };
  if (photos.has(cle)) { coller(photos.get(cle)); return; }
  import('./visages.js').then((V) => V.chargerVisage(nom).then((v) => { const p = tirerVisage(V, v, l, h, { sourcilsBas: 0.5, teteY: 0.08, regardX: 0.05 }); photos.set(cle, p); coller(p); v.liberer(); })).catch(repli);
}
export function animerPortrait(canvas, equipement) {
  arreterPortrait(canvas);
  if (!studioDisponible() || !canvas.clientWidth) { dessinerPortrait(canvas, equipement); return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { dessinerVisage(canvas, equipement); return; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2), l = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr), cle = `${l}x${h}`;
  let B = boucles.get(cle);
  if (!B) { boucles.clear(); B = { calme: [], parle: [], douleur: [] }; boucles.set(cle, B); }
  const x = canvas.getContext('2d'), etat = { minuterie: 0 };
  let V = null, visage = null, k = 0;
  if (!B.calme.length) import('./visages.js').then((m) => { if (B.calme.length || !canvas.isConnected) return; canvas.width = l; canvas.height = h; m.fondPasserelle(canvas.getContext('2d'), l, h); }, () => {}); // l'écran s'allume avant le visage
  const faits = () => ORDRE.every((n) => B[n].length >= POSES[n].length);
  if (!faits()) import('./visages.js').then((m) => m.chargerVisage('kael').then((v) => { V = m; visage = v; })).catch(() => { arreterPortrait(canvas); dessinerPortrait(canvas, equipement); });
  const pas = () => {
    if (!canvas.isConnected) { arreterPortrait(canvas); return; }
    if (!canvas.offsetParent) return; // console cachée
    if (visage) {
      const nom = ORDRE.find((n) => B[n].length < POSES[n].length);
      if (nom) B[nom].push(tirerVisage(V, visage, l, h, POSES[nom][B[nom].length], 1.16)); else { visage.liberer(); visage = null; }
    }
    if (!B.calme.length) return;
    if (canvas.width !== l || canvas.height !== h) { canvas.width = l; canvas.height = h; }
    const t = performance.now(); let im;
    if (reaction && t < reaction.fin && B[reaction.nom].length === POSES[reaction.nom].length) { const L = B[reaction.nom]; im = reaction.nom === 'douleur' ? L[Math.min(L.length - 1, Math.floor((t - reaction.debut) / 95))] : L[Math.floor(Math.random() * L.length)]; } else { k = (k + 1) % B.calme.length; im = B.calme[k]; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(im, 0, 0); canvas.dataset.visage = visage ? 'pose' : 'pret';
  };
  etat.minuterie = setInterval(pas, CADENCE_PORTRAIT);
  animations.set(canvas, etat);
}
const animations = new WeakMap();
export function arreterPortrait(canvas) { const e = animations.get(canvas); if (e) { clearInterval(e.minuterie); animations.delete(canvas); } }
