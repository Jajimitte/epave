// La console forgée (refonte visuelle, 23 déc.) : le cadre du bas de l'écran est une vraie
// pièce en 3D (tôles découpées, boulons, conduites, évents, voyants, ombres portées),
// photographiée UNE fois à la taille de l'écran puis posée derrière les boutons. Rien n'est
// recalculé à chaque image : à l'écran, ce n'est qu'un dessin.
//
// - forgerConsole({ consoleEl, ecran, dpr }) : mesure les panneaux déjà placés par le CSS
//   (.console-mm, .console-info, .console-portrait, .console-cmd et leurs écrans), fabrique le
//   cadre autour d'eux et pose deux dessins : le cadre, et la chair qui le gagne quand la
//   contamination monte (opacité : variable CSS --chair, de 0 à 1). -> true si c'est fait ;
//   false (petit écran, pas de WebGL) : l'ancien cadre CSS reste.
// - forgerPlaque(ecran) : le même métal en petit, pour les panneaux du haut (variable CSS
//   --plaque, image de bordure découpée en neuf).
// - photoHologramme(modele) -> canvas : le vaisseau vu de dessus, façon écran de contrôle.

import * as THREE from 'three';
import { tirer } from './pellicule.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creerObjets } from './objets3d.js';
import { creerTolerie } from './tolerie.js';
import { creerAlea } from './alea.js';
import { photographier, studioDisponible } from './studio3d.js';

const U = 0.1;              // une unité 3D = 10 pixels
export const DEBORD = 64;   // pixels au-dessus de la console (cornes, conduites, haut du portrait)

let O = null, T = null, mats = null;
// Aussi pour forgePhare.js : mêmes tôles, mêmes outils.
export function outils() {
  tirer(THREE);
  if (O) return { O, T, mats };
  O = creerObjets(THREE, { fusion: mergeGeometries });
  T = creerTolerie(O.outils);
  const M = T.M;
  const c = (m, o) => Object.assign(m.clone(), o);
  // Grandes tôles peintes, peu de joints : c'est la forme qui parle, pas les rivets.
  const peint = (graine, o, m) => new THREE.MeshStandardMaterial({ ...O.outils.matiereMetal(graine, o), bumpScale: 1.3, metalness: 0.7, roughness: 0.62, ...m });
  mats = {
    fond: peint(81, { rouille: 5, base: 42, plaque: 128, teinte: [0, 3, 7] }), tole: peint(82, { rouille: 9, base: 84, plaque: 256, brule: 2, teinte: [0, 7, 14] }), tole2: peint(83, { rouille: 7, base: 68, plaque: 128, brule: 1, teinte: [0, 7, 14] }),
    livree: peint(84, { rouille: 16, base: 104, plaque: 256, teinte: [78, 6, -46] }, { metalness: 0.4, roughness: 0.55 }), danger: c(M.danger, { color: new THREE.Color(0xb0a080) }), cable: M.cable, cuivre: M.cuivre,
    boulon: new THREE.MeshStandardMaterial({ color: 0x7d858b, metalness: 0.9, roughness: 0.35 }), joint: new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.9 }),
    ambre: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.5) }), vert: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.6, 0.8) }), rouge: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.25) }), eteint: new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.3 }),
  };
  return { O, T, mats };
}

// Établi : des pièces posées à plat, x vers la droite, y vers le haut, z vers nous (en pixels).
export function etabli(L, H) {
  const g = new THREE.Group(), al = creerAlea(907);
  const pt = (x, y) => new THREE.Vector2(x * U, (H - y) * U); // y donné depuis le haut, comme à l'écran
  function tole(pts, mat, z, ep, { trous = [], biseau = 2 } = {}) {
    const s = new THREE.Shape(pts.map(([x, y]) => pt(x, y)));
    for (const t of trous) s.holes.push(new THREE.Path(t.map(([x, y]) => pt(x, y))));
    const geo = new THREE.ExtrudeGeometry(s, { depth: ep * U, bevelEnabled: biseau > 0, bevelSize: biseau * U, bevelThickness: biseau * U, bevelOffset: -biseau * U, bevelSegments: 2 });
    geo.translate(0, 0, z * U); O.outils.uvModele(geo, 40);
    const m = new THREE.Mesh(geo, mat); g.add(m); return m;
  }
  // Rectangle à coins coupés ; coupes : [haut gauche, haut droit, bas droit, bas gauche].
  const coupe = (x0, y0, x1, y1, c) => { const [a, b, d, e] = Array.isArray(c) ? c : [c, c, c, c]; return [[x0 + a, y0], [x1 - b, y0], [x1, y0 + b], [x1, y1 - d], [x1 - d, y1], [x0 + e, y1], [x0, y1 - e], [x0, y0 + a]]; };
  const boite = (x0, y0, x1, y1, mat, z, ep, o) => tole(coupe(x0, y0, x1, y1, 0), mat, z, ep, { biseau: 1, ...o });
  const posee = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x * U, (H - y) * U, z * U); g.add(m); return m; };
  function boulon(x, y, z, r = 4) {
    const a = new THREE.CylinderGeometry(r * U, r * U * 1.1, 3 * U, 6); a.rotateX(Math.PI / 2); a.rotateZ(al() * 3); posee(a, mats.boulon, x, y, z + 1.5);
    const b = new THREE.CylinderGeometry(r * U * 1.7, r * U * 1.8, 1 * U, 14); b.rotateX(Math.PI / 2); posee(b, mats.joint, x, y, z + 0.4);
  }
  const conduite = (pts, r, mat, z) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, dz = 0]) => new THREE.Vector3(x * U, (H - y) * U, (z + dz) * U)), false, 'catmullrom', 0.25); const m = new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 14, r * U, 8), mat); g.add(m); return m; };
  function voyant(x, y, z, c, r = 3.5) {
    const a = new THREE.CylinderGeometry(r * 1.7 * U, r * 1.8 * U, 3 * U, 14); a.rotateX(Math.PI / 2); posee(a, mats.joint, x, y, z + 1); posee(new THREE.SphereGeometry(r * U, 12, 8), mats[c], x, y, z + 2.5);
    if (c !== 'eteint') { const h = O.outils.glow({ ambre: 0xff9a30, vert: 0x40ff60, rouge: 0xff3020 }[c], r * 7 * U, 0.55); h.position.set(x * U, (H - y) * U, (z + 8) * U); g.add(h); }
  }
  function event(x0, y0, x1, y1, z, pas = 9) {
    boite(x0, y0, x1, y1, mats.joint, z - 3, 3.5, { biseau: 0 });
    for (let x = x0 + pas / 2; x < x1 - 2; x += pas) { const m = boite(0, y0 + 2, 3, y1 - 2, mats.tole2, z, 3, { biseau: 0.6 }); m.position.x = x * U; }
  }
  // Cadre : dos sombre, tôle de façade percée, collerette autour de l'écran, boulons.
  function cadre(ext, r, { mat = mats.tole, z = 0, c = 16, ce = 8, epais = 12 } = {}) {
    const [x0, y0, x1, y1] = ext, m = 7;
    const trou = coupe(r.x0 - m, r.y0 - m, r.x1 + m, r.y1 + m, ce + 3), fin = coupe(r.x0, r.y0, r.x1, r.y1, ce);
    tole(coupe(x0 - 5, y0 - 5, x1 + 5, y1 + 30, c), mats.fond, z - 6, 6, { trous: [fin] });
    tole(coupe(x0, y0, x1, y1 + 30, c), mat, z, epais, { trous: [trou], biseau: 3 });
    tole(coupe(r.x0 - m + 1, r.y0 - m + 1, r.x1 + m - 1, r.y1 + m - 1, ce + 2), mats.fond, z + 1, 5, { trous: [fin], biseau: 1.5 });
    return z + epais + 3;
  }
  // Petites pièces semées sur une tôle : trappes, plaques rapportées, vannes, rainures.
  function garnir(x0, y0, x1, y1, z, n) {
    for (let k = 0; k < n; k++) {
      const x = x0 + al() * (x1 - x0), y = y0 + al() * (y1 - y0), t = al(), l = 10 + al() * 22, h = 6 + al() * 9;
      if (t < 0.45) { tole(coupe(x, y, x + l, y + h, 3), al() < 0.5 ? mats.tole2 : mats.tole, z, 3, { biseau: 1.2 }); posee(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 6).rotateX(Math.PI / 2), mats.boulon, x + 5, y + h / 2, z + 5); }
      else if (t < 0.75) for (let i = 0; i < 4; i++) boite(x + i * 6, y, x + i * 6 + 3, y + h + 3, mats.joint, z - 1, 2, { biseau: 0 });
      else { const c = new THREE.CylinderGeometry(0.5, 0.6, 0.5, 14); c.rotateX(Math.PI / 2); posee(c, mats.fond, x, y, z + 2); boite(x - 5, y - 1, x + 5, y + 1, mats.boulon, z + 4, 2, { biseau: 0.4 }); }
    }
  }
  return { g, al, garnir, tole, coupe, boite, boulon, conduite, voyant, event, cadre, posee };
}

let studio = null;
function photographierPlat(g, L, H, dpr) {
  if (!studio) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor(0, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0x8fa6b8, 0x140c08, 0.7));
    const cle = new THREE.DirectionalLight(0xffe6c8, 3.1); cle.castShadow = true; cle.shadow.mapSize.set(4096, 1024); cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.03; scene.add(cle, cle.target);
    const rase = new THREE.DirectionalLight(0x86b4ff, 1.1); rase.position.set(10, -2, 4); scene.add(rase);
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x1d2126, side: THREE.BackSide })));
    for (const [x, y, z, l, h, c] of [[-4, 7, 5, 9, 1.6, 0xffffff], [6, 2, 6, 1.2, 7, 0xffc890]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); }
    const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose();
    studio = { r, scene, cle };
  }
  const { r, scene, cle } = studio, l = L * U, h = H * U;
  const cam = new THREE.OrthographicCamera(0, l, h, 0, 0.1, 100); cam.position.z = 50;
  cle.position.set(l / 2 - 14, h / 2 + 22, 26); cle.target.position.set(l / 2, h / 2, 0);
  Object.assign(cle.shadow.camera, { left: -l / 2 - 4, right: l / 2 + 4, top: h, bottom: -h, near: 1, far: 80 }); cle.shadow.camera.updateProjectionMatrix();
  g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.isMeshBasicMaterial; o.receiveShadow = true; } });
  r.setPixelRatio(1); r.setSize(Math.round(L * dpr), Math.round(H * dpr), false);
  scene.add(g); r.render(scene, cam); scene.remove(g);
  const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, 0);
  g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  return c;
}

// Le contexte WebGL de l'atelier est rendu dès que les dessins sont faits.
let liberation = 0;
function liberer() {
  clearTimeout(liberation);
  liberation = setTimeout(() => { if (studio) { studio.scene.environment?.dispose(); studio.r.dispose(); studio.r.forceContextLoss(); studio = null; } }, 4000);
}

export function forgerConsole({ consoleEl, ecran, dpr = Math.min(2, window.devicePixelRatio || 1) }) {
  const L = consoleEl.clientWidth, Hc = consoleEl.clientHeight;
  if (L < 1181 || !studioDisponible()) { ecran.classList.remove('forgee'); return false; }
  ecran.classList.add('forgee');
  const base = consoleEl.getBoundingClientRect(), haut = base.top - DEBORD, H = consoleEl.clientHeight + DEBORD;
  const rect = (q) => { const r = consoleEl.querySelector(q).getBoundingClientRect(); return { x0: r.left - base.left, x1: r.right - base.left, y0: r.top - haut, y1: r.bottom - haut }; };
  const P = { mm: rect('.console-mm'), info: rect('.console-info'), por: rect('.console-portrait'), cmd: rect('.console-cmd') };
  const S = { mm: rect('.minicarte'), info: rect('.info-ecran'), por: rect('.console-portrait > canvas, .console-portrait > svg'), cmd: rect('.cmd-ecran') };
  const cle = JSON.stringify([L, Hc, dpr, P, S]);
  if (consoleEl.dataset.forge === cle) return true;
  outils();
  const E = etabli(L, H), M = mats, b = H + 20;
  const { tole, coupe, boite, boulon, conduite, voyant, event, cadre, garnir } = E;

  // Le socle : une poutre basse d'un bord à l'autre, ses conduites, ses évents.
  const yS = H - 58;
  tole([[0, yS], [L, yS], [L, b], [0, b]], M.fond, -30, 10); tole([[0, yS + 12], [L, yS + 12], [L, b], [0, b]], M.tole2, -22, 6, { biseau: 3 });
  for (const [x0, x1] of [[P.mm.x1, P.info.x0], [P.por.x1, P.cmd.x0]]) {
    if (x1 - x0 < 40) continue;
    const m = (x0 + x1) / 2;
    event(x0 + 26, yS + 24, x1 - 26, H - 10, -13); for (const x of [x0 + 15, x1 - 15]) { boulon(x, yS + 24, -14); boulon(x, H - 14, -14); }
    conduite([[x0 - 30, yS + 2], [x0 + 10, yS - 4], [m, yS + 6, 4], [x1 - 10, yS - 4], [x1 + 30, yS + 2]], 6, M.cuivre, -12); conduite([[x0 - 30, yS + 14], [x0 + 20, yS + 9], [m, yS + 18, 5], [x1 - 20, yS + 6], [x1 + 30, yS + 12]], 4, M.cable, -8); conduite([[x0 - 30, yS - 10], [x0 + 14, yS - 16], [m + 20, yS - 5], [x1 + 30, yS - 12]], 3, M.cable, -16);
    for (const x of [m - (x1 - x0) * 0.27, m + (x1 - x0) * 0.27]) { boite(x - 7, yS - 12, x + 7, yS + 22, M.tole, -6, 5, { biseau: 1.5 }); boulon(x, yS + 16, 0, 2.6); }
  }

  // --- Minicarte (bloc de gauche) ---
  {
    const p = P.mm, s = S.mm, y = p.y0 - 8;
    tole([[-20, y - 26], [p.x0 + 70, y - 26], [p.x0 + 96, y - 4], [p.x1 - 34, y - 4], [p.x1 + 18, y + 48], [p.x1 + 18, b], [-20, b]], M.fond, -16, 12, { biseau: 3 });
    const z = cadre([-14, y, p.x1 + 6, H], s, { c: [0, 34, 0, 0], ce: 14 });
    tole([[-20, y - 18], [p.x0 + 62, y - 18], [p.x0 + 84, y + 4], [p.x0 + 62, y + 16], [-20, y + 16]], M.livree, z - 4, 9, { biseau: 3 }); boulon(p.x0 + 14, y - 2, z + 8); boulon(p.x0 + 54, y - 2, z + 8);
    boite(p.x0 + 100, y + 5, p.x1 - 44, y + 12, M.danger, z - 3, 2); voyant(p.x1 - 26, y + 20, z - 2, 'ambre'); voyant(p.x1 - 12, y + 34, z - 2, 'vert');
    garnir(p.x0 + 100, y + 16, p.x1 - 60, y + 22, z - 2, 4); garnir(p.x1 - 24, y + 60, p.x1 - 20, H - 40, z - 2, 4);
    tole([[p.x1 - 8, y + 70], [p.x1 + 16, y + 88], [p.x1 + 16, H - 24], [p.x1 - 8, H - 10]], M.tole2, z - 5, 8, { biseau: 2.5 }); for (let q = y + 98; q < H - 26; q += 26) boulon(p.x1 + 4, q, z + 5, 3);
  }
  // --- Écran central ---
  {
    const p = P.info, s = S.info, y = p.y0 - 4;
    tole([[p.x0 - 18, y + 38], [p.x0 + 22, y - 10], [p.x1 + 10, y - 10], [p.x1 + 10, b], [p.x0 - 18, b]], M.fond, -16, 12, { biseau: 3 });
    const z = cadre([p.x0 - 6, y, p.x1 + 8, H], s, { mat: M.tole2, c: [30, 0, 0, 0], ce: 12 });
    const m = (p.x0 + p.x1) / 2;
    tole([[m - 96, y - 14], [m + 96, y - 14], [m + 78, y + 12], [m - 78, y + 12]], M.tole, z - 5, 9, { biseau: 3 }); boite(m - 58, y - 5, m + 58, y + 4, M.danger, z + 5, 2); for (const q of [-78, 78]) boulon(m + q, y - 2, z + 6, 3.4);
    tole([[p.x0 - 14, y + 60], [p.x0 + 6, y + 44], [p.x0 + 6, H - 14], [p.x0 - 14, H - 26]], M.livree, z - 4, 7, { biseau: 2.5 }); boulon(p.x0 - 4, y + 70, z + 4, 3); boulon(p.x0 - 4, H - 34, z + 4, 3);
    voyant(p.x0 + 36, y + 10, z - 2, 'vert', 3); voyant(p.x0 + 52, y + 10, z - 2, 'vert', 3); voyant(p.x0 + 68, y + 10, z - 2, 'eteint', 3);
    garnir(p.x0 + 90, y + 3, p.x1 - 30, y + 9, z - 2, 9); garnir(p.x1 - 14, y + 30, p.x1 - 8, H - 30, z - 2, 3);
    conduite([[m + 90, y - 4], [p.x1 - 60, y - 9], [p.x1 - 10, y - 4]], 4, M.cuivre, z);
  }
  // --- Portrait : le bloc le plus haut, avec deux cornes ---
  {
    const p = P.por, s = S.por, y = p.y0 - 4;
    tole([[p.x0 - 12, y + 20], [p.x0 + 6, y - 14], [p.x1 - 6, y - 14], [p.x1 + 16, y + 20], [p.x1 + 16, b], [p.x0 - 12, b]], M.fond, -10, 14, { biseau: 3 });
    const z = cadre([p.x0 - 4, y, p.x1 + 4, H], s, { z: 6, c: 18, ce: 12 });
    for (const [x, k] of [[p.x0 - 6, 1], [p.x1 + 6, -1]]) {
      tole([[x - 6 * k, y + 54], [x - 8 * k, y - 16], [x + 6 * k, y - 36], [x + 22 * k, y - 12], [x + 24 * k, y + 8], [x + 10 * k, y + 22]], M.livree, z - 4, 10, { biseau: 3 });
      boulon(x + 7 * k, y - 8, z + 9, 3.6); boulon(x + 1 * k, y + 32, z + 9, 3); voyant(x + 14 * k, y + 5, z + 7, 'ambre', 2.6);
    }
    const m = (p.x0 + p.x1) / 2; event(m - 30, y - 1, m + 30, y + 11, z, 8);
    for (const x of [p.x0 + 6, p.x1 - 6]) { boulon(x, H - 40, z, 3); boulon(x, H - 90, z, 3); }
    conduite([[p.x1 + 4, y + 70], [p.x1 + 18, y + 90, 4], [p.x1 + 12, H - 30], [p.x1 + 40, H - 24, -12]], 5, M.cable, z); conduite([[p.x1 + 2, y + 92], [p.x1 + 12, y + 108, 3], [p.x1 + 6, H - 20]], 3.4, M.cuivre, z);
  }
  // --- Commandes (bloc de droite) ---
  {
    const p = P.cmd, s = S.cmd, y = p.y0 - 8;
    tole([[p.x0 - 26, y + 52], [p.x0 + 28, y - 4], [L - 120, y - 4], [L - 92, y - 26], [L + 20, y - 26], [L + 20, b], [p.x0 - 26, b]], M.fond, -16, 12, { biseau: 3 });
    const z = cadre([p.x0 - 12, y, L + 14, H], s, { c: [38, 0, 0, 0], ce: 14 });
    tole([[L + 20, y - 18], [L - 84, y - 18], [L - 106, y + 4], [L - 84, y + 14], [L + 20, y + 14]], M.livree, z - 4, 9, { biseau: 3 }); boulon(L - 74, y - 3, z + 8); boulon(L - 20, y - 3, z + 8);
    boite(p.x0 + 44, y + 4, L - 122, y + 10, M.danger, z - 3, 2); voyant(p.x0 + 14, y + 34, z - 2, 'rouge'); voyant(p.x0 + 28, y + 20, z - 2, 'ambre');
    garnir(p.x0 + 50, y + 18, L - 150, y + 24, z - 2, 6); garnir(L - 18, y + 40, L - 14, H - 30, z - 2, 4);
    tole([[p.x0 - 22, y + 92], [p.x0 + 2, y + 74], [p.x0 + 2, H - 10], [p.x0 - 22, H - 26]], M.tole2, z - 5, 8, { biseau: 2.5 }); for (let q = y + 100; q < H - 24; q += 26) boulon(p.x0 - 10, q, z + 5, 3);
  }
  const net = photographierPlat(E.g, L, H, dpr), cadreImg = document.createElement('canvas'); // l'ombre est cuite dans l'image : un filtre CSS se paierait à chaque image
  cadreImg.width = net.width; cadreImg.height = net.height;
  { const x = cadreImg.getContext('2d'); x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 20 * dpr; x.shadowOffsetY = -5 * dpr; x.drawImage(net, 0, 0); }

  // La chair : des filaments qui partent des jointures et rampent sur le métal.
  const F = etabli(L, H), al = creerAlea(31), chair = O.chair.clone(); chair.emissiveIntensity = 0.8;
  const racine = (x, y, a, n, r) => {
    const pts = [[x, y]]; for (let k = 0; k < n; k++) { a += (al() - 0.5) * 1.1; x += Math.cos(a) * 16; y += Math.sin(a) * 13; pts.push([x, y, (al() - 0.3) * 4]); }
    const t = F.conduite(pts, r, chair, 24), q = t.geometry.attributes.position, c = t.geometry.parameters.path, v = new THREE.Vector3(), w = new THREE.Vector3(), N = pts.length * 14;
    for (let i = 0; i <= N; i++) { c.getPointAt(i / N, w); const k = Math.max(0.08, 1 - (i / N) ** 1.4); for (let j = 0; j <= 8; j++) { const e = i * 9 + j; v.fromBufferAttribute(q, e).sub(w).multiplyScalar(k).add(w); q.setXYZ(e, v.x, v.y, v.z); } }
    O.outils.uvModele(t.geometry, 9); if (r > 2.4) for (let k = 0; k < 2; k++) racine(...pts[2 + ((al() * (n - 2)) | 0)].slice(0, 2), a + (al() - 0.5) * 2.4, Math.ceil(n * 0.6), r * 0.55);
  };
  for (const [x, y, a] of [[P.mm.x1 + 14, H, -1.9], [P.info.x0 - 14, H, -1.2], [P.por.x1 + 16, H, -1.8], [P.cmd.x0 - 18, H, -1.1], [0, H - 10, -0.9], [L, H - 10, -2.2], [P.por.x0, H, -1.6], [L - 4, P.cmd.y0 + 20, 2.6], [6, P.mm.y0 + 6, 0.5]]) for (let k = 0; k < 5; k++) racine(x + (al() - 0.5) * 50, y, a + (al() - 0.5) * 0.9, 5 + ((al() * 5) | 0), 2.5 + al() * 3.5);
  const chairImg = photographierPlat(F.g, L, H, dpr);

  for (const c of consoleEl.querySelectorAll('.forge-image')) c.remove();
  for (const [c, n] of [[cadreImg, 'forge-cadre'], [chairImg, 'forge-chair']]) { c.className = `forge-image ${n}`; c.setAttribute('aria-hidden', 'true'); consoleEl.prepend(c); }
  consoleEl.prepend(cadreImg);
  consoleEl.dataset.forge = cle;
  liberer();
  return true;
}

// Panneaux du haut : une petite plaque boulonnée, découpée en neuf par le CSS (coins de 22 px).
export function forgerPlaque(ecran) {
  if (ecran.style.getPropertyValue('--plaque') || !studioDisponible()) return;
  outils();
  const N = 120, E = etabli(N, N);
  E.tole(E.coupe(0, 0, N, N, [4, 14, 4, 14]), mats.fond, -6, 5, { biseau: 2 });
  E.tole(E.coupe(2, 2, N - 2, N - 2, [4, 14, 4, 14]), mats.tole2, 0, 8, { biseau: 2.5, trous: [E.coupe(8, 8, N - 8, N - 8, [3, 10, 3, 10])] });
  E.tole(E.coupe(7, 7, N - 7, N - 7, [3, 10, 3, 10]), mats.fond, -2, 2, { biseau: 0 });
  E.tole([[0, 0], [20, 0], [12, 8], [8, 8], [8, 20], [0, 28]], mats.livree, 6, 6, { biseau: 1.5 }); E.tole([[N, N], [N - 20, N], [N - 12, N - 8], [N - 8, N - 8], [N - 8, N - 20], [N, N - 28]], mats.livree, 6, 6, { biseau: 1.5 });
  const c = photographierPlat(E.g, N, N, 2);
  ecran.style.setProperty('--plaque', `url(${c.toDataURL('image/png')})`);
  ecran.classList.add('plaques');
  liberer();
}

// Fenêtres et grands panneaux, partout dans le jeu : un cadre de tôle autour (css/cadres.css, classe
// .cadres et variables --cadre, --plaque sur la page). PC seulement ; fait une fois.
export function forgerCadres() {
  const page = document.documentElement;
  page.classList.toggle('cadres', window.innerWidth >= 1181 && Boolean(page.style.getPropertyValue('--cadre')));
  if (page.style.getPropertyValue('--cadre') || window.innerWidth < 1181 || !studioDisponible()) return;
  outils();
  const N = 260, E = etabli(N, N), M = mats, b = 15, { tole, coupe, boite, boulon } = E, trou = [coupe(b, b, N - b, N - b, 9)];
  tole(coupe(1, 1, N - 1, N - 1, [22, 22, 22, 22]), M.fond, -6, 5, { biseau: 1, trous: trou });
  tole(coupe(3, 3, N - 3, N - 3, [20, 20, 20, 20]), M.tole2, 0, 6, { biseau: 2, trous: [coupe(b - 3, b - 3, N - b + 3, N - b + 3, 11)] });
  // Coins renforcés : livrée en haut à gauche et en bas à droite, tôle claire ailleurs.
  for (const [sx, sy, m, l] of [[0, 0, M.livree, 50], [1, 0, M.tole, 34], [1, 1, M.livree, 50], [0, 1, M.tole, 34]]) {
    const X = (v) => (sx ? N - v : v), Y = (v) => (sy ? N - v : v);
    tole([[X(0), Y(20)], [X(20), Y(0)], [X(l), Y(0)], [X(l - 9), Y(12)], [X(24), Y(12)], [X(12), Y(24)], [X(12), Y(l - 9)], [X(0), Y(l)]], m, 6, 6, { biseau: 1.8 });
    boulon(X(30), Y(6.5), 13, 2.5); boulon(X(6.5), Y(30), 13, 2.5);
  }
  for (const k of [-1, 1]) { boite(N / 2 - 30, k < 0 ? 3 : N - 11, N / 2 + 30, k < 0 ? 11 : N - 3, M.tole, 5, 3, { biseau: 1 }); }
  page.style.setProperty('--cadre', `url(${photographierPlat(E.g, N, N, 2).toDataURL('image/png')})`);
  forgerPlaque(page); page.classList.remove('plaques');
  page.classList.add('cadres');
  liberer();
}

const hologrammes = new Map();
export function photoHologramme(modele) {
  if (hologrammes.has(modele)) return hologrammes.get(modele);
  if (!studioDisponible()) return null;
  outils();
  const v = O.vaisseau(modele), l = 420, h = 260;
  v.traverse((o) => { if (o.isSprite || o.material?.isShaderMaterial) o.visible = false; });
  const p = photographier(THREE, v, { largeur: l, hauteur: h, lumieres: 'hangar', exposition: 1.5, camera: { position: [0.4, 33, 9], cible: [0.2, 0, 0], fov: 26 } });
  // Écran de contrôle : une seule couleur, contours clairs, lignes de balayage.
  const c = document.createElement('canvas'); c.width = l; c.height = h; const x = c.getContext('2d'); x.drawImage(p, 0, 0);
  const d = x.getImageData(0, 0, l, h), q = d.data, lum = new Float32Array(l * h);
  for (let i = 0; i < l * h; i++) lum[i] = (q[i * 4] * 0.4 + q[i * 4 + 1] * 0.4 + q[i * 4 + 2] * 0.2) / 255;
  const al = new Float32Array(l * h); for (let i = 0; i < l * h; i++) al[i] = q[i * 4 + 3] / 255;
  for (let y = 0; y < h; y++) for (let X = 0; X < l; X++) {
    const i = y * l + X, g = X && y && X < l - 1 && y < h - 1 ? Math.min(1, (Math.abs(lum[i + 1] - lum[i - 1]) + Math.abs(lum[i + l] - lum[i - l])) * 1.3 + (Math.abs(al[i + 1] - al[i - 1]) + Math.abs(al[i + l] - al[i - l])) * 0.9) : 0;
    const k = (lum[i] * 0.75 + 0.1) * al[i] + g, f = y % 3 ? 1 : 0.62;
    q[i * 4] = 98 + 120 * g; q[i * 4 + 1] = 227; q[i * 4 + 2] = 108 + 90 * g; q[i * 4 + 3] = Math.min(255, 255 * k * f);
  }
  x.putImageData(d, 0, 0);
  hologrammes.set(modele, c);
  return c;
}
