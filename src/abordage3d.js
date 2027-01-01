// Rendu 3D de l'abordage (E5) : l'épave vue en coupe, façon maison de poupée, avec Three.js.
//
// const r = creerRenduAbordage(THREE, { canvas, calque, mergeGeometries, creerModeleHeros })
//   calque : élément DOM posé sur le canvas (barres de vie, chiffres de dégâts, yeux).
//   creerModeleHeros (facultatif, contrat EV) : modèle du héros ; sinon silhouette provisoire.
// r.charger(epave, ab, { contamination, equipement }) construit la scène (une fois par abordage).
// r.dimensionner() suit la taille du canvas ; r.dessiner(dt, t, { survol, moinsAnim, libre })
//   dessine une image (libre = { h, b } : bandes du haut et du bas couvertes par l'interface).
// r.versMonde(clientX, clientY) -> { x, pont } (point visé dans l'épave) ; r.versEcran(x, y, h).
// Effets : r.tir(de, vers, genre), r.chiffre(x, y, n, genre), r.mort(e), r.ouvert(objet, genre).
// r.zoomer(f) : rapproche ou éloigne la caméra (molette) ; r.detruire().
//
// Coordonnées : x (m) le long des ponts ; le pont d occupe en hauteur [-(d+1)·PONT, -d·PONT] ;
// z = 0 est la face ouverte de la coupe, la paroi du fond est à z = -PROF.
// Obscurité : un voile sombre (parois à peine visibles) devant chaque salle (opaque tant que le héros n'y est pas entré,
// à demi une fois visitée, ôté là où il se trouve) ; la lampe du héros (lumière ponctuelle) et
// la lampe de la salle (une seconde lumière, qui suit la salle du héros) l'éclairent.
// Dans le noir, on devine les yeux rouges des ennemis. Les parois, sols, coque et tuyaux fixes
// sont fusionnés par matériau (peu d'appels de dessin) ; rien n'est créé à chaque image. Le
// relief des plaques est peint dans les textures (biseaux, rivets, ombres) : pas de carte de
// relief, trop coûteuse quand l'écran entier est couvert de parois.

import { tirer } from './pellicule.js';
import { CASE, PONT, LAMPE, ORGANIQUE } from '../data/abordage.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';
import { creerAlea, deriver } from './alea.js';
import { surveillerContexte } from './contexte3d.js';

const PROF = 3;          // profondeur d'une salle
const DALLE = 0.32;      // épaisseur du plancher entre deux ponts
const TEINTES = {
  sas: 0x8a9aa4, couloir: 0x7d858a, echelle: 0x7d858a, ascenseur: 0x7d858a,
  quartiers: 0xa89a88, soute: 0x9a8f80, machines: 0x7f8a8f, infirmerie: 0xa9b3b1,
  passerelle: 0x8597a8, laboratoire: 0x8fa59a, reserve: 0x948a7c,
};

// --- Textures peintes en code --------------------------------------------------------------
function toile(l, h, peindre) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  peindre(c.getContext('2d'), l, h);
  return c;
}
function bruit(x, l, h, a, n, alpha) {
  for (let k = 0; k < n; k++) {
    const v = Math.floor(a() * 255);
    x.fillStyle = `rgba(${v},${v},${v},${alpha * a()})`;
    x.fillRect(a() * l, a() * h, 1 + a() * 3, 1 + a() * 3);
  }
}
function coulures(x, l, h, a, n, couleur) {
  for (let k = 0; k < n; k++) {
    const px = a() * l, py = a() * h * 0.6, long = 20 + a() * h * 0.5, larg = 2 + a() * 6;
    const g = x.createLinearGradient(0, py, 0, py + long);
    g.addColorStop(0, couleur.replace('A', (0.35 + a() * 0.3).toFixed(2)));
    g.addColorStop(1, couleur.replace('A', '0'));
    x.fillStyle = g;
    x.fillRect(px, py, larg, long);
  }
}
function rivets(x, x0, y0, x1, y1, pas) {
  for (let px = x0; px <= x1; px += pas) for (const py of [y0, y1]) {
    x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.arc(px + 1, py + 1, 2.4, 0, 6.3); x.fill();
    x.fillStyle = 'rgba(210,215,215,.5)'; x.beginPath(); x.arc(px, py, 2, 0, 6.3); x.fill();
  }
}
function texParoi() {
  const a = creerAlea(91);
  return toile(512, 256, (x, l, h) => {
    x.fillStyle = '#3a3f42'; x.fillRect(0, 0, l, h);
    bruit(x, l, h, a, 2600, 0.12);
    // Grandes plaques biseautées.
    for (let i = 0; i < 4; i++) {
      const px = i * 128 + 6, py = 10, pl = 116, ph = 150;
      x.fillStyle = `rgb(${54 + i % 2 * 6},${59 + i % 2 * 6},${62 + i % 2 * 5})`; x.fillRect(px, py, pl, ph);
      x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(px, py, pl, 3); x.fillRect(px, py, 3, ph);
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(px, py + ph - 3, pl, 3); x.fillRect(px + pl - 3, py, 3, ph);
      rivets(x, px + 8, py + 8, px + pl - 8, py + ph - 8, 25);
    }
    // Bande basse (plinthe) et conduites.
    x.fillStyle = '#26292b'; x.fillRect(0, 172, l, 84);
    for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(i * 64 + 4, 180, 56, 6); }
    x.fillStyle = '#5a3a26'; x.fillRect(0, 168, l, 6);
    for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#1c1d1e' : '#8a5a22'; x.fillRect(i * 32, 236, 32, 10); }
    coulures(x, l, h, a, 26, 'rgba(120,58,24,A)');
    coulures(x, l, h, a, 12, 'rgba(10,10,10,A)');
    bruit(x, l, h, a, 900, 0.08);
  });
}
function texSol() {
  const a = creerAlea(92);
  return toile(256, 64, (x, l, h) => {
    x.fillStyle = '#2b2d2e'; x.fillRect(0, 0, l, h);
    for (let i = 0; i < l; i += 8) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(i, 0, 3, h); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(i + 3, 0, 1, h); }
    x.fillStyle = '#8a5a22'; x.fillRect(0, 0, l, 5);
    bruit(x, l, h, a, 500, 0.15);
    coulures(x, l, h, a, 6, 'rgba(110,50,20,A)');
  });
}
function texCoque() {
  const a = creerAlea(93);
  return toile(256, 256, (x, l, h) => {
    x.fillStyle = '#1e2224'; x.fillRect(0, 0, l, h);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
      const px = i * 128 + (j % 2) * 64 - 64, py = j * 64;
      x.fillStyle = `rgb(${34 + a() * 10},${38 + a() * 10},${41 + a() * 10})`; x.fillRect(px + 2, py + 2, 124, 60);
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(px + 2, py + 2, 124, 2);
      x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(px + 2, py + 60, 124, 2);
      rivets(x, px + 8, py + 8, px + 120, py + 56, 28);
    }
    coulures(x, l, h, a, 16, 'rgba(130,60,22,A)');
    bruit(x, l, h, a, 1200, 0.1);
  });
}
function texCaisse() {
  const a = creerAlea(94);
  return toile(128, 128, (x, l, h) => {
    x.fillStyle = '#6b4224'; x.fillRect(0, 0, l, h);
    x.fillStyle = '#4a2c18'; x.fillRect(0, 0, l, 10); x.fillRect(0, h - 10, l, 10); x.fillRect(0, 0, 10, h); x.fillRect(l - 10, 0, 10, h);
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#1b1b1b' : '#d39a2c'; x.beginPath(); x.moveTo(18 + i * 16, 40); x.lineTo(34 + i * 16, 40); x.lineTo(26 + i * 16, 56); x.lineTo(10 + i * 16, 56); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(20, 70, 88, 30);
    x.fillStyle = 'rgba(230,220,190,.55)'; x.font = 'bold 20px sans-serif'; x.fillText('R-07', 36, 93);
    bruit(x, l, h, a, 600, 0.2);
    rivets(x, 6, 6, 122, 122, 116);
  });
}

// --- Modèles ------------------------------------------------------------------------------
function modeleProvisoire(THREE) {
  const g = new THREE.Group();
  const combi = new THREE.MeshStandardMaterial({ color: 0x5a5f58, roughness: 0.8, metalness: 0.2 });
  const plaque = new THREE.MeshStandardMaterial({ color: 0x8a4e2a, roughness: 0.6, metalness: 0.4 });
  const sombre = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.7, metalness: 0.5 });
  const visiere = new THREE.MeshStandardMaterial({ color: 0x302010, emissive: 0xffb347, emissiveIntensity: 1.4 });
  const boite = (l, h, p, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m); b.position.set(x, y, z); return b; };
  const jambeG = new THREE.Group(), jambeD = new THREE.Group();
  jambeG.add(boite(0.22, 0.85, 0.24, combi, 0, -0.42, 0)); jambeG.add(boite(0.26, 0.16, 0.34, sombre, 0.03, -0.86, 0));
  jambeD.add(boite(0.22, 0.85, 0.24, combi, 0, -0.42, 0)); jambeD.add(boite(0.26, 0.16, 0.34, sombre, 0.03, -0.86, 0));
  jambeG.position.set(0, 0.92, 0.13); jambeD.position.set(0, 0.92, -0.13);
  g.add(jambeG, jambeD);
  g.add(boite(0.36, 0.62, 0.5, combi, 0, 1.22, 0));
  g.add(boite(0.4, 0.34, 0.54, plaque, 0.02, 1.35, 0));
  g.add(boite(0.3, 0.5, 0.42, sombre, -0.3, 1.25, 0)); // sac
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), sombre); tete.position.set(0, 1.68, 0); g.add(tete);
  g.add(boite(0.08, 0.1, 0.24, visiere, 0.15, 1.69, 0));
  const lampe = boite(0.12, 0.12, 0.12, visiere, 0.16, 1.5, 0.27); g.add(lampe);
  const bras = new THREE.Group();
  bras.add(boite(0.16, 0.5, 0.16, combi, 0, -0.22, 0));
  bras.add(boite(0.62, 0.11, 0.11, sombre, 0.28, -0.42, 0)); // arme
  bras.position.set(0.05, 1.45, 0.3);
  g.add(bras);
  g.userData = { jambeG, jambeD, bras, hauteur: 1.85 };
  return g;
}
function modeleEnnemi(THREE, type, mats, fondre = null) {
  const g = new THREE.Group();
  // EG : petites pièces d'une même matière fondues en un seul maillage (un appel de dessin
  // par matière au lieu d'un par pièce ; place pour le faisceau de la lampe du héros).
  const fondreParMatiere = () => {
    if (!fondre) return;
    const parMat = new Map();
    for (const m of [...g.children]) {
      if (!m.isMesh || m === g.children[0]) continue;
      m.updateMatrix(); const geo = m.geometry.clone().applyMatrix4(m.matrix);
      if (!parMat.has(m.material)) parMat.set(m.material, []);
      parMat.get(m.material).push(geo); g.remove(m); m.geometry.dispose();
    }
    for (const [mat, geos] of parMat) { g.add(new THREE.Mesh(fondre(geos, false), mat)); for (const x of geos) x.dispose(); }
  };
  if (type === 'rejeton') {
    const corps = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 9), mats.chair);
    corps.scale.set(1.3, 0.75, 0.9); corps.position.y = 0.3; g.add(corps);
    g.scale.setScalar(1.45);
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 5), mats.os);
      p.position.set(-0.25 + k * 0.15, 0.55, 0); p.rotation.z = 0.5 - k * 0.2; g.add(p);
    }
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.42, 4), mats.chairSombre);
      p.position.set(-0.25 + (k % 2) * 0.5, 0.14, k < 2 ? 0.22 : -0.22); p.rotation.z = (k % 2 ? -1 : 1) * 0.7; g.add(p);
    }
    const yeux = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), mats.oeil); yeux.position.set(0.42, 0.36, 0.1); g.add(yeux);
    const yeux2 = yeux.clone(); yeux2.position.z = -0.1; g.add(yeux2);
    fondreParMatiere();
    g.userData.hauteur = 0.7;
  } else if (type === 'carcasse') {
    const torse = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.48), mats.peau);
    torse.position.set(0.08, 1.15, 0); torse.rotation.z = -0.35; g.add(torse);
    const lambeaux = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.52), mats.tenue);
    lambeaux.position.set(0.05, 0.95, 0); lambeaux.rotation.z = -0.3; g.add(lambeaux);
    const tete = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mats.peau); tete.position.set(0.32, 1.55, 0); g.add(tete);
    for (const z of [0.07, -0.07]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), mats.oeil); o.position.set(0.46, 1.58, z); g.add(o); }
    for (const z of [0.16, -0.16]) {
      const j = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.2), mats.tenue); j.position.set(0, 0.42, z); g.add(j);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.14), mats.peau); b.position.set(0.32, 0.98, z * 2); b.rotation.z = 0.5; g.add(b);
    }
    g.userData.hauteur = 1.75;
  } else {
    const corps = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), mats.metal); corps.position.y = 1.35; g.add(corps);
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 20), mats.rouille); anneau.position.y = 1.35; anneau.rotation.x = 1.3; g.add(anneau);
    const oeil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mats.oeil); oeil.position.set(0.27, 1.37, 0); g.add(oeil);
    const canon = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.07), mats.metalSombre); canon.position.set(0.3, 1.18, 0); g.add(canon);
    g.userData.anneau = anneau;
    g.userData.hauteur = 1.7;
  }
  return g;
}

export function creerRenduAbordage(THREE, { canvas, calque, mergeGeometries, creerModeleHeros = null }) {
  // Comme l'exploration : sans multi-échantillonnage, au plus 1,5 pixel de rendu par pixel CSS ;
  // r.alleger(part) baisse la définition si l'appareil peine (ecranAbordage.js, fluidite.js).
  tirer(THREE);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  surveillerContexte(canvas);
  const densiteMax = Math.min(window.devicePixelRatio || 1, 1.5);
  let densite = densiteMax;
  renderer.setPixelRatio(densite);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040507);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 400);
  const jetables = [];
  const garder = (o) => { jetables.push(o); return o; };
  const tex = (c, rx = 1, ry = 1) => {
    const t = garder(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return t;
  };
  const cParoi = texParoi(), cSol = texSol(), cCoque = texCoque(), cCaisse = texCaisse();
  const tParoi = tex(cParoi), tSol = tex(cSol), tCoque = tex(cCoque), tCaisse = tex(cCaisse);
  const mats = {
    sol: garder(new THREE.MeshStandardMaterial({ map: tSol, roughness: 0.75, metalness: 0.55 })),
    coque: garder(new THREE.MeshStandardMaterial({ map: tCoque, roughness: 0.7, metalness: 0.6 })),
    cadre: garder(new THREE.MeshStandardMaterial({ color: 0x3b4044, roughness: 0.55, metalness: 0.7 })),
    rouille: garder(new THREE.MeshStandardMaterial({ color: 0xc8642c, roughness: 0.55, metalness: 0.5 })),
    tuyau: garder(new THREE.MeshStandardMaterial({ color: 0x5a5148, roughness: 0.45, metalness: 0.8 })),
    caisse: garder(new THREE.MeshStandardMaterial({ map: tCaisse, roughness: 0.7, metalness: 0.35 })),
    console: garder(new THREE.MeshStandardMaterial({ color: 0x2a3034, roughness: 0.5, metalness: 0.7 })),
    lampeEteinte: garder(new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.5 })),
    lampe: garder(new THREE.MeshStandardMaterial({ color: 0x3a2a12, emissive: 0xffb347, emissiveIntensity: 2.2 })),
    chair: garder(new THREE.MeshStandardMaterial({ color: 0x5a1b16, roughness: 0.45, metalness: 0.05, emissive: 0x2a0503 })),
    chairSombre: garder(new THREE.MeshStandardMaterial({ color: 0x2e0c0a, roughness: 0.6 })),
    os: garder(new THREE.MeshStandardMaterial({ color: 0xb8a58a, roughness: 0.6 })),
    peau: garder(new THREE.MeshStandardMaterial({ color: 0x6f7464, roughness: 0.85 })),
    tenue: garder(new THREE.MeshStandardMaterial({ color: 0x2f3330, roughness: 0.9 })),
    metal: garder(new THREE.MeshStandardMaterial({ color: 0x7d868c, roughness: 0.35, metalness: 0.85 })),
    metalSombre: garder(new THREE.MeshStandardMaterial({ color: 0x2b3034, roughness: 0.4, metalness: 0.8 })),
    oeil: garder(new THREE.MeshBasicMaterial({ color: 0xff3324 })),
    veine: garder(new THREE.MeshStandardMaterial({ color: 0x4a0d0b, roughness: 0.35, emissive: 0x3a0402, emissiveIntensity: 1 })),
  };
  const ecrans = {
    allume: garder(new THREE.MeshBasicMaterial({ color: 0x62e36c })),
    lu: garder(new THREE.MeshBasicMaterial({ color: 0x1d3a20 })),
  };

  scene.add(new THREE.AmbientLight(0x8090a0, 0.42));
  const ciel = new THREE.HemisphereLight(0x9fb0c0, 0x2a1a10, 0.45);
  // Lumière froide de l'étoile, de face et d'en haut : la coque et la charpente gardent leur
  // relief même dans les parties encore noires.
  const etoile = new THREE.DirectionalLight(0x9fb4d0, 1.1);
  etoile.position.set(-20, 30, 40);
  scene.add(ciel, etoile, etoile.target);
  const lampeHeros = new THREE.PointLight(0xffd99a, 26, 11, 1.4);
  const lampeSalle = new THREE.PointLight(0xffb347, 10, 12, 1.6);
  scene.add(lampeHeros, lampeSalle);
  // EG : contre-jour froid derrière le héros (sa silhouette se détache du fond sombre), et
  // faisceau visible de sa lampe : cône de lumière doux, poussière qui flotte dedans.
  const contreJour = new THREE.PointLight(0x7fb4ff, 7, 6, 1.6);
  scene.add(contreJour);
  const faisceau = new THREE.Group();
  const LONG_F = 7.5, uFaisceau = { uF: { value: 1 }, uT: { value: 0 } };
  {
    const geo = garder(new THREE.ConeGeometry(2.1, LONG_F, 28, 1, true));
    geo.translate(0, -LONG_F / 2, 0); geo.rotateZ(Math.PI / 2);
    const cone = new THREE.Mesh(geo, garder(new THREE.ShaderMaterial({
      uniforms: uFaisceau, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float vD;varying vec3 vN;varying vec3 vV;void main(){vD=position.x/7.5;vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
      fragmentShader: 'uniform float uF;varying float vD;varying vec3 vN;varying vec3 vV;void main(){float bord=pow(abs(dot(vN,vV)),1.6);float a=pow(1.-clamp(vD,0.,1.),1.8)*smoothstep(0.,.08,vD)*bord*.16*uF;gl_FragColor=vec4(vec3(1.,.85,.6)*a,1.);}',
    })));
    faisceau.add(cone);
    const n = 180, a = creerAlea(31), pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      const d = a() ** 0.7, r = 2.1 * d * Math.sqrt(a()), an = a() * Math.PI * 2;
      pos[k * 3] = d * LONG_F; pos[k * 3 + 1] = Math.cos(an) * r; pos[k * 3 + 2] = Math.sin(an) * r * 0.5;
    }
    const gp = garder(new THREE.BufferGeometry()); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const poussiere = new THREE.Points(gp, garder(new THREE.ShaderMaterial({
      uniforms: uFaisceau, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float uT;varying float vA;void main(){vec3 p=position;float s=p.x*13.7+p.y*7.1;p.y+=sin(uT*.35+s)*.18;p.z+=cos(uT*.27+s*1.3)*.12;p.x+=sin(uT*.2+s*.7)*.1;vA=pow(1.-clamp(p.x/7.5,0.,1.),1.4)*(.5+.5*sin(uT*1.3+s*3.));vec4 w=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(5./-w.z*(1.+fract(s)),1.,4.);gl_Position=projectionMatrix*w;}',
      fragmentShader: 'uniform float uF;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.2,1.,r))*vA*uF*.9;if(a<.01)discard;gl_FragColor=vec4(vec3(1.,.9,.7)*a,1.);}',
    })));
    faisceau.add(poussiere);
    faisceau.traverse((o) => { o.frustumCulled = false; o.renderOrder = 20; });
    scene.add(faisceau);
  }

  // Fond : étoiles lointaines derrière l'épave.
  {
    const a = creerAlea(7), n = 500, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { pos[k * 3] = (a() - 0.5) * 400; pos[k * 3 + 1] = (a() - 0.5) * 220 - 6; pos[k * 3 + 2] = -60 - a() * 40; }
    const geo = garder(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, garder(new THREE.PointsMaterial({ color: 0x9aa6b0, size: 0.35, sizeAttenuation: true }))));
  }

  const racine = new THREE.Group();
  scene.add(racine);
  let E = null, AB = null;
  let salles = [];       // par segment : { voile, opacite, lampe, vis }
  // Voile d'une salle encore inconnue : opaque et dessiné avant tout le reste, pour que le test
  // de profondeur épargne le calcul de la lumière derrière lui (rendu logiciel surtout).
  // Visitée ou en fondu : transparent, dessiné après l'intérieur.
  function poserVoile(sa) {
    const m = sa.voile.material;
    const opaque = sa.opacite > 0.96;
    m.opacity = sa.opacite; m.transparent = !opaque; m.depthWrite = opaque;
    sa.voile.renderOrder = opaque ? -1 : 5;
    sa.voile.visible = sa.opacite > 0.01;
  }
  // Ce qu'on devine d'une salle inconnue : des panneaux de paroi et le bas du mur, jamais ce qu'elle contient.
  const parois = garder(new THREE.CanvasTexture((() => {
    const c = document.createElement('canvas'), L = c.width = 512, H = c.height = 160, x = c.getContext('2d');
    const fond = x.createLinearGradient(0, 0, 0, H); fond.addColorStop(0, '#0b1013'); fond.addColorStop(0.55, '#1b2428'); fond.addColorStop(1, '#0d1214'); x.fillStyle = fond; x.fillRect(0, 0, L, H);
    for (let i = 0; i < 8; i++) { const g = i * 64; x.fillStyle = `rgba(150,175,185,${0.03 + (i * 5 % 4) * 0.014})`; x.fillRect(g + 3, 12, 58, 92); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(g, 0, 3, H); x.fillStyle = 'rgba(170,190,195,.14)'; x.fillRect(g + 3, 12, 1, 92); x.fillRect(g + 3, 12, 58, 1); }
    x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 108, L, 4); x.fillStyle = 'rgba(190,140,80,.16)'; x.fillRect(0, H - 8, L, 2);
    for (const [d, k] of [[0, 1], [L, -1]]) { const b = x.createLinearGradient(d, 0, d + k * 90, 0); b.addColorStop(0, 'rgba(0,0,0,.75)'); b.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = b; x.fillRect(Math.min(d, d + k * 90), 0, 90, H); }
    return c;
  })()));
  parois.colorSpace = THREE.SRGBColorSpace;
  let objets = new Map(); // id caisse/console -> mesh
  let modelesEnnemis = new Map();
  let heros = null, herosRef = null;
  let yeux = [];         // sprites des yeux dans le noir
  const largeurPx = { l: 1, h: 1 };
  let zoom = 1, camX = null;

  // --- Construction -------------------------------------------------------------------------
  const yPont = (d) => -(d + 1) * PONT;   // plancher du pont d
  function charger(epave, ab, { contamination = 0, equipement = null } = {}) {
    viderScene();
    E = epave; AB = ab;
    const statiques = new Map(); // matériau -> géométries
    const poser = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz);
      geo.translate(x, y, z);
      if (!statiques.has(mat)) statiques.set(mat, []);
      statiques.get(mat).push(geo);
    };
    const matsParoi = new Map();
    const paroi = (sorte) => {
      if (!matsParoi.has(sorte)) matsParoi.set(sorte, garder(new THREE.MeshStandardMaterial({ map: tParoi, color: TEINTES[sorte] || 0x888888, roughness: 0.7, metalness: 0.5 })));
      return matsParoi.get(sorte);
    };
    const orga = creerAlea(deriver(epave.graine, 60));
    const niveauOrga = contamination < ORGANIQUE.debut ? 0 : contamination < ORGANIQUE.fort ? 1 : 2;
    for (const s of epave.segments) {
      const L = s.x1 - s.x0, y0 = yPont(s.pont), H = PONT - DALLE;
      // Paroi du fond (texture répétée par case), sol, plafond.
      const gp = new THREE.PlaneGeometry(L, H);
      const uv = gp.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * (L / CASE));
      poser(gp, paroi(s.sorte), s.cx, y0 + DALLE + H / 2, -PROF);
      const gs = new THREE.BoxGeometry(L, DALLE, PROF + 0.2);
      const us = gs.attributes.uv; for (let k = 0; k < us.count; k++) us.setX(k, us.getX(k) * (L / CASE));
      poser(gs, mats.sol, s.cx, y0 + DALLE / 2, -PROF / 2 + 0.1);
      // Bord avant du plancher : bande rouille.
      poser(new THREE.BoxGeometry(L, 0.08, 0.06), mats.rouille, s.cx, y0 + DALLE - 0.04, 0.17);
      // Tuyaux au plafond, au fond.
      poser(new THREE.CylinderGeometry(0.09, 0.09, L, 8), mats.tuyau, s.cx, y0 + PONT - 0.25, -PROF + 0.25, 0, 0, Math.PI / 2);
      if (s.fouillable) poser(new THREE.CylinderGeometry(0.05, 0.05, L, 6), mats.rouille, s.cx, y0 + PONT - 0.45, -PROF + 0.18, 0, 0, Math.PI / 2);
      // Cloisons : cadre de porte à gauche de chaque segment (et à droite du dernier).
      const cloison = (x) => {
        poser(new THREE.BoxGeometry(0.34, H, 0.5), mats.cadre, x, y0 + DALLE + H / 2, -PROF + 0.25);
        poser(new THREE.BoxGeometry(0.34, 0.55, PROF), mats.cadre, x, y0 + PONT - 0.3, -PROF / 2);
        poser(new THREE.BoxGeometry(0.1, H - 0.55, 0.08), mats.rouille, x, y0 + DALLE + (H - 0.55) / 2, 0.02);
      };
      const voisinGauche = epave.parPont[s.pont].find((u) => u.c1 === s.c0);
      if (!voisinGauche || s.fouillable || voisinGauche.fouillable) cloison(s.x0);
      if (!epave.parPont[s.pont].find((u) => u.c0 === s.c1)) cloison(s.x1);
      // Puits : échelle (barreaux) ou ascenseur (cage, câbles, plateau).
      if (s.sorte === 'echelle' || s.sorte === 'ascenseur') {
        const haut = s.haut ? PONT : PONT - DALLE, bas = s.bas ? -DALLE : 0;
        if (s.sorte === 'echelle') {
          for (const dx of [-0.35, 0.35]) poser(new THREE.BoxGeometry(0.07, haut - bas, 0.07), mats.tuyau, s.cx + dx, y0 + DALLE + (haut + bas) / 2, -PROF + 0.6);
          for (let k = bas + 0.2; k < haut; k += 0.32) poser(new THREE.BoxGeometry(0.7, 0.05, 0.05), mats.tuyau, s.cx, y0 + DALLE + k, -PROF + 0.6);
        } else {
          for (const dx of [-1.6, 1.6]) for (const dz of [-PROF + 0.2, -0.3]) poser(new THREE.BoxGeometry(0.1, haut - bas, 0.1), mats.cadre, s.cx + dx, y0 + DALLE + (haut + bas) / 2, dz);
          for (const dx of [-0.4, 0.4]) poser(new THREE.CylinderGeometry(0.025, 0.025, haut - bas, 4), mats.tuyau, s.cx + dx, y0 + DALLE + (haut + bas) / 2, -1.5);
          poser(new THREE.BoxGeometry(3.4, 0.12, 2.6), mats.rouille, s.cx, y0 + DALLE + 0.06, -1.5);
        }
        // Trémie dans le plancher : un cadre rouille marque le passage.
        if (s.bas) poser(new THREE.BoxGeometry(1.4, 0.04, 0.1), mats.rouille, s.cx, y0 + DALLE + 0.01, 0.12);
      }
      if (s.sorte === 'sas') {
        poser(new THREE.TorusGeometry(1.05, 0.16, 8, 24), mats.cadre, s.cx, y0 + DALLE + 1.2, -PROF + 0.12);
        poser(new THREE.BoxGeometry(0.2, 2.1, 0.2), mats.rouille, s.x0 + 0.25, y0 + DALLE + 1.05, -0.4);
      }
      // Touches organiques (contamination) : chair sur les parois, veines.
      if (niveauOrga && s.fouillable && orga() < (niveauOrga === 1 ? 0.35 : 0.7)) {
        const n = niveauOrga === 1 ? 2 : 4;
        for (let k = 0; k < n; k++) {
          const g = new THREE.SphereGeometry(0.3 + orga() * 0.4, 8, 6); g.scale(1.4, 0.8, 0.35);
          poser(g, mats.veine, s.x0 + 0.6 + orga() * (L - 1.2), y0 + DALLE + 0.3 + orga() * (H - 0.6), -PROF + 0.08);
        }
        poser(new THREE.CylinderGeometry(0.04, 0.06, L * 0.8, 5), mats.veine, s.cx, y0 + DALLE + 0.5 + orga() * 1.4, -PROF + 0.1, 0, 0, Math.PI / 2 + (orga() - 0.5) * 0.5);
      }
    }
    // Coque : enveloppe derrière et autour des ponts, plus épaisse aux extrémités.
    const xMin = epave.colMin * CASE, xMax = epave.colMax * CASE;
    const yHaut = yPont(-1), yBas = yPont(epave.ponts - 1);
    const gc = new THREE.PlaneGeometry(xMax - xMin + 6, yHaut - yBas + 3);
    const uc = gc.attributes.uv; for (let k = 0; k < uc.count; k++) { uc.setX(k, uc.getX(k) * (xMax - xMin + 6) / 8); uc.setY(k, uc.getY(k) * (yHaut - yBas + 3) / 8); }
    poser(gc, mats.coque, (xMin + xMax) / 2, (yHaut + yBas) / 2, -PROF - 0.15);
    poser(new THREE.BoxGeometry(xMax - xMin + 4, 0.7, PROF + 0.6), mats.coque, (xMin + xMax) / 2, yHaut + 0.35, -PROF / 2);
    poser(new THREE.BoxGeometry(xMax - xMin + 4, 0.8, PROF + 0.6), mats.coque, (xMin + xMax) / 2, yBas - 0.4, -PROF / 2);
    for (let d = 0; d < epave.ponts; d++) {
      const liste = epave.parPont[d], y0 = yPont(d);
      const a0 = liste[0].x0, a1 = liste.at(-1).x1;
      // Pans de coque au-delà des ponts plus courts.
      if (a0 > xMin - 1) poser(new THREE.BoxGeometry(a0 - xMin + 2, PONT, PROF + 0.4), mats.coque, (xMin - 2 + a0) / 2, y0 + PONT / 2, -PROF / 2 - 0.2);
      if (a1 < xMax + 1) poser(new THREE.BoxGeometry(xMax + 2 - a1, PONT, PROF + 0.4), mats.coque, (a1 + xMax + 2) / 2, y0 + PONT / 2, -PROF / 2 - 0.2);
      poser(new THREE.BoxGeometry(0.5, PONT, PROF + 0.5), mats.cadre, a0 - 0.25, y0 + PONT / 2, -PROF / 2);
      poser(new THREE.BoxGeometry(0.5, PONT, PROF + 0.5), mats.cadre, a1 + 0.25, y0 + PONT / 2, -PROF / 2);
    }
    // Nez et poupe : formes en biseau.
    const nez = new THREE.CylinderGeometry(0, (yHaut - yBas) / 2 + 1.2, 5, 4, 1); nez.rotateZ(-Math.PI / 2); nez.rotateX(Math.PI / 4); nez.scale(1, 1, 0.45);
    poser(nez, mats.coque, xMax + 4.4, (yHaut + yBas) / 2, -PROF / 2);
    const poupe = new THREE.BoxGeometry(3, yHaut - yBas + 1.4, PROF + 0.8);
    poser(poupe, mats.coque, xMin - 3.4, (yHaut + yBas) / 2, -PROF / 2);
    for (const dy of [-1.6, 1.6]) {
      poser(new THREE.CylinderGeometry(0.9, 1.2, 1.4, 14), mats.cadre, xMin - 5.4, (yHaut + yBas) / 2 + dy, -PROF / 2, 0, 0, Math.PI / 2);
    }
    for (const [mat, geos] of statiques) {
      const g = garder(mergeGeometries(geos, false));
      for (const x of geos) x.dispose();
      const m = new THREE.Mesh(g, mat);
      racine.add(m);
    }

    // Objets dynamiques : lampes de salle, caisses, consoles, voiles.
    const geoCaisse = garder(new THREE.BoxGeometry(0.95, 0.8, 0.8));
    const geoCouvercle = garder(new THREE.BoxGeometry(1.0, 0.12, 0.85));
    const geoConsole = garder(new THREE.BoxGeometry(0.9, 1.1, 0.5));
    const geoEcran = garder(new THREE.PlaneGeometry(0.62, 0.38));
    const geoLampe = garder(new THREE.BoxGeometry(0.7, 0.1, 0.25));
    const geoVoile = garder(new THREE.PlaneGeometry(1, 1));
    salles = epave.segments.map((s) => {
      const y0 = yPont(s.pont), L = s.x1 - s.x0;
      const lampe = new THREE.Mesh(geoLampe, mats.lampeEteinte);
      lampe.position.set(s.cx, y0 + PONT - 0.12, -1.4);
      racine.add(lampe);
      const voile = new THREE.Mesh(geoVoile, new THREE.MeshBasicMaterial({ map: parois, transparent: true, opacity: 0.97, depthWrite: false }));
      jetables.push(voile.material);
      // Le voile couvre l'intérieur de la salle : planchers, cloisons et coque restent visibles.
      voile.scale.set(L - 0.3, PONT - DALLE, 1);
      voile.position.set(s.cx, y0 + DALLE + (PONT - DALLE) / 2, 0.3);
      voile.renderOrder = 5;
      racine.add(voile);
      for (const c of s.caisses) {
        const g = new THREE.Group();
        const corps = new THREE.Mesh(geoCaisse, mats.caisse); corps.position.y = 0.4; g.add(corps);
        const couv = new THREE.Mesh(geoCouvercle, mats.cadre); couv.position.y = 0.84; g.add(couv);
        g.position.set(c.x, y0 + DALLE, -1.9 + ((c.x * 7) % 1) * 0.5);
        g.rotation.y = (((c.x * 13) % 1) - 0.5) * 0.4;
        g.userData.couvercle = couv;
        racine.add(g);
        objets.set(c.id, g);
      }
      if (s.console) {
        const g = new THREE.Group();
        const corps = new THREE.Mesh(geoConsole, mats.console); corps.position.y = 0.55; g.add(corps);
        const ecran = new THREE.Mesh(geoEcran, ecrans.allume); ecran.position.set(0, 0.85, 0.26); ecran.rotation.x = -0.25; g.add(ecran);
        g.position.set(s.console.x, y0 + DALLE, -PROF + 0.35);
        g.userData.ecran = ecran;
        racine.add(g);
        objets.set(s.console.id, g);
      }
      return { s, voile, opacite: 0.97, lampe };
    });
    // Voiles posés tout de suite à leur valeur (reprise après un rechargement).
    for (const sa of salles) {
      sa.opacite = sa.s.i === ab.heros.seg ? 0 : ab.visitees.has(sa.s.i) ? 0.5 : 0.97;
      poserVoile(sa);
    }
    for (const id of ab.ouverts) marquerOuvert(id);

    // Héros.
    let modele = null;
    if (creerModeleHeros) {
      try {
        modele = creerModeleHeros(equipement);
        const boite = new THREE.Box3().setFromObject(modele);
        const k = 1.85 / Math.max(0.1, boite.max.y - boite.min.y);
        modele.scale.multiplyScalar(k);
        modele.userData.hauteur = 1.85;
      } catch { modele = null; }
    }
    heros = new THREE.Group();
    herosRef = modele || modeleProvisoire(THREE);
    heros.add(herosRef);
    racine.add(heros);
    // Ennemis.
    for (const e of ab.ennemis) {
      const m = modeleEnnemi(THREE, e.type, mats, mergeGeometries);
      m.userData.rang = Number(e.id.split('.')[1] || 0);
      racine.add(m);
      modelesEnnemis.set(e.id, m);
    }
    // Yeux dans le noir : deux points rouges par ennemi, devant le voile.
    const geoOeil = garder(new THREE.CircleGeometry(0.055, 8));
    const matOeil = garder(new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, depthTest: false }));
    yeux = ab.ennemis.map((e) => {
      const g = new THREE.Group();
      for (const dx of [-0.09, 0.09]) { const o = new THREE.Mesh(geoOeil, matOeil); o.position.x = dx; g.add(o); }
      g.renderOrder = 6;
      racine.add(g);
      return { e, g };
    });
    camX = null;
    preparerCalque();
  }

  function viderScene() {
    for (const c of [...racine.children]) {
      racine.remove(c);
      c.traverse?.((o) => { if (o.isMesh && o.geometry && !jetables.includes(o.geometry)) o.geometry.dispose(); });
    }
    salles = []; objets = new Map(); modelesEnnemis = new Map(); yeux = [];
  }

  function marquerOuvert(id) {
    const o = objets.get(id);
    if (!o) return;
    if (o.userData.couvercle) { o.userData.couvercle.position.set(-0.3, 0.95, 0.1); o.userData.couvercle.rotation.z = 0.6; }
    if (o.userData.ecran) o.userData.ecran.material = ecrans.lu;
  }

  // --- Calque DOM : barres de vie et chiffres -------------------------------------------------
  const barres = new Map(); // id -> { el, rempli, pc }
  const chiffres = [];
  let iChiffre = 0;
  function preparerCalque() {
    calque.replaceChildren();
    barres.clear();
    const barre = (id, classe) => {
      const el = document.createElement('div');
      el.className = `ab-barre ${classe}`;
      const r = document.createElement('i');
      el.append(r);
      el.hidden = true;
      calque.append(el);
      barres.set(id, { el, rempli: r, pc: -1, vu: false, x: -1, y: -1 });
    };
    barre('heros', 'ab-barre-heros');
    for (const e of AB.ennemis) barre(e.id, 'ab-barre-ennemi');
    chiffres.length = 0;
    for (let k = 0; k < 18; k++) {
      const el = document.createElement('span');
      el.className = 'ab-chiffre';
      el.hidden = true;
      calque.append(el);
      chiffres.push({ el, x: 0, y: 0, h: 0, age: 9, vivant: false });
    }
  }
  function chiffre(x, y, n, genre, h = 1.9) {
    const c = chiffres[iChiffre++ % chiffres.length];
    c.x = x + (Math.random() - 0.5) * 0.4; c.y = y; c.h = h; c.age = 0; c.vivant = true;
    c.el.textContent = genre === 'soin' ? `+${n}` : `−${n}`;
    c.el.className = `ab-chiffre ab-chiffre-${genre}`;
    c.el.hidden = false;
  }

  // --- Effets : traits de tir, étincelles ----------------------------------------------------
  const TRAITS = 10;
  const traits = [];
  const geoTrait = garder(new THREE.BoxGeometry(1, 0.05, 0.05));
  for (let k = 0; k < TRAITS; k++) {
    const m = new THREE.Mesh(geoTrait, new THREE.MeshBasicMaterial({ color: 0xffd99a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    jetables.push(m.material);
    m.visible = false;
    scene.add(m);
    traits.push({ m, age: 1, duree: 0.12 });
  }
  let iTrait = 0, eclair = 0;
  const NB_ETINCELLES = 96;
  const posEt = new Float32Array(NB_ETINCELLES * 3), vitEt = new Float32Array(NB_ETINCELLES * 3), vieEt = new Float32Array(NB_ETINCELLES);
  const geoEt = garder(new THREE.BufferGeometry());
  geoEt.setAttribute('position', new THREE.BufferAttribute(posEt, 3));
  const matEt = garder(new THREE.PointsMaterial({ color: 0xffc070, size: 0.09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const etincelles = new THREE.Points(geoEt, matEt);
  etincelles.frustumCulled = false;
  scene.add(etincelles);
  let iEt = 0;
  function gerbe(x, y, z, n, rouge) {
    for (let k = 0; k < n; k++) {
      const i = iEt++ % NB_ETINCELLES;
      posEt[i * 3] = x; posEt[i * 3 + 1] = y; posEt[i * 3 + 2] = z;
      vitEt[i * 3] = (Math.random() - 0.5) * 5; vitEt[i * 3 + 1] = Math.random() * 4; vitEt[i * 3 + 2] = (Math.random() - 0.3) * 2;
      vieEt[i] = 0.35 + Math.random() * 0.3;
    }
    matEt.color.setHex(rouge ? 0xff5a3a : 0xffc070);
  }
  const hauteurTir = (o, genre) => (genre === 'heros' ? 1.3 : (ENNEMIS_ABORDAGE[o.type]?.taille || 1) * 0.6);
  function tir(de, vers, genre) {
    if (genre === 'rejeton' || genre === 'carcasse') {
      // Coup au contact : étincelles rouges sur le héros.
      gerbe(vers.x, yPont(vers.y) + DALLE + 1.1, -1.2, 8, true);
      return;
    }
    const t = traits[iTrait++ % TRAITS];
    const x0 = de.x + (genre === 'heros' ? de.dir * 0.6 : 0), y0 = yPont(de.y) + DALLE + (genre === 'heros' ? 1.03 : 1.2);
    const x1 = vers.x, y1 = yPont(vers.y) + DALLE + hauteurTir(vers, genre === 'heros' ? 'ennemi' : 'heros');
    const L = Math.hypot(x1 - x0, y1 - y0);
    t.m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -1.2);
    t.m.scale.set(L, genre === 'heros' ? 1 : 2.2, 1);
    t.m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    t.m.material.color.setHex(genre === 'heros' ? 0xffd99a : 0xff4a3a);
    t.m.visible = true; t.age = 0; t.duree = genre === 'heros' ? 0.09 : 0.3;
    gerbe(x1, y1, -1.2, genre === 'heros' ? 5 : 8, genre !== 'heros');
    if (genre === 'heros') eclair = 0.07;
  }
  function mort(e) {
    const m = modelesEnnemis.get(e.id);
    if (m) gerbe(e.x, yPont(e.y) + DALLE + 0.6, -1.2, 22, true);
  }
  function ouvert(objet) {
    marquerOuvert(objet.id);
    const o = objets.get(objet.id);
    if (o) gerbe(objet.x, o.position.y + 0.9, o.position.z + 0.4, 10, false);
  }

  // --- Caméra et conversions ---------------------------------------------------------------
  const tmp = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const plan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1.2);
  let libre = { h: 0, b: 0 };
  function dimensionner() {
    const l = canvas.clientWidth, h = canvas.clientHeight;
    if (!l || !h || (l === largeurPx.l && h === largeurPx.h)) return false;
    largeurPx.l = l; largeurPx.h = h;
    renderer.setSize(l, h, false);
    camera.aspect = l / h;
    camera.updateProjectionMatrix();
    return true;
  }
  function placerCamera(dt) {
    if (!E) return;
    const hl = Math.max(200, largeurPx.h - libre.h - libre.b);
    const hauteurEpave = E.ponts * PONT + 1.6;
    // Pixels par mètre : toute la hauteur si possible, mais jamais moins de 44 (héros d'au
    // moins 80 px de haut) ni plus de 60 ; sinon la caméra suit le héros d'un pont à l'autre.
    const pxm = Math.min(60, Math.max(44, hl / hauteurEpave)) * zoom;
    const visibleH = largeurPx.h / pxm;
    const dist = visibleH / 2 / Math.tan((camera.fov * Math.PI) / 360);
    const xMin = E.colMin * CASE - 6, xMax = E.colMax * CASE + 6;
    const demiL = largeurPx.l / pxm / 2;
    const cible = Math.min(Math.max(AB.heros.x, xMin + demiL), xMax - demiL);
    const cx = xMax - xMin <= 2 * demiL ? (xMin + xMax) / 2 : cible;
    camX = camX === null ? cx : camX + (cx - camX) * Math.min(1, dt * 3);
    // Centre vertical : milieu de l'épave (ou le héros s'il ne tient pas), décalé vers la zone libre.
    const yMilieu = (yPont(-1) + yPont(E.ponts - 1)) / 2;
    const demiH = (hl / pxm) / 2;
    const yHeros = yPont(AB.heros.y) + PONT / 2;
    const cy = hauteurEpave <= 2 * demiH ? yMilieu : Math.min(yPont(-1) - demiH + 0.5, Math.max(yPont(E.ponts - 1) + demiH - 0.5, yHeros));
    const decal = ((libre.b - libre.h) / 2) / pxm;
    camera.position.set(camX, cy - decal + dist * 0.09, dist);
    camera.lookAt(camX, cy - decal, -1.5);
  }
  function versMonde(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(plan, tmp)) return null;
    return { x: tmp.x, pont: Math.floor(-tmp.y / PONT) };
  }
  function versEcran(x, y, h = 0) {
    tmp.set(x, yPont(y) + DALLE + h, -1.2).project(camera);
    return { x: (tmp.x + 1) / 2 * largeurPx.l, y: (1 - tmp.y) / 2 * largeurPx.h, z: tmp.z };
  }

  // --- Image -------------------------------------------------------------------------------
  const survolCadre = (() => {
    const g = garder(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 0.01)));
    const m = new THREE.LineSegments(g, garder(new THREE.LineBasicMaterial({ color: 0x62e36c, transparent: true, opacity: 0.85, depthTest: false })));
    m.renderOrder = 7; m.visible = false; scene.add(m);
    return m;
  })();
  function dessiner(dt, t, { survol = -1, cibleSeg = -1, moinsAnim = false, libre: l = libre } = {}) {
    if (!E) return;
    libre = l;
    const h = AB.heros;
    placerCamera(dt);
    // Héros.
    const yh = yPont(h.y) + DALLE;
    heros.position.set(h.x, yh, -1.25);
    heros.rotation.y = h.dir > 0 ? -0.35 : Math.PI + 0.35;
    const u = herosRef.userData;
    const marche = h.etat === 'marche' || h.etat === 'fuite';
    const enPuits = Math.abs(h.y - Math.round(h.y)) > 0.01;
    if (u.jambeG) {
      const a = marche && !moinsAnim ? Math.sin(h.marche) * 0.5 : 0;
      u.jambeG.rotation.z = a; u.jambeD.rotation.z = -a;
      u.bras.rotation.z = h.etat === 'combat' ? 1.45 + Math.sin(t * 30) * (h.tir > 0.7 ? 0.08 : 0) : h.etat === 'fouille' || h.etat === 'lecture' ? 0.9 + Math.sin(t * 6) * 0.15 : enPuits ? 2.6 : a * 0.6;
    }
    heros.visible = h.etat !== 'chute' || (t * 6) % 1 > 0.3;
    // Lampe du héros : devant lui, à hauteur d'épaule ; faiblit quand la batterie est vide.
    const part = h.batterie / h.batterieMax;
    const vacille = !moinsAnim && part < LAMPE.alerte ? (Math.sin(t * 37) * Math.sin(t * 11) > 0.6 ? 0.5 : 1) : 1;
    const force = (h.batterie <= 0 ? LAMPE.faible : 1) * vacille;
    lampeHeros.position.set(h.x + h.dir * 0.7, yh + 1.5, -0.4);
    lampeHeros.intensity = 26 * force + eclair * 300;
    lampeHeros.distance = 11 * (h.batterie <= 0 ? 0.7 : 1);
    faisceau.position.copy(lampeHeros.position);
    faisceau.rotation.set(0, h.dir > 0 ? 0 : Math.PI, -0.14);
    faisceau.visible = heros.visible;
    uFaisceau.uF.value = force * (h.batterie <= 0 ? 0.4 : 1);
    uFaisceau.uT.value = moinsAnim ? 0 : t;
    contreJour.position.set(h.x - h.dir * 0.6, yh + 1.6, -2.4);
    eclair = Math.max(0, eclair - dt);
    // Salles : voiles, lampes, lumière de la salle du héros.
    const salleHeros = h.seg;
    for (const sa of salles) {
      const i = sa.s.i;
      const vise = i === salleHeros ? 0 : AB.visitees.has(i) ? 0.5 : 0.97;
      sa.opacite += (vise - sa.opacite) * Math.min(1, dt * (vise < sa.opacite ? 5 : 2));
      poserVoile(sa);
      const allumee = AB.visitees.has(i);
      if (allumee !== sa.allumee) { sa.allumee = allumee; sa.lampe.material = allumee ? mats.lampe : mats.lampeEteinte; }
    }
    const sh = E.segments[salleHeros];
    if (sh) {
      lampeSalle.position.set(sh.cx, yPont(sh.pont) + PONT - 0.5, -1.2);
      const clignote = !moinsAnim && Math.sin(t * 23 + sh.i) > 0.93 ? 0.4 : 1;
      lampeSalle.intensity = (sh.fouillable || sh.sorte === 'sas' ? 10 : 5) * clignote;
    }
    // Survol : cadre vert autour de la salle visée.
    const sv = survol >= 0 ? E.segments[survol] : null;
    survolCadre.visible = Boolean(sv);
    if (sv) {
      survolCadre.scale.set(sv.x1 - sv.x0 - 0.1, PONT - DALLE - 0.06, 1);
      survolCadre.position.set(sv.cx, yPont(sv.pont) + DALLE + (PONT - DALLE) / 2, 0.36);
      survolCadre.material.color.setHex(sv.i === cibleSeg ? 0xffb347 : 0x62e36c);
    }
    // Ennemis.
    for (const e of AB.ennemis) {
      const m = modelesEnnemis.get(e.id);
      if (!m) continue;
      if (e.mort) { if (m.visible) { m.scale.y = Math.max(0.05, m.scale.y - dt * 4); if (m.scale.y <= 0.05) m.visible = false; } continue; }
      const y0 = yPont(e.y) + DALLE;
      const bob = moinsAnim ? 0 : e.type === 'rejeton' ? Math.abs(Math.sin(e.anim * 9)) * 0.08 : e.type === 'sentinelle' ? Math.sin(e.anim * 2) * 0.12 : Math.sin(e.anim * 1.5) * 0.03;
      m.position.set(e.x, y0 + bob, -1.35 - (m.userData.rang % 3) * 0.32);
      m.rotation.y = e.dir > 0 ? -0.3 : Math.PI + 0.3;
      if (m.userData.anneau) m.userData.anneau.rotation.z = e.anim * 2;
      const k = (e.type === 'rejeton' ? 1.45 : 1) * (e.touche > 0 ? 1.12 : 1);
      m.scale.set(k, k, k);
    }
    // Yeux : visibles dans les salles sombres, clignent.
    for (const o of yeux) {
      const e = o.e;
      const sa = salles[e.seg];
      const montrer = !e.mort && sa.opacite > 0.35 && (moinsAnim || Math.sin(t * 0.9 + e.anim * 3) > -0.6);
      o.g.visible = montrer;
      if (montrer) {
        const H = (ENNEMIS_ABORDAGE[e.type].taille || 1) * 0.82;
        o.g.position.set(e.x + e.dir * 0.12, yPont(e.y) + DALLE + H, 0.4);
        o.g.children[0].material.opacity = 0.55 + 0.45 * sa.opacite;
      }
    }
    // Traits et étincelles.
    for (const tr of traits) {
      if (!tr.m.visible) continue;
      tr.age += dt;
      tr.m.material.opacity = Math.max(0, 1 - tr.age / tr.duree);
      if (tr.age >= tr.duree) tr.m.visible = false;
    }
    for (let i = 0; i < NB_ETINCELLES; i++) {
      if (vieEt[i] <= 0) { posEt[i * 3 + 2] = 999; continue; }
      vieEt[i] -= dt;
      vitEt[i * 3 + 1] -= 9 * dt;
      posEt[i * 3] += vitEt[i * 3] * dt; posEt[i * 3 + 1] += vitEt[i * 3 + 1] * dt; posEt[i * 3 + 2] += vitEt[i * 3 + 2] * dt;
    }
    geoEt.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
    majCalque(dt);
  }

  function placerBarre(b, x, y, hauteur, part, montrer) {
    if (!montrer) { if (b.vu) { b.el.hidden = true; b.vu = false; } return; }
    const p = versEcran(x, y, hauteur);
    if (!b.vu) { b.el.hidden = false; b.vu = true; }
    const px = Math.round(p.x), py = Math.round(p.y);
    if (px !== b.x || py !== b.y) { b.x = px; b.y = py; b.el.style.transform = `translate(${px}px, ${py}px)`; }
    const pc = Math.round(part * 100);
    if (pc !== b.pc) { b.pc = pc; b.rempli.style.transform = `scaleX(${(pc / 100).toFixed(2)})`; b.el.classList.toggle('bas', pc <= 30); }
  }
  function majCalque(dt) {
    const h = AB.heros;
    placerBarre(barres.get('heros'), h.x, h.y, 2.25, h.pv / h.pvMax, h.etat !== 'sas');
    for (const e of AB.ennemis) {
      const b = barres.get(e.id);
      if (!b) continue;
      const vu = !e.mort && e.seg === h.seg;
      placerBarre(b, e.x, e.y, (ENNEMIS_ABORDAGE[e.type].taille || 1) + 0.35, Math.max(0, e.pv / e.pvMax), vu);
    }
    for (const c of chiffres) {
      if (!c.vivant) continue;
      c.age += dt;
      if (c.age > 0.95) { c.vivant = false; c.el.hidden = true; continue; }
      const p = versEcran(c.x, c.y, c.h + c.age * 0.9);
      c.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
      c.el.style.opacity = String(Math.min(1, (0.95 - c.age) * 4).toFixed(2));
    }
  }

  return {
    charger, dimensionner, dessiner, versMonde, versEcran, chiffre, tir, mort, ouvert,
    alleger(part) {
      const d = Math.max(0.6, Math.round(densite * Math.sqrt(part) * 0.95 * 100) / 100);
      if (d >= densite - 0.01) return false;
      densite = d;
      renderer.setPixelRatio(densite);
      renderer.setSize(largeurPx.l, largeurPx.h, false);
      return true;
    },
    remettre() { densite = densiteMax; renderer.setPixelRatio(densite); renderer.setSize(largeurPx.l, largeurPx.h, false); },
    get densite() { return densite; },
    zoomer(f) { zoom = Math.min(1.6, Math.max(0.6, zoom * f)); },
    get zoom() { return zoom; },
    get info() { return renderer.info.render; },
    get renderer() { return renderer; },
    _debug: { scene, mats, lampeSalle, lampeHeros, etoile, ciel },
    // Essais : opacité du voile de chaque salle (0 : éclairée, 0,97 : noire), intensité de la lampe.
    voiles: () => salles.map((s) => Math.round(s.opacite * 100) / 100),
    get lampe() { return lampeHeros.intensity; },
    finir() { renderer.getContext().finish(); },
    detruire() {
      viderScene();
      for (const o of jetables) o.dispose?.();
      renderer.dispose();
      calque.replaceChildren();
    },
  };
}
