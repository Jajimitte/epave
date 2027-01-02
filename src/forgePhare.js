// La base en vraie 3D (refonte visuelle, 24 déc.) : la tour, sa lanterne, son rocher et un
// bâtiment par module, photographiés UNE fois à la taille de l'écran (comme la console,
// forgeConsole.js) puis posés derrière les boutons. Rien n'est recalculé à chaque image.
//
// forgerPhare({ ecran, station, construits, modele, dpr }) : mesure la tour, la lanterne et les
// boutons déjà placés par le CSS (classe .phare-forge, css/forgePhare.css), bâtit chaque module
// autour de son bouton : en service, il est complet et éclairé ; sinon, c'est un échafaudage.
// Refait seulement si la taille, un module construit ou le vaisseau piloté change. -> true si
// c'est fait ; false (écran étroit, pas de WebGL) : l'ancien dessin CSS reste.

import * as THREE from 'three';
import { outils, etabli } from './forgeConsole.js';
import { studioDisponible } from './studio3d.js';

const U = 0.1, TOUR = Math.PI * 2;

let mats = null, O = null;
function matieres() {
  if (mats) return;
  const b = outils(); O = b.O;
  const peint = (graine, o, m) => new THREE.MeshStandardMaterial({ ...O.outils.matiereMetal(graine, o), bumpScale: 1.5, metalness: 0.6, roughness: 0.66, ...m });
  const lum = (r, g, bl) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, bl).multiplyScalar(0.62) }); // l'exposition de la photo les remonte
  mats = {
    ...b.mats,
    blanc: peint(91, { rouille: 12, base: 150, plaque: 64, brule: 2, teinte: [6, 4, 0] }, { metalness: 0.35 }),
    bleu: peint(92, { rouille: 14, base: 76, plaque: 256, teinte: [-22, 4, 34] }, { metalness: 0.4 }),
    vert_: peint(93, { rouille: 14, base: 76, plaque: 256, teinte: [-16, 14, -14] }, { metalness: 0.4 }),
    roche: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02, color: 0x9a8f8a, flatShading: true }),
    fenetre: lum(1.5, 0.68, 0.16), fenetre2: lum(0.5, 0.2, 0.045), froid: lum(0.12, 0.62, 1.05), cuve: lum(0.05, 0.5, 0.13), braise: lum(1.9, 0.24, 0.02), croix: lum(1.2, 0.07, 0.04), feu: lum(4.6, 2.9, 1.1),
    verre: new THREE.MeshStandardMaterial({ color: 0x9fb8b0, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.22 }),
    bache: new THREE.MeshStandardMaterial({ color: 0x4a3d2c, roughness: 0.95, side: THREE.DoubleSide }),
  };
}

function photographier(g, L, H, dpr, feu) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.5; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setClearColor(0, 0);
  const scene = new THREE.Scene(), l = L * U, h = H * U;
  scene.add(new THREE.HemisphereLight(0x7a8ca2, 0x2a1a10, 1.25));
  // La planète orange, en haut à droite ; un contre-jour froid à gauche ; la lanterne au sommet.
  const cle = new THREE.DirectionalLight(0xffb888, 3.4); cle.position.set(l * 0.5 + 60, h * 0.5 + 62, 95); cle.target.position.set(l / 2, h / 2, 0); cle.castShadow = true;
  cle.shadow.mapSize.set(4096, 4096); cle.shadow.bias = -0.0008; cle.shadow.normalBias = 0.05; Object.assign(cle.shadow.camera, { left: -l * 0.45, right: l * 0.45, top: h * 0.75, bottom: -h * 0.75, near: 1, far: 320 }); scene.add(cle, cle.target);
  const froid = new THREE.DirectionalLight(0x8fb4f0, 1.7); froid.position.set(-60, 34, 70); scene.add(froid);
  const lampe = new THREE.PointLight(0xffc070, 900, 60, 1.8); lampe.position.set(feu.x * U, (H - feu.y) * U, 9); scene.add(lampe);
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x20262e, side: THREE.BackSide })));
  for (const [x, y, z, a, b, c] of [[6, 5, 4, 5, 5, 0xffa060], [-7, 1, 4, 1.4, 8, 0x86aef0], [0, 8, 5, 8, 1, 0xffffff]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(a, b), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); }
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(s, 0.03).texture; pm.dispose();
  // Le plan z = 0 tombe pile sur les pixels de l'écran ; ce qui avance ou recule prend de la perspective.
  const D = 210, cam = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / D)), l / h, 20, 500); cam.position.set(l / 2, h / 2, D);
  g.traverse((o) => { if (o.isMesh) { const f = o.material.isMeshBasicMaterial || o.material.transparent; o.castShadow = !f; o.receiveShadow = !f; } });
  r.setPixelRatio(1); r.setSize(Math.round(L * dpr), Math.round(H * dpr), false);
  scene.add(g); r.render(scene, cam); scene.remove(g);
  const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, 0);
  g.traverse((o) => { if (o.isMesh && !o.userData.garder) o.geometry.dispose(); });
  scene.environment.dispose(); r.dispose(); r.forceContextLoss();
  return c;
}

let zones = null;
// Le bâtiment d'un module, découpé dans la photo de la station ; null tant qu'elle n'existe pas.
export { pret } from './coques3d.js';
export function vueModule(id, l = 360, h = 250) {
  const z = zones?.m[id];
  if (!z) return null;
  const { photo, dpr } = zones, c = document.createElement('canvas'), k = z.l / l, hh = h * k;
  c.width = l * dpr; c.height = h * dpr;
  c.getContext('2d').drawImage(photo, z.x * dpr, (z.y - hh * 0.54) * dpr, z.l * dpr, hh * dpr, 0, 0, c.width, c.height);
  return c;
}

export function forgerPhare({ ecran, station, construits, modele, dpr = Math.min(2, window.devicePixelRatio || 1) }) {
  const L = ecran.clientWidth, H = ecran.clientHeight;
  if (L < 1181 || H < 600 || !studioDisponible()) { ecran.classList.remove('phare-forge'); return false; }
  ecran.classList.add('phare-forge');
  const base = ecran.getBoundingClientRect();
  const rect = (e) => { const r = e.getBoundingClientRect(); return { x0: Math.round(r.left - base.left), x1: Math.round(r.right - base.left), y0: Math.round(r.top - base.top), y1: Math.round(r.bottom - base.top) }; };
  const lan = rect(station.querySelector('.lanterne-svg')), mods = [...station.querySelectorAll('.module')].map((b) => ({ id: b.dataset.id, s: b.classList.contains('module-gauche') ? -1 : 1, ok: construits.includes(b.dataset.id), ...rect(b) }));
  const cle = JSON.stringify([L, H, dpr, lan, mods, modele]);
  if (ecran.dataset.forge === cle) return true;
  matieres();
  const M = mats, E = etabli(L, H), { g, al, tole, coupe, boite, boulon, conduite, voyant, event, garnir, posee } = E;
  const cx = (lan.x0 + lan.x1) / 2, feu = { x: cx, y: lan.y0 + (lan.y1 - lan.y0) * 0.45 };
  // Pièces de révolution, axe vertical ; tubes droits ; halos.
  const pilier = (x, z, y0, y1, r0, r1, mat, n = 28) => { const c = new THREE.CylinderGeometry(r0 * U, r1 * U, (y1 - y0) * U, n); O.outils.uvModele(c, 40); return posee(c, mat, x, (y0 + y1) / 2, z); };
  const tubeH = (x0, x1, y, z, r, mat, n = 16) => { const c = new THREE.CylinderGeometry(r * U, r * U, Math.abs(x1 - x0) * U, n); c.rotateZ(Math.PI / 2); O.outils.uvModele(c, 40); return posee(c, mat, (x0 + x1) / 2, y, z); };
  const barre = (x0, y0, x1, y1, z0, z1, r, mat) => { const a = new THREE.Vector3(x0, -y0, z0), b = new THREE.Vector3(x1, -y1, z1), d = b.clone().sub(a), c = new THREE.CylinderGeometry(r * U, r * U, d.length() * U, 6); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return posee(c, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); };
  const halo = (x, y, z, c, t, o = 0.6) => { const h = O.outils.glow(c, t * U, o); h.position.set(x * U, (H - y) * U, z * U); g.add(h); };
  const lampe = (x, y, z, c = M.fenetre, l = 9, h = 5) => boite(x - l / 2, y - h / 2, x + l / 2, y + h / 2, c, z, 1.5, { biseau: 0 });
  const treillis = (x0, x1, y0, y1, z0, z1, pas, mat, r = 2.2) => { // poutre à treillis, à l'horizontale
    for (const y of [y0, y1]) for (const z of [z0, z1]) barre(x0, y, x1, y, z, z, r, mat);
    const n = Math.max(1, Math.round(Math.abs(x1 - x0) / pas)); for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; barre(a, i % 2 ? y0 : y1, b, i % 2 ? y1 : y0, z1, z1, r * 0.75, mat); barre(a, y0, a, y1, z1, z1, r * 0.75, mat); barre(a, y0, a, y0, z0, z1, r * 0.75, mat); }
  };

  // --- Le rocher : tout repose dessus --------------------------------------------------------
  {
    const y = H - 84, bosse = (x, z, k) => Math.sin(x * k + 1.7) * Math.cos(z * k * 1.3 + x * k * 0.4);
    const geo = new THREE.IcosahedronGeometry(1, 44), p = geo.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const u = v.clone();
      const k = 1 + bosse(u.x * 9, u.z * 9 + u.y * 5, 0.8) * 0.1 + bosse(u.x * 23 + 2, u.z * 21 + u.y * 19, 0.9) * 0.05 + bosse(u.x * 61, u.y * 57 + u.z * 50, 1) * 0.018;
      v.multiplyScalar(k); p.setXYZ(i, v.x * L * 0.4 * U, (v.y > 0 ? v.y * 78 : v.y * 230) * U, v.z * 170 * U);
      const t = 0.045 + 0.05 * Math.max(0, bosse(u.x * 13, u.z * 17, 1)) + Math.random() * 0.012; c[i * 3] = t * 1.25; c[i * 3 + 1] = t; c[i * 3 + 2] = t * 0.92;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals(); posee(geo, M.roche, cx, y + 70, -120);
    // Veilleuses, conduites et cuves au pied de la tour.
    for (let i = 0; i < 16; i++) { const x = cx + (i - 7.5) * L * 0.043, yy = y + 26 + Math.abs(i - 7.5) ** 1.8 * 1.6; pilier(x, 30, yy - 16, yy + 8, 1.6, 2, M.joint, 8); posee(new THREE.SphereGeometry(0.26, 8, 6), i % 3 ? M.ambre : M.rouge, x, yy - 18, 30); halo(x, yy - 18, 34, i % 3 ? 0xff9a30 : 0xff3020, 46, 0.5); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = cx + s * (112 + i * 58); pilier(x, 8, y - 34 + i * 9, y + 30, 21, 22, i % 2 ? M.tole2 : M.livree); pilier(x, 8, y - 40 + i * 9, y - 33 + i * 9, 12, 21, M.fond); for (const q of [0.35, 0.7]) pilier(x, 8, y - 34 + i * 9 + q * 50, y - 30 + i * 9 + q * 50, 23, 23, M.joint); voyant(x, y - 14 + i * 9, 30, i ? 'vert' : 'ambre', 2); }
  }

  // --- La tour ---------------------------------------------------------------------------------
  const yT = lan.y1 - 6, yB = H - 60, zT = -46;
  {
    const n = Math.max(6, Math.round((yB - yT) / 92)), h = (yB - yT) / n;
    for (let i = 0; i < n; i++) {
      const a = yT + i * h, b = a + h, r0 = 46 + (i / n) * 20, r1 = 46 + ((i + 1) / n) * 20;
      pilier(cx, zT, a + 5, b - 5, r0, r1, i % 3 === 1 ? M.tole : M.tole2); pilier(cx, zT, b - 7, b + 5, r1 + 7, r1 + 7, M.fond); pilier(cx, zT, b - 2, b + 1, r1 + 9, r1 + 9, M.boulon);
      // Plaques rapportées, hublots, échelle, nervures.
      for (const s of [-1, 1]) boite(cx + s * r1 * 0.5 - 7, a + 12, cx + s * r1 * 0.5 + 7, b - 13, i % 2 ? M.tole : M.fond, zT + r1 * 0.82, 5, { biseau: 1.5 });
      if (i % 3 === 1) boite(cx - 15, a + 16, cx + 15, b - 18, M.livree, zT + r0 - 3, 5, { biseau: 2 });
      else for (const dx of [-7, 7]) { posee(new THREE.CylinderGeometry(0.52, 0.6, 0.5, 14).rotateX(Math.PI / 2), M.joint, cx + dx, (a + b) / 2, zT + r0 + 1); posee(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 14).rotateX(Math.PI / 2), al() < 0.6 ? M.fenetre : M.fenetre2, cx + dx, (a + b) / 2, zT + r0 + 3); }
      for (let k = 0; k < 10; k++) { const t = (k / 10) * Math.PI; posee(new THREE.CylinderGeometry(0.22, 0.24, 0.5, 6), M.boulon, cx + Math.cos(t) * (r1 + 8), b - 9, zT + Math.sin(t) * (r1 + 8)); }
    }
    for (const [dx, r, m] of [[-30, 5, M.cuivre], [-20, 3, M.cable], [31, 4, M.cable], [38, 2.6, M.cuivre]]) conduite([[cx + dx, yT + 20], [cx + dx * 1.1, yT + (yB - yT) * 0.3, 4], [cx + dx * 1.2, yT + (yB - yT) * 0.65], [cx + dx * 1.35, yB]], r, m, zT + 48);
    // Pied : contreforts.
    for (const s of [-1, 1]) { tole([[cx + s * 60, yB - 150], [cx + s * 74, yB - 150], [cx + s * 140, yB + 10], [cx + s * 56, yB + 10]], M.tole2, zT + 10, 16, { biseau: 3 }); for (let k = 0; k < 4; k++) boulon(cx + s * (76 + k * 14), yB - 118 + k * 32, zT + 28, 3); }
  }
  // --- La lanterne -------------------------------------------------------------------------------
  {
    const h = lan.y1 - lan.y0, y = (k) => lan.y0 + h * k, r = h * 0.2, z = zT + 6;
    pilier(cx, z, y(0.86), y(1), r * 1.25, 50, M.tole2); pilier(cx, z, y(0.76), y(0.83), r * 1.95, r * 1.5, M.fond); pilier(cx, z, y(0.74), y(0.765), r * 2, r * 2, M.livree);
    for (let k = 0; k <= 22; k++) { const t = (k / 22) * Math.PI, x = cx + Math.cos(t) * r * 1.92, zz = z + Math.sin(t) * r * 1.92; pilier(x, zz, y(0.62), y(0.75), 1, 1, M.boulon, 6); }
    for (const k of [0.62, 0.68]) { const t = new THREE.TorusGeometry(r * 1.92 * U, 0.12, 6, 48); t.rotateX(Math.PI / 2); posee(t, M.boulon, cx, y(k), z); }
    // Optique à étages, montants, coupole.
    for (let k = -4; k <= 4; k++) { const q = 1 - Math.abs(k) * 0.13; pilier(cx, z, y(0.5 + k * 0.05), y(0.5 + k * 0.05 + 0.036), r * 0.62 * q, r * 0.68 * q, M.feu, 22); }
    pilier(cx, z, y(0.27), y(0.74), r * 0.98, r * 0.98, M.verre);
    for (let k = 0; k < 10; k++) { const t = (k / 10) * TOUR + 0.31; pilier(cx + Math.cos(t) * r, z + Math.sin(t) * r, y(0.26), y(0.75), 2.6, 2.6, M.tole2, 6); }
    for (const k of [0.4, 0.58]) { const t = new THREE.TorusGeometry(r * U, 0.16, 6, 32); t.rotateX(Math.PI / 2); posee(t, M.tole2, cx, y(k), z); }
    pilier(cx, z, y(0.22), y(0.275), r * 1.25, r * 1.32, M.fond); const dome = new THREE.SphereGeometry(r * 1.18 * U, 28, 12, 0, TOUR, 0, Math.PI / 2); dome.scale(1, 0.82, 1); O.outils.uvModele(dome, 40); posee(dome, M.livree, cx, y(0.225), z); pilier(cx, z, y(-0.04), y(0.05), 4, 9, M.fond);
    pilier(cx, z, y(-0.2), y(-0.03), 1.4, 2, M.boulon, 8); barre(cx - 13, y(-0.1), cx + 13, y(-0.1), z, z, 1, M.boulon); barre(cx + r * 1.4, y(0.14), cx + r * 1.4, y(0.74), z, z, 1.4, M.boulon);
    const par = new THREE.SphereGeometry(1.7, 18, 6, 0, TOUR, 0, 1.05); par.rotateX(1.9); par.rotateY(0.7); posee(par, M.blanc, cx + r * 1.4, y(0.2), z + 6);
    halo(cx, feu.y, z + 40, 0xffd090, h * 2.1, 0.75);
  }

  // --- Un bâtiment par métier (vers le large, à côté du bouton) -----------------------------------
  // Caisson de base : dos, façade, nervures ; d0 à d1 depuis le bord, de y à y2.
  const caisson = (c, d0, d1, a, b, mat, z = -50, ep = 44) => { c.bx(d0, d1, a, b, mat, z, ep, { biseau: 4 }); const n = Math.max(1, Math.round((d1 - d0) / 46)); for (let i = 0; i <= n; i++) c.bx(d0 + ((d1 - d0) * i) / n - 2.5, d0 + ((d1 - d0) * i) / n + 2.5, a - 2, b + 2, M.fond, z + ep - 2, 6, { biseau: 1.5 }); };
  const rangee = (c, d0, d1, y, n, z = 0, mat = null) => { for (let i = 0; i < n; i++) lampe(c.X(d0 + ((d1 - d0) * (i + 0.5)) / n), y, z, mat || (al() < 0.55 ? M.fenetre : M.fenetre2)); };
  const CORPS = {
    // Cale sèche : le vaisseau piloté, entre deux bras, sous un pont roulant.
    chantier(c) {
      const { X, bx, y0, y1, my, W: w } = c;
      caisson(c, 12, w, y0 - 14, y0 + 8, M.tole2, -80, 90); caisson(c, 12, w, y1 - 6, y1 + 12, M.tole2, -80, 90); bx(14, 30, y0, y1, M.tole, -80, 80);
      bx(16, w - 6, y0 + 4, y1 - 4, M.fond, -92, 8); for (let i = 1; i < 6; i++) bx((w * i) / 6 - 3, (w * i) / 6 + 3, y0 + 4, y1 - 4, M.tole2, -84, 6);
      bx(20, w - 4, y1 - 8, y1 - 2, M.danger, 9, 3); bx(20, w - 4, y0 + 2, y0 + 7, M.danger, 9, 3); rangee(c, 30, w - 14, y0 - 3, 7, 11);
      const v = O.vaisseau(modele); v.traverse((o) => { o.userData.garder = true; }); const bt = new THREE.Box3().setFromObject(v), t = bt.getSize(new THREE.Vector3()), k = Math.min(((w - 46) * U) / t.x, ((y1 - y0) * 0.94 * U) / Math.max(t.z * 0.62 + t.y * 0.75, 0.1));
      const gr = new THREE.Group(); gr.add(v); v.position.copy(bt.getCenter(new THREE.Vector3())).multiplyScalar(-1); gr.scale.setScalar(k); gr.rotation.set(0.86, c.s < 0 ? Math.PI : 0, 0, 'XYZ'); gr.position.set(X(w * 0.54) * U, (H - my) * U, -2); g.add(gr);
      for (const f of [0.3, 0.76]) { barre(X(w * f), y0 + 6, X(w * f), my - 8, 2, 2, 1.6, M.boulon); bx(w * f - 12, w * f + 12, y0 + 6, y0 + 17, M.livree, -8, 16); barre(X(w * f), y1 - 6, X(w * f), my + 12, -6, -6, 2.6, M.tole); }
      halo(X(w * 0.5), y0 + 14, 30, 0xffe0b0, 190, 0.32); for (const f of [0.2, 0.8]) { voyant(X(w * f), y0 + 12, 12, 'ambre', 3); }
    },
    // Forge : cheminées, gueule du four, grue.
    atelier(c) {
      const { X, bx, y0, y1, my, W: w } = c;
      caisson(c, 12, w * 0.74, y0 + 6, y1 + 8, M.tole2); bx(w * 0.1, w * 0.68, my - 16, y1 - 4, M.fond, -4, 8); bx(w * 0.15, w * 0.63, my - 9, y1 - 10, M.braise, 6, 1, { biseau: 0 });
      for (let i = 0; i < 7; i++) { const d = w * (0.17 + i * 0.075); bx(d - 2, d + 2, my - 12, y1 - 8, M.joint, 8, 4, { biseau: 0.5 }); } halo(X(w * 0.39), (my + y1) / 2, 26, 0xff6a20, 210, 0.75);
      for (const [f, h, r] of [[0.18, 46, 11], [0.34, 64, 14], [0.52, 36, 9]]) { pilier(X(w * f), -24, y0 - h, y0 + 12, r * 0.86, r, M.tole); pilier(X(w * f), -24, y0 - h - 3, y0 - h + 5, r + 1.5, r + 1.5, M.livree); pilier(X(w * f), -24, y0 - 12, y0 - 7, r + 2, r + 2, M.joint); }
      rangee(c, w * 0.1, w * 0.68, y0 + 20, 5, -2); bx(w * 0.08, w * 0.7, y0 + 30, y0 + 35, M.danger, -4, 3);
      pilier(X(w * 0.88), -30, y0 - 20, y1 + 10, 6, 9, M.tole); treillis(X(w * 0.98), X(w * 0.4), y0 - 30, y0 - 18, -34, -24, 16, M.livree, 1.6); barre(X(w * 0.5), y0 - 18, X(w * 0.5), y0 + 2, -28, -28, 0.8, M.joint);
      for (let i = 0; i < 4; i++) bx(w * 0.76 + (i % 2) * 24, w * 0.76 + 20 + (i % 2) * 24, y1 - 22 - (i >> 1) * 21, y1 - 3 - (i >> 1) * 21, i % 3 ? M.vert_ : M.livree, -20, 20); bx(w * 0.7, w, y1 - 2, y1 + 8, M.fond, -48, 52);
    },
    // Labo : trois cuves éclairées de l'intérieur, une serre au-dessus.
    labo(c) {
      const { X, bx, y0, y1, W: w } = c, h = y1 - y0;
      caisson(c, 12, w * 0.92, y1 - 16, y1 + 11, M.tole2, -54, 58); caisson(c, 12, w * 0.92, y0 - 4, y0 + 16, M.tole2, -54, 54); bx(12, w * 0.9, y0 + 12, y1 - 12, M.fond, -56, 10);
      for (const [f, r] of [[0.2, 0.12], [0.49, 0.13], [0.77, 0.11]]) { const x = X(w * f), q = r * w; pilier(x, -14, y0 + 20, y1 - 20, q * 0.72, q * 0.72, M.cuve, 22); pilier(x, -14, y0 + 17, y1 - 17, q, q, M.verre, 26); for (const y of [y0 + 19, y1 - 20, y0 + h * 0.5]) pilier(x, -14, y - 3, y + 3, q * 1.12, q * 1.12, M.fond, 26); halo(x, (y0 + y1) / 2, 30, 0x50ff80, 120, 0.5);
        const o = new THREE.IcosahedronGeometry(q * 0.42 * U, 2); o.scale(0.7, 1.5, 0.7); posee(o, M.joint, x, (y0 + y1) / 2 + 6, 4); conduite([[x, y0 - 2], [x + 8, y0 - 18, 6], [x + 30 * -c.s, y0 - 14], [X(8), y0 - 2]], 2.6, M.cable, -8); }
      const d = new THREE.SphereGeometry(w * 0.2 * U, 20, 10, 0, TOUR, 0, Math.PI / 2); posee(d, M.verre, X(w * 0.42), y0 - 4, -28); posee(new THREE.SphereGeometry(w * 0.13 * U, 12, 8, 0, TOUR, 0, Math.PI / 2), M.vert_, X(w * 0.42), y0 - 4, -28); halo(X(w * 0.42), y0 - 18, 0, 0x70ff90, 90, 0.4);
      rangee(c, w * 0.1, w * 0.85, y1 - 3, 6, 6, M.cuve);
    },
    // Marché : un cargo de conteneurs dépareillés, des lampions.
    marche(c) {
      const { X, bx, y0, y1, W: w } = c, n = Math.max(2, Math.round(w / 84)), l = (w - 18) / n, r = Math.max(2, Math.round((y1 - y0) / 52)), hh = (y1 - y0 + 6) / r;
      for (let j = 0; j < r; j++) for (let i = 0; i < n; i++) { if (j === 0 && i === n - 1) continue; const a = 14 + i * l, b = a + l - 5, y = y0 + j * hh, mt = [M.livree, M.bleu, M.vert_, M.tole, M.blanc][(i * 2 + j * 3) % 5], z = -46 + ((i + j) % 2) * 10; bx(a, b, y, y + hh - 5, mt, z, 42, { biseau: 2 }); for (let q = a + 7; q < b - 4; q += 8) bx(q, q + 3, y + 5, y + hh - 10, mt, z + 42, 3.5, { biseau: 0.8 }); if ((i + j) % 3 === 0) { bx(a + 10, b - 10, y + 9, y + hh - 14, M.fenetre2, z + 45, 2, { biseau: 0 }); halo((X(a) + X(b)) / 2, y + hh / 2, z + 60, 0xffb060, 90, 0.4); } }
      bx(8, w, y1 + 1, y1 + 9, M.fond, -54, 62); const pts = []; for (let i = 0; i <= 10; i++) pts.push([X(4 + (w - 8) * i / 10), y0 - 16 + Math.sin((i / 10) * Math.PI * 2) ** 2 * 9]); conduite(pts, 0.9, M.joint, 14); pts.forEach(([x, y], i) => { if (i % 2) { voyant(x, y + 5, 12, i % 4 === 1 ? 'ambre' : 'rouge', 2.4); } });
    },
    // Cartographie : la grande parabole et sa salle ronde.
    cartographie(c) {
      const { X, bx, y0, y1, my, W: w } = c, r = Math.min(w * 0.4, 112);
      pilier(X(w * 0.42), -34, my + 6, y1 + 10, r * 0.72, r * 0.8, M.tole2, 36); pilier(X(w * 0.42), -34, my + 2, my + 9, r * 0.84, r * 0.84, M.livree, 36); for (let i = 0; i < 9; i++) { const t = 0.35 + (i / 8) * 2.45; posee(new THREE.BoxGeometry(0.9, 1, 0.3).rotateY(Math.PI / 2 - t), al() < 0.65 ? M.froid : M.fenetre2, X(w * 0.42) + Math.cos(t) * r * 0.76, my + 32, -34 + Math.sin(t) * r * 0.76); } bx(8, w * 0.2, my + 14, y1 + 6, M.tole, -52, 40);
      const pv = new THREE.Group(), coupe_ = new THREE.SphereGeometry(r * 1.35 * U, 40, 14, 0, TOUR, 0, 0.82); coupe_.translate(0, -r * 1.35 * U, 0); coupe_.rotateX(Math.PI); O.outils.uvModele(coupe_, 40); const mb = M.blanc.clone(); mb.side = THREE.DoubleSide; pv.add(new THREE.Mesh(coupe_, mb));
      for (let i = 0; i < 12; i++) { const t = (i / 12) * TOUR, q = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(Math.cos(t) * r * 0.05, 0.4, Math.sin(t) * r * 0.05), new THREE.Vector3(Math.cos(t) * r * 0.098, r * 0.043, Math.sin(t) * r * 0.098)), 8, 0.1, 5); pv.add(new THREE.Mesh(q, M.tole)); }
      for (let i = 0; i < 3; i++) { const t = (i / 3) * TOUR, a = new THREE.Vector3(Math.cos(t) * r * 0.085, r * 0.032, Math.sin(t) * r * 0.085), b = new THREE.Vector3(0, r * 0.1, 0), d = b.clone().sub(a), q = new THREE.CylinderGeometry(0.12, 0.12, d.length(), 5); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); q.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); pv.add(new THREE.Mesh(q, M.boulon)); }
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 1, 10), M.froid); f.position.y = r * 0.1; pv.add(f); pv.position.set(X(w * 0.42) * U, (H - my + r * 0.42) * U, 2); pv.rotation.set(0.95, 0, -c.s * 0.5); g.add(pv); halo(X(w * 0.42) + c.s * r * 0.32, my - r * 0.95, 60, 0x70c8ff, 80, 0.6);
      for (const [q, hh] of [[0.86, 74], [0.94, 46]]) { barre(X(w * q), y1 + 4, X(w * q), y0 - hh, -30, -30, 2, M.tole); for (let i = 0; i < 4; i++) barre(X(w * q) - 12 + i * 2, y0 - hh + 12 + i * 12, X(w * q) + 12 - i * 2, y0 - hh + 12 + i * 12, -30, -30, 0.9, M.boulon); voyant(X(w * q), y0 - hh - 2, -28, 'rouge', 2.2); } bx(w * 0.7, w, y1 - 4, y1 + 8, M.fond, -50, 44);
    },
    // Archives : des baies de mémoire, leurs voyants froids.
    archives(c) {
      const { X, bx, y0, y1, W: w } = c, n = Math.max(2, Math.round(w / 62)), l = (w - 16) / n;
      for (let i = 0; i < n; i++) { const a = 14 + i * l, b = a + l - 7, y = y0 - 10 - (i % 3) * 13 + (i === n - 1 ? 34 : 0), z = -52 + (i % 2) * 8; bx(a, b, y, y1 + 6, i % 2 ? M.tole2 : M.tole, z, 48, { biseau: 3 }); bx(a + 5, b - 5, y + 9, y1 - 6, M.joint, z + 48, 3, { biseau: 0.6 }); for (let q = y + 14; q < y1 - 10; q += 8) { bx(a + 8, b - 8, q, q + 5, M.fond, z + 50, 3, { biseau: 0.4 }); for (let k = 0; k < 4; k++) if (al() < 0.62) lampe(X(a + 12 + k * ((b - a - 22) / 4)), q + 2.5, z + 54, al() < 0.72 ? M.froid : M.fenetre, 5, 2.4); } bx(a + 4, b - 4, y - 5, y, M.livree, z + 6, 30); halo(X((a + b) / 2), (y + y1) / 2, z + 70, 0x60b8ff, 110, 0.28); }
      bx(8, w, y1 + 3, y1 + 11, M.fond, -56, 62); for (let i = 0; i < 4; i++) conduite([[X(20 + i * l * 0.9), y1 + 4], [X(26 + i * l), y1 + 24, 8], [X(-30), y1 + 20], [X(-60), y1 + 12]], 2.2, i % 2 ? M.cable : M.cuivre, -10);
      barre(X(w * 0.5), y0 - 30, X(w * 0.5), y0 - 86, -30, -30, 1.8, M.tole); voyant(X(w * 0.5), y0 - 88, -28, 'rouge', 2.2);
    },
    // Infirmerie : coque claire, croix, un caisson de soins vitré.
    infirmerie(c) {
      const { X, bx, y0, y1, my, W: w } = c;
      caisson(c, 12, w * 0.6, y0 - 4, y1 + 8, M.blanc); const x = w * 0.33; bx(x - 24, x + 24, my - 30, my + 30, M.fond, -4, 5); bx(x - 6, x + 6, my - 21, my + 21, M.croix, 2, 3, { biseau: 0 }); bx(x - 21, x + 21, my - 6, my + 6, M.croix, 2, 3, { biseau: 0 }); halo(X(x), my, 30, 0xff5040, 130, 0.45);
      rangee(c, 24, w * 0.56, y0 + 8, 4, -2); rangee(c, 24, w * 0.56, y1 - 6, 4, -2);
      const lg = w * 0.34, cy = new THREE.CapsuleGeometry((y1 - y0) * 0.25 * U, lg * 0.6 * U, 8, 24); cy.rotateZ(Math.PI / 2); posee(cy, M.verre, X(w * 0.79), my + 6, -12); const li = new THREE.CapsuleGeometry((y1 - y0) * 0.12 * U, lg * 0.5 * U, 6, 16); li.rotateZ(Math.PI / 2); posee(li, M.froid, X(w * 0.79), my + 12, -14); for (const q of [0.64, 0.79, 0.94]) tubeH(X(w * q) - 4, X(w * q) + 4, my + 6, -12, (y1 - y0) * 0.27, M.blanc, 28); halo(X(w * 0.79), my + 6, 24, 0x80d8ff, 150, 0.45);
      bx(w * 0.58, w, my + (y1 - y0) * 0.28, y1 + 8, M.tole2, -46, 50);
    },
    // Baie d'expédition : deux tubes de lancement, une navette dans chacun.
    baie(c) {
      const { X, bx, y0, y1, my, W: w } = c, h = y1 - y0;
      caisson(c, 12, w * 0.4, y0 - 6, y1 + 8, M.tole2); rangee(c, 22, w * 0.38, y0 + 6, 3, -2); bx(16, w * 0.38, my - 4, my + 4, M.danger, -4, 3);
      for (const q of [-0.27, 0.27]) { const y = my + h * q + 2, r = h * 0.21; tubeH(X(w * 0.36), X(w * 0.78), y, -22, r, M.tole, 28); for (const f of [0.42, 0.58, 0.77]) tubeH(X(w * f) - 5, X(w * f) + 5, y, -22, r + 4, f > 0.7 ? M.livree : M.fond, 28); tubeH(X(w * 0.77), X(w * 0.9), y, -22, r * 0.55, M.blanc, 16); const cn = new THREE.ConeGeometry(r * 0.55 * U, w * 0.1 * U, 16); cn.rotateZ(-c.s * Math.PI / 2); posee(cn, M.livree, X(w * 0.95), y, -22); for (const a of [-1, 1]) boite(Math.min(X(w * 0.79), X(w * 0.87)), y + a * r * 0.75 - 2, Math.max(X(w * 0.79), X(w * 0.87)), y + a * r * 0.75 + 2, M.tole2, -30, 16); halo(X(w * 0.79), y, 10, 0xffa040, 100, 0.45); voyant(X(w * 0.5), y - r * 0.4, -22 + r, 'vert', 2.4); }
      bx(w * 0.36, w * 0.8, my - 3, my + 5, M.fond, -40, 30);
    },
  };

  // --- Les modules ---------------------------------------------------------------------------------
  const marge = Math.min(...mods.map((m) => (m.s < 0 ? m.x0 : L - m.x1))), W = Math.max(70, Math.min(390, marge - 26));
  for (const m of mods) {
    const { s, x0, x1, y0, y1, ok } = m, ext = s < 0 ? x0 : x1, int = s < 0 ? x1 : x0, h = y1 - y0, my = (y0 + y1) / 2;
    const X = (d) => ext + s * d; // d pixels vers le large, depuis le bord du bouton
    const bx = (d0, d1, a, b, mat, z, ep, o) => boite(Math.min(X(d0), X(d1)), a, Math.max(X(d0), X(d1)), b, mat, z, ep, o);
    // Poutre jusqu'à la tour, et son sas.
    treillis(int - s * -4, cx - s * -40, my - 20, my + 20, -70, -30, 22, ok ? M.tole : M.livree, 2.6); tubeH(int, cx + s * 40, my, -46, 13, ok ? M.tole2 : M.fond);
    for (const q of [0.25, 0.75]) tubeH(int + (cx + s * 50 - int) * q - 4, int + (cx + s * 50 - int) * q + 4, my, -46, 16, M.livree);
    conduite([[int, my + 14], [(int + cx) / 2, my + 24, 6], [cx + s * 44, my + 12]], 3, M.cable, -24);
    if (!ok) { echafaudage(m, X, W * 0.82); continue; }
    // Cadre du bouton : la façade du module, percée pour l'écran.
    const ex = [x0 - 13, y0 - 11, x1 + 13, y1 + 11], trou = coupe(x0 + 1, y0 + 1, x1 - 1, y1 - 1, 7);
    tole(coupe(ex[0] - 5, ex[1] - 4, ex[2] + 5, ex[3] + 4, 14), M.fond, -56, 50, { biseau: 3 });
    tole(coupe(...ex, 12), M.tole2, -4, 11, { trous: [trou], biseau: 2.5 });
    tole([[X(13), y0 - 11], [X(-46), y0 - 11], [X(-34), y0 - 3], [X(5), y0 - 3], [X(5), y0 + 28], [X(13), y0 + 38]], M.livree, 6, 5, { biseau: 1.5 });
    tole([[int - s * 13 * -1, y1 + 11], [int + s * 46, y1 + 11], [int + s * 34, y1 + 3], [int - s * 5, y1 + 3], [int - s * 5, y1 - 26], [int - s * 13, y1 - 36]], M.tole, 6, 5, { biseau: 1.5 });
    for (const [x, y] of [[X(7), y1 + 4], [int - s * 7, y0 - 4], [X(7), my], [int - s * 7, my]]) boulon(x, y, 9, 2.8);
    garnir(x0 + 60, y0 - 10, x1 - 90, y0 - 9, 5, 4); garnir(x0 + 60, y1 + 1, x1 - 90, y1 + 2, 5, 4);
    CORPS[m.id]?.({ m, X, bx, y0, y1, h, my, s, W });
  }

  // Échafaudage : une carcasse de poutres, des tôles qui manquent, une bâche, une veilleuse.
  function echafaudage(m, X, w) {
    const { x0, x1, y0, y1, s } = m, a = Math.min(x0 - 8, X(w)), b = Math.max(x1 + 8, X(w)), n = Math.round((b - a) / 74);
    for (const z of [-60, -14]) { for (const y of [y0 - 9, y1 + 9]) barre(a, y, b, y, z, z, 2.8, z < -20 ? M.tole2 : M.livree); for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; barre(x, y0 - 14, x, y1 + 14, z, z, 2.2, i % 3 ? M.tole : M.livree); if (i < n && (z < -20 || x > x1 - 10 || x < x0 - 60)) barre(x, i % 2 ? y0 - 9 : y1 + 9, x + (b - a) / n, i % 2 ? y1 + 9 : y0 - 9, z, z, 1.4, M.boulon); } }
    for (let i = 0; i <= n; i++) for (const y of [y0 - 9, y1 + 9]) barre(a + ((b - a) * i) / n, y, a + ((b - a) * i) / n, y, -60, -14, 1.8, M.tole);
    for (let i = 0; i < 5; i++) { const x = a + 10 + al() * (b - a - 90), l = 40 + al() * 50, y = y0 + al() * (y1 - y0 - 40); boite(x, y, x + l, y + 30 + al() * 30, al() < 0.3 ? M.livree : M.tole2, -66, 4, { biseau: 1.5 }); }
    const bg = new THREE.PlaneGeometry(w * 0.5 * U, (y1 - y0) * 0.72 * U, 24, 14), p = bg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.1) * 0.5 + Math.sin(p.getY(i) * 0.7 + p.getX(i)) * 0.4 + Math.max(0, -p.getY(i)) * 0.12); bg.computeVertexNormals(); posee(bg, M.bache, X(w * 0.68), (y0 + y1) / 2 - 8, -6);
    // Une potence, son crochet.
    barre(X(w), y0 - 14, X(w), y0 - 52, -30, -30, 2.6, M.livree); barre(X(w), y0 - 50, X(w * 0.42), y0 - 40, -30, -20, 2.2, M.livree); barre(X(w * 0.42), y0 - 40, X(w * 0.42), y0 + 14, -20, -20, 0.7, M.joint); boite(X(w * 0.42) - 9, y0 + 13, X(w * 0.42) + 9, y0 + 24, M.tole, -25, 10, { biseau: 1 });
    voyant(X(w), y0 - 55, -28, 'rouge', 2.4); void s;
  }
  g.updateMatrixWorld();
  const photo = photographier(g, L, H, dpr, feu);
  // Où est chaque bâtiment sur la photo : les fenêtres de la base en montrent un morceau (vueModule).
  zones = { photo, dpr, m: Object.fromEntries(mods.map((m) => [m.id, { x: m.s < 0 ? m.x0 - W - 6 : m.x1 - 10, y: (m.y0 + m.y1) / 2, l: W + 16 }])) };
  photo.className = 'phare-image'; photo.setAttribute('aria-hidden', 'true');
  ecran.querySelector('.phare-image')?.remove();
  ecran.prepend(photo);
  ecran.dataset.forge = cle;
  return true;
}
